import Stripe from 'stripe';
import {configuredEntitlementStore} from './zero-entitlements-store.mjs';
import {equalSecret, githubUser, hubConfig, json, managedHubAvailable, readSession, sameOrigin} from './hub-github-auth.mjs';

const accountPattern = /^[1-9][0-9]{0,19}$/;
const stripeId = (value, prefix) => typeof value === 'string' && new RegExp(`^${prefix}_[A-Za-z0-9]+$`).test(value);
const failure = () => json({error:'Billing is temporarily unavailable.'}, 503);
const allowedPrices = env => {
  const ids = (env.ZERO_STRIPE_PRO_PRICE_IDS || env.ZERO_STRIPE_PRO_PRICE_ID || '').split(',').map(x=>x.trim());
  if (ids.length > 32 || ids.some(x=>!/^price_[A-Za-z0-9]+$/.test(x)) || !ids.includes(env.ZERO_STRIPE_PRO_PRICE_ID)) return null;
  return new Set(ids);
};
const configured = env => env.ZERO_STRIPE_ENABLED === '1' && /^(sk_test_|sk_live_)[A-Za-z0-9]+$/.test(env.ZERO_STRIPE_SECRET_KEY || '') && /^whsec_[A-Za-z0-9]+$/.test(env.ZERO_STRIPE_WEBHOOK_SECRET || '') && /^price_[A-Za-z0-9]+$/.test(env.ZERO_STRIPE_PRO_PRICE_ID || '') && !!allowedPrices(env) && !!env.ZERO_ENTITLEMENTS_DATABASE_URL;
const stripeClient = env => new Stripe(env.ZERO_STRIPE_SECRET_KEY, {apiVersion:'2026-10-28.endive', timeout:8000, maxNetworkRetries:1});
function safeUrl(value, host) {
  try {const u = new URL(value); return u.protocol === 'https:' && u.hostname === host && !u.username && !u.password && !u.port ? u.href : null;} catch {return null;}
}
async function transaction(pool, key, fn) {
  const client = await pool.connect(); let begun = false, uncertain = false;
  try {
    await client.query('BEGIN'); begun = true;
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended('zero-billing:' || $1::text, 0))", [key]);
    const value = await fn(client);
    uncertain = true; await client.query('COMMIT'); begun = false; uncertain = false;
    return value;
  } catch (error) {
    if (begun && !uncertain) try {await client.query('ROLLBACK');} catch {uncertain = true;}
    throw error;
  } finally {client.release(uncertain);}
}
async function customerFor(pool, stripe, target) {
  return transaction(pool, `account:${target}`, async client => {
    const existing = await client.query('SELECT customer_id FROM zero_entitlements.stripe_customers WHERE target_id=$1', [target]);
    if (existing.rows.length) return existing.rows[0].customer_id;
    const customer = await stripe.customers.create({metadata:{zero_account_id:target}}, {idempotencyKey:`zero-customer-v1-${target}`});
    if (!stripeId(customer.id,'cus')) throw new Error('Unexpected customer');
    await client.query('INSERT INTO zero_entitlements.stripe_customers (target_id,customer_id) VALUES ($1,$2)', [target,customer.id]);
    return customer.id;
  });
}
export async function billingResponse(request, action, {env=process.env, getStore=configuredEntitlementStore, read=readSession, github=githubUser, createStripe=stripeClient} = {}) {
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
      const store = getStore(env); if (!store?.pool) return failure();
      const {rows} = await store.pool.query('SELECT 1 FROM zero_entitlements.stripe_customers WHERE target_id=$1',[session.id]);
      return json({available:true,csrfToken:session.csrf,hasCustomer:rows.length > 0});
    }
    if (request.method !== 'POST') return json({error:'Method not allowed.'},405);
    if (!sameOrigin(request,config) || !equalSecret(request.headers.get('x-hub-csrf'),session.csrf)) return json({error:'Reload and try again.'},403);
    if (!configured(env)) return failure();
    const store = getStore(env); if (!store?.pool) return failure();
    const stripe = createStripe(env);
    if (action === 'checkout') {
      const customer = await customerFor(store.pool,stripe,session.id);
      const result = await transaction(store.pool,`checkout:${customer}`,async () => {
        const subscriptions = await stripe.subscriptions.list({customer,status:'all',limit:100});
        if (subscriptions.has_more) throw new Error('Too many subscriptions');
        if (subscriptions.data.some(sub => ['active','trialing','past_due','unpaid','paused','incomplete'].includes(sub.status) && sub.items?.data?.some(item => allowedPrices(env).has(item.price?.id)))) return {active:true};
        const sessions = await stripe.checkout.sessions.list({customer,status:'open',limit:100});
        if (sessions.has_more) throw new Error('Too many sessions');
        const open = sessions.data.find(item => item.metadata?.zero_purpose === 'pro_subscription' && item.mode === 'subscription');
        if (open) return {url:open.url};
        const checkout = await stripe.checkout.sessions.create({mode:'subscription',customer,metadata:{zero_purpose:'pro_subscription'},line_items:[{price:env.ZERO_STRIPE_PRO_PRICE_ID,quantity:1}],success_url:`${config.origin}/zero-account?billing=return`,cancel_url:`${config.origin}/zero-account?billing=cancel`});
        return {url:checkout.url};
      });
      if (result.active) return json({error:'A Pro subscription already exists. Manage it in billing.'},409);
      const url = safeUrl(result.url,'checkout.stripe.com'); if (!url) return failure();
      return json({url});
    }
    if (action === 'reconcile') {
      const {rows} = await store.pool.query('SELECT customer_id FROM zero_entitlements.stripe_customers WHERE target_id=$1',[session.id]);
      if (!rows.length) return json({ok:true});
      const subscriptions=await stripe.subscriptions.list({customer:rows[0].customer_id,status:'all',limit:100});
      if (subscriptions.has_more) throw new Error('Too many subscriptions');
      for (const sub of subscriptions.data) {
        if (!stripeId(sub.id,'sub')) throw new Error('Invalid subscription');
        await syncSubscription(store.pool,stripe,env,sub.id);
      }
      return json({ok:true});
    }
    if (action === 'portal') {
      const {rows} = await store.pool.query('SELECT customer_id FROM zero_entitlements.stripe_customers WHERE target_id=$1',[session.id]);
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
async function syncSubscription(pool,stripe,env,subscriptionId) {
  return transaction(pool,`subscription:${subscriptionId}`,async client=>{
      const sub=await stripe.subscriptions.retrieve(subscriptionId,{expand:['latest_invoice']});
      const customer=typeof sub.customer === 'string' ? sub.customer : sub.customer?.id;
      if (!stripeId(customer,'cus')) throw new Error('Invalid customer');
      const mapping=await client.query('SELECT target_id FROM zero_entitlements.stripe_customers WHERE customer_id=$1',[customer]);
      if (!mapping.rows.length) return;
      const items=sub.items?.data;
      if (!Array.isArray(items) || sub.items.has_more) throw new Error('Unsupported subscription');
      const qualifying=items.filter(item=>allowedPrices(env).has(item.price?.id));
      const paid=sub.latest_invoice && typeof sub.latest_invoice === 'object' && sub.latest_invoice.status === 'paid';
      const end=qualifying.length === 1 && Number.isSafeInteger(qualifying[0].current_period_end) ? qualifying[0].current_period_end : null;
      const access=(sub.status === 'active' && paid && end) ? new Date(end*1000).toISOString() : null;
      await client.query(`INSERT INTO zero_entitlements.stripe_subscriptions (subscription_id,customer_id,access_until) VALUES ($1,$2,$3) ON CONFLICT (subscription_id) DO UPDATE SET access_until=EXCLUDED.access_until,updated_at=now() WHERE zero_entitlements.stripe_subscriptions.customer_id=EXCLUDED.customer_id`,[sub.id,customer,access]);
    });
}

// Take the lock before fetching current state: late, repeated, or concurrent
// notifications cannot overwrite a newer Stripe state with an older snapshot.
export async function webhookResponse(request, {env=process.env,getStore=configuredEntitlementStore,createStripe=stripeClient} = {}) {
  if (request.method !== 'POST') return json({error:'Method not allowed.'},405);
  if (!configured(env)) return failure();
  let event, stripe;
  try {stripe=createStripe(env); event=stripe.webhooks.constructEvent(await rawBody(request),request.headers.get('stripe-signature') || '',env.ZERO_STRIPE_WEBHOOK_SECRET);} catch {return json({error:'Invalid webhook.'},400);}
  if (event.livemode !== env.ZERO_STRIPE_SECRET_KEY.startsWith('sk_live_')) return json({error:'Invalid webhook.'},400);
  const subscriptionEvents=['customer.subscription.created','customer.subscription.updated','customer.subscription.deleted'];
  const invoiceEvents=['invoice.paid','invoice.payment_failed'];
  if (!subscriptionEvents.includes(event.type) && !invoiceEvents.includes(event.type)) return json({received:true});
  const object=event.data?.object;
  const ref = invoiceEvents.includes(event.type) ? object?.parent?.subscription_details?.subscription : object?.id;
  const subscriptionId=typeof ref === 'string' ? ref : ref?.id;
  if (!stripeId(subscriptionId,'sub')) return json({error:'Invalid webhook.'},400);
  try {
    const store=getStore(env); if (!store?.pool) return failure();
    await syncSubscription(store.pool,stripe,env,subscriptionId);
    return json({received:true});
  } catch {return failure();}
}
