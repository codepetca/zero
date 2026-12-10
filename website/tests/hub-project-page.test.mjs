import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import contracts from '../../extension/src/sharing/contracts.js';
import app from '../../extension/src/github-app/config.json' with {type:'json'};
import {createJamDestinationBindingReader} from '../lib/jam-destination-binding.mjs';
import {claimPublicHubRequest} from '../lib/hub-listings-http.mjs';
import {listingOpenId} from '../lib/hub-opens.mjs';
import {hubProjectPageResponse} from '../lib/hub-project-page.mjs';

const commit='a'.repeat(40);
const origin='https://zero.example';
const game = (number, title=`Game ${number}`, slug='sample') => {
  const repositoryId=String(number);
  const identity=contracts.identity('game',repositoryId,slug);
  const version='1.0.0';
  const path=contracts.artifactPath(identity,version,'zip');
  return {schema:1,kind:'game',id:identity.id,slug:identity.slug,version,title,description:'Move a ship.',license:'MIT',
    repository:{id:repositoryId,ownerId:'7',owner:'student',name:`game-${number}`,url:`https://github.com/student/game-${number}`},
    contributor:{githubId:'7',login:'student'},source:{commit,folder:'.',sha256:'c'.repeat(64)},
    policyRevision:'d'.repeat(40),status:'available',artifacts:{zip:{path,url:`https://artifacts.example/${path}`,size:10,sha256:'e'.repeat(64)}},
    controls:'Arrows'};
};
const maintained = number => ({
  id:`maintained-${number}`,title:`Maintained ${number}`,description:'Draw.',author:'student',
  repositoryId:String(number),ownerId:'7',repositoryUrl:`https://github.com/student/game-${number}`,sourceCommit:commit
});
const catalog = (releases, revision=commit) => ({schema:1,revision,releases});
const visibility = (held=[]) => ({revision:commit,observedAt:Date.now(),isHeld:id=>held.includes(id)});
const options = extra => ({
  env:{NODE_ENV:'test'},projects:[],previews:[],authors:[],visibilityReader:async()=>visibility(),
  destinationReader:async url=>({repositoryUrl:url,owner:'student',repo:new URL(url).pathname.split('/').at(-1),
    repositoryId:url.split('-').at(-1),ownerId:'7'}),
  catalogReader:async()=>catalog([]),...extra
});
async function request(opts, params={}) {
  const response=await hubProjectPageResponse(new Request(`${origin}/api/hub/projects/discover?${new URLSearchParams(params)}`),opts);
  return {status:response.status,cache:response.headers.get('cache-control'),body:await response.json()};
}

test('combined maintained and shared pages check only displayed candidates and lookahead',async()=>{
  const releases=Array.from({length:61},(_,index)=>game(100+index));
  const checked=[];
  const opts=options({projects:[maintained(500),maintained(501)],catalogReader:async()=>catalog(releases),
    visibilityReader:async()=>visibility(['101'])});
  const readDestination=opts.destinationReader;
  opts.destinationReader=async url=>{checked.push(url);return readDestination(url);};
  const seen=[];
  let cursor;
  for (const expected of [24,24,14]) {
    checked.length=0;
    const {status,cache,body}=await request(opts,cursor?{cursor}:{});
    assert.equal(status,200,JSON.stringify(body));
    assert.equal(cache,'no-store');
    const ids=[...body.maintained.map(item=>item.repositoryId),...body.catalog.releases.map(item=>item.repository.id)];
    assert.equal(ids.length,expected);
    assert.ok(checked.length<=25);
    assert.ok(!checked.some(url=>url.endsWith('/game-101')));
    seen.push(...ids);
    cursor=body.next;
  }
  assert.equal(cursor,null);
  assert.equal(new Set(seen).size,seen.length);
  assert.ok(!seen.includes('101'));
});

test('Projects start catalog and visibility reads together',async()=>{
  let catalogStarted;
  const started=new Promise(resolve=>{catalogStarted=resolve;});
  const result=await request(options({
    visibilityReader:async()=>{await started;return visibility();},
    catalogReader:async()=>{catalogStarted();return catalog([]);},
    responseBudgetMs:500
  }));
  assert.equal(result.status,200);
});

test('distinct games in the same repository retain their catalog identities',async()=>{
  const opts=options({catalogReader:async()=>catalog([game(103,'First game','first'),game(103,'Second game','second')])});
  const {status,body}=await request(opts);
  assert.equal(status,200);
  assert.deepEqual(body.catalog.releases.map(item=>item.slug),['first','second']);
});

test('server search finds matches beyond the first page, and cursors bind to query and catalog revision',async()=>{
  const releases=Array.from({length:100},(_,index)=>game(200+index,index===99?'Last Needle':undefined));
  let revision=commit, calls=0;
  const opts=options({catalogReader:async()=>catalog(releases,revision)});
  const readDestination=opts.destinationReader;
  opts.destinationReader=async url=>{calls++;return readDestination(url);};
  const first=await request(opts);
  assert.equal(first.status,200);
  assert.ok(first.body.next);
  assert.ok(!first.body.catalog.releases.some(item=>item.title==='Last Needle'));
  calls=0;
  const found=await request(opts,{q:'needle'});
  assert.equal(found.status,200);
  assert.deepEqual(found.body.catalog.releases.map(item=>item.title),['Last Needle']);
  assert.equal(found.body.next,null);
  assert.equal(calls,1);
  assert.equal((await request(opts,{q:'needle',cursor:first.body.next})).status,400);
  revision='b'.repeat(40);
  const stale=await request(opts,{cursor:first.body.next});
  assert.equal(stale.status,409);
  assert.equal(stale.body.code,'restart');
});

test('published listings fill the same page and check Play only on the later request',async()=>{
  const rows=Array.from({length:30},(_,index)=>{
    const repositoryId=String(700+index);
    return {repositoryId,accountId:'7',order:String(1000-index),commit,runId:'123',
      runCreatedAt:new Date(Date.UTC(2026,0,30-index)),title:`Listing ${index}`,author:'student',
      repositoryUrl:`https://github.com/student/game-${repositoryId}`,pagesUrl:`https://student.github.io/game-${repositoryId}/`};
  });
  const played=[],counterReads=[];
  const shared=game(402);
  const opts=options({projects:[{...maintained(401),publishedAt:'2026-01-29T12:00:00Z'}],
    catalogReader:async()=>catalog([shared]),releaseDates:{[`${shared.id}@${shared.version}`]:'2026-01-28T12:00:00Z'},
    env:{NODE_ENV:'test',ZERO_HUB_LISTINGS_ENABLED:'1',ZERO_HUB_GITHUB_CLIENT_ID:app.clientId,
      ZERO_HUB_GITHUB_CLIENT_SECRET:'fixture-only-secret-value',ZERO_HUB_GITHUB_SESSION_SECRET:'11'.repeat(32)},
    getStore:()=>({
      discover:async(before,search,excluded,limit,{byPublication})=>{
        assert.equal(byPublication,true);
        const time=before&&new Date(before.publishedAt).getTime();
        return rows.filter(row=>(!before || row.runCreatedAt<time ||
          +row.runCreatedAt===time && (before.order===null || BigInt(row.order)<BigInt(before.order))) &&
          (!search||row.title.toLowerCase().includes(search))&&!excluded.includes(row.repositoryId))
          .sort((a,b)=>b.runCreatedAt-a.runCreatedAt || Number(BigInt(b.order)-BigInt(a.order))).slice(0,limit);
      },
      stillListed:async entries=>entries
    }),
    opensStore:{counts:async ids=>{
      counterReads.push(ids.length);
      return Object.fromEntries(ids.map(id=>[id,id===listingOpenId(rows[0])?17:0]));
    }},
    listingDestinationReader:async(_entry,{includeFeedback})=>{
      assert.equal(includeFeedback,true);
      return {stars:4,issuesEnabled:true};
    },playReader:async entry=>{played.push(entry.repositoryId);return entry.pagesUrl;}});
  const first=await request(opts);
  assert.equal(first.status,200,JSON.stringify(first.body));
  assert.equal(first.body.listings.length,22);
  assert.equal(first.body.listings[0].opens,17);
  assert.equal(first.body.listings[1].opens,0);
  assert.ok(counterReads.every(size=>size<=12));
  assert.deepEqual(first.body.order.slice(0,5),['l:700','m:maintained-401','l:701',`r:${shared.id}@${shared.version}`,'l:702']);
  assert.equal(first.body.order.length,24);
  assert.ok(first.body.listings.every(item=>item.stars===4 && item.issuesEnabled===true));
  assert.ok(first.body.listings.every(item=>typeof item.playRef==='string'));
  assert.equal(new Set(first.body.listings.map(item=>item.playRef)).size,22);
  assert.equal(first.body.maintained.length,1);
  assert.equal(first.body.catalog.releases.length,1);
  assert.equal(played.length,0);
  assert.ok(first.body.listings.every(item=>!item.pagesUrl && !('order' in item) && !('accountId' in item)));
  assert.ok(first.body.next);
  const recheck=await request(opts,{revalidate:'1'});
  assert.equal(recheck.status,200);
  assert.equal(played.length,22);
  assert.deepEqual(recheck.body.listings.map(item=>item.identity),first.body.listings.map(item=>item.identity));
  assert.deepEqual(recheck.body.listings.map(item=>item.playRef),first.body.listings.map(item=>item.playRef));
  assert.ok(recheck.body.listings.every(item=>item.pagesUrl));
  const next=await request(opts,{cursor:first.body.next});
  assert.equal(next.status,200);
  assert.deepEqual(next.body.listings.map(item=>item.id),rows.slice(22).map(item=>item.repositoryId));
  assert.deepEqual(next.body.order,rows.slice(22).map(item=>`l:${item.repositoryId}`));
  assert.equal(next.body.next,null);
  assert.equal(played.length,22);
  const countUnavailable=await request({...opts,opensStore:{counts:async()=>{throw new Error('counter down');}}});
  assert.equal(countUnavailable.status,200);
  assert.equal(countUnavailable.body.listings.length,22);
  assert.ok(countUnavailable.body.listings.every(item=>item.opens===undefined));
  let optionalReads=0;
  const shortBudget=await request({...opts,responseBudgetMs:300,opensStore:{counts:async()=>{
    optionalReads++;
    return new Promise(()=>{});
  }}});
  assert.equal(shortBudget.status,200);
  assert.equal(optionalReads,0);
});

test('a newly held project disappears on a fresh page check without exposing its metadata',async()=>{
  const releases=[game(321,'Held game'),game(322,'Public game')];
  let held=[];
  const opts=options({catalogReader:async()=>catalog(releases),visibilityReader:async()=>visibility(held)});
  assert.equal((await request(opts)).body.catalog.releases.length,2);
  held=['321'];
  const result=await request(opts,{revalidate:'1'});
  assert.deepEqual(result.body.catalog.releases.map(item=>item.title),['Public game']);
  assert.doesNotMatch(JSON.stringify(result.body),/Held game|game-321/);
});

test('published listing discovery retains the legacy configuration gate',async()=>{
  const result=await request(options({env:{NODE_ENV:'test',ZERO_HUB_LISTINGS_ENABLED:'1'},
    projects:[maintained(401)],getStore:()=>assert.fail('invalid Hub configuration reached listings')}));
  assert.equal(result.status,200);
  assert.equal(result.body.maintained.length,1);
  assert.deepEqual(result.body.listings,[]);
});

test('publication dates also order catalog-only projects and retire pre-sort cursors',async()=>{
  const older=game(600,'A first title'), rel=game(601,'Z newest title'), unknown=game(602,'A undated title');
  const opts=options({projects:[{...maintained(603),publishedAt:'2026-10-16T00:00:00Z'}],
    catalogReader:async()=>catalog([older,rel,unknown]),
    releaseDates:{[`${older.id}@${older.version}`]:'2026-10-14T00:00:00Z',
      [`${rel.id}@${rel.version}`]:'2026-10-17T00:00:00Z'}});
  const {status,body}=await request(opts);
  assert.equal(status,200);
  assert.deepEqual(body.order,[`r:${rel.id}@${rel.version}`,'m:maintained-603',
    `r:${older.id}@${older.version}`,`r:${unknown.id}@${unknown.version}`]);
  const search=createHash('sha256').update(JSON.stringify('')).digest('hex');
  const cursor=Buffer.from(JSON.stringify({v:1,revision:'a'.repeat(64),search,position:'[0,"item","id"]',listing:false})).toString('base64url');
  const stale=await request(opts,{cursor});
  assert.equal(stale.status,409);
  assert.equal(stale.body.code,'restart');
});

test('older listings do not consume destination checks when the catalog fills the page',async()=>{
  const releases=Array.from({length:25},(_,index)=>game(500+index));
  const releaseDates=Object.fromEntries(releases.map(release=>[
    `${release.id}@${release.version}`,'2026-11-01T00:00:00Z'
  ]));
  const rows=Array.from({length:25},(_,index)=>{
    const repositoryId=String(700+index);
    return {repositoryId,accountId:'7',order:String(1000-index),commit,runId:'123',
      runCreatedAt:new Date('2026-10-01T00:00:00Z'),title:`Listing ${repositoryId}`,author:'student',
      repositoryUrl:`https://github.com/student/game-${repositoryId}`,pagesUrl:`https://student.github.io/game-${repositoryId}/`};
  });
  const opts=options({catalogReader:async()=>catalog(releases),releaseDates,
    env:{NODE_ENV:'test',ZERO_HUB_LISTINGS_ENABLED:'1',ZERO_HUB_GITHUB_CLIENT_ID:app.clientId,
      ZERO_HUB_GITHUB_CLIENT_SECRET:'fixture-only-secret-value',ZERO_HUB_GITHUB_SESSION_SECRET:'11'.repeat(32)},
    getStore:()=>({discover:async()=>rows,stillListed:async()=>assert.fail('old listings should not be bound')}),
    listingDestinationReader:async()=>assert.fail('old listings should not be read from GitHub')});
  let checked=0;
  const readDestination=opts.destinationReader;
  opts.destinationReader=async url=>{checked++;return readDestination(url);};
  const {status,body}=await request(opts);
  assert.equal(status,200,JSON.stringify(body));
  assert.equal(body.catalog.releases.length,24);
  assert.deepEqual(body.listings,[]);
  assert.ok(body.next);
  assert.equal(checked,25);
});

test('a failed listing check leaves other gallery cards and counts publicly available',async()=>{
  const makeListing=(repositoryId,order)=>({repositoryId,order,accountId:'7',runId:'42',commit,title:`Listing ${repositoryId}`,
    author:'student',repositoryUrl:`https://github.com/student/game-${repositoryId}`,
    pagesUrl:`https://student.github.io/game-${repositoryId}/`,runCreatedAt:new Date('2026-11-01T00:00:00Z')});
  const unavailable=makeListing('123','2'), available=makeListing('124','1');
  const seenCounters=[];
  const opts=options({projects:[maintained(401)],
    env:{NODE_ENV:'test',ZERO_HUB_LISTINGS_ENABLED:'1',ZERO_HUB_GITHUB_CLIENT_ID:app.clientId,
      ZERO_HUB_GITHUB_CLIENT_SECRET:'fixture-only-secret-value',ZERO_HUB_GITHUB_SESSION_SECRET:'11'.repeat(32)},
    getStore:()=>({discover:async()=>[unavailable,available],stillListed:async entries=>entries}),
    listingDestinationReader:async entry=>{
      if(entry===unavailable) throw new Error('Private upstream failure');
      return true;
    },
    opensStore:{counts:async ids=>{seenCounters.push(...ids);return {[listingOpenId(available)]:3};}}
  });
  const {status,body}=await request(opts);
  assert.equal(status,200);
  assert.deepEqual(body.order,['l:124','m:maintained-401']);
  assert.deepEqual(body.listings.map(item=>[item.id,item.opens]),[['124',3]]);
  assert.deepEqual(seenCounters,[listingOpenId(available)]);
  assert.doesNotMatch(JSON.stringify(body),/Private upstream failure|Listing 123/);
  const noConfirmed=await request({...opts,projects:[],listingDestinationReader:async()=>{throw new Error('offline');}});
  assert.equal(noConfirmed.status,503);
  const controller=new AbortController();
  const cancelled=await hubProjectPageResponse(new Request(origin+'/api/hub/projects/discover',{signal:controller.signal}),
    {...opts,listingDestinationReader:async()=>{controller.abort();throw new Error('cancelled');}});
  assert.equal(cancelled.status,503);
});

test('custom-domain listing DTO retains its protected cover when canonical Play is unavailable',async()=>{
  const row={repositoryId:'900',accountId:'7',order:'50',commit,runId:'123',
    runCreatedAt:new Date('2026-11-01T00:00:00Z'),title:'Custom game',author:'student',
    repositoryUrl:'https://github.com/student/custom-game',pagesUrl:'https://games.example.com/'};
  const result=await request(options({
    env:{NODE_ENV:'test',ZERO_HUB_LISTINGS_ENABLED:'1',ZERO_HUB_GITHUB_CLIENT_ID:app.clientId,
      ZERO_HUB_GITHUB_CLIENT_SECRET:'fixture-only-secret-value',ZERO_HUB_GITHUB_SESSION_SECRET:'11'.repeat(32)},
    getStore:()=>({discover:async()=>[row],stillListed:async entries=>entries}),
    listingDestinationReader:async()=>true,playReader:async()=>undefined
  }));
  assert.equal(result.status,200,JSON.stringify(result.body));
  assert.equal(result.body.listings.length,1);
  assert.equal(result.body.listings[0].playRef,undefined);
  assert.equal(result.body.listings[0].pagesUrl,undefined);
  assert.equal(result.body.listings[0].thumbnail,`/api/hub/listings/thumbnail/900/${commit}`);
});

test('verified directory serves all three sources without providers and enforces current visibility and expiry',async()=>{
  const initialTime=Date.now();
  let time=initialTime, generation=0, held=[], calls=[], authorityAvailable=true, listingPublic=true, maintainedPublic=true;
  let jamDeleted=false;
  const jamId='jam-zero-'+'a'.repeat(32);
  const row={jamReleaseKey:jamId+':'+'b'.repeat(64),repositoryId:'701',accountId:'7',order:'10',commit,runId:'42',runCreatedAt:new Date(time),
    title:'Listed game',author:'student',repositoryUrl:'https://github.com/student/game-701',pagesUrl:'https://student.github.io/game-701/'};
  let listed=[row];
  const records=new Map();
  const projectDirectory={
    read:async keys=>new Map(keys.filter(key=>records.has(key)).map(key=>[key,records.get(key)])),
    startCheck:async()=>({generation:++generation,checked_at:new Date(time)}),
    write:async observations=>{
      for(const {key,fingerprint,projection} of observations) records.set(key,{fingerprint,value:projection.value,checkedAt:time});
    },
    prune:async()=>{}
  };
  const read=options({}).destinationReader;
  const missing=createJamDestinationBindingReader({fetchImpl:async url=>{
    const response=new Response(null,{status:404});
    Object.defineProperty(response,'url',{value:url});
    return response;
  }});
  const opts=options({
    env:{NODE_ENV:'test',ZERO_HUB_LISTINGS_ENABLED:'1',ZERO_HUB_PROJECT_DIRECTORY_ENABLED:'1',
      ZERO_HUB_GITHUB_CLIENT_ID:app.clientId,ZERO_HUB_GITHUB_CLIENT_SECRET:'fixture-only-secret-value',
      ZERO_HUB_GITHUB_SESSION_SECRET:'11'.repeat(32)},
    projects:[maintained(401)],decisionNow:()=>time,
    catalogReader:async()=>{calls.push('catalog');return catalog([game(402)]);},
    visibilityReader:async()=>{
      if(!authorityAvailable) throw new Error('Jam database unavailable');
      return {...visibility(held),observedAt:time,heldRepositoryIds:()=>held,
        deletedGameJamIds:()=>jamDeleted?[jamId]:[],
        isProjectListingHeld:entry=>held.includes(entry.repositoryId) || jamDeleted && entry.jamReleaseKey===row.jamReleaseKey};
    },
    destinationReader:async(url,opts)=>{
      calls.push(url);
      return !maintainedPublic && url.endsWith('401') ? missing(url,opts) : read(url);
    },
    listingDestinationReader:async()=>{calls.push('listing');return listingPublic && {stars:4,issuesEnabled:true};},
    opensStore:{counts:async()=>{calls.push('counts');return {}; }},
    getStore:()=>({projectDirectory,
      discover:async(_before,search,exclude)=>listed.filter(item=>!exclude.includes(item.repositoryId)&&item.title.toLowerCase().includes(search)),
      stillListed:async candidates=>candidates.filter(item=>listed.some(current=>current.order===item.order))})
  });

  const cold=await request(opts);
  assert.deepEqual([cold.status,cold.body],[202,{code:'checking'}]);
  assert.deepEqual(calls,[]);
  const seeded=await request(opts,{check:'1'});
  assert.equal(seeded.status,200,JSON.stringify(seeded.body));
  assert.equal(seeded.body.order.length,3);
  assert.equal(seeded.body.listings[0].stars,4);
  assert.ok(calls.includes('catalog')&&calls.includes('listing')&&calls.includes('counts'));
  calls=[];
  const warm=await request(opts);
  assert.deepEqual(warm.body.order,seeded.body.order);
  assert.ok(warm.body.maintained[0].sourceRef && warm.body.catalog.releases[0].sourceRef && warm.body.listings[0].sourceRef);
  const occupied=Array.from({length:4},()=>claimPublicHubRequest());
  try { assert.equal((await request(opts)).status,200,'warm reads are independent of occupied provider slots'); }
  finally { occupied.forEach(release=>release()); }
  assert.equal(warm.body.verifiedForMs,90_000);
  assert.deepEqual(calls,[]);
  assert.deepEqual((await request(opts,{q:'402'})).body.catalog.releases.map(item=>item.title),['Game 402']);
  jamDeleted=true;
  assert.deepEqual((await request(opts)).body.order,warm.body.order.filter(key=>key!=='l:701'));
  assert.deepEqual(calls,[],'The deleted Jam card is hidden without refreshing its cached record');
  jamDeleted=false;
  held=['402'];
  listed=[];
  const filtered=await request(opts);
  assert.deepEqual(filtered.body.order,['m:maintained-401']);
  assert.deepEqual(calls,[]);
  authorityAvailable=false;
  assert.equal((await request(opts)).status,503);
  authorityAvailable=true;
  listed=[row];
  held=[];
  time+=40_000;
  listingPublic=false;
  maintainedPublic=false;
  const refreshed=await request(opts,{check:'1'});
  assert.deepEqual(refreshed.body.listings,[]);
  assert.deepEqual(refreshed.body.maintained,[]);
  assert.ok(calls.includes('listing'));
  calls=[];
  const later=await request(opts);
  assert.deepEqual(later.body.listings,[]);
  assert.deepEqual(later.body.maintained,[]);
  assert.deepEqual(calls,[]);
  listed=[{...row,commit:'b'.repeat(40),runId:'43'}];
  assert.equal((await request(opts)).status,202,'a new publication needs its own verified record');
  listed=[];
  time+=90_000;
  assert.equal((await request(opts)).status,202,'expired records must not render');
  assert.deepEqual(calls,[]);
});
