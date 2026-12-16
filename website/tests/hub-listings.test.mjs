import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash, generateKeyPairSync, verify} from 'node:crypto';
import {createListingRepositoryReader} from '../lib/hub-listings-github-app.mjs';
import {Pool} from 'pg';
import {claimPublicHubRequest, hubListingsResponse, hubPublicListingsResponse, readProjectListingPage} from '../lib/hub-listings-http.mjs';
import {createHubListingsStore} from '../lib/hub-listings-store.mjs';
import {hubProjectPageResponse} from '../lib/hub-project-page.mjs';
import {checkListingToken, observeListingPlay, publicListingPlayUrl, verifyListingPublication} from '../lib/hub-listings-verification.mjs';
import {hubConfig, newSession} from '../lib/hub-github-auth.mjs';
import app from '../../extension/src/github-app/config.json' with {type:'json'};

const env = {NODE_ENV:'test', ZERO_HUB_ORIGIN:'http://127.0.0.1:3000', ZERO_HUB_GITHUB_CLIENT_ID:app.clientId,
  ZERO_HUB_GITHUB_CLIENT_SECRET:'fixture-client-secret-only', ZERO_HUB_GITHUB_SESSION_SECRET:'11'.repeat(32)};
const commit = 'a'.repeat(40);
const origin = env.ZERO_HUB_ORIGIN;
const receipt = {repositoryUrl:'https://github.com/student/my-game', repositoryId:'21', runId:'321', commit, pagesUrl:'https://student.github.io/my-game/'};
const token = 'ghu_fixtureToken123456';
const signal = AbortSignal.timeout(5000);

test('the listing verifier binds the public repository, Pages site, run and live marker to the signed-in owner', async () => {
  const root = 'https://api.github.com/repos/student/my-game';
  const repo = {id:21, private:false, name:'my-game', full_name:'student/my-game', owner:{id:6, type:'User', login:'student'}};
  const pages = {public:true, build_type:'workflow', html_url:'https://student.github.io/my-game/'};
  const run = {id:321, repository:{id:21}, head_sha:commit, head_branch:'main', path:'.github/workflows/zero-web.yml',
    event:'workflow_dispatch', status:'completed', conclusion:'success', run_attempt:1, created_at:'2026-11-10T15:00:00Z'};
  let marker = commit + '\n321';
  let metadata=null, detailsReads=0;
  const fetchImpl = async (url, options) => {
    assert.equal(options.headers.Authorization, 'Bearer ' + token);
    assert.equal(options.redirect, 'error');
    if (url.includes('/contents/')) {
      detailsReads++;
      if (!url.includes('/project.json') || !metadata) return new Response(null,{status:404});
      const bytes=Buffer.from(JSON.stringify(metadata));
      return Response.json({type:'file',path:'zerohub/project.json',size:bytes.length,encoding:'base64',content:bytes.toString('base64'),
        sha:createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')});
    }
    return Response.json(({[root]:repo, [root+'/pages']:pages, [root+'/actions/runs/321']:run})[url]);
  };
  const readPublic = async (url, options) => {
    assert.equal(url, 'https://student.github.io/my-game/zero-source-sha.txt');
    assert.deepEqual(options, {signal});
    return new Response(marker);
  };
  const options = {account:'6', token, signal, fetchImpl, readPublic};
  assert.equal((await verifyListingPublication(receipt, options)).title, 'My Game');
  metadata={schema:1,title:'My Published Name'};
  const adopted=await verifyListingPublication(receipt,options);
  assert.equal(adopted.title,'My Published Name');
  assert.equal(adopted.repositoryTitle,true);
  metadata={schema:1,title:null};
  assert.equal((await verifyListingPublication(receipt,options)).title,'My Game');
  const before=detailsReads;
  assert.equal(await verifyListingPublication(receipt, {...options, account:'7'}), null);
  assert.equal(await verifyListingPublication({...receipt, commit:'b'.repeat(40)}, options), null);
  assert.equal(await verifyListingPublication({...receipt, pagesUrl:'https://elsewhere.test/'}, options), null);
  assert.equal(detailsReads,before,'unverified publications cannot fetch author-controlled details');
  marker = commit + '\n322';
  assert.equal(await verifyListingPublication(receipt, options), null);
  assert.equal(await checkListingToken(token, hubConfig(env), signal, async (url, options) => {
    assert.equal(url, 'https://api.github.com/applications/' + app.clientId + '/token');
    assert.equal(options.redirect, 'error');
    assert.match(options.headers.Authorization, /^Basic /);
    return Response.json({user:{id:6}, app:{client_id:app.clientId}});
  }), '6');
});

test('management uses the signed-in owner and rejects cross-origin or bearer management requests', async () => {
  const {cookie, session} = newSession(token, {id:6, login:'student'}, 3600, hubConfig(env));
  let write, renameResult='updated';
  const options = {env, getStore:()=>({
    manage:async (...args)=>{write=args; return true;},
    rename:async (...args)=>{write=args; return renameResult;}
  })};
  const request = (headers, body = {action:'protect', repositoryId:'21', account:'7'}) => new Request(origin + '/api/hub/listings', {
    method:'POST', headers:{'Content-Type':'application/json', Cookie:cookie.split(';')[0], 'X-Hub-CSRF':session.csrf, ...headers},
    body:JSON.stringify(body)
  });
  assert.equal((await hubListingsResponse(request({Origin:'https://elsewhere.test'}), options)).status, 403);
  assert.equal((await hubListingsResponse(request({Authorization:'Bearer '+token}), options)).status, 400);
  assert.equal(write, undefined);
  assert.equal((await hubListingsResponse(request({Origin:origin}), options)).status, 200);
  const managed = {...env, ZERO_WORKOS_ENABLED:'true'};
  assert.equal((await hubListingsResponse(request({Origin:origin}), {...options, env:managed})).status, 401);
  assert.deepEqual(write, ['6','21','protect']);
  for (const title of ['', ' '.repeat(2), 'a'.repeat(101), 'bad\nname']) {
    assert.equal((await hubListingsResponse(request({Origin:origin}, {action:'rename',repositoryId:'21',title,previousTitle:'my-game'}), options)).status, 400);
  }
  assert.equal((await hubListingsResponse(request({Origin:origin}, {action:'rename',repositoryId:'21',title:'  My Game  ',previousTitle:'my-game',account:'7'}), options)).status, 200);
  assert.deepEqual(write, ['6','21','My Game','my-game']);
  renameResult='repository';
  const adopted=await hubListingsResponse(request({Origin:origin}, {action:'rename',repositoryId:'21',title:'Other',previousTitle:'my-game'}), options);
  assert.equal(adopted.status,409);
  assert.equal((await adopted.json()).code,'repository-title');
  renameResult='stale';
  const stale=await hubListingsResponse(request({Origin:origin}, {action:'rename',repositoryId:'21',title:'Other',previousTitle:'my-game'}), options);
  assert.equal(stale.status,409);
  assert.equal((await stale.json()).code,'stale-title');
  renameResult='missing';
  assert.equal((await hubListingsResponse(request({Origin:origin}, {action:'rename',repositoryId:'22',title:'Other',previousTitle:'my-game'}), options)).status,404);
  assert.equal((await hubListingsResponse(request({Origin:'https://elsewhere.test'}, {action:'rename',repositoryId:'21',title:'Other'}), options)).status, 403);
  const publish = request({Authorization:'Bearer '+token}, {action:'publish', ...receipt});
  const verified = {...receipt, title:'my-game'};
  const response = await hubListingsResponse(publish, {...options, tokenOwner:async()=> '6',
    verify:async (incoming, context)=>{
      assert.deepEqual(incoming, receipt);
      assert.equal(context.account, '6');
      return verified;
    },
    getStore:()=>({savePublication:async (...args)=>{
      assert.deepEqual(args, ['6',1,verified]);
      return {status:'listed'};
    }})
  });
  assert.deepEqual(await response.json(), {status:'listed'});
});

test('desktop listings distinguish an invalid user token from an unavailable GitHub App token check', async () => {
  for (const [githubStatus, expected] of [[404,401], [401,503], [422,503], [429,503]]) {
    const request = new Request(origin+'/api/hub/listings', {
      method:'POST', headers:{'Content-Type':'application/json', Authorization:'Bearer '+token},
      body:JSON.stringify({action:'publish', ...receipt})
    });
    const response = await hubListingsResponse(request, {
      env, getStore:()=>({savePublication:async()=>assert.fail('A failed token check cannot create a listing')}),
      verify:async()=>assert.fail('A failed token check cannot authorize Pages verification'),
      tokenOwner:(token, config, signal)=>checkListingToken(token, config, signal,
        async()=>new Response(null, {status:githubStatus}))
    });
    assert.equal(response.status, expected, `GitHub returned ${githubStatus}`);
    assert.equal((await response.json()).code, githubStatus===404 ? 'github-user-token-rejected' : undefined);
  }
});

test('public listing reads exclude transferred, newly held and concurrently unlisted projects', async () => {
  const entries = Array.from({length:4}, (_,i)=>({order:String(i+1), repositoryId:String(21+i),
    repositoryUrl:'https://github.com/student/game-'+i, accountId:'6', title:'game-'+i,
    author:'student', pagesUrl:'https://student.github.io/game-'+i+'/'}));
  let observations = 0;
  const response = await hubPublicListingsResponse(new Request(origin+'/api/hub/listings/discover'), {
    env,
    getStore:()=>({discover:async()=>entries, stillListed:async projects=>projects.filter(p=>p.order !== '3')}),
    visibilityReader:async()=>{
      const fresh = ++observations === 2;
      return {revision:commit, observedAt:Date.now(), isHeld:id=>fresh && id === '24'};
    },
    destinationReader:async entry=>entry.order !== '2', playReader:async()=>undefined
  });
  assert.deepEqual((await response.json()).projects.map(project=>project.id), ['21']);
});

test('held matches do not create a continuation and GitHub outages are retryable', async () => {
  const entries = Array.from({length:9}, (_,i)=>({order:String(100-i), repositoryId:String(100-i),
    repositoryUrl:'https://github.com/student/game-'+i, accountId:'6', title:'game-'+i,
    author:'student', pagesUrl:'https://student.github.io/game-'+i+'/'}));
  const url = origin+'/api/hub/listings/discover?q=game';
  const read = options => hubPublicListingsResponse(new Request(url), {...base, ...options});
  const base = {env, getStore:()=>({discover:async (order, _search, excluded)=>
    entries.filter(entry=>(order === null || Number(entry.order) < Number(order)) && !excluded.includes(entry.repositoryId)),
    stillListed:async items=>items}),
    visibilityReader:async()=>({revision:commit, observedAt:Date.now(),
      heldRepositoryIds:()=>['92'], isHeld:id=>id === '92'}),
    destinationReader:async()=>true, playReader:async()=>undefined};
  const held = await (await read({})).json();
  assert.equal(held.projects.length, 8);
  assert.equal(held.next, null);
  const visible = await (await read({visibilityReader:async()=>null})).json();
  assert.equal(visible.projects.length, 8);
  assert.match(visible.next, /^[A-Za-z0-9_-]{40,}$/);
  const second = await hubPublicListingsResponse(new Request(url+'&before='+visible.next), {...base, visibilityReader:async()=>null});
  assert.deepEqual((await second.json()).projects.map(project=>project.id), ['92']);
  assert.equal((await read({destinationReader:async()=>{throw new Error('rate limited');}})).status, 503);
  const partial = await read({destinationReader:async item=>{
    if (item.repositoryId==='100') throw new Error('rate limited');
    return true;
  }});
  assert.equal(partial.status,200);
  assert.deepEqual((await partial.json()).projects.map(item=>item.id),['99','98','97','96','95','94','93']);
});

test('disabled jam pages suppress the award while the published app remains visible', async () => {
  const production={...env,NODE_ENV:'production',VERCEL:'1',VERCEL_ENV:'production',ZERO_HUB_ORIGIN:'https://zero.codepet.ca'};
  const entry={...receipt,accountId:'6',order:'1',title:'Game',author:'student'};
  const response=await hubPublicListingsResponse(new Request('https://zero.codepet.ca/api/hub/listings/discover'), {
    env:production,getStore:()=>({discover:async()=>[entry],stillListed:async items=>items}),
    visibilityReader:async()=>({revision:commit,observedAt:Date.now(),isHeld:()=>false,isGameJamWinner:()=>true}),
    destinationReader:async()=>true,playReader:async()=>undefined
  });
  assert.equal(response.status,200);
  const {projects}=await response.json();
  assert.equal(projects.length,1);
  assert.equal(projects[0].gameJamWinner,undefined);
});

test('public discovery uses a GitHub App grant for one public repository and metadata read only', async () => {
  const {privateKey:key,publicKey} = generateKeyPairSync('rsa',{modulusLength:2048});
  const entry = {...receipt, accountId:'6'};
  const appId = String(app.appId);
  const now = Date.now();
  const installationToken = 'ghs_metadataOnlyFixture123456789';
  const root = 'https://api.github.com/repos/student/my-game';
  const calls = [];
  let permissions = {metadata:'read'};
  let selection = 'selected';
  let status = 200;
  let hasPages = true;
  let privateRepo = false;
  const fetchImpl = async (url, options) => {
    assert.equal(options.redirect,'manual');
    calls.push(url);
    const credential = options.headers.Authorization.replace(/^Bearer /,'');
    if (url === root) {
      assert.equal(credential,installationToken);
      if (status !== 200) return new Response(null,{status});
      return Response.json({id:21,private:false,has_pages:hasPages,stargazers_count:0,has_issues:false,owner:{id:6,type:'User'},html_url:receipt.repositoryUrl});
    }
    const [header,payload,signature] = credential.split('.');
    assert.equal(JSON.parse(Buffer.from(payload,'base64url')).iss,appId);
    assert.ok(verify('RSA-SHA256',Buffer.from(header+'.'+payload),publicKey,Buffer.from(signature,'base64url')));
    if (url === root+'/installation') {
      return Response.json({id:11,app_id:Number(appId),suspended_at:null,account:{id:6,type:'User'},permissions:{metadata:'read'}});
    }
    assert.equal(url,'https://api.github.com/app/installations/11/access_tokens');
    assert.deepEqual(JSON.parse(options.body),{repository_ids:[21],permissions:{metadata:'read'}});
    return Response.json({token:installationToken,expires_at:new Date(now+3600_000).toISOString(),
      repositories:[{id:21,private:privateRepo}],repository_selection:selection,permissions},{status:201});
  };
  const options = {appId,key,now:()=>now,fetchImpl};
  const read = createListingRepositoryReader(options);
  assert.equal(await read(entry,{signal}),true);
  assert.deepEqual(await read(entry,{signal,includeFeedback:true}),{stars:0,issuesEnabled:false});
  hasPages = false;
  assert.equal(await read(entry,{signal,includeFeedback:true}),false);
  assert.equal(calls.length,5,'cached grant still fetches fresh metadata');
  status = 429;
  await assert.rejects(read(entry,{signal}),/metadata is unavailable/);
  status = 200;
  assert.equal(await read(entry,{signal}),false);
  assert.equal(calls.length,7,'transient failures preserve the grant');
  permissions = {metadata:'read',contents:'read'};
  await assert.rejects(createListingRepositoryReader(options)(entry,{signal}),/metadata is unavailable/);
  permissions = {metadata:'read'};
  selection = 'all';
  await assert.rejects(createListingRepositoryReader(options)(entry,{signal}),/metadata is unavailable/);
  selection = 'selected';
  privateRepo = true;
  assert.equal(await createListingRepositoryReader(options)(entry,{signal}),false);
  assert.equal(calls.at(-1),'https://api.github.com/app/installations/11/access_tokens');
});

test('a token 422 with a proven replacement hides only the stale listing', async () => {
  const {privateKey:key} = generateKeyPairSync('rsa',{modulusLength:2048});
  const appId = String(app.appId);
  let now = Date.now();
  const root = 'https://api.github.com/repos/student/my-game';
  const replacement = {...receipt, repositoryId:'22'};
  const entry = {...receipt, accountId:'6', order:'1', title:'My game', author:'student', runCreatedAt:new Date(now)};
  const scopedToken = 'ghs_metadataOnlyFixture123456789';
  const calls = [];
  let publicRepo = {id:21,private:false,html_url:receipt.repositoryUrl};
  const read = createListingRepositoryReader({appId,key,now:()=>now,fetchImpl:async (url, options)=>{
    calls.push(url);
    assert.equal(options.redirect,'manual');
    if (url === root+'/installation') {
      assert.match(options.headers.Authorization,/^Bearer /);
      return Response.json({id:11,app_id:Number(appId),account:{id:6,type:'User'},permissions:{metadata:'read'}});
    }
    if (url === 'https://api.github.com/app/installations/11/access_tokens') {
      const id = JSON.parse(options.body).repository_ids[0];
      if (id === 21) return new Response(null,{status:422});
      assert.equal(id,22);
      return Response.json({token:scopedToken,expires_at:new Date(now+3600_000).toISOString(),
        repositories:[{id,private:false}],repository_selection:'selected',permissions:{metadata:'read'}},{status:201});
    }
    assert.equal(url,root);
    if (options.headers.Authorization === 'Bearer '+scopedToken)
      return Response.json({...publicRepo,has_pages:true,owner:{id:6,type:'User'}});
    assert.equal(options.method,'GET');
    assert.equal(Object.hasOwn(options.headers,'Authorization'),false);
    return publicRepo ? Response.json(publicRepo) : new Response(null,{status:404});
  }});
  const discover = () => hubProjectPageResponse(new Request(origin+'/api/hub/projects/discover?q=student'), {
    env:{...env,ZERO_HUB_LISTINGS_ENABLED:'1'}, projects:[], catalogReader:async()=>({schema:1,revision:commit,releases:[]}),
    visibilityReader:async()=>null, getStore:()=>({discover:async()=>[entry],stillListed:async items=>items}),
    listingDestinationReader:read
  });
  assert.equal((await discover()).status,503,'the same public ID cannot resolve an ambiguous 422');
  publicRepo = null;
  await assert.rejects(read(entry,{signal}),{code:'listing-token-http',status:422});
  publicRepo = {id:22,private:false,html_url:'https://github.com/student/other-game'};
  await assert.rejects(read(entry,{signal}),{code:'listing-token-http',status:422});
  publicRepo.html_url = receipt.repositoryUrl;
  const response = await discover();
  assert.equal(response.status,200);
  assert.deepEqual((await response.json()).listings,[]);
  const before = calls.length;
  assert.equal(await read(entry,{signal}),false);
  assert.equal(calls.length,before,'a recent rejection can be reused for the same path and ID');
  assert.equal(await read({...entry,...replacement},{signal}),true,'a new publication needs its own grant');
  now += 300_001;
  publicRepo.id = 21;
  await assert.rejects(read(entry,{signal}),{code:'listing-token-http',status:422});
});

test('public Play links require the expected direct Pages marker', async () => {
  const entry = {...receipt, accountId:'6', pagesUrl:'https://games.example.test/'};
  const playOptions = {signal, readPublic:async url=>{
    assert.equal(url, receipt.pagesUrl + 'zero-source-sha.txt');
    return new Response(commit + '\n321');
  }};
  assert.equal(await publicListingPlayUrl(entry, playOptions), undefined);
  const canonical = {...entry, pagesUrl:receipt.pagesUrl};
  assert.equal(await publicListingPlayUrl(canonical, playOptions), receipt.pagesUrl);
  assert.equal(await publicListingPlayUrl(canonical, {...playOptions,
    readPublic:async()=>Response.redirect('https://new.example.test/')}), undefined);
});

test('listing health distinguishes a missing page from marker and provider failures', async()=>{
  const entry={...receipt,accountId:'6'};
  const observe=(readPublic,pageStatus)=>observeListingPlay(entry,{signal,readPublic,pageReader:async url=>{
    assert.equal(url,entry.pagesUrl); return pageStatus;
  }});
  const matching=async()=>new Response(commit+'\n321');
  const mismatch=async()=>new Response('different publication');
  const outage=async()=>{throw new Error('provider unavailable');};
  assert.equal((await observe(matching,'reachable')).siteStatus,'reachable');
  assert.equal((await observe(mismatch,'reachable')).siteStatus,'unknown');
  assert.equal((await observe(outage,'unknown')).siteStatus,'unknown');
  assert.equal((await observe(outage,'unreachable')).siteStatus,'unreachable');
  assert.equal((await observe(matching,'unreachable')).siteStatus,'unreachable');
});

const database = process.env.ZERO_HUB_LISTINGS_TEST_DATABASE;
test('Postgres serializes concurrent replacement, protection transfer, update, move and replay', {skip:!database}, async t => {
  const pool = new Pool({connectionString:database});
  t.after(()=>pool.end());
  const store = createHubListingsStore(pool);
  const account = String(Date.now());
  const item = (id, run = id) => ({...receipt, repositoryId:String(id), title:'game-'+id,
    repositoryUrl:'https://github.com/student/game-'+id, pagesUrl:'https://student.github.io/game-'+id+'/',
    author:'student', runId:String(run), runCreatedAt:new Date(2026,0,1)});
  const active = async owner => (await store.mine(owner)).projects.filter(p=>p.listed).map(p=>p.repositoryId);

  assert.deepEqual(await store.savePublication(account, 1, item(21)), {status:'listed'});
  assert.equal(await store.rename('999999', '21', 'Not owner', 'game-21'), 'missing');
  assert.equal(await store.rename(account, '21', 'My game', 'game-21'), 'updated');
  assert.equal(await store.rename(account, '21', 'Older edit', 'game-21'), 'stale');
  assert.equal((await store.owned(account, '21')).title, 'My game');
  assert.equal((await store.discover(null, 'My game', [])).some(p=>p.repositoryId==='21' && p.title==='My game'), true);
  await store.savePublication(account, 1, item(21, 123));
  assert.equal((await store.owned(account, '21')).title, 'My game');
  await store.manage(account, '21', 'protect');
  assert.deepEqual(await store.savePublication(account, 1, item(22)), {status:'unlisted', reason:'protected'});
  await store.manage(account, '21', 'unprotect');
  assert.deepEqual(await store.savePublication(account, 1, item(22), {restore:true}), {status:'listed', replaced:'My game'});
  assert.deepEqual(await store.savePublication(account, 1, item(21)), {status:'unlisted', alreadyRecorded:true});
  assert.equal(await store.rename(account, '21', 'Unlisted game', 'My game'), 'updated');
  assert.equal((await store.owned(account, '21')).title, 'Unlisted game');
  const racing = await Promise.all([
    store.rename(account, '21', 'Name from tab one', 'Unlisted game'),
    store.rename(account, '21', 'Name from tab two', 'Unlisted game')
  ]);
  assert.deepEqual(racing.toSorted(), ['stale','updated']);
  assert.deepEqual(await active(account), ['22']);

  const pro = String(Number(account)+1);
  for (let id = 31; id <= 40; id++) await store.savePublication(pro, 10, item(id));
  await store.manage(pro, '31', 'protect');
  await store.manage(pro, '32', 'protect');
  await store.manage(pro, '31', 'move');
  await store.savePublication(pro, 10, item(33, 123));
  assert.deepEqual((await active(pro)).slice(0, 3), ['32','33','34']);
  const results = await Promise.all([store.savePublication(pro, 10, item(41)), store.savePublication(pro, 10, item(42))]);
  assert.deepEqual(results.map(r=>r.replaced).sort(), ['game-33','game-34']);
  const ids = await active(pro);
  assert.equal(ids.length, 10);
  assert.equal(ids[0], '32');
  assert.ok(ids.includes('31'));
  assert.deepEqual((await store.mine(pro)).projects.filter(p=>p.protected).map(p=>p.repositoryId), ['32']);
  assert.equal((await store.discover(null, 'game-33', [])).length, 0);
  for (let id = 60; id <= 83; id++) await store.savePublication(account, 1, item(id));
  const history = await store.mine(account);
  assert.equal(history.projects.length, 21);
  assert.ok(history.next);
  const older = await store.mine(account, history.next);
  assert.ok(older.projects.some(project=>project.repositoryId === '21'));
  assert.deepEqual(older.projects.filter(project=>project.listed).map(project=>project.repositoryId), ['83']);

  const galleryOwner = String(Number(account)+2);
  for (const [id,day] of [[84,3],[85,1],[86,3]]) {
    await store.savePublication(galleryOwner,10,{...item(id),title:'gallery-date-'+id,runCreatedAt:new Date(Date.UTC(2026,0,day))});
  }
  const first = await store.discover(null,'gallery-date-',[],1,{byPublication:true});
  assert.deepEqual(first.map(project=>project.repositoryId),['86']);
  const next = await store.discover({publishedAt:first[0].runCreatedAt,order:first[0].order},
    'gallery-date-',[],2,{byPublication:true});
  assert.deepEqual(next.map(project=>project.repositoryId),['84','85']);
});

test('Postgres prefills the owner’s legacy or adopted title and preserves adoption through a missing manifest', {skip:!database}, async t => {
  const pool = new Pool({connectionString:database});
  t.after(()=>pool.end());
  const store = createHubListingsStore(pool);
  const account = String(Date.now());
  const repositoryId = '93';
  const publication = {...receipt, repositoryId, title:'Sky Hop', author:'student'};
  const publish = (runId,day,details) => store.savePublication(account,1,{...publication,runId,
    runCreatedAt:new Date(Date.UTC(2026,10,day)),...details});

  assert.equal(await store.savedTitle(account,repositoryId),null);
  await publish('321',10);
  assert.deepEqual(await store.savedTitle(account,repositoryId),{title:null});
  assert.equal(await store.rename(account,repositoryId,'Legacy name','Sky Hop'),'updated');
  assert.deepEqual(await store.savedTitle(account,repositoryId),{title:'Legacy name'});
  await publish('322',11,{title:'Adopted name',repositoryTitle:true});
  await publish('323',12);
  assert.deepEqual(await store.savedTitle(account,repositoryId),{title:'Adopted name'});
  assert.equal(await store.savedTitle('999999',repositoryId),null);
  await publish('324',13,{repositoryTitle:true});
  assert.deepEqual(await store.savedTitle(account,repositoryId),{title:'Sky Hop'});
});

test('central listing grants augment legacy access and outages do not silently downgrade it', async () => {
  const {cookie} = newSession(token, {id:6, login:'student'}, 3600, hubConfig(env));
  const request = () => new Request(origin + '/api/hub/listings', {headers:{Cookie:cookie.split(';')[0]}});
  const centralEnv = {...env, ZERO_ENTITLEMENTS_DATABASE_URL:'fixture-only'};
  const project = {repositoryId:'21', title:'Game', pagesUrl:'https://example.test', listed:true, protected:false};
  const listingStore = {mine:async()=>({projects:[project], next:null})};
  const options = {env:centralEnv, getStore:()=>listingStore,
    getEntitlementsStore:()=>({resolve:async id=>({listingLimit:id==='6'?10:1})})};
  assert.equal((await (await hubListingsResponse(request(), options)).json()).limit, 10);
  const unavailable = {...options, getEntitlementsStore:()=>({resolve:async()=>{throw new Error('offline');}})};
  const degraded = await hubListingsResponse(request(), unavailable);
  assert.equal(degraded.status, 200);
  assert.deepEqual(await degraded.json(), {account:'6', limit:null, projects:[project], next:null});
  const legacy = {...unavailable, env:{...centralEnv, ZERO_HUB_LISTINGS_PRO_GITHUB_IDS:'6'}};
  assert.equal((await (await hubListingsResponse(request(), legacy)).json()).limit, 10);
});

test('a central entitlement outage cannot replace a listing on publish', async () => {
  const centralEnv = {...env, ZERO_ENTITLEMENTS_DATABASE_URL:'fixture-only'};
  let wrote = false;
  const response = await hubListingsResponse(new Request(origin+'/api/hub/listings', {
    method:'POST', headers:{'Content-Type':'application/json', Authorization:'Bearer '+token},
    body:JSON.stringify({action:'publish', ...receipt})
  }), {env:centralEnv, getStore:()=>({savePublication:async()=>{wrote=true;}}),
    tokenOwner:async()=> '6', verify:async()=>receipt,
    getEntitlementsStore:()=>({resolve:async()=>{throw new Error('offline');}})});
  assert.equal(response.status, 503);
  assert.equal(wrote, false);
  const {cookie, session} = newSession(token, {id:6, login:'student'}, 3600, hubConfig(env));
  const options = {env:centralEnv, getStore:()=>({owned:async()=>receipt, savePublication:async()=>{wrote=true;}, manage:async()=>true}),
    verify:async()=>receipt, getEntitlementsStore:()=>({resolve:async()=>{throw new Error('offline');}})};
  const management = action => new Request(origin+'/api/hub/listings', {method:'POST',
    headers:{'Content-Type':'application/json', Origin:origin, Cookie:cookie.split(';')[0], 'X-Hub-CSRF':session.csrf},
    body:JSON.stringify({action, repositoryId:'21'})});
  assert.equal((await hubListingsResponse(management('list'), options)).status, 503);
  assert.equal(wrote, false);
  assert.equal((await hubListingsResponse(management('unlist'), options)).status, 200);
});

test('a cancelled publish or relist does not write after the entitlement lookup', async () => {
  const centralEnv = {...env, ZERO_ENTITLEMENTS_DATABASE_URL:'fixture-only'};
  const {cookie, session} = newSession(token, {id:6, login:'student'}, 3600, hubConfig(env));
  for (const desktop of [true, false]) {
    const controller = new AbortController();
    let wrote = false;
    const store = {owned:async()=>receipt, savePublication:async()=>{wrote=true;}};
    const request = new Request(origin+'/api/hub/listings', {method:'POST', signal:controller.signal,
      headers:desktop ? {'Content-Type':'application/json', Authorization:'Bearer '+token} :
        {'Content-Type':'application/json', Origin:origin, Cookie:cookie.split(';')[0], 'X-Hub-CSRF':session.csrf},
      body:JSON.stringify(desktop ? {action:'publish', ...receipt} : {action:'list', repositoryId:'21'})});
    const response = await hubListingsResponse(request, {env:centralEnv, getStore:()=>store,
      tokenOwner:async()=> '6', verify:async()=>receipt,
      getEntitlementsStore:()=>({resolve:async()=>{controller.abort(); return {listingLimit:10};}})});
    assert.equal(response.status, 503);
    assert.equal(wrote, false);
  }
});


test('project listing pages bound provider work and only probe Play for displayed entries', async () => {
  const items = Array.from({length:12}, (_, i) => ({order:String(12-i), repositoryId:String(12-i)}));
  const calls = [], played = [];
  let active = 0, peak = 0;
  const result = await readProjectListingPage({env, signal, search:'game', before:null, limit:3,
    excluded:['12'], visibility:{revision:commit, heldRepositoryIds:()=>['11'], isHeld:id=>id === '11'}, checkPlay:true,
    getStore:()=>({discover:async (before, search, excluded, limit)=>{
      calls.push({before, search, excluded, limit});
      return items.filter(item => !excluded.includes(item.repositoryId) && (before === null || Number(item.order) < Number(before))).slice(0, limit);
    }, stillListed:async entries=>entries}),
    destinationReader:async entry=>{ active++; peak=Math.max(peak, active); await Promise.resolve(); active--; return entry.order !== '10'; },
    playReader:async entry=>{played.push(entry.order); return 'play';}
  });
  assert.deepEqual(result.entries.map(entry=>entry.order), ['9','8','7']);
  assert.equal(result.more, true);
  assert.equal(result.lookahead.order, '6');
  assert.deepEqual(played, ['9','8','7']);
  assert.ok(peak <= 4);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].limit, 9);
  assert.deepEqual(calls[0].excluded, ['12','11']);
});

test('a single remaining slot scans past stale listings and a stalled Play probe is optional', async () => {
  const items=Array.from({length:11},(_,index)=>({order:String(11-index),repositoryId:String(11-index)}));
  let stillChecked=false;
  const result=await readProjectListingPage({env,visibility:null,limit:1,checkPlay:true,playBudgetMs:20,
    getStore:()=>({discover:async(before,_search,_excluded,limit)=>items.filter(item=>before===null||+item.order<+before).slice(0,limit),
      stillListed:async entries=>{stillChecked=true;return entries;}}),
    destinationReader:async entry=>+entry.order<=3,playReader:async()=>new Promise(()=>{})});
  assert.deepEqual(result.entries.map(entry=>entry.order),['3']);
  assert.equal(result.lookahead.order,'2');
  assert.equal(result.entries[0].playUrl,undefined);
  assert.equal(stillChecked,true);
});

test('listing page fails closed on exhausted scan budget and rechecks after Play', async () => {
  let windows = 0, play = 0, finalChecked = false;
  const getStore = ()=>({discover:async (_before, _search, _excluded, limit)=>{
    windows++; return Array.from({length:limit}, (_,i)=>({order:String(100-windows*limit-i), repositoryId:String(100-windows*limit-i)}));
  }, stillListed:async entries=>{finalChecked = play > 0; return entries.slice(0, -1);}});
  await assert.rejects(readProjectListingPage({env, signal, visibility:null, limit:2, getStore, destinationReader:async()=>false}), /budget/);
  assert.equal(windows, 4);
  await assert.rejects(readProjectListingPage({env, signal, visibility:null, limit:2, getStore, checkPlay:true,
    destinationReader:async()=>true, playReader:async()=>{play++;}}), /continuation/);
  assert.equal(play, 2);
  assert.equal(finalChecked, true);
  assert.deepEqual(await readProjectListingPage({env, signal, limit:2, getStore:()=>null}),
    {entries:[], more:false, lookahead:null});
});

test('public discovery request claims share a four-request limit', () => {
  const claims = Array.from({length:4}, ()=>claimPublicHubRequest());
  assert.ok(claims.every(Boolean));
  assert.equal(claimPublicHubRequest(), null);
  claims[0](); claims[0]();
  const replacement = claimPublicHubRequest();
  assert.ok(replacement);
  assert.equal(claimPublicHubRequest(), null);
  replacement(); claims.slice(1).forEach(release=>release());
});


test('desktop title prefill binds its single repository lookup to the authenticated owner', async()=>{
  let lookup;
  const options={env,tokenOwner:async()=> '6',getStore:()=>({savedTitle:async(...args)=>{lookup=args;return {title:'Saved name'};}})};
  const request=(query='repositoryId=21',headers={})=>new Request(origin+'/api/hub/listings?'+query,{headers:{Authorization:'Bearer '+token,...headers}});
  const response=await hubListingsResponse(request(),options);
  assert.equal(response.status,200);
  assert.deepEqual(await response.json(),{repositoryId:'21',title:'Saved name'});
  assert.deepEqual(lookup,['6','21']);
  assert.equal((await hubListingsResponse(request('',{}),options)).status,400);
  assert.equal((await hubListingsResponse(request('repositoryId=21&account=7'),options)).status,400);
  assert.equal((await hubListingsResponse(request('repositoryId=21',{Origin:origin}),options)).status,400);
  assert.equal((await hubListingsResponse(request(),{...options,tokenOwner:async()=>null})).status,401);
  assert.equal((await hubListingsResponse(request(),{...options,getStore:()=>({savedTitle:async()=>null})})).status,404);
});

test('adopting a repository title clears the legacy override and fences subsequent web renames',async()=>{
  const calls=[];
  const saved={repository_id:'21',title:'Legacy title',queue_position:'1',run_id:'321',run_created_at:new Date('2026-11-10T15:00:00Z'),repository_title:false};
  const client={release(){},async query(sql,args){
    calls.push({sql,args});
    return {rows:sql.startsWith('SELECT ')&&!sql.includes('advisory')?[saved]:[]};
  }};
  const store=createHubListingsStore({connect:async()=>client});
  await store.savePublication('6',1,{...receipt,title:'Repo name',author:'student',repositoryTitle:true,runId:'322',runCreatedAt:new Date('2026-11-11T15:00:00Z')});
  const write=calls.find(call=>call.sql.startsWith('INSERT'));
  assert.match(write.sql,/repository_title=true, repository_display_title=EXCLUDED.repository_display_title, display_title=NULL/);
  saved.repository_title=true;
  assert.equal(await store.rename('6','21','Other','Legacy title'),'repository');
  calls.length=0;
  saved.repository_title=false;
  await store.savePublication('6',1,{...receipt,title:'Formatted Default',author:'student',repositoryTitle:false,runId:'322',runCreatedAt:new Date('2026-11-11T15:00:00Z')});
  assert.doesNotMatch(calls.find(call=>call.sql.startsWith('INSERT')).sql,/display_title=NULL/);
});

test('ordinary discovery returns protected artwork independent of canonical Play eligibility',async()=>{
  const entry={...receipt,accountId:'6',order:'1',title:'Custom Game',author:'student',pagesUrl:'https://games.example.com/'};
  const response=await hubPublicListingsResponse(new Request(origin+'/api/hub/listings/discover'),{
    env,getStore:()=>({discover:async()=>[entry],stillListed:async entries=>entries}),
    visibilityReader:async()=>null,destinationReader:async()=>true,playReader:async()=>undefined
  });
  assert.equal(response.status,200);
  const {projects}=await response.json();
  assert.equal(projects.length,1);
  assert.equal(projects[0].pagesUrl,undefined);
  assert.equal(projects[0].thumbnail,`/api/hub/listings/thumbnail/21/${commit}`);
});

test('Postgres gives the Jam the one-game slot and preserves later owner actions', {skip:!database}, async t => {
  const pool = new Pool({connectionString:database});
  t.after(()=>pool.end());
  const store = createHubListingsStore(pool);
  const account = '76142001';
  const item = (repositoryId, runId=repositoryId) => ({...receipt, repositoryId:String(repositoryId), runId:String(runId),
    repositoryUrl:`https://github.com/student/game-${repositoryId}`, pagesUrl:`https://student.github.io/game-${repositoryId}/`,
    runCreatedAt:new Date('2026-01-01T00:00:00Z'), title:`Game ${repositoryId}`, author:'student'});
  const candidate = (entry, id, eligibleAt='2026-02-01T00:00:00.000Z') => ({...entry,
    accountId:account, sourceKey:`jam-zero-${'a'.repeat(32)}:${id.repeat(64)}`, eligibleAt});
  const listed = async () => (await store.mine(account)).projects.filter(project=>project.listed).map(project=>project.repositoryId);

  const previous = item(11);
  await store.savePublication(account,1,previous);
  await store.manage(account,previous.repositoryId,'protect');
  await pool.query(`UPDATE zero_hub_listings.projects SET owner_changed_at='2026-01-02T00:00:00Z'
    WHERE account_id=$1`,[account]);
  const jam = item(12), incoming = candidate(jam,'b');
  const oldJam = item(13), older = candidate(oldJam,'a','2026-01-15T00:00:00.000Z');
  assert.deepEqual(await store.pendingJamPublications([incoming.sourceKey,older.sourceKey],1),[incoming.sourceKey]);
  const parallel=await Promise.all([
    store.promoteJamPublication(account,1,jam,incoming),
    store.promoteJamPublication(account,1,jam,incoming)
  ]);
  assert.deepEqual(parallel.map(result=>result.status).sort(),['already-processed','listed']);
  assert.deepEqual(await listed(),['12']);
  assert.equal((await store.listedForPlay('12','12'))[0].jamReleaseKey,incoming.sourceKey);
  assert.equal((await store.listedPublication('12',jam.commit)).jamReleaseKey,incoming.sourceKey);
  assert.equal((await store.owned(account,'11')).protected,false);
  assert.equal((await store.promoteJamPublication(account,1,oldJam,older)).status,'superseded');
  assert.deepEqual(await store.pendingJamPublications([incoming.sourceKey,older.sourceKey],100),[]);

  const next = item(14);
  assert.deepEqual(await store.savePublication(account,1,next),{status:'listed',replaced:'Game 12'});
  assert.deepEqual(await listed(),['14']);
  assert.equal((await store.owned(account,'12')).jamReleaseKey,incoming.sourceKey);
  assert.equal((await store.mine(account,null,{deletedJamIds:[incoming.sourceKey.split(':')[0]]})).projects.some(project=>project.repositoryId==='12'),false);
  const delayed = candidate(jam,'c','2026-03-01T00:00:00.000Z');
  await store.deferJamPublication(delayed);
  assert.deepEqual(await store.pendingJamPublications([delayed.sourceKey],1),[]);
  await pool.query(`UPDATE zero_hub_listings.jam_promotions
    SET retry_at=clock_timestamp() - interval '1 minute' WHERE source_key=$1`,[delayed.sourceKey]);
  const fresh = candidate(jam,'d');
  assert.deepEqual(await store.pendingJamPublications([delayed.sourceKey,fresh.sourceKey],1),[fresh.sourceKey]);
  assert.equal((await store.promoteJamPublication(account,1,jam,delayed)).status,'superseded');
  await store.deferJamPublication(delayed);
  assert.deepEqual(await listed(),['14']);
  assert.deepEqual(await store.pendingJamPublications([delayed.sourceKey],1),[]);

  // A later explicit unlist and protection in the ordinary writer persist
  // independently of whether the promotion worker was enabled at the time.
  await store.manage(account,'14','unlist');
  const removed = candidate(next,'e');
  assert.equal((await store.promoteJamPublication(account,1,next,removed)).status,'superseded');
  assert.deepEqual(await listed(),[]);
  const approval = '76142002';
  await store.savePublication(approval,1,previous);
  await pool.query(`UPDATE zero_hub_listings.projects SET owner_changed_at='2026-01-02T00:00:00Z'
    WHERE account_id=$1`,[approval]);
  await store.manage(approval,previous.repositoryId,'protect');
  const afterProtection = {...candidate(jam,'f'),accountId:approval};
  assert.equal((await store.promoteJamPublication(approval,1,jam,afterProtection)).status,'superseded');
  assert.equal((await store.owned(approval,'11')).protected,true);

  const pro = '76142003';
  await store.savePublication(pro,10,previous);
  await store.manage(pro,previous.repositoryId,'protect');
  const proOffer = {...candidate(jam,'1'),accountId:pro};
  assert.equal((await store.promoteJamPublication(pro,10,jam,proOffer)).status,'listed');
  assert.equal((await store.owned(pro,'11')).protected,true);
  assert.equal((await store.owned(pro,'12')).listed,true);
});

test('Postgres checks current Jam eligibility under the listing lock', {skip:!database}, async t => {
  const pool = new Pool({connectionString:database});
  t.after(()=>pool.end());
  const store = createHubListingsStore(pool), account='76142004';
  const publication={...receipt, repositoryId:'201', runId:'321', runCreatedAt:new Date('2026-01-01T00:00:00Z'),
    title:'Eligible game',author:'student'};
  const candidate={...publication,accountId:account,eligibleAt:'2026-02-01T00:00:00.000Z',
    sourceKey:`jam-zero-${'b'.repeat(32)}:${'a'.repeat(64)}`};
  const holder=await pool.connect();
  let current=true, checks=0, pending;
  try {
    await holder.query('BEGIN');
    await holder.query("SELECT pg_advisory_xact_lock(hashtextextended('zero-hub-listings:' || $1::text, 0))",[account]);
    pending=store.promoteJamPublication(account,1,publication,candidate,{confirmCurrent:async()=>{
      checks++;
      return current;
    }});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(checks,0);
    current=false;
  } finally {
    await holder.query('ROLLBACK');
    holder.release();
  }
  assert.equal((await pending).status,'changed');
  assert.equal(checks,1);
  assert.equal(await store.owned(account,publication.repositoryId),null);
  assert.deepEqual(await store.pendingJamPublications([candidate.sourceKey],1),[candidate.sourceKey]);
});


test('Postgres withdraws a deleted Jam listing and can list the verified game independently', {skip:!database}, async t => {
  const pool = new Pool({connectionString:database});
  t.after(()=>pool.end());
  const store = createHubListingsStore(pool), account='76142005';
  const deletedJam='jam-zero-'+'c'.repeat(32);
  const publication={...receipt,repositoryId:'212',runId:'322',runCreatedAt:new Date('2026-01-01T00:00:00Z'),
    title:'Jam-only game',author:'student'};
  const candidate={...publication,accountId:account,eligibleAt:'2026-02-01T00:00:00.000Z',
    sourceKey:deletedJam+':'+'a'.repeat(64)};
  const deletedJamIds=[deletedJam];

  assert.equal((await store.promoteJamPublication(account,1,publication,candidate)).status,'listed');
  await store.manage(account,'212','protect');
  assert.equal((await store.owned(account,'212')).jamReleaseKey,candidate.sourceKey);
  assert.deepEqual(await store.discover(null,'Jam-only game',[],9,{deletedJamIds}),[]);
  assert.deepEqual((await store.mine(account,null,{deletedJamIds})).projects,[]);

  await store.retireJamPublications(deletedJamIds);
  await store.retireJamPublications(deletedJamIds);
  const retired=await store.owned(account,'212');
  assert.equal(retired.listed,false);
  assert.equal(retired.protected,false);
  assert.equal(retired.jamReleaseKey,candidate.sourceKey);
  assert.equal((await store.savePublication(account,1,publication,{restore:true,deletedJamIds})).status,'missing');

  assert.deepEqual(await store.savePublication(account,1,publication,{deletedJamIds}),{status:'listed'});
  assert.equal((await store.owned(account,'212')).jamReleaseKey,undefined);
  await store.retireJamPublications(deletedJamIds);
  assert.equal((await store.mine(account,null,{deletedJamIds})).projects[0].listed,true);

  const alternate={...publication,repositoryId:'213',runId:'323',title:'Shared Jam game'};
  const firstOrigin={...candidate,...alternate,sourceKey:deletedJam+':'+'b'.repeat(64)};
  const otherJam='jam-zero-'+'d'.repeat(32);
  const laterOrigin={...firstOrigin,sourceKey:otherJam+':'+'a'.repeat(64),eligibleAt:'2026-02-02T00:00:00.000Z'};
  const sharedAccount='76142006';
  assert.equal((await store.promoteJamPublication(sharedAccount,1,alternate,{...firstOrigin,accountId:sharedAccount})).status,'listed');
  assert.equal((await store.promoteJamPublication(sharedAccount,1,alternate,{...laterOrigin,accountId:sharedAccount})).status,'listed');
  assert.equal((await store.owned(sharedAccount,'213')).jamReleaseKey,firstOrigin.sourceKey);
  await store.retireJamPublications([otherJam]);
  assert.equal((await store.owned(sharedAccount,'213')).listed,true);
  const independentPages='https://new-destination.example.org/';
  assert.equal((await store.savePublication(sharedAccount,1,{...alternate,pagesUrl:independentPages})).status,'listed');
  assert.equal((await store.owned(sharedAccount,'213')).jamReleaseKey,undefined);
  await store.retireJamPublications(deletedJamIds);
  const shared=await store.owned(sharedAccount,'213');
  assert.equal(shared.listed,true);
  assert.equal(shared.pagesUrl,independentPages);

  const protectedAccount='76142007';
  const olderOrigin={...candidate,accountId:protectedAccount,sourceKey:deletedJam+':'+'c'.repeat(64)};
  await store.promoteJamPublication(protectedAccount,1,publication,olderOrigin);
  const unrelated={...alternate,repositoryId:'214'};
  await store.savePublication(protectedAccount,1,unrelated,{deletedJamIds});
  await store.manage(protectedAccount,'214','protect');
  const updated={...publication,runId:'324',runCreatedAt:new Date('2026-01-02T00:00:00Z')};
  assert.deepEqual(await store.savePublication(protectedAccount,1,updated,{deletedJamIds}),{status:'unlisted',reason:'protected'});
  const independent=(await store.mine(protectedAccount,null,{deletedJamIds})).projects.find(project=>project.repositoryId==='212');
  assert.equal(independent.runId,'324');
  assert.equal(independent.listed,false);
  assert.equal(independent.jamReleaseKey,undefined);

  const delayedAccount='76142008';
  const deletedNewer={...candidate,accountId:delayedAccount,sourceKey:deletedJam+':'+'d'.repeat(64),eligibleAt:'2026-03-01T00:00:00.000Z'};
  const completedEarlier={...laterOrigin,accountId:delayedAccount,sourceKey:otherJam+':'+'b'.repeat(64)};
  await store.promoteJamPublication(delayedAccount,1,publication,deletedNewer);
  assert.equal((await store.promoteJamPublication(delayedAccount,1,alternate,completedEarlier,{deletedJamIds})).status,'listed');
  assert.equal((await store.owned(delayedAccount,'212')).listed,false);
  assert.equal((await store.owned(delayedAccount,'213')).jamReleaseKey,completedEarlier.sourceKey);

});
