import assert from 'node:assert/strict';
import test from 'node:test';
import {reconcileJamProjectListings} from '../lib/jam-project-listings.mjs';
import {verifyJamListingPublication} from '../lib/hub-listings-verification.mjs';
import {recheckPlayHealth, recheckPlayHealthResponse} from '../lib/play-health-recheck.mjs';

const enabled = {NODE_ENV:'development', ZERO_JAMS_ENABLED:'1', ZERO_HUB_LISTINGS_ENABLED:'1',
  ZERO_JAMS_PROJECT_LISTINGS_ENABLED:'1', ZERO_PLAY_HEALTH_RECHECK_SECRET:'j'.repeat(32)};
const candidate = {
  eventId:'jam', entryRevision:'1', eligibleAt:'2026-01-05T00:00:00.000Z', submittedAt:'2026-01-03T00:00:00.000Z',
  repositoryId:'42', repositoryUrl:'https://github.com/student/maze', accountId:'7', title:'Maze', author:'student',
  pagesUrl:'https://student.github.io/maze/', commit:'a'.repeat(40), runId:'123', repositoryTitle:true,
};
const githubRun = {
  id:123, repository:{id:42}, head_sha:candidate.commit, head_branch:'main', path:'.github/workflows/zero-web.yml@main',
  event:'workflow_dispatch', status:'completed', conclusion:'success', created_at:'2026-01-01T12:00:00Z',
};
const sourceKey = row=>`${row.eventId}:${row.entryRevision}`;
const marker = `${candidate.commit}\n${candidate.runId}`;
function provider(row=candidate, {binding={}, run={}, live=marker}={}) {
  const calls=[];
  const signal=new AbortController().signal;
  return {calls, options:{signal, readPages:async (repository, pagesUrl, options)=>{
    calls.push('binding');
    assert.deepEqual(repository,{id:'42',ownerId:'7',url:row.repositoryUrl});
    assert.equal(pagesUrl,row.pagesUrl);
    assert.deepEqual(options,{signal});
    return {status:'verified',repositoryId:'42',ownerId:'7',pagesUrl,...binding};
  }, fetchImpl:async (url,options)=>{
    calls.push('run');
    assert.equal(url,'https://api.github.com/repos/student/maze/actions/runs/123');
    assert.equal(new Headers(options.headers).has('Authorization'),false);
    assert.equal(options.redirect,'error');
    assert.equal(options.cache,'no-store');
    assert.equal(options.signal,signal);
    return Response.json({...githubRun,...run});
  }, readPublic:async (url,options)=>{
    calls.push('marker');
    assert.equal(url,new URL('zero-source-sha.txt',row.pagesUrl).href);
    assert.deepEqual(options,{signal});
    return new Response(live);
  }}};
}

function reconciliation(initial, refresh=()=>initial, beforeLock=async()=>{}) {
  const reads=[], pending=[], writes=[];
  const store={
    pendingJamPublications:async (keys,limit)=>{pending.push({keys,limit});return keys.slice(0,limit);},
    promoteJamPublication:async (account,limit,publication,candidate,{signal,confirmCurrent})=>{
      await beforeLock(candidate,{signal});
      if (!await confirmCurrent(signal)) return {status:'changed'};
      signal.throwIfAborted();
      writes.push({account,limit,publication,candidate});
      return {status:'listed'};
    },
    deferJamPublication:async candidate=>writes.push({candidate}),
  };
  const options={env:{...enabled}, listingsFactory:()=>store, jamFactory:async ()=>({listDeletedGameJams:async()=>[],listProjectPublications:async ({signal})=>{
    assert.equal(signal.aborted,false);
    reads.push(signal);
    return reads.length===1 ? initial : refresh();
  }}), readPages:async()=>assert.fail('expected injected verifier'),
  verify:async row=>({repositoryId:row.repositoryId}), listingLimit:async()=>1};
  return {options,reads,pending,writes};
}

test('verifies the saved public Pages binding, exact run and uncredentialed marker in order',async()=>{
  for (const pagesUrl of [candidate.pagesUrl,'https://maze.example.org/']) {
    const row={...candidate,pagesUrl,title:'🎮'.repeat(110)};
    const f=provider(row);
    const publication=await verifyJamListingPublication(row,f.options);
    assert.deepEqual(f.calls,['binding','run','marker']);
    assert.deepEqual(publication,{
      repositoryId:'42', repositoryUrl:row.repositoryUrl, runId:'123', commit:row.commit, pagesUrl,
      author:'student', title:'🎮'.repeat(100), repositoryTitle:true, runCreatedAt:new Date(githubRun.created_at),
    });
  }
});

test('rejects a changed binding or unsafe destination before contacting the run or Pages',async()=>{
  for (const binding of [{status:'unverified'},{repositoryId:'43'},{ownerId:'8'},{pagesUrl:'https://different.example.org/'}]) {
    const f=provider(candidate,{binding});
    assert.equal(await verifyJamListingPublication(candidate,f.options),null);
    assert.deepEqual(f.calls,['binding']);
  }
  for (const pagesUrl of ['https://127.0.0.1/','https://foo.example.org:8080/','https://foo.example.org/?test=1']) {
    const row={...candidate,pagesUrl}, f=provider(row);
    assert.equal(await verifyJamListingPublication(row,f.options),null);
    assert.deepEqual(f.calls,[]);
  }
});

test('requires successful exact main workflow evidence and an exact live marker',async()=>{
  for (const run of [{id:124},{repository:{id:43}},{head_sha:'b'.repeat(40)},{head_branch:'dev'},
    {path:'.github/workflows/other.yml'},{event:'push'},{status:'in_progress'},{conclusion:'failure'},{created_at:'invalid'}]) {
    const f=provider(candidate,{run});
    assert.equal(await verifyJamListingPublication(candidate,f.options),null);
    assert.deepEqual(f.calls,['binding','run']);
  }
  const f=provider(candidate,{live:`${candidate.commit}\n124`});
  assert.equal(await verifyJamListingPublication(candidate,f.options),null);
  assert.deepEqual(f.calls,['binding','run','marker']);
});

test('checks at most twelve candidates in newest-first batches of four',async()=>{
  const rows=Array.from({length:15},(_,i)=>({...candidate,entryRevision:String(i).padStart(2,'0'),
    eligibleAt:i===0?'2026-01-06T00:00:00.000Z':candidate.eligibleAt}));
  const expected=['jam:00',...rows.slice(1).reverse().map(sourceKey)];
  const f=reconciliation(rows);
  let active=0, high=0;
  f.options.verify=async row=>{
    high=Math.max(high,++active);
    await new Promise(resolve=>setImmediate(resolve));
    active--;
    return {repositoryId:row.repositoryId};
  };
  assert.deepEqual(await reconcileJamProjectListings(f.options),{status:'ok'});
  assert.deepEqual(f.pending,[{keys:expected,limit:12}]);
  assert.equal(high,4);
  assert.equal(f.reads.length,13);
  assert.deepEqual(f.writes.map(write=>write.candidate.sourceKey),expected.slice(0,12));
  assert.deepEqual(f.writes.map(({account,limit})=>[account,limit]),Array.from({length:12},()=>['7',1]));
});

test('confirms each locked placement with fresh authority and discards changed or deleted entries',async()=>{
  const rows=[candidate,{...candidate, entryRevision:'2'},{...candidate, entryRevision:'3'},{...candidate, entryRevision:'4'}];
  const f=reconciliation(rows,()=>[rows[0],rows[1],{...rows[2],title:'Edited'}]);
  f.options.verify=async row=>{
    if (row.entryRevision==='2') rows[1].accountId='8';
    return {repositoryId:row.repositoryId};
  };
  assert.deepEqual(await reconcileJamProjectListings(f.options),{status:'ok'});
  assert.deepEqual(f.writes.map(write=>write.candidate.sourceKey),[sourceKey(candidate)]);
});

test('durably defers temporary proof, deadline, and entitlement failures',async()=>{
  const rows=['no-proof','timeout','entitlement','verified'].map(entryRevision=>({...candidate,entryRevision,accountId:entryRevision==='entitlement'?'8':'7'}));
  const f=reconciliation(rows);
  f.options.itemBudgetMs=20;
  let timedOut;
  f.options.verify=async (row,{signal})=>{
    if (row.entryRevision==='no-proof') return null;
    if (row.entryRevision==='timeout') {
      timedOut=signal;
      return new Promise(()=>{});
    }
    return {repositoryId:row.repositoryId};
  };
  f.options.listingLimit=async account=>{
    if (account==='8') throw new Error('authority unavailable');
    return 10;
  };
  assert.deepEqual(await reconcileJamProjectListings(f.options),{status:'ok'});
  assert.equal(timedOut.aborted,true);
  assert.deepEqual(f.writes.filter(write=>!write.publication).map(write=>write.candidate.entryRevision),['timeout','no-proof','entitlement']);
  assert.equal(f.writes.find(write=>write.publication).limit,10);
});

test('uses the protected recheck endpoint for promotion with health storage disabled',async()=>{
  const f=reconciliation([candidate]);
  const endpoint='https://zero.invalid/api/hub/projects/recheck';
  const send=(secret,env=enabled,options={})=>recheckPlayHealthResponse(new Request(endpoint,{
    method:'POST',headers:{Authorization:`Bearer ${secret}`},...options,
  }),{env,recheck:args=>recheckPlayHealth({...args,
    reconcileJam:({signal})=>reconcileJamProjectListings({...f.options,signal}),
  })});
  assert.equal((await send('wrong')).status,401);
  assert.equal((await send(enabled.ZERO_PLAY_HEALTH_RECHECK_SECRET,enabled,{body:'entries'})).status,400);
  assert.equal((await send(enabled.ZERO_PLAY_HEALTH_RECHECK_SECRET,{...enabled,ZERO_JAMS_PROJECT_LISTINGS_ENABLED:'0'})).status,503);
  assert.equal(f.reads.length,0);
  const response=await send(enabled.ZERO_PLAY_HEALTH_RECHECK_SECRET);
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{status:'ok',attempted:0});
  assert.equal(f.writes.length,1);
});

test('health finishes its claimed check while promotion waits on registry refresh',async()=>{
  const f=reconciliation([candidate],()=>refresh);
  let releaseRefresh;
  const refresh=new Promise(resolve=>{releaseRefresh=resolve;});
  let finishHealth;
  const healthFinished=new Promise(resolve=>{finishHealth=resolve;});
  const health={cursor:async()=>null,enqueue:async()=>{},setCursor:async()=>{},prune:async()=>{},
    claim:async()=>['one'],finish:async()=>finishHealth()};
  const run=recheckPlayHealth({env:enabled,store:health,listingsFactory:()=>({listHealthCandidates:async()=>[]}),
    jamFactory:async()=>({listPublicPlayEntries:async()=>[]}),
    play:async()=>Response.json({siteStatus:'reachable'}),
    reconcileJam:({signal})=>reconcileJamProjectListings({...f.options,signal}),
  });
  await healthFinished;
  assert.equal(f.writes.length,0);
  releaseRefresh([candidate]);
  assert.deepEqual(await run,{status:'ok',attempted:1});
  assert.equal(f.writes.length,1);
});


test('a source change while waiting for the placement lock writes no listing or receipt',async()=>{
  const published={...candidate};
  const f=reconciliation([candidate],()=>[published],async (_candidate,{signal})=>{
    assert.equal(signal.aborted,false);
    assert.equal(f.reads.length,1);
    await new Promise(resolve=>setImmediate(resolve));
    published.accountId='8';
  });
  assert.deepEqual(await reconcileJamProjectListings(f.options),{status:'ok'});
  assert.equal(f.reads.length,2);
  assert.deepEqual(f.writes,[]);
});

test('places the earlier batch before slower later candidates can start',async()=>{
  const rows=Array.from({length:6},(_,i)=>({...candidate,entryRevision:String(i)}));
  const f=reconciliation(rows);
  f.options.itemBudgetMs=50;
  const observedWrites=[];
  f.options.verify=async row=>{
    if (+row.entryRevision<2) {
      observedWrites.push(f.writes.map(item=>item.candidate.entryRevision));
      return new Promise(()=>{});
    }
    return {repositoryId:row.repositoryId};
  };
  assert.deepEqual(await reconcileJamProjectListings(f.options),{status:'ok'});
  assert.deepEqual(observedWrites,Array.from({length:2},()=>['5','4','3','2']));
  assert.deepEqual(f.writes.filter(write=>!write.publication).map(write=>write.candidate.entryRevision),['1','0']);
});

test('an invalid health database URL leaves the scheduled Jam promotion running independently',async()=>{
  const f=reconciliation([candidate]);
  const env={...enabled,ZERO_PLAY_HEALTH_ENABLED:'1',ZERO_PLAY_HEALTH_DATABASE_URL:'invalid'};
  const request=new Request('https://zero.invalid/api/hub/projects/recheck',{
    method:'POST',headers:{Authorization:`Bearer ${env.ZERO_PLAY_HEALTH_RECHECK_SECRET}`},
  });
  const response=await recheckPlayHealthResponse(request,{env,recheck:args=>recheckPlayHealth({...args,
    reconcileJam:({signal})=>reconcileJamProjectListings({...f.options,signal}),
  })});
  assert.equal(response.status,503);
  assert.equal(f.writes.length,1);
  assert.equal(f.writes[0].candidate.sourceKey,sourceKey(candidate));
  assert.deepEqual(await response.json(),{status:'unavailable',attempted:0});
});

test('a request abort cancels an in-flight placement confirmation before any write',async()=>{
  const caller=new AbortController();
  let startConfirmation;
  const confirming=new Promise(resolve=>{startConfirmation=resolve;});
  const f=reconciliation([candidate],()=>{
    startConfirmation();
    return new Promise(()=>{});
  });
  f.options.signal=caller.signal;
  const run=reconcileJamProjectListings(f.options);
  await confirming;
  caller.abort();
  assert.deepEqual(await run,{status:'unavailable'});
  assert.equal(f.reads[1].aborted,true);
  assert.deepEqual(f.writes,[]);
});
