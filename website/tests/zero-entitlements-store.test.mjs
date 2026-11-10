import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir, userInfo} from 'node:os';
import {join} from 'node:path';
import {Pool} from 'pg';
import {createServer} from 'node:net';
import {createEntitlementStore, configuredEntitlementStore} from '../lib/zero-entitlements-store.mjs';

const exec = promisify(execFile);
const input = {targetId:'123',capability:'pro_listings',expiresAt:null,reason:'Pilot access',actorId:'456',operationId:'grant-op-123'};
const fake = {connect:async()=>{throw Error('secret connection string');},query:async()=>{throw Error('secret database detail');}};

test('configuration and inputs reject malformed data without exposing database details', async()=>{
  assert.equal(configuredEntitlementStore({}),null);
  for (const value of ['not-a-url','postgresql://bad:secret@example.com/db?sslmode=disable','http://bad:secret@example.com/db']) {
    assert.throws(()=>configuredEntitlementStore({ZERO_ENTITLEMENTS_DATABASE_URL:value}), e=>e.status===503&&!e.message.includes('secret'));
  }
  const store=createEntitlementStore(fake);
  for (const patch of [{targetId:'01'},{capability:'admin'},{expiresAt:'2026-02-30T00:00:00Z'},{reason:'\n'},{operationId:'x'}])
    await assert.rejects(store.grant({...input,...patch}), e=>e.status===400);
  await assert.rejects(store.resolve('123'),e=>e.status===503&&!e.message.includes('secret'));
  await assert.rejects(store.grant(input),e=>e.status===503&&!e.message.includes('secret'));
});

test('Postgres stores, expires, revokes and idempotently audits grants in transactions', {timeout:60000}, async t=>{
  if (typeof process.getuid === 'function' && process.getuid() === 0) return t.skip('initdb cannot run as root');
  let bin;
  try { bin=(await exec('which',['pg_ctl'])).stdout.trim().replace(/\/pg_ctl$/, ''); } catch { return t.skip('PostgreSQL tools unavailable'); }
  const root=await mkdtemp(join(tmpdir(),'zero-entitlements-'));
  const data=join(root,'data'), socket=join(root,'socket');
  const {mkdir}=await import('node:fs/promises'); await mkdir(socket);
  let started=false, pool;
  try {
    await exec(join(bin,'initdb'),['-D',data,'-A','trust','-U',userInfo().username,'--no-sync'],{timeout:30000});
    await exec(join(bin,'pg_ctl'),['-D',data,'-l',join(root,'log'),'-o',`-h '' -k ${socket} -p 55443`,'-w','start'],{timeout:15000}); started=true;
    pool=new Pool({host:socket,port:55443,user:userInfo().username,database:'postgres',ssl:false,max:4});
    await pool.query(await readFile(new URL('../sql/zero-entitlements.sql',import.meta.url),'utf8'));
    const store=createEntitlementStore(pool);
    const [first,replay]=await Promise.all([store.grant(input),store.grant(input)]);
    assert.deepEqual(first,replay);
    assert.equal(first.source,'manual');
    await assert.rejects(store.grant({...input,reason:'Different'}),e=>e.status===409);
    assert.deepEqual(await store.resolve('123'),{listingLimit:10,jamHosting:false,grants:[first]});
    const beforeMigration=createEntitlementStore(pool,{paidEnabled:true,paidScope:'test:acct_test'});
    assert.equal((await beforeMigration.resolve('123',{capability:'pro_listings'})).listingLimit,10,'manual listing grant survives missing paid schema');
    await assert.rejects(beforeMigration.resolve('123',{capability:'jam_hosting'}),e=>e.status===503);
    await assert.rejects(store.grant({...input,capability:'jam_hosting',expiresAt:'2000-01-01T00:00:00Z',operationId:'expired-op-123'}),e=>e.status===400);
    const expiresAt=new Date(Date.now()+1500).toISOString();
    const jamInput={...input,capability:'jam_hosting',expiresAt,operationId:'grant-jam-123'};
    const jam=await store.grant(jamInput);
    assert.equal((await store.list('123')).access.jamHosting,true);
    await new Promise(resolve=>setTimeout(resolve,1600));
    assert.deepEqual(await store.grant(jamInput),jam,'accepted operation replays after expiry');
    assert.equal((await store.resolve('123')).jamHosting,false);
    assert.equal((await store.list('123')).access.jamHosting,false);
    const revoke={grantId:first.id,reason:'End pilot',actorId:'456',operationId:'revoke-op-123'};
    const revoked=await store.revoke(revoke);
    assert.ok(revoked.revokedAt);
    assert.deepEqual(await store.revoke(revoke),revoked);
    assert.equal((await store.resolve('123')).listingLimit,1);
    const history=await store.list('123');
    assert.equal(history.grants.length,2); assert.equal(history.audit.length,3);
    assert.deepEqual(history.access,{listingLimit:1,jamHosting:false});
    assert.ok(history.grants.some(g=>g.id===jam.id));
    assert.equal(history.audit.filter(a=>a.action==='grant').length,2);
    await assert.rejects(store.revoke({...revoke,grantId:'11111111-1111-4111-8111-111111111111',operationId:'missing-op-123'}),e=>e.status===404);
    assert.equal((await store.list('123')).audit.length,3);
    // A failed audit insert rolls the grant and operation back together.
    await pool.query('ALTER TABLE zero_entitlements.audit ADD CONSTRAINT reject_fixture CHECK (reason <> \'reject fixture\')');
    await assert.rejects(store.grant({...input,reason:'reject fixture',operationId:'rollback-op-123'}),e=>e.status===503);
    assert.equal((await store.list('123')).grants.length,2);
    assert.equal((await pool.query('SELECT count(*)::int AS n FROM zero_entitlements.operations WHERE operation_id=$1',['rollback-op-123'])).rows[0].n,0);
    // Stripe-paid records are separate from manual grants and combine by OR.
    await pool.query(await readFile(new URL('../sql/zero-stripe-subscriptions.sql',import.meta.url),'utf8'));
    await pool.query("INSERT INTO zero_entitlements.stripe_customers VALUES ('test:acct_test','123','cus_123')");
    await pool.query("INSERT INTO zero_entitlements.stripe_subscriptions (scope,subscription_id,customer_id,access_until) VALUES ('test:acct_test','sub_1','cus_123',now()+interval '1 day'),('test:acct_test','sub_2','cus_123',now()+interval '1 day')");
    const paidStore=createEntitlementStore(pool,{paidEnabled:true,paidScope:'test:acct_test'});
    // The same physical database may hold test, live and multiple Stripe
    // accounts: one scope must never grant another scope's access.
    const liveStore=createEntitlementStore(pool,{paidEnabled:true,paidScope:'live:acct_test'});
    const otherStore=createEntitlementStore(pool,{paidEnabled:true,paidScope:'test:acct_other'});
    assert.equal((await liveStore.resolve('123')).listingLimit,1);
    assert.equal((await otherStore.resolve('123')).jamHosting,false);
    await pool.query("INSERT INTO zero_entitlements.stripe_customers VALUES ('live:acct_test','123','cus_live')");
    await pool.query("INSERT INTO zero_entitlements.stripe_subscriptions (scope,subscription_id,customer_id,access_until) VALUES ('live:acct_test','sub_live','cus_live',now()+interval '1 day')");
    assert.equal((await liveStore.resolve('123')).jamHosting,true);
    await pool.query("UPDATE zero_entitlements.stripe_subscriptions SET access_until=NULL WHERE scope='live:acct_test'");
    assert.equal((await liveStore.resolve('123')).listingLimit,1);
    assert.equal((await paidStore.resolve('123')).listingLimit,10);
    assert.equal((await paidStore.resolve('123')).listingLimit,10);
    assert.equal((await paidStore.resolve('123')).jamHosting,true);
    assert.equal((await paidStore.list('123')).access.jamHosting,true);
    assert.equal((await paidStore.list('123')).access.stripePaid,true);
    await pool.query("UPDATE zero_entitlements.stripe_subscriptions SET access_until=NULL WHERE subscription_id='sub_1'");
    assert.equal((await paidStore.resolve('123')).listingLimit,10,'another paid subscription preserves access');
    await pool.query("UPDATE zero_entitlements.stripe_subscriptions SET access_until=NULL WHERE subscription_id='sub_2'");
    assert.equal((await paidStore.resolve('123')).listingLimit,1);
    assert.equal((await paidStore.resolve('123')).jamHosting,false);
    assert.equal((await paidStore.list('123')).access.jamHosting,false);
    await paidStore.grant({...input,operationId:'manual-after-paid-123'});
    assert.equal((await paidStore.resolve('123')).listingLimit,10,'canceled subscriptions do not remove complimentary access');
    assert.equal((await paidStore.resolve('123')).jamHosting,false,'a listings-only manual grant does not imply jam hosting');
    // Concurrent webhook retries fetch only after acquiring a per-subscription
    // database lock, preventing a late old snapshot from restoring access.
    const {webhookResponse}=await import('../lib/zero-stripe-billing.mjs');
    const Stripe=(await import('stripe')).default;
    const stripeEnv={ZERO_STRIPE_ENABLED:'1',ZERO_STRIPE_SECRET_KEY:'sk_test_example',ZERO_STRIPE_WEBHOOK_SECRET:'whsec_example',ZERO_STRIPE_PRO_PRICE_ID:'price_pro',ZERO_ENTITLEMENTS_DATABASE_URL:'postgresql://unused',ZERO_STRIPE_ACCOUNT_ID:'acct_test'};
    let current='active', releaseFirst, notifyStarted;
    const firstStarted=new Promise(resolve=>{notifyStarted=resolve;});
    const gate=new Promise(resolve=>{releaseFirst=resolve;});
    let calls=0;
    const stripe={accounts:{retrieve:async()=>({id:'acct_test'})},webhooks:Stripe.webhooks,subscriptions:{async retrieve(){
      const captured=current; calls++;
      if (calls===1) {notifyStarted();await gate;}
      return {id:'sub_1',customer:'cus_123',status:captured,latest_invoice:{status:'paid'},items:{has_more:false,data:[{price:{id:'price_pro'},current_period_end:2000000000}]}};
    }}};
    const webhook=()=>{const payload=JSON.stringify({id:'evt_1',livemode:false,type:'customer.subscription.updated',data:{object:{id:'sub_1'}}});return new Request('https://zero.codepet.ca/api/billing/webhook',{method:'POST',headers:{'stripe-signature':Stripe.webhooks.generateTestHeaderString({payload,secret:stripeEnv.ZERO_STRIPE_WEBHOOK_SECRET})},body:payload});};
    const options={env:stripeEnv,getPool:()=>pool,createStripe:()=>stripe};
    const firstDelivery=webhookResponse(webhook(),options); await firstStarted;
    current='canceled';const secondDelivery=webhookResponse(webhook(),options);
    releaseFirst();const deliveries=await Promise.all([firstDelivery,secondDelivery]);
    assert.deepEqual(deliveries.map(x=>x.status),[200,200]);
    assert.equal((await pool.query("SELECT access_until FROM zero_entitlements.stripe_subscriptions WHERE subscription_id='sub_1'")).rows[0].access_until,null);
    // A slow provider call must not occupy the entitlement pool or let the
    // old five-second idle-transaction timeout kill billing mid-request.
    const billingPool=new Pool({host:socket,port:55443,user:userInfo().username,database:'postgres',ssl:false,max:2,query_timeout:5000,statement_timeout:4000,idle_in_transaction_session_timeout:30000});
    let entered; const enteredProvider=new Promise(resolve=>{entered=resolve;});
    const slowStripe={accounts:{retrieve:async()=>({id:'acct_test'})},webhooks:Stripe.webhooks,subscriptions:{async retrieve(){entered();await new Promise(resolve=>setTimeout(resolve,5500));return {id:'sub_1',customer:'cus_123',status:'canceled',latest_invoice:{status:'paid'},items:{has_more:false,data:[{price:{id:'price_pro'},current_period_end:2000000000}]}};}}};
    try {
      const slowDelivery=webhookResponse(webhook(),{env:stripeEnv,getPool:()=>billingPool,createStripe:()=>slowStripe});
      await enteredProvider;
      const start=Date.now();
      assert.equal((await paidStore.resolve('123')).listingLimit,10);
      assert.ok(Date.now()-start<2000,'billing wait must not consume entitlement pool');
      assert.equal((await slowDelivery).status,200);
    } finally {await billingPool.end();}
    // Concurrent writes cannot expose a grant without its audit or an access
    // decision derived from another snapshot.
    const snapshots=await Promise.all(Array.from({length:8},async (_,i)=>{
      await store.grant({...input,targetId:'555',operationId:`concurrent-${i}-op`});
      return store.list('555');
    }));
    for (const snapshot of snapshots) {
      assert.equal(snapshot.grants.length,snapshot.audit.length);
      assert.equal(snapshot.access.listingLimit,snapshot.grants.length ? 10 : 1);
      assert.ok(snapshot.audit.every(a=>snapshot.grants.some(g=>g.id===a.grantId)));
    }
  } finally {
    if(pool) await pool.end();
    if(started) await exec(join(bin,'pg_ctl'),['-D',data,'-m','immediate','-w','stop'],{timeout:10000});
    await rm(root,{recursive:true,force:true});
  }
});


test('configured pool bounds stalled connections and saturation', {timeout:10000}, async()=>{
  const sockets=new Set();
  const server=createServer(socket=>{sockets.add(socket);socket.on('close',()=>sockets.delete(socket));});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    const port=server.address().port;
    const store=configuredEntitlementStore({NODE_ENV:'test',ZERO_ENTITLEMENTS_DATABASE_URL:`postgresql://fixture:secret@127.0.0.1:${port}/fixture`});
    const start=Date.now();
    const results=await Promise.allSettled(Array.from({length:5},()=>store.resolve('123')));
    assert.ok(results.every(result=>result.status==='rejected' && result.reason.status===503));
    assert.ok(Date.now()-start<3500,'pool acquisition and stalled connections are bounded');
  } finally {
    for (const socket of sockets) socket.destroy();
    await new Promise(resolve=>server.close(resolve));
  }
});
