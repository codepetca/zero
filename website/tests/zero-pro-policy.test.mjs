import {invoiceLines} from './stripe-fixtures.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {proSubscription} from '../lib/zero-pro-policy.mjs';

const start=Date.parse('2027-03-12T12:00:00Z')/1000;
const end=start+365*86400;
const previous={paid_until:new Date(start*1000),price_id:'price_pro'};
const price={id:'price_pro',type:'recurring',currency:'usd',unit_amount:3600,livemode:false,
  billing_scheme:'per_unit',recurring:{interval:'year',interval_count:1,usage_type:'licensed'}};
const renewal={lines:invoiceLines(start,end),status:'open',billing_reason:'subscription_cycle',currency:'usd',attempted:true,amount_remaining:3600};
const item={price,quantity:1,current_period_start:start,current_period_end:end};
const sub={status:'past_due',collection_method:'charge_automatically',currency:'usd',latest_invoice:renewal,items:{data:[item]}};
const resolve=(patch={},prior=previous)=>proSubscription({...sub,...patch},new Set(['price_pro']),false,prior);
const paid={status:'active',latest_invoice:{...renewal,status:'paid',amount_paid:3600,amount_remaining:0}};

test('grace is exactly 168 hours from the confirmed renewal boundary, independent of retries and DST',()=>{
  const grace=resolve();
  assert.deepEqual(grace,{state:'grace',paidUntil:'2027-03-12T12:00:00.000Z',accessUntil:'2027-03-19T12:00:00.000Z',priceId:'price_pro'});
  assert.deepEqual(resolve({latest_invoice:{...renewal,attempt_count:4}}, {paid_until:grace.paidUntil,price_id:grace.priceId}),grace);
  assert.equal(resolve({cancel_at:start+10}).accessUntil,new Date((start+10)*1000).toISOString());
  for (const status of ['canceled','unpaid','incomplete','incomplete_expired','paused','trialing'])
    assert.equal(resolve({status}).accessUntil,null);
  assert.equal(resolve({pause_collection:{behavior:'void'}}).accessUntil,null);
});

test('grace requires an actual failed renewal and matching paid evidence',()=>{
  for (const prior of [null,{...previous,price_id:'price_other'},{...previous,paid_until:new Date((start-1)*1000)}])
    assert.equal(resolve({},prior).accessUntil,null);
  for (const patch of [{billing_reason:'subscription_create'},{status:'void'},{status:'uncollectible'},
    {status:'draft'},{amount_remaining:0},{attempted:false},{currency:'cad'}]) {
    const result=resolve({latest_invoice:{...renewal,...patch}});
    assert.ok(!result.accessUntil || Date.parse(result.accessUntil)<=start*1000);
  }
  const draft=resolve({status:'active',latest_invoice:{...renewal,status:'draft',attempted:false}});
  assert.equal(draft.paidUntil,previous.paid_until.toISOString());
  assert.equal(resolve({}, {paid_until:draft.paidUntil,price_id:draft.priceId}).state,'grace');
});

test('successful renewal restores paid access, cancellation caps it and invalid purchases never activate',()=>{
  assert.equal(resolve(paid).accessUntil,new Date(end*1000).toISOString());
  assert.equal(resolve({...paid,cancel_at_period_end:true}).state,'canceling');
  assert.equal(resolve({...paid,cancel_at:start+3600}).accessUntil,new Date((start+3600)*1000).toISOString());
  for (const patch of [{items:{data:[item,item]}},{items:{data:[{...item,quantity:2}]}},
    {items:{data:[{...item,price:{...price,unit_amount:1}}]}},{currency:'cad'},
    {latest_invoice:{...paid.latest_invoice,amount_paid:0}},{status:'incomplete'},{collection_method:'send_invoice'}])
    assert.equal(resolve({...paid,...patch},null).accessUntil,null);
});

test('prior invoice or a different price cannot unlock the new paid year',()=>{
  for (const lines of [invoiceLines(start-365*86400,start),invoiceLines(start,end,'price_other')]) {
    const result=resolve({...paid,latest_invoice:{...paid.latest_invoice,lines}});
    assert.equal(result.state,'pending');
    assert.equal(result.paidUntil,previous.paid_until.toISOString());
    assert.equal(result.accessUntil,result.paidUntil);
    assert.equal(resolve({latest_invoice:{...renewal,lines}}).accessUntil,result.paidUntil);
  }
});
