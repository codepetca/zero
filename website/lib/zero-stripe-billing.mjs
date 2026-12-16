import {annualProPrice, proSubscription} from './zero-pro-policy.mjs';
import Stripe from 'stripe';
import {randomUUID} from 'node:crypto';
import {configuredBillingPool} from './zero-billing-pool.mjs';
import {equalSecret, githubUser, hubConfig, json, managedHubAvailable, readSession, sameOrigin} from './hub-github-auth.mjs';

const accountPattern = /^[1-9][0-9]{0,19}$/;
const stripeId = (value, prefix) => typeof value === 'string' && new RegExp(`^${prefix}_[A-Za-z0-9]+$`).test(value);
const failure = () => json({error:'Billing is temporarily unavailable.'}, 503);
const allowedPrices = env => {
  const ids = (env.ZERO_STRIPE_PRO_PRICE_IDS || env.ZERO_STRIPE_PRO_PRICE_ID || '').split(',').map(x=>x.trim());
  if (ids.length > 32 || ids.some(x=>!/^price_[A-Za-z0-9]+$/.test(x)) || !ids.includes(env.ZERO_STRIPE_PRO_PRICE_ID)) return null;
  return new Set(ids);
};
const configured = env => env.ZERO_STRIPE_ENABLED === '1' && /^(sk_test_|sk_live_)[A-Za-z0-9]+$/.test(env.ZERO_STRIPE_SECRET_KEY || '') && /^whsec_[A-Za-z0-9]+$/.test(env.ZERO_STRIPE_WEBHOOK_SECRET || '') && /^price_[A-Za-z0-9]+$/.test(env.ZERO_STRIPE_PRO_PRICE_ID || '') && !!allowedPrices(env) && /^acct_[A-Za-z0-9]+$/.test(env.ZERO_STRIPE_ACCOUNT_ID || '') && !!env.ZERO_ENTITLEMENTS_DATABASE_URL;
const stripeClient = env => new Stripe(env.ZERO_STRIPE_SECRET_KEY, {apiVersion:'2026-10-28.endive', timeout:5000, maxNetworkRetries:0});
const missingPrice=error => error instanceof Stripe.errors.StripeInvalidRequestError && error.statusCode === 400 && error.code === 'resource_missing' && error.param === 'line_items[0][price]';
const scopeFor=env => `${env.ZERO_STRIPE_SECRET_KEY.startsWith('sk_live_') ? 'live' : 'test'}:${env.ZERO_STRIPE_ACCOUNT_ID}`;
async function verifiedStripe(env,createStripe) {
  const stripe=createStripe(env);
  const account=await stripe.accounts.retrieve();
  if (account.id !== env.ZERO_STRIPE_ACCOUNT_ID) throw new Error('Stripe account mismatch');
  return stripe;
}
function safeUrl(value, host) {
  try {const u = new URL(value); return u.protocol === 'https:' && u.hostname === host && !u.username && !u.password && !u.port ? u.href : null;} catch {return null;}
}
async function transaction(pool, key, fn) {
  const client = await pool.connect(); let begun = false, uncertain = false, lost = false;
  const onError=()=>{lost=true;}; client.on('error',onError);
  try {
    await client.query('BEGIN'); begun = true;
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended('zero-billing:' || $1::text, 0))", [key]);
    const value = await fn(client);
    uncertain = true; await client.query('COMMIT'); begun = false; uncertain = false;
    return value;
  } catch (error) {
    if (begun && !uncertain) try {await client.query('ROLLBACK');} catch {uncertain = true;}
    throw error;
  } finally {client.removeListener('error',onError);client.release(uncertain || lost);}
}
async function customerFor(pool, stripe, target, scope) {
  return transaction(pool, `account:${scope}:${target}`, async client => {
    const existing = await client.query('SELECT customer_id FROM zero_entitlements.stripe_customers WHERE scope=$1 AND target_id=$2', [scope,target]);
    if (existing.rows.length) return existing.rows[0].customer_id;
    const customer = await stripe.customers.create({metadata:{zero_account_id:target}}, {idempotencyKey:`zero-customer-v2-${scope}-${target}`});
    if (!stripeId(customer.id,'cus')) throw new Error('Unexpected customer');
    await client.query('INSERT INTO zero_entitlements.stripe_customers (scope,target_id,customer_id) VALUES ($1,$2,$3)', [scope,target,customer.id]);
    return customer.id;
  });
}
// Use the database clock, as entitlement reads do, even without a fresh webhook.
// Prefer a current subscription over historical attempts. Never expose provider IDs.
async function billingStatus(pool, scope, target) {
  const {rows:[row]} = await pool.query(`SELECT s.state, s.access_until,
      COALESCE(s.access_until > statement_timestamp(),false) AS entitled
    FROM zero_entitlements.stripe_customers c
    LEFT JOIN zero_entitlements.stripe_subscriptions s ON s.scope=c.scope AND s.customer_id=c.customer_id
    WHERE c.scope=$1 AND c.target_id=$2
    ORDER BY entitled DESC, (s.state <> 'none') DESC, s.access_until DESC NULLS LAST, s.updated_at DESC
    LIMIT 1`, [scope,target]);
  let state = row?.state ?? 'none';
  if (!row?.entitled) {
    if (state === 'grace') state = 'past_due';
    if (state === 'active') state = 'pending';
    if (state === 'canceling') state = 'none';
  }
  return {hasCustomer:!!row, subscription:{state, accessUntil:row?.entitled ? new Date(row.access_until).toISOString() : null}};
}

export async function billingResponse(request, action, {env=process.env, getPool=configuredBillingPool, read=readSession, github=githubUser, createStripe=stripeClient} = {}) {
  try {
    const config = hubConfig(env);
    if (!config || !managedHubAvailable(config,env)) return failure();
    const session = await read(request,config,Date.now(),env);
    if (!session?.workos || !accountPattern.test(session.id || '')) return json({error:'Sign in to Zero.'},401);
    const user=await github(session.token);
    if (String(user?.id) !== session.id) return json({error:'Your GitHub account changed. Sign in again.'},401);
    if (action === 'status') {
      if (request.method !== 'GET') return json({error:'Method not allowed.'},405);
      if (!configured(env)) return json({available:false,csrfToken:null,hasCustomer:false});
      const pool = getPool(env); if (!pool) return failure();
      return json({available:true, csrfToken:session.csrf, ...await billingStatus(pool,scopeFor(env),session.id)});
    }
    if (request.method !== 'POST') return json({error:'Method not allowed.'},405);
    if (!sameOrigin(request,config) || !equalSecret(request.headers.get('x-hub-csrf'),session.csrf)) return json({error:'Reload and try again.'},403);
    if (!configured(env)) return failure();
    const pool = getPool(env); if (!pool) return failure();
    const stripe = await verifiedStripe(env,createStripe);
    const scope=scopeFor(env);
    if (action === 'checkout') {
      // Check the actual Stripe price before creating even a customer. No client
      // amount, currency, promotion code or arbitrary price reaches Checkout.
      const price = await stripe.prices.retrieve(env.ZERO_STRIPE_PRO_PRICE_ID);
      if (price.id !== env.ZERO_STRIPE_PRO_PRICE_ID || !price.active ||
          !annualProPrice(price,env.ZERO_STRIPE_SECRET_KEY.startsWith('sk_live_'))) return failure();
      const customer = await customerFor(pool,stripe,session.id,scope);
      const lock=`checkout:${scope}:${customer}`;
      // The attempt is committed before any create call. The same key and
      // frozen parameters survive lost responses and process restarts.
      const prepared=await transaction(pool,lock,async client=>{
        const {rows}=await client.query("SELECT *, created_at > now() - interval '23 hours' AS retryable FROM zero_entitlements.stripe_checkout_attempts WHERE scope=$1 AND target_id=$2",[scope,session.id]);
        let attempt=rows[0];
        if (attempt?.customer_id && attempt.customer_id !== customer) throw new Error('Customer mismatch');
        if (attempt?.session_id) {
          const prior=await stripe.checkout.sessions.retrieve(attempt.session_id);
          if (prior.customer !== customer || prior.mode !== 'subscription') throw new Error('Checkout mismatch');
          if (prior.status === 'open') {
            if (attempt.price_id !== price.id) throw new Error('Checkout price changed');
            return {url:prior.url};
          }
          if (prior.status === 'complete') {
            const subscription=typeof prior.subscription === 'string' ? prior.subscription : prior.subscription?.id;
            if (!stripeId(subscription,'sub')) return {active:true};
            const current=await stripe.subscriptions.retrieve(subscription);
            if (!['canceled','incomplete_expired'].includes(current.status)) return {active:true};
          } else if (prior.status !== 'expired') throw new Error('Unknown checkout status');
          const id=randomUUID();
          const updated=await client.query(`UPDATE zero_entitlements.stripe_checkout_attempts SET attempt_id=$3,price_id=$4,session_id=NULL,rejected_reason=NULL,created_at=now() WHERE scope=$1 AND target_id=$2 RETURNING *,true AS retryable`,[scope,session.id,id,env.ZERO_STRIPE_PRO_PRICE_ID]);
          return {attempt:updated.rows[0]};
        }
        if (attempt?.rejected_reason === 'missing_price' && !attempt.session_id && attempt.price_id !== env.ZERO_STRIPE_PRO_PRICE_ID) {
          const updated=await client.query(`UPDATE zero_entitlements.stripe_checkout_attempts SET attempt_id=$3,price_id=$4,session_id=NULL,rejected_reason=NULL,created_at=now() WHERE scope=$1 AND target_id=$2 RETURNING *,true AS retryable`,[scope,session.id,randomUUID(),env.ZERO_STRIPE_PRO_PRICE_ID]);
          return {attempt:updated.rows[0]};
        }
        if (attempt?.rejected_reason) return {rejected:true};
        if (attempt) {
          if (!attempt.retryable) throw new Error('Uncertain checkout requires recovery');
          return {attempt};
        }
        const id=randomUUID();
        const inserted=await client.query(`INSERT INTO zero_entitlements.stripe_checkout_attempts (scope,target_id,customer_id,attempt_id,price_id) VALUES ($1,$2,$3,$4,$5) RETURNING *,true AS retryable`,[scope,session.id,customer,id,env.ZERO_STRIPE_PRO_PRICE_ID]);
        return {attempt:inserted.rows[0]};
      });
      if (prepared.rejected) return failure();
      if (prepared.active) return json({error:'A Pro subscription already exists. Manage it in billing.'},409);
      let checkoutUrl=prepared.url;
      if (prepared.attempt) {
        const result=await transaction(pool,lock,async client=>{
          const {rows}=await client.query("SELECT *, created_at > now() - interval '23 hours' AS retryable FROM zero_entitlements.stripe_checkout_attempts WHERE scope=$1 AND target_id=$2",[scope,session.id]);
          const attempt=rows[0];
          if (!attempt || attempt.attempt_id !== prepared.attempt.attempt_id || attempt.customer_id !== customer) throw new Error('Checkout changed');
          if (attempt.price_id !== price.id) throw new Error('Checkout price changed');
          if (attempt.session_id) {
            const prior=await stripe.checkout.sessions.retrieve(attempt.session_id);
            if (prior.customer !== customer || prior.mode !== 'subscription') throw new Error('Checkout mismatch');
            return prior.status === 'open' ? {url:prior.url} : {active:true};
          }
          if (attempt.rejected_reason) return {rejected:true};
          if (!attempt.retryable) throw new Error('Uncertain checkout requires recovery');
          const subscriptions=await stripe.subscriptions.list({customer,status:'all',limit:100});
          if (subscriptions.has_more) throw new Error('Too many subscriptions');
          if (subscriptions.data.some(sub => ['active','trialing','past_due','unpaid','paused','incomplete'].includes(sub.status) && sub.items?.data?.some(item => allowedPrices(env).has(item.price?.id)))) return {active:true};
          let checkout;
          try {
            checkout=await stripe.checkout.sessions.create({mode:'subscription',currency:'usd',adaptive_pricing:{enabled:false},customer,metadata:{zero_purpose:'pro_subscription'},line_items:[{price:attempt.price_id,quantity:1}],success_url:`${config.origin}/zero-account?billing=return`,cancel_url:`${config.origin}/zero-account?billing=cancel`},{idempotencyKey:`zero-checkout-v1-${attempt.attempt_id}`});
          } catch (error) {
            // A signed-in Stripe SDK response for a missing line-item price
            // rejects creation. Network, other 4xx, and 5xx stay uncertain.
            if (!missingPrice(error)) throw error;
            await client.query("UPDATE zero_entitlements.stripe_checkout_attempts SET rejected_reason='missing_price' WHERE scope=$1 AND target_id=$2 AND attempt_id=$3 AND session_id IS NULL",[scope,session.id,attempt.attempt_id]);
            return {rejected:true};
          }
          if (!stripeId(checkout.id,env.ZERO_STRIPE_SECRET_KEY.startsWith('sk_live_')?'cs_live':'cs_test') || checkout.customer !== customer || checkout.mode !== 'subscription') throw new Error('Unexpected checkout');
          await client.query('UPDATE zero_entitlements.stripe_checkout_attempts SET session_id=$3 WHERE scope=$1 AND target_id=$2 AND attempt_id=$4',[scope,session.id,checkout.id,attempt.attempt_id]);
          return {url:checkout.url};
        });
        if (result.rejected) return failure();
        if (result.active) return json({error:'A Pro subscription already exists. Manage it in billing.'},409);
        checkoutUrl=result.url;
      }
      const url = safeUrl(checkoutUrl,'checkout.stripe.com'); if (!url) return failure();
      return json({url});
    }
    if (action === 'reconcile') {
      const {rows} = await pool.query('SELECT customer_id FROM zero_entitlements.stripe_customers WHERE scope=$1 AND target_id=$2',[scope,session.id]);
      if (!rows.length) return json({ok:true,hasCustomer:false,subscription:{state:'none',accessUntil:null}});
      const subscriptions=await stripe.subscriptions.list({customer:rows[0].customer_id,status:'all',limit:100});
      if (subscriptions.has_more) throw new Error('Too many subscriptions');
      for (const sub of subscriptions.data) {
        if (!stripeId(sub.id,'sub')) throw new Error('Invalid subscription');
        await syncSubscription(pool,stripe,env,sub.id,rows[0].customer_id);
      }
      return json({ok:true,...await billingStatus(pool,scope,session.id)});
    }
    if (action === 'portal') {
      const {rows} = await pool.query('SELECT customer_id FROM zero_entitlements.stripe_customers WHERE scope=$1 AND target_id=$2',[scope,session.id]);
      if (!rows.length) return json({error:'No billing account exists.'},404);
      const portal = await stripe.billingPortal.sessions.create({customer:rows[0].customer_id,return_url:`${config.origin}/zero-account`});
      const url = safeUrl(portal.url,'billing.stripe.com'); if (!url) return failure();
      return json({url});
    }
    return json({error:'Not found.'},404);
  } catch {return failure();}
}

async function rawBody(request) {
  if (Number(request.headers.get('content-length')) > 65536) throw new Error('Body too large');
  const reader = request.body?.getReader(); if (!reader) throw new Error('Missing body');
  let total=0, chunks=[];
  try {while (true) {const {done,value} = await reader.read(); if (done) break; total+=value.byteLength; if (total>65536) throw new Error('Body too large'); chunks.push(value);}} finally {reader.releaseLock();}
  return Buffer.concat(chunks.map(chunk=>Buffer.from(chunk)),total);
}
async function syncSubscription(pool,stripe,env,subscriptionId,expectedCustomer) {
  return transaction(pool,`subscription:${scopeFor(env)}:${subscriptionId}`,async client=>{
      const sub=await stripe.subscriptions.retrieve(subscriptionId,{expand:['latest_invoice']});
      const customer=typeof sub.customer === 'string' ? sub.customer : sub.customer?.id;
      const live = env.ZERO_STRIPE_SECRET_KEY.startsWith('sk_live_');
      if (!stripeId(customer,'cus') || (expectedCustomer && customer !== expectedCustomer) ||
          sub.id !== subscriptionId || sub.livemode !== live) throw new Error('Unexpected subscription');
      const mapping=await client.query('SELECT target_id FROM zero_entitlements.stripe_customers WHERE scope=$1 AND customer_id=$2',[scopeFor(env),customer]);
      if (!mapping.rows.length) return;
      const items=sub.items?.data;
      if (!Array.isArray(items) || sub.items.has_more) throw new Error('Unsupported subscription');
      const scope = scopeFor(env);
      const {rows:[previous]} = await client.query(`SELECT paid_until,price_id FROM zero_entitlements.stripe_subscriptions
        WHERE scope=$1 AND subscription_id=$2 AND customer_id=$3`, [scope,sub.id,customer]);
      const result = proSubscription(sub,allowedPrices(env),live,previous);
      await client.query(`INSERT INTO zero_entitlements.stripe_subscriptions
          (scope,subscription_id,customer_id,access_until,paid_until,price_id,state)
        VALUES ($1,$2,$3,$4,$5,$6,$7)
        ON CONFLICT (scope,subscription_id) DO UPDATE SET access_until=EXCLUDED.access_until,
          paid_until=EXCLUDED.paid_until, price_id=EXCLUDED.price_id, state=EXCLUDED.state, updated_at=now()
        WHERE zero_entitlements.stripe_subscriptions.customer_id=EXCLUDED.customer_id`,
        [scope,sub.id,customer,result.accessUntil,result.paidUntil,result.priceId,result.state]);
    });
}

// Take the lock before fetching current state: late, repeated, or concurrent
// notifications cannot overwrite a newer Stripe state with an older snapshot.
export async function webhookResponse(request, {env=process.env,getPool=configuredBillingPool,createStripe=stripeClient} = {}) {
  if (request.method !== 'POST') return json({error:'Method not allowed.'},405);
  if (!configured(env)) return failure();
  let event, stripe;
  try {stripe=createStripe(env); event=stripe.webhooks.constructEvent(await rawBody(request),request.headers.get('stripe-signature') || '',env.ZERO_STRIPE_WEBHOOK_SECRET);} catch {return json({error:'Invalid webhook.'},400);}
  if (event.livemode !== env.ZERO_STRIPE_SECRET_KEY.startsWith('sk_live_')) return json({error:'Invalid webhook.'},400);
  const subscriptionEvents=['customer.subscription.created','customer.subscription.updated','customer.subscription.deleted'];
  const invoiceEvents=['invoice.paid','invoice.payment_failed'];
  if (!subscriptionEvents.includes(event.type) && !invoiceEvents.includes(event.type)) return json({received:true});
  const object=event.data?.object;
  const ref = invoiceEvents.includes(event.type) ? (object?.parent?.subscription_details?.subscription ?? object?.subscription) : object?.id;
  const subscriptionId=typeof ref === 'string' ? ref : ref?.id;
  if (invoiceEvents.includes(event.type) && subscriptionId == null) return json({received:true});
  if (!stripeId(subscriptionId,'sub')) return json({error:'Invalid webhook.'},400);
  try {
    stripe=await verifiedStripe(env,createStripe);
    if (event.account && event.account !== env.ZERO_STRIPE_ACCOUNT_ID) return json({error:'Invalid webhook.'},400);
    const pool=getPool(env); if (!pool) return failure();
    await syncSubscription(pool,stripe,env,subscriptionId);
    return json({received:true});
  } catch {return failure();}
}
