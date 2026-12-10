// Opt-in only: requires a separately created, marker-verified disposable local
// PostgreSQL cluster. No real GitHub, Pages, deployment, or selector mock.
import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {userInfo} from 'node:os';
import {readFile} from 'node:fs/promises';
import zeroApp from '../../extension/src/github-app/config.json' with {type:'json'};
import contracts from '../../extension/src/sharing/contracts.js';
import publishDetails from '../../extension/src/project-publish-details.js';
import {hostedManifest} from '../../jams/test/fixtures.mjs';
import {POSTGRES_REGISTRY_SCHEMA,POSTGRES_REGISTRY_SEED,freshRegistryEpoch} from '../../jams/postgres-registry.mjs';
import {hubConfig,newSession} from '../lib/hub-github-auth.mjs';

const enabled=process.env.ZERO_TEST_PG_DISPOSABLE==='1';
function catalog(){
  const identity=contracts.identity('game','202','project'),version='0.1.0',path=contracts.artifactPath(identity,version,'zip');
  return contracts.validateCatalog({schema:1,revision:'a'.repeat(40),releases:[{schema:1,kind:'game',id:identity.id,slug:'project',version,title:'Student project',description:'Synthetic project',license:'MIT',repository:{id:'202',ownerId:'33',owner:'student',name:'project',url:'https://github.com/student/project'},contributor:{githubId:'33',login:'student'},source:{commit:'b'.repeat(40),folder:'.',sha256:'c'.repeat(64)},policyRevision:'d'.repeat(40),status:'available',controls:'Open',artifacts:{zip:{path,url:`https://artifacts.example/${path}`,size:1,sha256:'e'.repeat(64)}}}]});
}

test('default local authority shares a real PostgreSQL registry across authenticated Jam and Hub HTTP',{skip:!enabled,timeout:30000},async t=>{
  const socket=process.env.ZERO_TEST_PG_SOCKET,port=process.env.ZERO_TEST_PG_PORT;
  assert.match(socket||'',/^\/tmp\/zero-jams-integration\.[A-Za-z0-9]+$/);assert.match(port||'',/^[1-9][0-9]{0,4}$/);
  assert.equal(await readFile(`${socket}/.zero-jams-disposable`,'utf8'),'zero-jams-test-only\n');
  const {Pool}=createRequire(import.meta.url)('pg');
  const admin=new Pool({host:socket,port:Number(port),user:userInfo().username,database:'postgres',password:()=>'',ssl:false,options:'-c search_path=public',max:2,connectionTimeoutMillis:2000,statement_timeout:3000,lock_timeout:2000,query_timeout:4000});
  const previousFetch=globalThis.fetch,previousNow=Date.now,hour=3_600_000;
  let ownsTable=false,ownsListings=false,originalDeleted=false,time=Math.floor(previousNow()/hour)*hour,blocked=0,pagesCalls=0;
  t.after(async()=>{Date.now=previousNow;globalThis.fetch=previousFetch;try{if(ownsTable){await admin.query('DROP TABLE IF EXISTS zero_jams_registry_poc');await admin.query('DROP TABLE IF EXISTS zero_jams_registry_poc_outage');}if(ownsListings)await admin.query('DROP SCHEMA zero_hub_listings CASCADE');}finally{await admin.end();}});
  const address=await admin.query('SELECT inet_server_addr() AS address, current_database() AS name');
  assert.equal(address.rows[0].address,null);assert.equal(address.rows[0].name,'postgres');
  assert.equal((await admin.query("SELECT to_regclass('public.zero_jams_registry_poc') AS name")).rows[0].name,null,'Disposable registry must begin absent');
  assert.equal((await admin.query("SELECT to_regclass('public.zero_jams_registry_poc_outage') AS name")).rows[0].name,null,'Disposable outage relation must begin absent');
  await admin.query(POSTGRES_REGISTRY_SCHEMA);ownsTable=true;const epoch=freshRegistryEpoch();
  await admin.query(POSTGRES_REGISTRY_SEED,[epoch,JSON.stringify({events:{},settlements:{schema:1,operations:{}}})]);
  assert.equal((await admin.query("SELECT to_regnamespace('zero_hub_listings') AS name")).rows[0].name,null);
  await admin.query(await readFile(new URL('../sql/zerohub-listings.sql',import.meta.url),'utf8'));
  ownsListings=true;
  await admin.query(await readFile(new URL('../sql/zerohub-listings-jam-promotions.sql',import.meta.url),'utf8'));
  const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048,privateKeyEncoding:{type:'pkcs8',format:'pem'},publicKeyEncoding:{type:'spki',format:'pem'}});
  const env={NODE_ENV:'development',ZERO_JAMS_ENABLED:'1',ZERO_JAMS_DELETE_ENABLED:'1',ZERO_JAMS_PROJECT_LISTINGS_ENABLED:'1',ZERO_HUB_LISTINGS_ENABLED:'1',ZERO_JAMS_PRO_GITHUB_IDS:'11',ZERO_JAMS_LOCAL_AUTHORITY:'postgres',ZERO_JAMS_LOCAL_PG_SOCKET:socket,ZERO_JAMS_LOCAL_PG_PORT:port,ZERO_JAMS_LOCAL_PG_DATABASE:'postgres',ZERO_JAMS_LOCAL_PG_USER:userInfo().username,ZERO_JAMS_LOCAL_PG_EPOCH:epoch,
    ZERO_JAMS_APP_ID:'5367740',ZERO_JAMS_INSTALLATION_ID:'123',ZERO_JAMS_PRIVATE_KEY:privateKey,ZERO_HUB_ORIGIN:'http://127.0.0.1:3000',ZERO_HUB_GITHUB_CLIENT_ID:zeroApp.clientId,ZERO_HUB_GITHUB_CLIENT_SECRET:'synthetic-client-secret-'.repeat(2),ZERO_HUB_GITHUB_SESSION_SECRET:randomBytes(32).toString('base64url')};
  const actors={creator:{id:11,login:'creator'},owner:{id:4050555,login:'armorup'},student:{id:33,login:'student'}},tokens=new Map();
  const config=hubConfig(env);assert.ok(config);
  const sessions=Object.fromEntries(Object.entries(actors).map(([name,actor],i)=>{const token=`ghu_${String.fromCharCode(97+i).repeat(24)}`;tokens.set(token,actor);return [name,newSession(token,actor,28800,config,time)];}));
  const studentToken=[...tokens].find(([,actor])=>actor.id===33)[0];
  const repo={id:202,name:'project',full_name:'student/project',private:false,visibility:'public',owner:{id:33,login:'student',type:'User'}};
  const otherRepo={...repo,id:203,name:'other-project',full_name:'student/other-project'};
  const originalRepo={...repo,id:204,name:'original',full_name:'student/original'};
  const commit='b'.repeat(40),runId='30',pagesUrl='https://student.github.io/project/';
  let runCreatedAt;
  const transport=async(input,init={})=>{
    const url=String(input),method=init.method||'GET',auth=init.headers?.Authorization;
    if(url===`https://api.github.com/applications/${zeroApp.clientId}/token`&&method==='POST'){
      const user=tokens.get(JSON.parse(init.body).access_token);assert.ok(user);
      return Response.json({user,app:{client_id:zeroApp.clientId}});
    }
    if(url==='https://api.github.com/user'&&method==='GET'){const actor=tokens.get(auth?.replace(/^Bearer /,''));assert.ok(actor);return Response.json(actor);}
    if(url==='https://api.github.com/repos/student/project/installation'&&method==='GET')return Response.json({id:606,app_id:5367740,suspended_at:null,account:{id:33,login:'student',type:'User'},target_id:33,target_type:'User',permissions:{metadata:'read',pages:'read'}});
    if(url==='https://api.github.com/app/installations/606/access_tokens'&&method==='POST'){assert.deepEqual(JSON.parse(init.body),{repository_ids:[202],permissions:{pages:'read',metadata:'read'}});return Response.json({token:'synthetic-installation-token',expires_at:new Date(time+3600000).toISOString(),repository_selection:'selected',repositories:[repo],permissions:{pages:'read',metadata:'read'}},{status:201});}
    if(url==='https://api.github.com/repositories/202'&&method==='GET'){assert.equal(auth,`Bearer ${studentToken}`);return Response.json(repo);}
    if(['https://api.github.com/repos/student/original','https://api.github.com/repositories/204'].includes(url)&&method==='GET'){
      assert.equal(auth,`Bearer ${studentToken}`);
      return originalDeleted ? Response.json({message:'Not Found'},{status:404}) : Response.json(originalRepo);
    }
    if(url==='https://api.github.com/repos/student/project/actions/runs/'+runId&&method==='GET'){
      if(auth!==undefined)assert.equal(auth,`Bearer ${studentToken}`);
      runCreatedAt ??= new Date(time).toISOString();
      return Response.json({id:Number(runId),repository:{id:202},head_sha:commit,head_branch:'main',
        path:'.github/workflows/zero-web.yml@main',event:'workflow_dispatch',status:'completed',
        conclusion:'success',created_at:runCreatedAt});
    }
    if(url==='https://api.github.com/repos/student/project'&&method==='GET'){assert.ok([`Bearer ${studentToken}`,'Bearer synthetic-installation-token'].includes(auth));return Response.json(repo);}
    if(url==='https://api.github.com/repos/student/other-project'&&method==='GET'){assert.equal(auth,`Bearer ${studentToken}`);return Response.json(otherRepo);}
    if([publishDetails.DETAILS_PATH,publishDetails.THUMBNAIL_PATH].some(path=>
      url===`https://api.github.com/repos/student/project/contents/${path}?ref=${commit}`)&&method==='GET'){
      assert.equal(auth,`Bearer ${studentToken}`);
      return Response.json({message:'Not Found'},{status:404});
    }
    if(url==='https://api.github.com/repos/student/project/pages'&&method==='GET'){
      pagesCalls++;
      assert.ok([`Bearer ${studentToken}`,'Bearer synthetic-installation-token'].includes(auth));
      return Response.json({html_url:pagesUrl,public:true,status:'built',build_type:'workflow'});
    }
    blocked++;throw new Error('Blocked unexpected synthetic transport request.');
  };
  globalThis.fetch=transport;Date.now=()=>time;
  // Import only after installing the deny-by-default transport: the real shared
  // default manager captures fetch once, without a selector/test manager mock.
  const {getJamsResponse,getJamResponse,postJamProposalResponse,postJamActionResponse,postDesktopJamJoinResponse,
    desktopJamProjectChangeResponse,getDesktopJamJoinResponse,postDesktopJamSubmitResponse}=await import('../lib/jams-http.mjs');
  const {catalogResponse}=await import('../lib/sharing-catalog.mjs');
  const {hubListingsResponse,hubPublicListingsResponse}=await import('../lib/hub-listings-http.mjs');
  const {createHubListingsStore}=await import('../lib/hub-listings-store.mjs');
  const {reconcileJamProjectListings}=await import('../lib/jam-project-listings.mjs');
  const {verifyJamListingPublication}=await import('../lib/hub-listings-verification.mjs');
  const options={env,now:()=>time,fetchImpl:transport};
  const destinationReader=async url=>{assert.equal(url,'https://github.com/student/project');return {repositoryId:'202',ownerId:'33',owner:'student',repo:'project',repositoryUrl:url};};
  function post(name,path,body){const session=sessions[name];return new Request(config.origin+path,{method:'POST',headers:{Origin:config.origin,Cookie:session.cookie.split(';')[0],'X-Hub-CSRF':session.session.csrf,'Content-Type':'application/json'},body:JSON.stringify(body)});}
  const at=offset=>new Date(time+offset).toISOString(),manifest=hostedManifest({schedule:{registrationOpensAt:at(-2*hour),registrationClosesAt:at(2*hour),startsAt:at(-hour),submissionsOpenAt:at(0),submissionsCloseAt:at(3*hour),galleryRevealAt:at(4*hour)}});
  let response=await postJamProposalResponse(post('creator','/api/jams/proposals',{operationId:'pg-http-propose-0001',manifest}),options);assert.equal(response.status,200,await response.clone().text());
  const proposal=await response.json(),id=proposal.eventId,action=`/api/jams/${id}/actions`,approval={operationId:'pg-http-approve-0001',action:'approve',revision:proposal.revision};
  response=await postJamActionResponse(post('student',action,approval),id,options);assert.equal(response.status,403);
  assert.equal(proposal.status,'approved');
  const desktopRequest=(method,path,body,eventId=id)=>new Request(config.origin+`/api/desktop/jams/${eventId}/${path}`,{
    method,headers:{'X-Zero-Desktop':'1',Authorization:'Bearer '+studentToken,...(body?{'Content-Type':'application/json'}:{})},
    ...(body?{body:JSON.stringify(body)}:{})
  });
  const change=(method,body)=>desktopJamProjectChangeResponse(desktopRequest(method,'projects',body),id,options);
  const readProjects=async()=>getDesktopJamJoinResponse(desktopRequest('GET','join'),id,options).then(response=>response.json());
  const persisted=async()=>(await admin.query('SELECT document FROM zero_jams_registry_poc WHERE singleton=1')).rows[0].document.events[id];
  response=await postDesktopJamJoinResponse(desktopRequest('POST','join',{operationId:'pg-http-join-0001',
    repositoryId:'204',revision:proposal.revision,repositoryUrl:'https://github.com/student/original'}),id,options);
  assert.equal(response.status,200,await response.clone().text());
  const initial=await readProjects();
  assert.equal(initial.registration.repository.id,'204');
  const {joinedAt}=(await persisted()).registrations['33'];
  originalDeleted=true;
  time+=2*hour+1000;
  response=await change('DELETE',{operationId:'pg-remove-deleted-project',repositoryId:'204',projectRevision:initial.projectRevision});
  assert.equal(response.status,200,await response.clone().text());
  const empty=await readProjects();
  assert.equal(empty.event.registrationOpen,false);
  assert.equal(empty.registration.status,'joined');
  assert.deepEqual(empty.registration.repositories,[]);
  response=await change('POST',{operationId:'pg-add-replacement-project',repositoryId:'202',
    repositoryUrl:'https://github.com/student/project',projectRevision:empty.projectRevision});
  assert.equal(response.status,200,await response.clone().text());
  const replacement=await readProjects();
  response=await postDesktopJamSubmitResponse(desktopRequest('POST','submit',{operationId:'pg-http-submit-0001',
    revision:proposal.revision,repositoryId:'202',pagesUrl,commit,runId,entryRevision:'',projectRevision:replacement.projectRevision}),id,{
    ...options,readPublishedMarker:async url=>{
      assert.equal(url,new URL('zero-source-sha.txt',pagesUrl).href);
      return new Response(`${commit}\n${runId}`);
    }
  });
  assert.equal(response.status,200,await response.clone().text());
  const entryRevision=(await response.json()).revision;
  assert.ok(pagesCalls>0,'The actual Pages verification used the synthetic transport');
  const state=await persisted();
  assert.equal(state.accepted.reviewedBy,null);
  assert.equal(state.registrations['33'].status,'joined');
  assert.equal(state.registrations['33'].joinedAt,joinedAt);
  assert.equal(state.entries['33'].length,1);
  assert.equal(state.entries['33'][0].repository.id,'202');
  assert.equal(Object.keys(state.operations).length,5);
  response=await change('POST',{operationId:'pg-add-other-project',repositoryId:'203',repositoryUrl:'https://github.com/student/other-project',projectRevision:replacement.projectRevision});
  assert.equal(response.status,200,await response.clone().text());
  const linked=await readProjects();
  assert.deepEqual(linked.registration.repositories.map(repo=>repo.id),['202','203']);
  response=await change('DELETE',{operationId:'pg-remove-other-project',repositoryId:'203',projectRevision:linked.projectRevision});
  assert.equal(response.status,200,await response.clone().text());
  const returned=await readProjects();
  assert.deepEqual(returned.registration.repositories.map(repo=>repo.id),['202']);
  assert.equal(returned.submittedRepositoryId,'202');
  const jam=()=>getJamResponse(new Request(config.origin+`/api/jams/${id}`),id,{...options,destinationReader});
  const hub=()=>catalogResponse(new Request(config.origin+'/api/sharing/catalog'),{env,decisionNow:()=>time,reader:async()=>catalog(),destinationReader});
  const store=createHubListingsStore(admin);
  await store.savePublication('33',1,{repositoryId:'202',repositoryUrl:'https://github.com/student/project',title:'Project',
    author:'student',pagesUrl:'https://student.github.io/project/',commit:'b'.repeat(40),runId:'1',runCreatedAt:new Date(time)});
  const listings=()=>hubPublicListingsResponse(new Request(config.origin+'/api/hub/listings/discover'),{
    env,getStore:()=>store,destinationReader:async entry=>entry.repositoryId==='202'&&entry.accountId==='33',
    playReader:async entry=>entry.pagesUrl});
  const promote=()=>reconcileJamProjectListings({env,listingsFactory:()=>store,verify:(candidate,options)=>
    verifyJamListingPublication(candidate,{...options,fetchImpl:transport,readPublic:async url=>{
      assert.equal(url,pagesUrl+'zero-source-sha.txt');
      return new Response(commit+'\n'+runId);
    }})});
  assert.equal((await promote()).status,'ok');
  assert.equal((await store.owned('33','202')).runId,'1');
  const pick=actor=>postJamActionResponse(post(actor,action,{operationId:'pg-http-pick-0001',action:'pick-winner',
    participantId:'33',revision:entryRevision}),id,options);
  const choices=actor=>getJamResponse(new Request(config.origin+`/api/jams/${id}?view=winner`,{
    headers:{Cookie:sessions[actor].cookie.split(';')[0]}}),id,options);
  assert.equal((await pick('creator')).status,409);
  assert.equal((await choices('creator')).status,409);
  response=await jam();assert.equal(response.status,200);assert.deepEqual((await response.json()).event.entries,[]);
  response=await hub();assert.equal(response.status,200);assert.deepEqual((await response.json()).releases,[]);
  time+=hour-1000;
  assert.equal((await choices('student')).status,403);
  assert.equal((await pick('student')).status,403);
  assert.equal((await pick('owner')).status,403);
  response=await choices('creator');assert.equal(response.status,200);
  assert.deepEqual((await response.json()).winnerSelection,{currentRevision:null,entries:[
    {participantId:'33',revision:entryRevision,title:'Project',login:'student',demoUrl:'https://student.github.io/project/'}]});
  const beforePick=(await (await jam()).json()).event;
  response=await pick('creator');assert.equal(response.status,200,await response.clone().text());
  const picked=await response.json();assert.equal(picked.status,'winner-selected');
  assert.deepEqual(await (await pick('creator')).json(),picked);
  response=await jam();assert.deepEqual((await response.json()).event,beforePick);
  response=await listings();assert.equal(response.status,200);assert.deepEqual((await response.json()).projects,[]);
  time+=hour;
  response=await jam();assert.equal(response.status,200,await response.clone().text());
  const entries=(await response.json()).event.entries;
  assert.equal(entries.length,1);assert.equal(entries[0].winner,true);
  const beforeCardReads=pagesCalls;
  response=await getJamResponse(new Request(config.origin+`/api/jams/${id}?view=gallery-cards`),id,options);
  assert.equal(response.status,200,await response.clone().text());
  const cardPage=await response.json();
  assert.equal(cardPage.galleryPage.total,1);
  assert.equal(cardPage.galleryCards[0].winner,true);
  assert.equal(cardPage.galleryCards[0].repository,undefined);
  assert.equal(pagesCalls,beforeCardReads,'The database card response does not contact GitHub Pages');
  response=await listings();assert.equal(response.status,200);
  assert.equal((await response.json()).projects[0].gameJamWinner,true);
  assert.equal((await promote()).status,'ok');
  assert.equal((await store.owned('33','202')).runId,runId);
  assert.equal((await (await listings()).json()).projects[0].gameJamWinner,true);
  response=await hub();assert.equal(response.status,200);assert.equal((await response.json()).releases.length,1);
  response=await postJamActionResponse(post('owner',action,{operationId:'pg-http-withdraw-0001',action:'withdraw-entry',
    participantId:'33',reason:'Fixture moderation'}),id,options);assert.equal(response.status,200,await response.clone().text());
  response=await jam();assert.deepEqual((await response.json()).event.entries,[]);
  response=await listings();const projects=(await response.json()).projects;
  assert.equal(projects.length,1);assert.equal(projects[0].gameJamWinner,undefined);
  await admin.query('ALTER TABLE zero_jams_registry_poc RENAME TO zero_jams_registry_poc_outage');
  response=await jam();assert.equal(response.status,503);response=await hub();assert.equal(response.status,503);
  await admin.query('ALTER TABLE zero_jams_registry_poc_outage RENAME TO zero_jams_registry_poc');
  response=await jam();assert.equal(response.status,200);

  const remove=actor=>postJamActionResponse(post(actor,action,{operationId:'pg-http-delete-0001',action:'delete-jam'}),id,options);
  assert.equal((await remove('student')).status,403);
  assert.equal((await remove('owner')).status,403);
  const organizerCookie=sessions.creator.cookie.split(';')[0];
  const browse=()=>getJamsResponse(new Request(config.origin+'/api/jams?view=summaries',{headers:{Cookie:organizerCookie}}),options);
  assert.deepEqual((await (await browse()).json()).hosted.map(jam=>jam.id),[id]);
  response=await remove('creator');assert.equal(response.status,200,await response.clone().text());
  const deletion=await response.json();
  assert.equal(deletion.status,'deleted');
  assert.deepEqual(await (await remove('creator')).json(),deletion);
  response=await jam();assert.equal(response.status,404);assert.equal((await response.json()).error,'Jam not found.');
  response=await getJamResponse(new Request(config.origin+`/api/jams/${id}?view=organizer`,{headers:{Cookie:organizerCookie}}),id,options);
  assert.equal(response.status,404);assert.equal((await response.json()).error,'Jam deleted');
  const directory=await (await browse()).json();
  assert.deepEqual(directory.events,[]);
  assert.deepEqual(directory.hosted,[]);
  assert.equal((await getDesktopJamJoinResponse(desktopRequest('GET','join'),id,options)).status,404);
  assert.equal((await persisted()).moderation.status,'deleted');
  assert.equal((await (await listings()).json()).projects.length,1);
  assert.equal((await store.owned('33','202')).jamReleaseKey,undefined);

  // Deletion before reveal removes the hold without creating a listing or
  // replacing the independently published game in the student's one slot.
  time=Math.floor(time/hour)*hour+hour;
  const earlierListing={repositoryId:'203',repositoryUrl:'https://github.com/student/other-project',title:'Earlier project',
    author:'student',pagesUrl:'https://student.github.io/other-project/',commit,runId:'2',runCreatedAt:new Date(time-1000)};
  await store.savePublication('33',1,earlierListing);
  async function prepareGameJam(title, tag) {
    const testManifest={...manifest,title,schedule:{registrationOpensAt:at(-hour),registrationClosesAt:at(hour),
      startsAt:at(-hour),submissionsOpenAt:at(0),submissionsCloseAt:at(2*hour),galleryRevealAt:at(3*hour)}};
    let result=await postJamProposalResponse(post('creator','/api/jams/proposals',{
      operationId:`pg-http-${tag}-proposal`,manifest:testManifest
    }),options);
    assert.equal(result.status,200,await result.clone().text());
    const event=await result.json(),eventId=event.eventId;
    result=await postDesktopJamJoinResponse(desktopRequest('POST','join',{operationId:`pg-http-${tag}-join`,
      repositoryId:'202',revision:event.revision,repositoryUrl:'https://github.com/student/project'},eventId),eventId,options);
    assert.equal(result.status,200,await result.clone().text());
    const project=await (await getDesktopJamJoinResponse(desktopRequest('GET','join',undefined,eventId),eventId,options)).json();
    result=await postDesktopJamSubmitResponse(desktopRequest('POST','submit',{operationId:`pg-http-${tag}-submit`,revision:event.revision,
      repositoryId:'202',pagesUrl,commit,runId,entryRevision:'',projectRevision:project.projectRevision},eventId),eventId,{
      ...options,readPublishedMarker:async()=>new Response(commit+'\n'+runId)
    });
    assert.equal(result.status,200,await result.clone().text());
    return () => postJamActionResponse(post('creator',`/api/jams/${eventId}/actions`,{
      operationId:`pg-http-${tag}-delete`,action:'delete-jam'
    }),eventId,options);
  }

  const deleteEarly=await prepareGameJam('Early deletion','early');
  assert.equal((await promote()).status,'ok');
  assert.equal((await store.owned('33','203')).listed,true);
  assert.deepEqual((await (await hub()).json()).releases,[]);
  response=await deleteEarly();
  assert.equal(response.status,200,await response.clone().text());
  assert.equal((await promote()).status,'ok');
  assert.equal((await store.owned('33','203')).listed,true);
  assert.equal((await store.owned('33','202')).listed,false);
  assert.deepEqual((await (await listings()).json()).projects,[]);
  assert.equal((await (await hub()).json()).releases.length,1,'Deleting the Game Jam lifts its catalog hold');

  const deleteReleased=await prepareGameJam('Deleted after release','released');
  time+=3*hour;
  for (const name of ['creator','student']) {
    sessions[name]=newSession(sessions[name].session.token,actors[name],28800,config,time);
  }
  assert.equal((await promote()).status,'ok');
  assert.equal((await store.owned('33','203')).listed,false);
  const [released]=await store.listedForPlay('202',runId);
  assert.ok(released.jamReleaseKey);
  assert.deepEqual((await (await listings()).json()).projects.map(project=>project.id),['202']);

  const {hubPlayResponse}=await import('../lib/hub-play.mjs');
  const {projectPlayRef}=await import('../lib/hub-play-reference.mjs');
  const ref=projectPlayRef('listing',released);
  const play=()=>hubPlayResponse(new Request(config.origin+'/api/hub/projects/play?ref='+encodeURIComponent(ref)),{
    env,getStore:()=>store,listingDestinationReader:async()=>true,healthStore:null,
    observationReader:async()=>({siteStatus:'reachable'})
  });
  assert.equal((await play()).status,200);
  const {recordOpen}=await import('../lib/hub-opens.mjs');
  let recordedOpens=0;
  const open=()=>recordOpen(post('student','/api/hub/opens',{ref}),{
    env,getListingStore:()=>store,listingDestinationReader:async()=>true,
    store:{increment:async()=>{recordedOpens++;}}
  });
  assert.equal((await open()).status,204);
  const mine=()=>hubListingsResponse(new Request(config.origin+'/api/hub/listings',{
    headers:{Cookie:sessions.student.cookie.split(';')[0]}
  }),{env,getStore:()=>store});
  response=await mine();
  assert.equal(response.status,200,await response.clone().text());
  assert.equal((await response.json()).projects.some(project=>project.repositoryId==='202'),true);

  response=await deleteReleased();
  assert.equal(response.status,200,await response.clone().text());
  assert.equal((await store.owned('33','202')).listed,true,'The recheck has not run yet');
  assert.deepEqual((await (await listings()).json()).projects,[]);
  assert.equal((await play()).status,404);
  assert.equal((await open()).status,404);
  assert.equal(recordedOpens,1);
  response=await mine();
  assert.equal(response.status,200,await response.clone().text());
  assert.equal((await response.json()).projects.some(project=>project.repositoryId==='202'),false);
  const {hubProjectPageResponse}=await import('../lib/hub-project-page.mjs');
  response=await hubProjectPageResponse(new Request(config.origin+'/api/hub/projects/discover'),{
    env,projects:[],catalogReader:async()=>catalog(),destinationReader,getStore:()=>store,listingDestinationReader:async()=>true,
    playReader:async()=>pagesUrl,opensStore:null
  });
  assert.equal(response.status,200,await response.clone().text());
  const projectPage=await response.json();
  assert.deepEqual(projectPage.listings,[]);
  assert.equal(projectPage.catalog.releases.length,1);
  assert.equal((await promote()).status,'ok');
  assert.equal((await store.owned('33','202')).listed,false);
  assert.equal((await store.owned('33','203')).listed,false);

  await admin.query('UPDATE zero_jams_registry_poc SET epoch=$1 WHERE singleton=1',['f'.repeat(24)]);
  response=await jam();assert.equal(response.status,503);response=await hub();assert.equal(response.status,503);
  assert.equal(blocked,0,'No Git registry or other unapproved provider transport was called');
});
