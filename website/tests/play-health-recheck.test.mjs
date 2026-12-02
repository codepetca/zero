import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlayHealthStore,configuredPlayHealthStore} from '../lib/play-health-store.mjs';
import {recheckPlayHealth,recheckPlayHealthResponse} from '../lib/play-health-recheck.mjs';

test('health writes validate inputs and use observation start for ordering',async()=>{
  const calls=[]; const store=createPlayHealthStore({query:async(...args)=>{calls.push(args);return {rows:[]};}});
  await store.recordObservation('1.listing.12.abc.10',{status:'reachable',startedAt:'2026-01-01T00:00:00Z',checkedAt:'2026-01-01T00:00:01Z'});
  assert.match(calls[0][0],/evidence_started_at < EXCLUDED.evidence_started_at/);
  await assert.rejects(store.recordObservation('bad ref',{status:'reachable',startedAt:0,checkedAt:1}));
  await assert.rejects(store.recordObservation('valid',{status:'reachable',startedAt:1,checkedAt:0}));
  assert.equal(configuredPlayHealthStore({}),null);
});

test('checker scans trusted sources, uses claims and marks unavailable probes unknown',async()=>{
  const seen=[]; const store={cursor:async()=>null,setCursor:async(...x)=>seen.push(['cursor',...x]),
    prune:async()=>{},enqueue:async x=>seen.push(['enqueue',...x]),claim:async()=>['ref1','ref2'],
    finish:async(...x)=>seen.push(['finish',...x]),removeClaimed:async(...x)=>seen.push(['remove',...x])};
  let count=0;
  const result=await recheckPlayHealth({env:{},store,play:async()=>++count===1?Response.json({siteStatus:'reachable'}):new Response(null,{status:503})});
  assert.deepEqual(result,{status:'ok',attempted:2});
  const done=seen.filter(x=>x[0]==='finish');
  assert.equal(done[0][3].status,'reachable');assert.equal(done[1][3].status,'unknown');
});

test('scheduler endpoint requires its secret and rejects input',async()=>{
  const env={ZERO_PLAY_HEALTH_ENABLED:'1',ZERO_PLAY_HEALTH_RECHECK_SECRET:'a'.repeat(32)};
  const request=(token,opts={})=>new Request('https://zero.invalid/api/hub/projects/recheck'+(opts.search||''),{method:'POST',headers:{authorization:'Bearer '+token},...(opts.body?{body:opts.body}: {})});
  assert.equal((await recheckPlayHealthResponse(request('wrong'),{env})).status,401);
  assert.equal((await recheckPlayHealthResponse(request(env.ZERO_PLAY_HEALTH_RECHECK_SECRET,{body:'x'}),{env})).status,400);
  const ok=await recheckPlayHealthResponse(request(env.ZERO_PLAY_HEALTH_RECHECK_SECRET),{env,recheck:async()=>({status:'ok',attempted:2,private:'never'})});
  assert.deepEqual(await ok.json(),{status:'ok',attempted:2});
});

test('checker admits only canonical Jam destinations and advances its scan',async()=>{
  const enqueued=[], cursors=[];
  const store={cursor:async()=>null,setCursor:async(...args)=>cursors.push(args),prune:async()=>{},enqueue:async refs=>enqueued.push(...refs),claim:async()=>[]};
  const entry={eventId:'jam-101',participantId:'33',revision:'a'.repeat(64),repository:{id:'202',ownerId:'33',fullName:'student/project'},demoUrl:'https://student.github.io/project/'};
  const result=await recheckPlayHealth({env:{ZERO_JAMS_ENABLED:'1'},store,jamFactory:async()=>({listPublicPlayEntries:async()=>[entry,{...entry,participantId:'34',demoUrl:'https://custom.example/'}]})});
  assert.equal(result.status,'ok');assert.equal(enqueued.length,1);assert.match(enqueued[0],/^1\.jam\.jam-101\./);
  assert.deepEqual(cursors,[['jam',null]]);
});

test('a missing selection is deferred rather than deleted and requeued immediately',async()=>{
  const completed=[];
  const store={prune:async()=>{},claim:async()=>['missing'],finish:async(...args)=>completed.push(args)};
  const result=await recheckPlayHealth({env:{},store,play:async()=>new Response(null,{status:404})});
  assert.equal(result.status,'ok');
  assert.equal(completed[0][2].status,'unknown');
  assert.deepEqual(completed[0][3],{defer:true});
});

 test('worker stores probe start instead of earlier admission time',async()=>{
  const saved=[]; const store={prune:async()=>{},claim:async()=>['ref'],finish:async(...args)=>saved.push(args)};
  const probeStart='2026-01-01T00:00:05.000Z';
  const result=await recheckPlayHealth({env:{},store,now:()=>Date.parse('2026-01-01T00:00:10Z'),
    observationFactory:()=>async()=>({siteStatus:'reachable',startedAt:new Date(probeStart)}),
    play:async(_request,{observationReader})=>{await observationReader('ref','jam',{},'url');return Response.json({siteStatus:'reachable'});}});
  assert.equal(result.status,'ok');assert.equal(saved[0][2].startedAt,probeStart);
});
