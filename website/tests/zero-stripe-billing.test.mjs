import {invoiceLines} from './stripe-fixtures.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import {webhookResponse} from '../lib/zero-stripe-billing.mjs';
import {createEntitlementStore} from '../lib/zero-entitlements-store.mjs';

const env={ZERO_STRIPE_ENABLED:'1',ZERO_STRIPE_SECRET_KEY:'sk_test_example',ZERO_STRIPE_WEBHOOK_SECRET:'whsec_example',ZERO_STRIPE_PRO_PRICE_ID:'price_pro',ZERO_ENTITLEMENTS_DATABASE_URL:'postgresql://unused',ZERO_STRIPE_ACCOUNT_ID:'acct_test'};
const event=(type='customer.subscription.updated')=>({id:'evt_123',livemode:false,type,data:{object:{id:'sub_123'}}});
function body(value,secret=env.ZERO_STRIPE_WEBHOOK_SECRET) {
  const payload=JSON.stringify(value); const signature=Stripe.webhooks.generateTestHeaderString({payload,secret});
  return new Request('https://zero.codepet.ca/api/billing/webhook',{method:'POST',headers:{'stripe-signature':signature},body:payload});
}
function price(id='price_pro') {
  return {id, active:true, livemode:false, type:'recurring', currency:'usd', billing_scheme:'per_unit',
    unit_amount:3600, recurring:{interval:'year', interval_count:1, usage_type:'licensed'}};
}
function paidSubscription() {
  return {id:'sub_123',customer:'cus_123',status:'active',currency:'usd',livemode:false,collection_method:'charge_automatically',
    latest_invoice:{lines:invoiceLines(1968464000,2000000000),status:'paid',currency:'usd',amount_paid:3600,billing_reason:'subscription_create'},
    items:{has_more:false,data:[{price:price(),quantity:1,current_period_start:1968464000,current_period_end:2000000000}]}};
}
function fixture() {
  const state={mapping:true,paid:null,reads:0,sub:paidSubscription()};
  const client={async query(sql,params){
    if (sql.startsWith('SELECT target_id')) return {rows:state.mapping?[{target_id:'4050555'}]:[]};
    if (sql.startsWith('INSERT INTO zero_entitlements.stripe_subscriptions')) {state.scope=params[0];state.paid=params[3];return {rows:[]};}
    return {rows:[]};
  },release(){},on(){},removeListener(){}};
  const pool={connect:async()=>client,query:async()=>({rows:[]})};
  const stripe={accounts:{retrieve:async()=>({id:'acct_test'})},webhooks:Stripe.webhooks,subscriptions:{async retrieve(){state.reads++;return structuredClone(state.sub);}}};
  return {state,options:{env,getPool:()=>pool,createStripe:()=>stripe}};
}
test('verified updates read current Stripe state and isolate paid grants',async()=>{
  const f=fixture();
  assert.equal((await webhookResponse(body(event()),f.options)).status,200);
  assert.equal(f.state.paid,new Date(2000000000*1000).toISOString());
  f.state.sub.status='canceled';
  assert.equal((await webhookResponse(body(event('customer.subscription.created')),f.options)).status,200);
  assert.equal(f.state.paid,null, 'late create cannot restore old access');
  assert.equal(f.state.reads,2);
});
test('invalid signature, wrong mode, unknown customer and unpaid invoice grant nothing',async()=>{
  const f=fixture();
  assert.equal((await webhookResponse(body(event(),'whsec_wrong'),f.options)).status,400);
  assert.equal((await webhookResponse(body({...event(),livemode:true}),f.options)).status,400);
  f.state.mapping=false;
  assert.equal((await webhookResponse(body(event()),f.options)).status,200);
  assert.equal(f.state.paid,null);
  f.state.mapping=true;f.state.sub.latest_invoice.status='open';
  assert.equal((await webhookResponse(body(event()),f.options)).status,200);
  assert.equal(f.state.paid,null);
});
test('unconfigured webhook fails closed',async()=>{
  const f=fixture();f.options.env={};
  assert.equal((await webhookResponse(body(event()),f.options)).status,503);
});
test('a manual complimentary grant remains effective regardless of paid access',async()=>{
  const pool={connect:async()=>{},async query(sql){
    if (sql.includes('stripe_customers')) return {rows:[{active:false}]};
    return {rows:[{id:'aa',target_id:'4050555',capability:'pro_listings',source:'manual',created_at:new Date(),expires_at:null,revoked_at:null}]};
  }};
  const store=createEntitlementStore(pool,{paidEnabled:true});
  assert.equal((await store.resolve('4050555')).listingLimit,10);
});

import {randomBytes} from 'node:crypto';
import {billingResponse} from '../lib/zero-stripe-billing.mjs';
import {hubConfig,newManagedSession} from '../lib/hub-github-auth.mjs';
import zeroApp from '../../extension/src/github-app/config.json' with {type:'json'};
const origin='http://localhost:3000';
const authEnv={...env,NODE_ENV:'test',ZERO_WORKOS_ENABLED:'true',WORKOS_CLIENT_ID:'client_123',WORKOS_COOKIE_PASSWORD:'a'.repeat(32),WORKOS_COOKIE_NAME:'zero-workos-session',WORKOS_ISSUER:'https://api.workos.com/user_management/client_123',NEXT_PUBLIC_WORKOS_REDIRECT_URI:`${origin}/zero-account/callback`,ZERO_HUB_ORIGIN:origin,ZERO_HUB_GITHUB_CLIENT_ID:zeroApp.clientId,ZERO_HUB_GITHUB_CLIENT_SECRET:'x'.repeat(30),ZERO_HUB_GITHUB_SESSION_SECRET:randomBytes(32).toString('base64url')};
const config=hubConfig(authEnv);
const session=newManagedSession('ghu_'+'a'.repeat(24),{id:4050555,login:'owner'},7200,config,{userId:'user_1',sessionId:'s1',issuer:authEnv.WORKOS_ISSUER},Date.now()).session;
function billingFixture() {
  let customer=null, checkoutCalls=0, open=[],attempt=null;const submissions=[];
  const query=async(sql,params)=>{
    if (sql.startsWith('SELECT s.state')) return {rows:customer?[{state:null,entitled:false}]:[]};
    if (sql.startsWith('SELECT customer_id')) return {rows:customer?[{customer_id:customer}]:[]};
    if (sql.startsWith('INSERT INTO zero_entitlements.stripe_customers')) {customer=params[2];submissions.push(params);}
    if (sql.startsWith('SELECT *, created_at')) return {rows:attempt?[attempt]:[]};
    if (sql.startsWith('INSERT INTO zero_entitlements.stripe_checkout_attempts')) {attempt={scope:params[0],target_id:params[1],customer_id:params[2],attempt_id:params[3],price_id:params[4],session_id:null,retryable:true};return {rows:[attempt]};}
    if (sql.startsWith("UPDATE zero_entitlements.stripe_checkout_attempts SET rejected_reason='missing_price'")) {attempt={...attempt,rejected_reason:'missing_price'};}
    if (sql.startsWith('UPDATE zero_entitlements.stripe_checkout_attempts SET attempt_id')) {attempt={...attempt,attempt_id:params[2],price_id:params[3],session_id:null,rejected_reason:null,retryable:true};return {rows:[attempt]};}
    if (sql.startsWith('UPDATE zero_entitlements.stripe_checkout_attempts SET session_id')) {attempt={...attempt,session_id:params[2]};}
    return {rows:[]};
  };
  const pool={query,connect:async()=>({query,release(){},on(){},removeListener(){}})};
  const stripe={prices:{retrieve:async id=>price(id)},accounts:{retrieve:async()=>({id:'acct_test'})},customers:{create:async({metadata})=>{assert.equal(metadata.zero_account_id,'4050555');return {id:'cus_123'};}},subscriptions:{list:async()=>({data:[],has_more:false})},checkout:{sessions:{list:async()=>({data:open,has_more:false}),retrieve:async()=>open[0],create:async value=>{checkoutCalls++;open=[{...value,id:'cs_test_123',status:'open',url:'https://checkout.stripe.com/c/pay/cs_123'}];return open[0];}}},billingPortal:{sessions:{create:async()=>({url:'https://billing.stripe.com/p/session'})}}};
  const options={env:authEnv,read:async()=>session,github:async()=>({id:4050555}),getPool:()=>pool,createStripe:()=>stripe};
  return {options,stripe,submissions,complete(){open[0].status='complete';},expireAttempt(){attempt.retryable=false;},get checkoutCalls(){return checkoutCalls;}};
}
const post=(headers={})=>new Request(`${origin}/api/billing/checkout`,{method:'POST',headers:{origin,'x-hub-csrf':session.csrf,...headers}});
test('checkout enforces origin, CSRF and server-bound account, reuses an open session',async()=>{
  const f=billingFixture();
  assert.equal((await billingResponse(post({origin:'https://evil.example'}),'checkout',f.options)).status,403);
  assert.equal((await billingResponse(post({'x-hub-csrf':'x'.repeat(43)}),'checkout',f.options)).status,403);
  const first=await billingResponse(post(),'checkout',f.options);
  assert.equal(first.status,200);assert.equal((await first.json()).url,'https://checkout.stripe.com/c/pay/cs_123');
  assert.equal(f.submissions[0][1],'4050555');
  assert.equal((await billingResponse(post(),'checkout',f.options)).status,200);
  assert.equal(f.checkoutCalls,1);
});
test('existing subscription blocks checkout and portal stays bound to session customer',async()=>{
  const f=billingFixture();
  await billingResponse(post(),'checkout',f.options);
  f.complete();
  // Stripe's subscription list can lag while the prior checkout is already complete.
  f.stripe.subscriptions.list=async()=>({has_more:false,data:[]});
  assert.equal((await billingResponse(post(),'checkout',f.options)).status,409);
  const portal=await billingResponse(post(),'portal',f.options);
  assert.equal((await portal.json()).url,'https://billing.stripe.com/p/session');
  f.stripe.billingPortal.sessions.create=async()=>({url:'https://evil.example/p/session'});
  assert.equal((await billingResponse(post(),'portal',f.options)).status,503);
});
test('signed-in account can request repair of its own missed event',async()=>{
  const f=billingFixture();await billingResponse(post(),'checkout',f.options);
  f.stripe.subscriptions.list=async({customer})=>{assert.equal(customer,'cus_123');return {has_more:false,data:[{id:'sub_123'}]};};
  f.stripe.subscriptions.retrieve=async()=>(paidSubscription());
  assert.equal((await billingResponse(post(),'reconcile',f.options)).status,200);
});

test('GitHub identity drift or revoked token cannot initiate billing',async()=>{
  const f=billingFixture();
  f.options.github=async()=>({id:123});
  assert.equal((await billingResponse(post(),'checkout',f.options)).status,401);
  f.options.github=async()=>{throw new Error('revoked');};
  assert.equal((await billingResponse(post(),'checkout',f.options)).status,503);
  assert.equal(f.checkoutCalls,0);
});
test('only configured current or grandfathered price grants access',async()=>{
 const f=fixture();f.state.sub.items.data[0].price.id='price_old';
 f.state.sub.latest_invoice.lines=invoiceLines(1968464000,2000000000,'price_old');
 assert.equal((await webhookResponse(body(event()),f.options)).status,200);assert.equal(f.state.paid,null);
 f.options.env={...env,ZERO_STRIPE_PRO_PRICE_IDS:'price_pro,price_old'};
 assert.equal((await webhookResponse(body(event()),f.options)).status,200);assert.ok(f.state.paid);
 f.options.env={...env,ZERO_STRIPE_PRO_PRICE_IDS:'price_old'};
 assert.equal((await webhookResponse(body(event()),f.options)).status,503);
});
test('standalone invoices acknowledge and legacy subscription references reconcile',async()=>{
 const f=fixture();
 const invoice={livemode:false,type:'invoice.paid',data:{object:{id:'in_1'}}};
 assert.equal((await webhookResponse(body(invoice),f.options)).status,200);assert.equal(f.state.reads,0);
 invoice.data.object.subscription='sub_123';
 assert.equal((await webhookResponse(body(invoice),f.options)).status,200);assert.equal(f.state.reads,1);
});
test('account mismatch fails closed before processing',async()=>{
 const f=fixture();const original=f.options.createStripe;
 f.options.createStripe=()=>({...original(),accounts:{retrieve:async()=>({id:'acct_other'})}});
 assert.equal((await webhookResponse(body(event()),f.options)).status,503);
 assert.equal(f.state.reads,0);
});

test('lost checkout create response retries the persisted idempotency key',async()=>{
 const f=billingFixture();let calls=0,keys=[];
 f.stripe.checkout.sessions.create=async(value,options)=>{keys.push(options.idempotencyKey);calls++;if(calls===1)throw new Error('response lost');return {...value,id:'cs_test_123',status:'open',url:'https://checkout.stripe.com/c/pay/cs_123'};};
 assert.equal((await billingResponse(post(),'checkout',f.options)).status,503);
 assert.equal((await billingResponse(post(),'checkout',f.options)).status,200);
 assert.equal(keys.length,2);assert.equal(keys[0],keys[1]);
});

test('old uncertain checkout stops instead of risking a duplicate',async()=>{
 const f=billingFixture();let calls=0;
 f.stripe.checkout.sessions.create=async()=>{calls++;throw new Error('response lost');};
 assert.equal((await billingResponse(post(),'checkout',f.options)).status,503);
 f.expireAttempt();
 assert.equal((await billingResponse(post(),'checkout',f.options)).status,503);
 assert.equal(calls,1);
});

test('a definitive missing price can recover after the configured price changes',async()=>{
 const f=billingFixture();let keys=[];
 f.stripe.checkout.sessions.create=async(value,options)=>{keys.push(options.idempotencyKey);if(value.line_items[0].price==='price_pro')throw new Stripe.errors.StripeInvalidRequestError({message:'No such price',code:'resource_missing',param:'line_items[0][price]',type:'invalid_request_error',statusCode:400});return {...value,id:'cs_test_123',status:'open',url:'https://checkout.stripe.com/c/pay/cs_123'};};
 assert.equal((await billingResponse(post(),'checkout',f.options)).status,503);
 assert.equal((await billingResponse(post(),'checkout',f.options)).status,503);
 assert.equal(keys.length,1,'same rejected configuration should not repeatedly invoke Stripe');
 f.options.env={...authEnv,ZERO_STRIPE_PRO_PRICE_ID:'price_fixed'};
 assert.equal((await billingResponse(post(),'checkout',f.options)).status,200);
 assert.equal(keys.length,2);assert.notEqual(keys[0],keys[1]);
});
test('an ambiguous missing-resource error cannot rotate a checkout attempt',async()=>{
 const f=billingFixture();let keys=[];
 f.stripe.checkout.sessions.create=async(value,options)=>{keys.push(options.idempotencyKey);throw new Stripe.errors.StripeInvalidRequestError({message:'No such object',code:'resource_missing',param:'customer',type:'invalid_request_error',statusCode:400});};
 assert.equal((await billingResponse(post(),'checkout',f.options)).status,503);
 f.options.env={...authEnv,ZERO_STRIPE_PRO_PRICE_ID:'price_fixed'};
 assert.equal((await billingResponse(post(),'checkout',f.options)).status,503);
 assert.equal(keys.length,1,'a changed price cannot replace an ambiguous attempt');
 f.options.env=authEnv;
 assert.equal((await billingResponse(post(),'checkout',f.options)).status,503);
 assert.equal(keys.length,2);
 assert.equal(keys[0],keys[1]);
});
test('a paid-source-only outage preserves known manual capabilities without guessing',async()=>{
  const row=capability=>({id:'aa',target_id:'4050555',capability,source:'manual',created_at:new Date(),expires_at:null,revoked_at:null});
  let grants=[row('pro_listings')];
  const pool={connect:async()=>{},async query(sql){
    if (sql.includes('stripe_customers')) throw Error('paid schema unavailable');
    return {rows:grants};
  }};
  const store=createEntitlementStore(pool,{paidEnabled:true,paidScope:'test:acct_test'});
  const known=await store.resolve('4050555',{capability:'pro_listings'});
  assert.equal(known.listingLimit,10);assert.equal(known.jamHosting,null);
  const badConfig=createEntitlementStore(pool,{paidEnabled:true,paidInvalid:true});
  assert.equal((await badConfig.resolve('4050555',{capability:'pro_listings'})).listingLimit,10);
  await assert.rejects(badConfig.resolve('4050555',{capability:'jam_hosting'}),e=>e.status===503);
  await assert.rejects(store.resolve('4050555',{capability:'jam_hosting'}),e=>e.status===503);
  await assert.rejects(store.resolve('4050555'),e=>e.status===503);
  grants=[row('jam_hosting')];
  const jam=await store.resolve('4050555',{capability:'jam_hosting'});
  assert.equal(jam.jamHosting,true);assert.equal(jam.listingLimit,null);
  await assert.rejects(store.resolve('4050555',{capability:'pro_listings'}),e=>e.status===503);
  grants=[row('jam_hosting'),row('pro_listings')];
  const both=await store.resolve('4050555');assert.equal(both.listingLimit,10);assert.equal(both.jamHosting,true);
});

test('Checkout requires the verified annual USD price before any customer or purchase',async()=>{
  for (const patch of [
    {unit_amount:3599}, {unit_amount_decimal:'3600.1'}, {currency:'cad'}, {active:false},
    {livemode:true}, {id:'price_other'}, {transform_quantity:{divide_by:10}},
    {recurring:{...price().recurring,interval:'month'}}, {recurring:{...price().recurring,interval_count:2}},
    {recurring:{...price().recurring,usage_type:'metered'}}, {type:'one_time'}
  ]) {
    const f=billingFixture();
    f.stripe.prices.retrieve=async()=>({...price(),...patch});
    assert.equal((await billingResponse(post(),'checkout',f.options)).status,503);
    assert.equal(f.submissions.length,0);
    assert.equal(f.checkoutCalls,0);
  }
  const f=billingFixture();
  const create=f.stripe.checkout.sessions.create;
  let checkout;
  f.stripe.checkout.sessions.create=async value=>{checkout=value;return create(value);};
  assert.equal((await billingResponse(post(),'checkout',f.options)).status,200);
  assert.deepEqual(checkout.line_items,[{price:'price_pro',quantity:1}]);
  assert.equal(checkout.currency,'usd');
  assert.equal(checkout.adaptive_pricing.enabled,false);
  f.options.env={...authEnv,ZERO_STRIPE_PRO_PRICE_ID:'price_new'};
  assert.equal((await billingResponse(post(),'checkout',f.options)).status,503,'never return stale checkout');
});

test('billing status and reconciliation distinguish customer from subscription and omit provider data',async()=>{
  const f=billingFixture();
  const status=async()=> (await billingResponse(new Request(origin+'/api/billing'),'status',f.options)).json();
  const none={state:'none',accessUntil:null};
  assert.deepEqual(await status(),{available:true,csrfToken:session.csrf,hasCustomer:false,subscription:none});
  await billingResponse(post(),'checkout',f.options);
  assert.deepEqual(await status(),{available:true,csrfToken:session.csrf,hasCustomer:true,subscription:none});
  f.options.env={...authEnv,ZERO_STRIPE_ENABLED:'0'};
  assert.deepEqual(await status(),{available:false,csrfToken:null,hasCustomer:false});
  assert.equal((await billingResponse(post(),'portal',f.options)).status,503);
});

test('signed reconciliation cannot sync a different Stripe customer',async()=>{
  const f=billingFixture();
  await billingResponse(post(),'checkout',f.options);
  f.stripe.subscriptions.list=async()=>({data:[{id:'sub_123'}],has_more:false});
  f.stripe.subscriptions.retrieve=async()=>({...paidSubscription(),customer:'cus_other'});
  assert.equal((await billingResponse(post(),'reconcile',f.options)).status,503);
});

test('standard and restricted keys isolate signed events and subscription storage by mode',async()=>{
  for (const prefix of ['rk','sk']) for (const mode of ['live','test']) {
    const f=fixture(), live=mode==='live';
    f.options.env={...env,ZERO_STRIPE_SECRET_KEY:`${prefix}_${mode}_example`};
    f.state.sub.livemode=live;
    f.state.sub.items.data[0].price.livemode=live;
    assert.equal((await webhookResponse(body({...event(),livemode:!live}),f.options)).status,400);
    assert.equal(f.state.reads,0);
    assert.equal((await webhookResponse(body({...event(),livemode:live}),f.options)).status,200);
    assert.equal(f.state.scope,`${mode}:acct_test`);
    assert.ok(f.state.paid);
  }
  for (const key of ['pk_live_example','rk_live_','rk_other_example','rk_test_example ',null]) {
    const f=fixture();
    f.options.env={...env,ZERO_STRIPE_SECRET_KEY:key};
    assert.equal((await webhookResponse(body(event()),f.options)).status,503);
    assert.equal(f.state.reads,0);
  }
});
