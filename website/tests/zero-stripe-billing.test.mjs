import test from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import {webhookResponse} from '../lib/zero-stripe-billing.mjs';
import {createEntitlementStore} from '../lib/zero-entitlements-store.mjs';

const env={ZERO_STRIPE_ENABLED:'1',ZERO_STRIPE_SECRET_KEY:'sk_test_example',ZERO_STRIPE_WEBHOOK_SECRET:'whsec_example',ZERO_STRIPE_PRO_PRICE_ID:'price_pro',ZERO_ENTITLEMENTS_DATABASE_URL:'postgresql://unused'};
const event=(type='customer.subscription.updated')=>({id:'evt_123',livemode:false,type,data:{object:{id:'sub_123'}}});
function body(value,secret=env.ZERO_STRIPE_WEBHOOK_SECRET) {
  const payload=JSON.stringify(value); const signature=Stripe.webhooks.generateTestHeaderString({payload,secret});
  return new Request('https://zero.codepet.ca/api/billing/webhook',{method:'POST',headers:{'stripe-signature':signature},body:payload});
}
function fixture() {
  const state={mapping:true,paid:null,reads:0,sub:{id:'sub_123',customer:'cus_123',status:'active',latest_invoice:{status:'paid'},items:{has_more:false,data:[{price:{id:'price_pro'},current_period_end:2000000000}]}}};
  const client={async query(sql,params){
    if (sql.startsWith('SELECT target_id')) return {rows:state.mapping?[{target_id:'4050555'}]:[]};
    if (sql.startsWith('INSERT INTO zero_entitlements.stripe_subscriptions')) {state.paid=params[2];return {rows:[]};}
    return {rows:[]};
  },release(){}};
  const pool={connect:async()=>client,query:async()=>({rows:[]})};
  const stripe={webhooks:Stripe.webhooks,subscriptions:{async retrieve(){state.reads++;return structuredClone(state.sub);}}};
  return {state,options:{env,getStore:()=>({pool}),createStripe:()=>stripe}};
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
  let customer=null, checkoutCalls=0, open=[];const submissions=[];
  const query=async(sql,params)=>{
    if (sql.startsWith('SELECT customer_id')) return {rows:customer?[{customer_id:customer}]:[]};
    if (sql.startsWith('INSERT INTO zero_entitlements.stripe_customers')) {customer=params[1];submissions.push(params);}
    return {rows:[]};
  };
  const pool={query,connect:async()=>({query,release(){}})};
  const stripe={customers:{create:async({metadata})=>{assert.equal(metadata.zero_account_id,'4050555');return {id:'cus_123'};}},subscriptions:{list:async()=>({data:[],has_more:false})},checkout:{sessions:{list:async()=>({data:open,has_more:false}),create:async value=>{checkoutCalls++;open=[{...value,url:'https://checkout.stripe.com/c/pay/cs_123'}];return open[0];}}},billingPortal:{sessions:{create:async()=>({url:'https://billing.stripe.com/p/session'})}}};
  const options={env:authEnv,read:async()=>session,github:async()=>({id:4050555}),getStore:()=>({pool}),createStripe:()=>stripe};
  return {options,stripe,submissions,get checkoutCalls(){return checkoutCalls;}};
}
const post=(headers={})=>new Request(`${origin}/api/billing/checkout`,{method:'POST',headers:{origin,'x-hub-csrf':session.csrf,...headers}});
test('checkout enforces origin, CSRF and server-bound account, reuses an open session',async()=>{
  const f=billingFixture();
  assert.equal((await billingResponse(post({origin:'https://evil.example'}),'checkout',f.options)).status,403);
  assert.equal((await billingResponse(post({'x-hub-csrf':'x'.repeat(43)}),'checkout',f.options)).status,403);
  const first=await billingResponse(post(),'checkout',f.options);
  assert.equal(first.status,200);assert.equal((await first.json()).url,'https://checkout.stripe.com/c/pay/cs_123');
  assert.equal(f.submissions[0][0],'4050555');
  assert.equal((await billingResponse(post(),'checkout',f.options)).status,200);
  assert.equal(f.checkoutCalls,1);
});
test('existing subscription blocks checkout and portal stays bound to session customer',async()=>{
  const f=billingFixture();
  await billingResponse(post(),'checkout',f.options);
  f.stripe.subscriptions.list=async()=>({has_more:false,data:[{status:'active',items:{data:[{price:{id:'price_pro'}}]}}]});
  assert.equal((await billingResponse(post(),'checkout',f.options)).status,409);
  const portal=await billingResponse(post(),'portal',f.options);
  assert.equal((await portal.json()).url,'https://billing.stripe.com/p/session');
  f.stripe.billingPortal.sessions.create=async()=>({url:'https://evil.example/p/session'});
  assert.equal((await billingResponse(post(),'portal',f.options)).status,503);
});
test('signed-in account can request repair of its own missed event',async()=>{
  const f=billingFixture();await billingResponse(post(),'checkout',f.options);
  f.stripe.subscriptions.list=async({customer})=>{assert.equal(customer,'cus_123');return {has_more:false,data:[{id:'sub_123'}]};};
  f.stripe.subscriptions.retrieve=async()=>({id:'sub_123',customer:'cus_123',status:'active',latest_invoice:{status:'paid'},items:{has_more:false,data:[{price:{id:'price_pro'},current_period_end:2000000000}]}});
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
 assert.equal((await webhookResponse(body(event()),f.options)).status,200);assert.equal(f.state.paid,null);
 f.options.env={...env,ZERO_STRIPE_PRO_PRICE_IDS:'price_pro,price_old'};
 assert.equal((await webhookResponse(body(event()),f.options)).status,200);assert.ok(f.state.paid);
 f.options.env={...env,ZERO_STRIPE_PRO_PRICE_IDS:'price_old'};
 assert.equal((await webhookResponse(body(event()),f.options)).status,503);
});
