import assert from 'node:assert/strict';
import test from 'node:test';
import {createPlayObservationReader,hubPlayResponse} from '../lib/hub-play.mjs';
import {hubPlayNavigationResponse} from '../lib/hub-play-navigation.mjs';
import {projectPlayRef} from '../lib/hub-play-reference.mjs';
import {parseProjectPlayRef} from '../lib/hub-play-selector.mjs';
import app from '../../extension/src/github-app/config.json' with {type:'json'};

const sha = 'a'.repeat(40);
const repositoryUrl = 'https://github.com/student/sample';
const canonical = 'https://student.github.io/sample/';
const project = {id:'student-game',title:'Student game',description:'Jump.',author:'student',
  repositoryId:'11',repositoryUrl,sourceCommit:sha,web:{provider:'github-pages',url:canonical,commit:sha,runId:42}};
const entry = {accountId:'7',repositoryId:'11',repositoryUrl,pagesUrl:canonical,commit:sha,runId:'42',order:'3'};
const shared = {kind:'game',status:'available',id:'game-r11-sample',slug:'sample',version:'1.0.0',title:'Sample',
  description:'Jump.',license:'MIT',contributor:{login:'student'},source:{folder:'.',commit:sha},
  repository:{id:'11',ownerId:'7',url:repositoryUrl},web:project.web};
const observed = {siteStatus:'reachable'};
const bound = {repositoryId:'11',ownerId:'7',owner:'student',repo:'sample',repositoryUrl};
const env = {NODE_ENV:'development',ZERO_JAMS_ENABLED:'1',ZERO_HUB_LISTINGS_ENABLED:'1',ZERO_HUB_GITHUB_CLIENT_ID:app.clientId,
  ZERO_HUB_GITHUB_CLIENT_SECRET:'fixture-only-secret-value',ZERO_HUB_GITHUB_SESSION_SECRET:'11'.repeat(32)};
const visible = (held=false) => ({revision:sha,observedAt:Date.now(),isHeld:()=>held});
const options = () => ({env,projectRecords:[project],visibilityReader:async()=>visible(),destinationReader:async()=>bound,
  catalogReader:async()=>({releases:[shared]}),observationReader:async()=>observed,
  listingDestinationReader:async()=>true,getStore:()=>({listedForPlay:async()=>[entry],stillListed:async items=>items})});
const projectRef = projectPlayRef('maintained',{...project,ownerId:'7'});
const listingRef = projectPlayRef('listing',entry);
async function check(ref,overrides={}) {
  const request = new Request('https://zero.example/api/hub/projects/play?'+new URLSearchParams({ref}));
  const response = await hubPlayResponse(request,{...options(),...overrides});
  assert.equal(response.headers.get('cache-control'),'no-store');
  return {status:response.status,body:await response.json()};
}

test('only the selected maintained publication is verified, including its live owner', async()=>{
  let probes=0, bindings=0;
  const found=await check(projectRef,{
    catalogReader:async()=>assert.fail('unrelated catalog read'), getStore:()=>assert.fail('unrelated listing read'),
    destinationReader:async()=>{bindings++;return bound;},
    observationReader:async(ref,lane,record,url)=>{
      probes++; assert.equal(ref,projectRef); assert.equal(lane,'maintained');
      assert.equal(record.ownerId,'7'); assert.equal(url,canonical); return observed;
    }
  });
  assert.equal(found.status,200);
  assert.equal(found.body.url,canonical);
  assert.equal(found.body.siteStatus,'reachable');
  assert.equal(found.body.projectId,project.id);
  assert.equal(bindings,2); assert.equal(probes,1);
  for (const changed of [{ownerId:'12'},{repositoryId:'12'}]) {
    const result=await check(projectRef,{destinationReader:async()=>({...bound,...changed}),
      observationReader:async()=>assert.fail('publication changed')});
    assert.equal(result.status,404); assert.equal(result.body.url,undefined);
  }
});

test('held, replaced and removed publications cannot launch after a slow check',async()=>{
  let held=false;
  let result=await check(projectRef,{visibilityReader:async()=>visible(held),
    observationReader:async()=>{held=true;return observed;}});
  assert.equal(result.status,404);
  let checks=0;
  result=await check(listingRef,{listingDestinationReader:async()=>++checks===1});
  assert.equal(result.status,404);
  result=await check(listingRef,{getStore:()=>({listedForPlay:async()=>[entry],stillListed:async()=>[]})});
  assert.equal(result.status,404);
  let reads=0;
  const ref=projectPlayRef('release',shared);
  result=await check(ref,{catalogReader:async()=>({releases:[++reads===1?shared:{...shared,version:'2.0.0'}]})});
  assert.equal(result.status,404); assert.equal(reads,2);
});

test('listing launch requires its exact canonical marker, current membership and fresh authority',async()=>{
  let probes=0;
  const found=await check(listingRef,{observationReader:async(ref,lane,record,url)=>{
    probes++; assert.equal(ref,listingRef); assert.equal(lane,'listing'); assert.equal(record.commit,sha);
    assert.equal(record.runId,'42'); assert.equal(url,canonical); return observed;
  }});
  assert.equal(found.body.url,canonical); assert.equal(probes,1);
  assert.equal(found.body.thumbnail,`/api/hub/listings/thumbnail/11/${sha}`);
  assert.equal(found.body.projectId,undefined);
  const missingMarker = await check(listingRef,{observationReader:async()=>({siteStatus:'unknown'})});
  assert.equal(missingMarker.status,200); assert.equal(missingMarker.body.url,null);
  assert.equal(missingMarker.body.thumbnail,undefined);
  const republished = await check(listingRef,{getStore:()=>({listedForPlay:async()=>[{...entry,runId:'43'}]}),
    observationReader:async()=>assert.fail('stale run')});
  assert.equal(republished.status,404);
  for (const overrides of [{visibilityReader:async()=>visible(true)}, {env:{NODE_ENV:'test',ZERO_HUB_LISTINGS_ENABLED:'1'}}]) {
    const unavailable=await check(listingRef,{...overrides,getStore:()=>assert.fail('not eligible')});
    assert.equal(unavailable.status,404);
  }
  assert.equal(projectPlayRef('listing',{...entry,pagesUrl:'https://apps.example/'}),undefined);
});

test('only an exact promoted listing can launch while its repository remains held',async()=>{
  const marked={...entry,jamReleaseKey:`jam-fixture:${'b'.repeat(64)}`};
  const decision={...visible(true),isProjectListingHeld:value=>value.jamReleaseKey!==marked.jamReleaseKey||
    value.accountId!==marked.accountId||value.commit!==marked.commit||value.runId!==marked.runId};
  const opts={visibilityReader:async()=>decision,getStore:()=>({listedForPlay:async()=>[marked],stillListed:async rows=>rows})};
  assert.equal((await check(listingRef,opts)).status,200);
  const changed={...marked,jamReleaseKey:undefined};
  assert.equal((await check(listingRef,{...opts,getStore:()=>({listedForPlay:async()=>[changed]})})).status,404);
});

test('a listing cannot launch when a Jam hold appears during its final membership read',async()=>{
  for(const healthStore of [null,{recordObservation:async()=>{}}]) {
    let held=false,reads=0;
    const result=await check(listingRef,{healthStore,visibilityReader:async()=>visible(held),
      getStore:()=>({listedForPlay:async()=>[entry],stillListed:async items=>{
        if(++reads===(healthStore?2:1)) held=true;
        return items;
      }})});
    assert.equal(result.status,404);
    assert.equal(result.body.url,undefined);

    const order=[];
    const ready=await check(listingRef,{healthStore,visibilityReader:async()=>{
      order.push('visibility');return visible();
    },getStore:()=>({listedForPlay:async()=>[entry],stillListed:async items=>{
      order.push('membership');return items;
    }})});
    assert.equal(ready.body.url,canonical);
    assert.ok(order.lastIndexOf('visibility')>order.lastIndexOf('membership'));
  }
});
test('an independently reviewed external browser destination is never a server probe',async()=>{
  const editorial={...project,web:{...project.web,url:'https://apps.example/game/'}};
  const found=await check(projectPlayRef('maintained',{...editorial,ownerId:'7'}),{projectRecords:[editorial],
    observationReader:async()=>assert.fail('external URL probe')});
  assert.equal(found.status,200); assert.equal(found.body.url,editorial.web.url);
  assert.equal(found.body.siteStatus,'not-checked');
});

test('availability observations coalesce for one exact run and never cache a failed marker',async()=>{
  let calls=0, end, time=0;
  const observe=createPlayObservationReader({now:()=>time,listingPlayReader:async()=>{
    calls++; return new Promise(resolve=>{end=resolve;});
  }});
  const a=observe(listingRef,'listing',entry,canonical);
  const b=observe(listingRef,'listing',entry,canonical);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls,1); end(canonical);
  assert.equal((await a).siteStatus,'reachable'); assert.equal((await b).siteStatus,'reachable');
  assert.equal((await observe(listingRef,'listing',entry,canonical)).siteStatus,'reachable');
  assert.equal(calls,1); time=30_001;
  const next=observe(listingRef,'listing',entry,canonical);
  await new Promise(resolve=>setImmediate(resolve));
  end(undefined); assert.equal((await next).siteStatus,'unknown');
  const retry=observe(listingRef,'listing',entry,canonical);
  await new Promise(resolve=>setImmediate(resolve)); end(canonical);
  assert.equal((await retry).siteStatus,'reachable'); assert.equal(calls,3);
});

test('invalid input, deadline and clock rollback never disclose a launch destination',async()=>{
  assert.equal(parseProjectPlayRef(projectRef+'\n'),null);
  assert.equal((await check('https://apps.example')).status,400);
  const invalid=await hubPlayResponse(new Request('https://zero.example/play?ref='+projectRef+'&url=https://example.com'),options());
  assert.equal(invalid.status,400); assert.equal(invalid.headers.get('location'),null);
  const late=await check(projectRef,{responseBudgetMs:10,observationReader:()=>new Promise(()=>{})});
  assert.equal(late.status,503); assert.equal(late.body.url,undefined);
  let clock=100;
  const rollback=await check(listingRef,{decisionNow:()=>clock,
    visibilityReader:async()=>({revision:sha,observedAt:100,isHeld:()=>false}),
    observationReader:async()=>{clock=99;return observed;}});
  assert.equal(rollback.status,503); assert.equal(rollback.body.url,undefined);
});

test('authority outages are distinct from optional health and provider failures', async()=>{
  const outage=await check(projectRef,{visibilityReader:async()=>{throw new Error('registry unavailable');}});
  assert.equal(outage.status,503); assert.equal(outage.body.code,'visibility-unavailable');
  const pending=await check(projectRef,{responseBudgetMs:10,visibilityReader:()=>new Promise(()=>{})});
  assert.equal(pending.status,503); assert.equal(pending.body.code,'visibility-unavailable');
  let count=0;
  const drift=await check(projectRef,{visibilityReader:async()=>++count===1?visible():null});
  assert.equal(drift.status,503); assert.equal(drift.body.code,'visibility-unavailable');
  const provider=await check(projectRef,{destinationReader:async()=>{throw new Error('temporary GitHub failure');}});
  assert.equal(provider.status,503); assert.equal(provider.body.code,undefined);
});

test('background verification leaves shared capacity for a foreground launch',async()=>{
  let unblock;
  const gate=new Promise(resolve=>{unblock=resolve;});
  const background=()=>hubPlayResponse(new Request('https://zero.example/api/hub/projects/play?ref='+projectRef,
    {headers:{'X-ZeroHub-Background':'1'}}),{...options(),observationReader:()=>gate});
  const a=background(), b=background();
  try {
    const busy=await background();
    assert.equal(busy.status,503);
    assert.equal((await busy.json()).code,undefined);
    const foreground=await check(projectRef);
    assert.equal(foreground.status,200); assert.equal(foreground.body.url,canonical);
  } finally { unblock(observed); }
  assert.equal((await a).status,200); assert.equal((await b).status,200);
});

test('canonical browser availability uses only a direct credential-free HEAD and does not follow redirects',async t=>{
  const replies=[200,301,503,429,404,410];
  const called=[];
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    called.push({url,options});
    return new Response(null,{status:replies.shift()});
  });
  for (const expected of ['reachable','unknown','unknown','unknown','unreachable','unreachable']) {
    const result=await check(projectRef,{observationReader:createPlayObservationReader()});
    assert.equal(result.status,200);
    assert.equal(result.body.siteStatus,expected);
    assert.equal(result.body.url,expected==='reachable'?canonical:null);
  }
  for (const {url,options} of called) {
    assert.equal(url,canonical);
    assert.equal(options.method,'HEAD');
    assert.equal(options.redirect,'manual');
    assert.equal(options.credentials,'omit');
  }
});

test('Jam launch checks the current entry and Pages binding before and after observation', async()=>{
  const row={eventId:'jam-1',participantId:'7',revision:'b'.repeat(64),repository:{id:'11',ownerId:'7',fullName:'student/sample'},demoUrl:canonical};
  const ref=projectPlayRef('jam',row);
  assert.deepEqual(parseProjectPlayRef(ref),{lane:'jam',id:'jam-1',participantId:'7'});
  let reads=0, writes=[];
  const overrides={jamServiceReader:async()=>({readPublicPlayEntry:async()=>{reads++;return row;}}),
    jamPagesReader:async()=>({status:'verified',pagesUrl:canonical,repositoryId:'11',ownerId:'7'}),
    healthStore:{recordObservation:async(ref,value)=>writes.push({ref,...value})}};
  const success=await check(ref,overrides);
  assert.equal(success.body.url,canonical); assert.ok(reads>=2); assert.equal(writes[0].status,'reachable');
  const broken=await check(ref,{...overrides,observationReader:async()=>({siteStatus:'unreachable'})});
  assert.equal(broken.body.url,null); assert.equal(writes.at(-1).status,'unreachable');
  const beforeBackground=writes.length;
  const background=await hubPlayResponse(new Request('https://zero.example/play?'+new URLSearchParams({ref}),{headers:{'X-ZeroHub-Background':'1'}}),{...options(),...overrides});
  assert.equal(background.status,200); assert.equal(writes.length,beforeBackground);
  const unavailable=await check(ref,{...overrides,jamPagesReader:async()=>({status:'unverified',reason:'rate-limited'})});
  assert.equal(unavailable.status,200); assert.equal(unavailable.body.url,null);
  assert.equal(unavailable.body.siteStatus,'unknown'); assert.equal(writes.at(-1).status,'unknown');
  const missingPage=await check(ref,{...overrides,jamPagesReader:async()=>({status:'unverified',reason:'not-found'}),
    observationReader:async()=>({siteStatus:'unreachable'})});
  assert.equal(missingPage.body.url,null); assert.equal(missingPage.body.siteStatus,'unreachable');
  assert.equal(writes.at(-1).status,'unreachable');
  let calls=0;
  const replaced=await check(ref,{...overrides,jamServiceReader:async()=>({readPublicPlayEntry:async()=>++calls===1?row:{...row,revision:'c'.repeat(64)}})});
  assert.equal(replaced.status,404);
});

test('Jam historical source and demo links use the guarded resolver without site probes',async()=>{
  const row={eventId:'jam-1',participantId:'7',revision:'b'.repeat(64),repository:{id:'11',ownerId:'7',fullName:'student/sample',commit:sha},demoUrl:'https://demo.example/game'};
  const ref=projectPlayRef('jam',row);
  const setup={...options(),jamServiceReader:async()=>({readPublicPlayEntry:async()=>row}),
    jamPagesReader:async()=>assert.fail('archive has no Pages probe'),observationReader:async()=>assert.fail('archive has no site probe')};
  for (const [action,url] of [['source',`${repositoryUrl}/tree/${sha}`],['demo',row.demoUrl]]) {
    const response=await hubPlayResponse(new Request('https://zero.example/play?'+new URLSearchParams({ref,action})),setup);
    assert.equal(response.status,200); assert.equal((await response.json()).url,url);
  }
  assert.equal((await check(ref,setup)).status,404);
});

test('a broken listed page records definitive health without opening or relaxing marker authority',async()=>{
  const writes=[];
  const observationReader=createPlayObservationReader({listingObservationReader:async()=>({siteStatus:'unreachable'})});
  const result=await check(listingRef,{observationReader,healthStore:{recordObservation:async(ref,value)=>writes.push({ref,...value})}});
  assert.equal(result.status,200); assert.equal(result.body.url,null);
  assert.equal(writes.length,1); assert.equal(writes[0].ref,listingRef); assert.equal(writes[0].status,'unreachable');
});

test('Jam membership is checked after the last slow repository binding with and without health writes',async()=>{
  const row={eventId:'jam-1',participantId:'7',revision:'b'.repeat(64),repository:{id:'11',ownerId:'7',fullName:'student/sample'},demoUrl:canonical};
  const ref=projectPlayRef('jam',row);
  for (const [health,replacement] of [[false,null],[true,{...row,revision:'c'.repeat(64)}]]) {
    let bindings=0, current=row;
    const result=await check(ref,{
      destinationReader:async()=>{if (++bindings===(health?3:2)) current=replacement; return bound;},
      jamServiceReader:async()=>({readPublicPlayEntry:async()=>current}),
      jamPagesReader:async()=>({status:'verified',pagesUrl:canonical,repositoryId:'11',ownerId:'7'}),
      healthStore:health?{recordObservation:async()=>{}}:null
    });
    assert.equal(result.status,404);
  }
});

test('every Jam action requires both admission switches throughout the request',async()=>{
  const row={eventId:'jam-1',participantId:'7',revision:'b'.repeat(64),repository:{id:'11',ownerId:'7',fullName:'student/sample',commit:sha},demoUrl:'https://demo.example/game'};
  const ref=projectPlayRef('jam',row);
  const setup={jamServiceReader:async()=>({readPublicPlayEntry:async()=>row})};
  for (const disabled of [{...env,ZERO_JAMS_ENABLED:'0'},{...env,NODE_ENV:'test'}]) {
    for (const action of [undefined,'source','demo']) {
      const params=new URLSearchParams({ref}); if(action)params.set('action',action);
      const response=await hubPlayResponse(new Request('https://zero.example/play?'+params),{...options(),...setup,env:disabled});
      assert.equal(response.status,404);
    }
  }
  const changing={...env};
  const result=await hubPlayResponse(new Request('https://zero.example/play?'+new URLSearchParams({ref,action:'source'})),
    {...options(),...setup,env:changing,destinationReader:async()=>{changing.ZERO_JAMS_ENABLED='0';return bound;}});
  assert.equal(result.status,404);
});

test('coalesced checks retain the actual probe start for every waiter and stored observation',async()=>{
  let finish, wall=1000;
  const observe=createPlayObservationReader({wallNow:()=>wall,pageReader:()=>new Promise(resolve=>{finish=resolve;})});
  const first=observe(listingRef,'maintained',entry,canonical);
  wall=2000;
  const second=observe(listingRef,'maintained',entry,canonical);
  await new Promise(resolve=>setImmediate(resolve)); finish('unreachable');
  assert.equal((await first).startedAt.getTime(),1000);
  assert.equal((await second).startedAt.getTime(),1000);
  const writes=[];
  await check(listingRef,{observationReader:async()=>({siteStatus:'unreachable',startedAt:new Date(1000)}),
    healthStore:{recordObservation:async(_ref,value)=>writes.push(value)}});
  assert.equal(writes[0].startedAt.getTime(),1000);
});

const browserNavigation = {
  'Sec-Fetch-Site':'same-origin','Sec-Fetch-Mode':'navigate','Sec-Fetch-Dest':'document'
};

function launchRequest(ref,{action,headers=browserNavigation,method='GET'}={}) {
  const params = new URLSearchParams({ref});
  if (action) params.set('action',action);
  return new Request('https://zero.example/hub/play?' + params,{headers,method});
}

test('published projects and Jam entries redirect without rendering a launcher document',async()=>{
  const row = {eventId:'jam-1',participantId:'7',revision:'b'.repeat(64),
    repository:{id:'11',ownerId:'7',fullName:'student/sample'},demoUrl:canonical};
  const jamRef = projectPlayRef('jam',row);
  const counts = [];
  const resolve = request => hubPlayResponse(request,{...options(),
    jamServiceReader:async()=>({readPublicPlayEntry:async()=>row}),
    jamPagesReader:async()=>({status:'verified',pagesUrl:canonical,repositoryId:'11',ownerId:'7'})
  });
  for (const [ref,action,destination] of [[listingRef,null,canonical],[projectRef,null,canonical],
    [jamRef,null,canonical],[jamRef,'source',repositoryUrl]]) {
    const response = await hubPlayNavigationResponse(launchRequest(ref,{action}),{
      resolve,onOpen:request=>counts.push(request)
    });
    assert.equal(response.status,302);
    assert.equal(response.headers.get('location'),destination);
    assert.equal(response.headers.get('cache-control'),'no-store');
    assert.equal(response.headers.get('referrer-policy'),'no-referrer');
    assert.equal(await response.text(),'');
  }
  assert.deepEqual(await Promise.all(counts.map(request=>request.json())),[{ref:listingRef},{id:project.id}]);
});

test('launch errors retain retry and never redirect externally from invalid or withdrawn references',async()=>{
  let opens = 0;
  const onOpen = () => { opens++; };
  const invalid = new Request('https://zero.example/hub/play?ref='+listingRef+'&url=https://elsewhere.example/');
  const result = await hubPlayNavigationResponse(invalid,{
    onOpen,resolve:()=>assert.fail('Invalid query must not reach the resolver')
  });
  assert.equal(result.headers.get('location'),'/hub/play/unavailable');
  for (const [overrides,offline] of [
    [{getStore:()=>({listedForPlay:async()=>[],stillListed:async()=>[]})},false],
    [{observationReader:async()=>({siteStatus:'unreachable'})},true],
    [{visibilityReader:async()=>visible(true)},false]
  ]) {
    const response = await hubPlayNavigationResponse(launchRequest(listingRef),{
      onOpen,resolve:request=>hubPlayResponse(request,{...options(),...overrides})
    });
    const location = new URL(response.headers.get('location'),'https://zero.example');
    assert.equal(location.pathname,'/hub/play/unavailable');
    assert.equal(location.searchParams.get('ref'),listingRef);
    assert.equal(location.searchParams.has('offline'),offline);
  }
  assert.equal(opens,0);
});

test('cross-site, prefetch, HEAD and programmatic requests do not record an open',async()=>{
  const resolve = () => Response.json({url:canonical,siteStatus:'reachable'});
  let opens = 0;
  for (const [headers,method] of [
    [{...browserNavigation,'Sec-Fetch-Site':'cross-site'},'GET'],
    [{...browserNavigation,'Sec-Purpose':'prefetch'},'GET'],
    [browserNavigation,'HEAD'],
    [{...browserNavigation,'Sec-Fetch-Mode':'cors'},'GET'],
    [{},'GET']
  ]) {
    const response = await hubPlayNavigationResponse(launchRequest(listingRef,{headers,method}),{
      resolve,onOpen:()=>{ opens++; }
    });
    assert.equal(response.headers.get('location'),canonical);
  }
  assert.equal(opens,0);
});

test('open count scheduling failure leaves the verified redirect intact',async()=>{
  let attempted = false;
  const response = await hubPlayNavigationResponse(launchRequest(listingRef),{
    resolve:request=>hubPlayResponse(request,options()),
    onOpen:()=>{attempted = true;throw new Error('Metrics scheduler unavailable');}
  });
  assert.equal(attempted,true);
  assert.equal(response.status,302);
  assert.equal(response.headers.get('location'),canonical);
});


test('verified Projects source and report rebind a reusable repository path before redirecting',async()=>{
  const withoutPages={...project,web:undefined,ownerId:'7'};
  const ref=projectPlayRef('maintained',withoutPages,{source:true});
  assert.equal(ref,projectPlayRef('maintained',{...project,ownerId:'7'},{source:true}),'source does not depend on HTML Play projection');
  const url='https://zero.example/hub/play?'+new URLSearchParams({ref,action:'source'});
  const opts={...options(),projectRecords:[withoutPages],observationReader:async()=>assert.fail('Source never checks Pages')};
  const open=overrides=>hubPlayNavigationResponse(new Request(url),{
    resolve:request=>hubPlayResponse(request,{...opts,...overrides}),onOpen:()=>assert.fail('Source does not count as Play')
  });
  const available=await open();
  assert.equal(available.headers.get('location'),repositoryUrl);
  const reassigned=await open({destinationReader:async()=>({...bound,repositoryId:'12'}),
    visibilityReader:async()=>({...visible(),isHeld:id=>id==='12'})});
  assert.match(reassigned.headers.get('location'),/^\/hub\/play\/unavailable/);
  const report=new Request(url.replace('action=source','action=report'));
  const reports=await hubPlayResponse(report,{...opts,projectFeedbackReader:async()=>({issuesEnabled:true})});
  assert.equal(reports.status,200);
  assert.equal(new URL((await reports.json()).url).pathname,'/student/sample/issues/new');
  const wrongPurpose=await hubPlayResponse(new Request(url.replace(ref,projectRef)),options());
  assert.equal(wrongPurpose.status,404);
});
