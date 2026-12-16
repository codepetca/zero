import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import {approved,fixture,legacyProposal,manifest,maintainer,NEXT_COMMIT,hostedManifest,participant,creator,verifiedPages} from '../../jams/test/fixtures.mjs';
import zeroApp from '../../extension/src/github-app/config.json' with {type:'json'};
import {deleteDesktopJamJoinResponse,desktopJamProjectChangeResponse,getDesktopJamJoinResponse,getDesktopJamProjectResponse,postDesktopJamSubmitResponse} from '../lib/jams-http.mjs';
import {validateState} from '../../jams/schema.mjs';

const origin='http://127.0.0.1:3000',token='ghu_'+'d'.repeat(24);
const env={NODE_ENV:'test',ZERO_JAMS_ENABLED:'1',ZERO_HUB_ORIGIN:origin,
  ZERO_HUB_GITHUB_CLIENT_ID:zeroApp.clientId,ZERO_HUB_GITHUB_CLIENT_SECRET:'secret-'.repeat(6),ZERO_HUB_GITHUB_SESSION_SECRET:'a'.repeat(64)};
const repositoryId='202',repositoryUrl='https://github.com/student/project',pagesUrl='https://student.github.io/project/';
const commit='b'.repeat(40),runId='30';
const proofUrl=new URL('zero-source-sha.txt',pagesUrl).href;
const workflowRun={id:Number(runId),repository:{id:Number(repositoryId)},head_sha:commit,head_branch:'main',
  path:'.github/workflows/zero-web.yml@main',event:'workflow_dispatch',status:'completed',conclusion:'success',created_at:'2030-01-02T12:00:00.000Z'};

function desktopRequest(path,{body,headers,method=body?'POST':'GET'}={}) {
  return new Request(origin+path,{method,headers:{'X-Zero-Desktop':'1',Authorization:'Bearer '+token,
    ...(body?{'Content-Type':'application/json'}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})});
}

test('only the authenticated desktop member can add and remove a Game Jam project',async()=>{
  const {service}=fixture();
  const {eventId:id}=await register(service,creator,'manage-desktop-projects');
  const path='/api/desktop/jams/'+id+'/projects';
  const options=account=>({env,service,fetchImpl:transport(account,()=>assert.fail('Unexpected GitHub call'))});
  const remove={operationId:'remove-desktop-project',repositoryId,projectRevision:''};
  const request=(method,body,headers)=>desktopRequest(path,{method,body,headers});
  assert.equal((await desktopJamProjectChangeResponse(request('DELETE',remove,{Cookie:'browser=1'}),id,options(participant))).status,403);
  assert.equal((await desktopJamProjectChangeResponse(request('DELETE',remove),id,options(creator))).status,409);
  assert.equal((await desktopJamProjectChangeResponse(request('POST',remove),id,options(participant))).status,400);
  const removed=await desktopJamProjectChangeResponse(request('DELETE',remove),id,options(participant));
  assert.equal(removed.status,200);
  assert.equal(removed.headers.get('cache-control'),'no-store');
  assert.equal((await removed.json()).status,'project-removed');
  assert.deepEqual((await service.readEditorJoin(id,participant)).registration.repositories,[]);
  const {registration}=await service.readEditorJoin(id,participant);
  const added=await desktopJamProjectChangeResponse(request('POST',{operationId:'add-desktop-project',repositoryId,repositoryUrl,
    projectRevision:registration.projectRevision}),id,options(participant));
  assert.equal((await added.json()).status,'project-added');
  assert.equal((await service.readEditorJoin(id,participant)).registration.repositories[0].id,repositoryId);
  const check={'X-Zero-Check-Project-Change':'1'};
  const existing=await desktopJamProjectChangeResponse(request('DELETE',remove,check),id,options(participant));
  assert.equal((await existing.json()).settlement,'applied');
  const neverSent={...remove,operationId:'never-dispatched-change'};
  const fenced=await desktopJamProjectChangeResponse(request('DELETE',neverSent,check),id,options(participant));
  assert.equal((await fenced.json()).settlement,'not-applied');
  const tooLate=await desktopJamProjectChangeResponse(request('DELETE',neverSent),id,options(participant));
  assert.equal(tooLate.status,409);
  assert.equal((await service.readEditorJoin(id,participant)).registration.repositories[0].id,repositoryId);
});
async function register(service,actor,operationId,manifest=hostedManifest()) {
  const event=await service.propose({actor,operationId,manifest});
  await service.mutate({id:event.eventId,actor:participant,operationId:'join-'+operationId,
    action:'join',revision:event.revision,repositoryUrl,repositoryId},{joinChannel:'editor'});
  return event;
}
function transport(account,github) {
  return async (url,init)=>{
    const user={id:Number(account.id),login:account.login};
    if(url==='https://api.github.com/applications/'+zeroApp.clientId+'/token')return Response.json({user,app:{client_id:zeroApp.clientId}});
    if(url==='https://api.github.com/user')return Response.json(user);
    if(/\/contents\/zerohub\/(?:project\.json|thumbnail\.png)\?ref=[a-f0-9]{40}$/.test(url))return new Response(null,{status:404});
    return github(url,init);
  };
}

test('desktop leave withdraws the reviewed entry and keeps its repository binding through rejoin',async()=>{
  const {service,setTime}=fixture({pagesBindingReader:verifiedPages});
  const {eventId:id,revision}=await register(service,creator,'leave-desktop-fixture');
  const path='/api/desktop/jams/'+id+'/join';
  const options=account=>({env,service,fetchImpl:transport(account,()=>assert.fail('Unexpected GitHub call'))});
  const read=async()=>await (await getDesktopJamJoinResponse(desktopRequest(path),id,options(participant))).json();
  const leave=(body,account=participant,headers)=>deleteDesktopJamJoinResponse(
    desktopRequest(path,{method:'DELETE',body,headers}),id,options(account));
  const first=await read();
  assert.match(first.leaveRevision,/^[a-f0-9]{64}$/);
  await service.mutate({id,actor:participant,operationId:'submit-before-leave',action:'submit',
    revision,title:'Project',description:'My game',demoUrl:pagesUrl});
  const stale={operationId:'leave-stale-revision',participationRevision:first.leaveRevision};
  assert.equal((await leave(stale)).status,409,'an entry submitted after review survives a stale confirmation');
  const body={operationId:'leave-reviewed-entry',participationRevision:(await read()).leaveRevision};
  assert.equal((await leave(body,participant,{Origin:origin})).status,403);
  assert.equal((await leave(body,creator)).status,409);
  assert.equal((await (await leave(body)).json()).status,'left');
  assert.equal((await service.readOverview(id,participant)).entry.status,'withdrawn');
  assert.equal((await read()).registration.repository.id,repositoryId);
  assert.equal((await service.projectDestination(repositoryId,participant)).destination,null);
  await service.mutate({id,actor:participant,operationId:'rejoin-after-leaving',action:'join',
    revision,repositoryUrl,repositoryId},{joinChannel:'editor'});
  assert.equal((await service.readOverview(id,participant)).entry.status,'withdrawn');
  assert.notEqual((await read()).leaveRevision,body.participationRevision);
  assert.equal((await leave({...body,operationId:'retry-with-new-id'})).status,409);
  assert.equal((await (await leave(body,participant,{'X-Zero-Check-Project-Change':'1'})).json()).settlement,'applied');
  assert.equal((await read()).registration.status,'joined');
  setTime('2030-01-05T10:00:00Z');
  assert.equal((await read()).leaveRevision,undefined);
});

test('destination selects only the account’s linked active Game Jams and never guesses between multiple choices',async()=>{
  const {service,setTime}=fixture();
  const first=await register(service,creator,'destination-first');
  const other=await register(service,{id:'12',login:'creator2'},'destination-second',hostedManifest({
    title:'Second game jam',schedule:{...hostedManifest().schedule,submissionsCloseAt:'2030-01-04T12:00:00Z'}
  }));
  const app=await service.propose({actor:{id:'13',login:'creator3'},operationId:'destination-app',manifest:hostedManifest({type:'app'})});
  await service.mutate({id:app.eventId,actor:participant,operationId:'join-destination-app',
    action:'join',revision:app.revision,repositoryUrl},{joinChannel:'browser'});
  const options=account=>({env,service,fetchImpl:transport(account,()=>assert.fail('No publication calls'))});
  const request=(query='')=>desktopRequest('/api/desktop/jams/project?repositoryId='+repositoryId+query);
  const lookup=async (account,query='')=>{
    const response=await getDesktopJamProjectResponse(request(query),options(account));
    assert.equal(response.status,200);
    assert.equal(response.headers.get('cache-control'),'no-store');
    return response.json();
  };
  assert.deepEqual(await lookup(participant),{configured:true,destination:null,ambiguous:true});
  assert.deepEqual(await lookup(creator),{configured:true,destination:null});
  const choices=await lookup(participant,'&includeDestinations=1');
  assert.deepEqual(choices.destinations.map(item=>item.id),[first.eventId,other.eventId]);
  assert.equal((await lookup(participant,`&includeDestinations=1&jamId=${other.eventId}`)).destination.id,other.eventId);
  assert.equal((await getDesktopJamProjectResponse(request(`&jamId=${other.eventId}`),options(participant))).status,400);
  assert.equal((await getDesktopJamProjectResponse(request('&includeDestinations=1&includeDestinations=1'),options(participant))).status,400);
  assert.equal((await getDesktopJamProjectResponse(request(`&includeDestinations=1&jamId=${other.eventId}`),options(creator))).status,409);
  await service.mutate({actor:participant,id:first.eventId,operationId:'destination-leave',action:'leave'});
  const available=await lookup(participant);
  assert.deepEqual(available.destination,{id:other.eventId,title:'Second game jam',revision:other.revision,
    entryRevision:'',projectRevision:'',submissionsOpen:true,submissionsCloseAt:'2030-01-04T12:00:00.000Z'});
  setTime('2030-01-04T12:00:00Z');
  assert.equal((await lookup(participant)).destination.submissionsOpen,false);
  await service.mutate({actor:{id:'12',login:'creator2'},id:other.eventId,operationId:'destination-cancel',action:'cancel',reason:'Date changed'});
  assert.deepEqual(await lookup(participant),{configured:true,destination:null});
});

test('destination includes approved rules when the registration acknowledged an older revision',async()=>{
  const f=fixture(),{service}=f;
  const revision=await approved(f);
  await service.mutate({id:'jam-101',actor:participant,operationId:'join-old-event',action:'join',revision,repositoryUrl,repositoryId},{joinChannel:'editor'});
  const next=await legacyProposal(f,{operationId:'revised-event',commit:NEXT_COMMIT,data:manifest({rules:'Revised rules',eligibility:'Revised eligibility'})});
  await service.mutate({id:'jam-101',actor:maintainer,operationId:'approve-revised-event',action:'approve',revision:next.revision});
  const {destination}=await service.projectDestination(repositoryId,participant);
  assert.equal(destination.revision,next.revision);
  assert.equal(destination.rules,'Revised rules');
  assert.equal(destination.eligibility,'Revised eligibility');
});

test('desktop publish verifies only the bound build, keeps authored details and recovers the same receipt after closing',async()=>{
  const {service,store,setTime}=fixture({pagesBindingReader:verifiedPages});
  const event=await register(service,creator,'published-entry');
  const base={revision:event.revision,repositoryId,pagesUrl,commit,runId,entryRevision:''};
  const body={...base,operationId:'publish-first-build'};
  const path='/api/desktop/jams/'+event.eventId+'/submit';
  let pagesCalls=0,runCalls=0,markerCalls=0,proof=commit+'\n'+runId;
  const options={env,service,fetchImpl:transport(participant,(url,init)=>{
    assert.equal(init.headers.Authorization,'Bearer '+token);
    if(url==='https://api.github.com/repos/student/project/pages'){
      pagesCalls++;
      return Response.json({html_url:pagesUrl,public:true,build_type:'workflow'});
    }
    assert.equal(url,'https://api.github.com/repos/student/project/actions/runs/'+runId);
    runCalls++;
    return Response.json(workflowRun);
  }),readPublishedMarker:async url=>{
    assert.equal(url,proofUrl);
    markerCalls++;
    return new Response(proof);
  }};
  const submit=body=>postDesktopJamSubmitResponse(desktopRequest(path,{body}),event.eventId,options);
  assert.equal((await submit({...body,repositoryId:'203'})).status,409);
  assert.equal((await submit({...body,title:'Fake'})).status,400);
  assert.deepEqual([pagesCalls,runCalls,markerCalls],[0,0,0]);
  proof='a'.repeat(40)+'\n'+runId;
  assert.equal((await submit(body)).status,503);
  assert.equal((await service.readOverview(event.eventId,participant)).entry,null);
  proof=commit+'\n'+runId;
  const accepted=await submit(body);
  assert.equal(accepted.status,200,await accepted.clone().text());
  assert.equal((await accepted.json()).status,'submitted');
  const initial=(await service.readOverview(event.eventId,participant)).entry;
  assert.equal(initial.title,'Project');
  assert.equal(initial.description,'');
  assert.equal(initial.pagesVerification.repositoryId,repositoryId);
  assert.deepEqual(initial.publicationReceipt,{commit,runId});
  const rows=await service.readRepoLightEntries(event.eventId,creator);
  assert.deepEqual(rows,[{participantId:participant.id,revision:initial.revision,title:'Project',login:participant.login,repositoryName:'project',acceptedAt:initial.submittedAt,hasReceipt:true,canAnalyze:true,state:'current'}]);
  const source=await service.readRepoLightSource(event.eventId,creator,{participantId:participant.id,revision:initial.revision,replayOnly:false});
  assert.deepEqual(source.receipt,{eventId:event.eventId,repositoryId,repositoryUrl,commitSha:commit,pagesRunId:runId,acceptedAt:initial.submittedAt});
  await assert.rejects(service.readRepoLightEntries(event.eventId,participant),{status:403});
  await assert.rejects(service.readRepoLightSource(event.eventId,participant,{participantId:participant.id,revision:initial.revision,replayOnly:true}),{status:403});
  const repeat={...body,operationId:'publish-first-build-again',entryRevision:initial.revision};
  const repeated=await submit(repeat);
  assert.equal(repeated.status,200);
  assert.deepEqual(await repeated.json(),{configured:true,eventId:event.eventId,operationId:repeat.operationId,
    status:'submitted',revision:initial.revision,alreadySubmitted:true});
  const afterRepeat=(await store.read(event.eventId)).state;
  for(const invalid of [{commit:'x'.repeat(40),runId},{commit,runId:'0'},{commit,runId,forged:true}]) {
    const corrupt=structuredClone(afterRepeat);corrupt.entries[participant.id][0].publicationReceipt=invalid;
    assert.throws(()=>validateState(corrupt,event.eventId),{status:503});
  }
  assert.equal(afterRepeat.entries[participant.id].length,1);
  assert.equal(Object.keys(afterRepeat.operations).length,3);
  assert.deepEqual([pagesCalls,runCalls,markerCalls],[2,2,2]);

  const authored=await service.mutate({id:event.eventId,actor:participant,action:'submit',revision:event.revision,operationId:'author-entry-copy',
    title:'Student title',description:'Student description',instructions:'Press Space',demoUrl:pagesUrl});
  await assert.rejects(service.readRepoLightSource(event.eventId,creator,{participantId:participant.id,revision:initial.revision,replayOnly:false}),{status:409});
  assert.equal((await service.readRepoLightSource(event.eventId,creator,{participantId:participant.id,revision:initial.revision,replayOnly:true})).state,'superseded');
  await assert.rejects(service.readRepoLightSource(event.eventId,creator,{participantId:participant.id,revision:authored.revision,replayOnly:true}),{status:404});
  store.afterCas=async()=>{throw Error('Lost acknowledgment');};
  const update={...base,operationId:'publish-updated-build',entryRevision:authored.revision};
  assert.equal((await submit(update)).status,503);
  store.afterCas=null;
  assert.deepEqual([pagesCalls,runCalls,markerCalls],[3,3,3]);
  setTime('2030-01-04T00:00:00Z');
  proof='No longer available';
  const recovered=await submit(update);
  assert.equal(recovered.status,200,await recovered.clone().text());
  const entry=(await service.readOverview(event.eventId,participant)).entry;
  assert.deepEqual([entry.title,entry.description,entry.instructions],['Student title','Student description','Press Space']);
  assert.equal((await submit({...update,commit:'c'.repeat(40)})).status,409,'same operation cannot change its proof');
  const sameAfterClose=await submit({...update,entryRevision:entry.revision,operationId:'publish-after-close'});
  assert.equal(sameAfterClose.status,200);
  assert.equal((await sameAfterClose.json()).alreadySubmitted,true);
  assert.equal((await submit({...update,entryRevision:entry.revision,operationId:'different-build-after-close',commit:'c'.repeat(40)})).status,409);
  assert.deepEqual([pagesCalls,runCalls,markerCalls],[3,3,3]);
  assert.equal((await store.read(event.eventId)).state.entries[participant.id].length,3);
});

test('desktop publishing can use a late deadline without reopening registration or project changes',async()=>{
  const {service,setTime}=fixture({scheduleEditsEnabled:true,lateSubmissionEditsEnabled:true,pagesBindingReader:verifiedPages});
  const {eventId:id,revision}=await register(service,creator,'late-desktop-jam');
  const root='/api/desktop/jams/'+id;
  let verificationCalls=0;
  const options={env,service,fetchImpl:transport(participant,async url=>{
    verificationCalls++;
    if(url==='https://api.github.com/repos/student/project/pages')
      return Response.json({html_url:pagesUrl,public:true,build_type:'workflow'});
    assert.equal(url,'https://api.github.com/repos/student/project/actions/runs/'+runId);
    return Response.json(workflowRun);
  }),readPublishedMarker:async()=>new Response(commit+'\n'+runId)};
  const submit=body=>postDesktopJamSubmitResponse(desktopRequest(root+'/submit',{body}),id,options);
  const initial={operationId:'publish-after-regular',revision,repositoryId,pagesUrl,commit,runId,entryRevision:''};
  setTime('2030-01-05T00:00:00Z');
  assert.equal((await submit(initial)).status,409);
  const late='2030-01-06T00:00:00.000Z';
  const edit=await service.mutate({id,actor:creator,operationId:'enable-late-desktop',action:'edit-schedule',revision,
    schedule:{lateSubmissionsCloseAt:late}});
  const {destination}=await (await getDesktopJamProjectResponse(
    desktopRequest('/api/desktop/jams/project?repositoryId='+repositoryId),options)).json();
  assert.equal(destination.submissionsOpen,true);
  assert.equal(destination.submissionsCloseAt,late);
  assert.equal(destination.revision,edit.revision);
  const details=await (await getDesktopJamJoinResponse(desktopRequest(root+'/join'),id,options)).json();
  assert.equal(details.event.registrationOpen,false);
  assert.equal(details.canOpenLateProjects,true);
  assert.equal(details.canManageProjects,undefined);
  assert.equal(details.leaveRevision,undefined);
  assert.equal(details.registration.repository.id,repositoryId);
  await assert.rejects(service.mutate({id,actor:participant,operationId:'remove-late-project',action:'remove-project',repositoryId},
    {joinChannel:'editor'}),{status:409});
  assert.equal((await submit(initial)).status,409,'the original schedule revision is stale');
  assert.equal(verificationCalls,0);
  const body={...initial,revision:edit.revision};
  const accepted=await submit(body);
  assert.equal(accepted.status,200,await accepted.clone().text());
  const receipt=await accepted.json();
  assert.equal(receipt.status,'submitted');
  assert.equal((await service.read(id)).event.entries[0].participantId,participant.id);
  assert.equal((await service.readOverview(id,participant)).entry.revision,receipt.revision);
  const {receipt:reportSource}=await service.readRepoLightSource(id,creator,{participantId:participant.id,revision:receipt.revision,replayOnly:false});
  assert.deepEqual([reportSource.commitSha,reportSource.pagesRunId],[commit,runId]);
  setTime(late);
  assert.equal((await submit({...body,operationId:'publish-after-late',commit:'c'.repeat(40),entryRevision:receipt.revision})).status,409);
  assert.deepEqual(await (await submit(body)).json(),receipt);
  assert.equal(verificationCalls,2);
});

test('publishing another linked project preserves each accepted revision receipt',async()=>{
  const {service,store}=fixture({verifyRepository:async({actor,repositoryId:id,repositoryUrl:url})=>{id ||= url?.endsWith('/second')?'203':'202';return {repository:{id,ownerId:actor.id,fullName:`${actor.login}/${id==='203'?'second':'project'}`}};}});
  const event=await register(service,creator,'two-project-receipts');
  const first={repositoryId,pagesUrl,commit,runId,entryRevision:''};
  const verifyPublication=async publication=>({pagesUrl:publication.pagesUrl,commit:publication.commit,runId:publication.runId});
  const publish=(operationId,publication)=>service.mutate({id:event.eventId,actor:participant,action:'submit',operationId,revision:event.revision,publication},{verifyPublication});
  const a=await publish('publish-project-one',first);
  await service.mutate({id:event.eventId,actor:participant,action:'add-project',operationId:'add-second-project',repositoryId:'203',repositoryUrl:'https://github.com/student/second',projectRevision:''},{joinChannel:'editor'});
  const registration=(await service.readEditorJoin(event.eventId,participant)).registration;
  const second={repositoryId:'203',pagesUrl:'https://student.github.io/second/',commit:'c'.repeat(40),runId:'31',entryRevision:a.revision,projectRevision:registration.projectRevision};
  const b=await publish('publish-project-two',second);
  const history=(await store.read(event.eventId)).state.entries[participant.id];
  assert.deepEqual(history.map(item=>item.publicationReceipt),[{commit,runId},{commit:second.commit,runId:second.runId}]);
  assert.equal((await service.readRepoLightSource(event.eventId,creator,{participantId:participant.id,revision:a.revision,replayOnly:true})).receipt.repositoryId,repositoryId);
  assert.equal((await service.readRepoLightSource(event.eventId,creator,{participantId:participant.id,revision:b.revision,replayOnly:false})).receipt.repositoryId,'203');
  await service.mutate({id:event.eventId,actor:participant,action:'rename-project',operationId:'rename-second-entry',repositoryId:'203',projectRevision:registration.projectRevision,title:'Renamed game',previousTitle:''},{joinChannel:'editor'});
  const afterRename=await service.readRepoLightEntries(event.eventId,creator);
  assert.deepEqual(afterRename.map(row=>[row.revision,row.title]),[[b.revision,'Renamed game'],[a.revision,'Project']]);
  await service.mutate({id:event.eventId,actor:participant,action:'remove-project',operationId:'remove-second-entry',repositoryId:'203',projectRevision:registration.projectRevision},{joinChannel:'editor'});
  assert.equal((await service.readRepoLightSource(event.eventId,creator,{participantId:participant.id,revision:b.revision,replayOnly:true})).state,'withdrawn');
  await assert.rejects(service.readRepoLightSource(event.eventId,creator,{participantId:participant.id,revision:b.revision,replayOnly:false}),{status:409});
  const {state}=await store.read(event.eventId);
  const withdrawn=state.entries[participant.id].at(-1);
  assert.equal(Object.hasOwn(withdrawn,'publicationReceipt'),false);
  assert.equal(withdrawn.title,'Renamed game');
  withdrawn.publicationReceipt={commit:second.commit,runId:second.runId};
  assert.ok(await store.compareAndSwap(event.eventId,(await store.snapshot()).revision,state));
  const rows=await service.readRepoLightEntries(event.eventId,creator);
  assert.deepEqual(rows.map(row=>[row.revision,row.state,row.canAnalyze]),[[b.revision,'withdrawn',false],[a.revision,'superseded',false]]);
  await assert.rejects(service.readRepoLightSource(event.eventId,creator,{participantId:participant.id,revision:withdrawn.revision,replayOnly:true}),{status:404});
  withdrawn.publicationReceipt.runId='32';
  assert.throws(()=>validateState(state,event.eventId),{status:503});
});

test('a cancelled Jam offers exact report replay for its last accepted entry',async()=>{
  const {service,store}=fixture();
  const event=await register(service,creator,'jam-report-cancel');
  const publication={repositoryId,pagesUrl,commit,runId,entryRevision:''};
  const source=await service.mutate({id:event.eventId,actor:participant,action:'submit',operationId:'publish-before-cancel',revision:event.revision,publication},
    {verifyPublication:async()=>({pagesUrl,commit,runId})});
  await service.mutate({id:event.eventId,actor:participant,action:'withdraw',operationId:'withdraw-before-cancel'});
  const withdrawn=(await store.read(event.eventId)).state.entries[participant.id].at(-1);
  assert.equal(Object.hasOwn(withdrawn,'publicationReceipt'),false);
  const active=await service.mutate({id:event.eventId,actor:participant,action:'submit',operationId:'publish-again-before-cancel',revision:event.revision,publication:{...publication,entryRevision:withdrawn.revision}},
    {verifyPublication:async()=>({pagesUrl,commit,runId})});
  assert.notEqual(active.revision,source.revision);
  await service.mutate({id:event.eventId,actor:creator,action:'cancel',operationId:'cancel-with-active-entry',reason:'The Jam has ended.'});
  const rows=await service.readRepoLightEntries(event.eventId,creator);
  assert.deepEqual(rows.map(row=>[row.revision,row.state,row.canAnalyze]),[[active.revision,'current',false],[source.revision,'superseded',false]]);
  const selected={participantId:participant.id,revision:active.revision};
  await assert.rejects(service.readRepoLightSource(event.eventId,creator,{...selected,replayOnly:false}),{status:409});
  assert.equal((await service.readRepoLightSource(event.eventId,creator,{...selected,replayOnly:true})).receipt.commitSha,commit);
});

test('concurrent writes preserve the entry revision precondition and unchanged transactional repeats avoid new history',async()=>{
  const {service,store}=fixture();
  const event=await register(service,creator,'concurrent-event');
  const publication={repositoryId,pagesUrl,commit,runId,entryRevision:''};
  let arrive,visits=0;
  const gate=new Promise(resolve=>{arrive=resolve;});
  async function verifyPublication(){
    if(++visits===2)arrive();
    await gate;
    return {pagesUrl,commit,runId};
  }
  const submit=(operationId,entryRevision='')=>service.mutate({id:event.eventId,actor:participant,action:'submit',
    operationId,revision:event.revision,publication:{...publication,entryRevision}},{verifyPublication});
  const results=await Promise.allSettled([submit('concurrent-publish-1'),submit('concurrent-publish-2')]);
  const accepted=results.find(result=>result.status==='fulfilled').value;
  const rejected=results.find(result=>result.status==='rejected').reason;
  assert.equal(rejected.status,409);
  assert.match(rejected.message,/entry changed/);
  const before=(await store.snapshot()).revision;
  let transactions=0;
  store.transact=async work=>{transactions++;return work(store);};
  const repeat=await submit('transaction-publish-repeat',accepted.revision);
  assert.equal(repeat.alreadySubmitted,true);
  assert.equal(repeat.revision,accepted.revision);
  assert.equal(transactions,1);
  assert.equal(visits,2);
  assert.equal((await store.snapshot()).revision,before);
  assert.equal((await store.read(event.eventId)).state.entries[participant.id].length,1);
});

test('an exact newer live run settles an unconfirmed receipt before an in-flight old write can apply',async()=>{
  const {service,store}=fixture();
  const event=await register(service,creator,'superseded-event');
  const operationId='superseded-publication';
  const body={operationId,revision:event.revision,repositoryId,pagesUrl,commit,runId,entryRevision:''};
  const newerCommit='c'.repeat(40),newerId='31';
  const newerRun={...workflowRun,id:Number(newerId),head_sha:newerCommit,created_at:'2030-01-02T12:01:00.000Z'};
  let marker=commit+'\n'+runId,observedNewer={...newerRun,head_branch:'feature'},calls=0;
  const options={env,service,fetchImpl:transport(participant,url=>{
    calls++;
    if(url.endsWith('/pages'))return Response.json({html_url:pagesUrl,public:true,build_type:'workflow'});
    if(url.endsWith('/actions/runs/'+runId))return Response.json(workflowRun);
    assert.ok(url.endsWith('/actions/runs/'+newerId));
    return Response.json(observedNewer);
  }),readPublishedMarker:async()=>new Response(marker)};
  const submit=(payload=body)=>postDesktopJamSubmitResponse(desktopRequest('/api/desktop/jams/'+event.eventId+'/submit',
    {body:payload}),event.eventId,options);
  let reachedWrite,releaseWrite;
  const writing=new Promise(resolve=>{reachedWrite=resolve;});
  const writeReleased=new Promise(resolve=>{releaseWrite=resolve;});
  store.beforeCas=async id=>{if(id===event.eventId){reachedWrite();await writeReleased;}};
  const inFlight=submit();
  await writing;
  try {
    marker=newerCommit+'\n'+newerId;
    assert.equal((await submit()).status,503,'another branch is insufficient proof of supersession');
    observedNewer={...newerRun,created_at:workflowRun.created_at};
    assert.equal((await submit()).status,503,'the newly observed run must be newer');
    assert.deepEqual((await store.snapshot()).settlements.operations,{});
    observedNewer=newerRun;
    const closed=await submit();
    assert.equal(closed.status,409);
    assert.match((await closed.json()).error,/A newer build is live/);
    const settled=(await store.snapshot()).settlements.operations;
    assert.equal(settled[`${event.eventId}:${participant.id}:${operationId}`].operationId,operationId);
  } finally {
    releaseWrite();
  }
  assert.equal((await inFlight).status,409);
  assert.equal((await service.readOverview(event.eventId,participant)).entry,null);
  const checkedCalls=calls;
  assert.equal((await submit()).status,409);
  assert.equal(calls,checkedCalls,'the durable terminal result does not need another Pages probe');
  const current=await submit({...body,operationId:'publish-current-build',commit:newerCommit,runId:newerId});
  assert.equal(current.status,200);
  assert.equal((await current.json()).status,'submitted');
});

test('retry of an unrecorded no-op cannot reinstate an entry withdrawn in the browser',async()=>{
  const {service,store}=fixture();
  const event=await register(service,creator,'withdraw-race-event');
  const publication={repositoryId,pagesUrl,commit,runId};
  let visits=0;
  const submit=(operationId,entryRevision)=>service.mutate({id:event.eventId,actor:participant,action:'submit',
    operationId,revision:event.revision,publication:{...publication,entryRevision}},
    {verifyPublication:async()=>{visits++;return {pagesUrl,commit,runId};}});
  const accepted=await submit('withdraw-first-build','');
  const noOpId='withdraw-repeat-lost-ack';
  const repeat=await submit(noOpId,accepted.revision);
  assert.equal(repeat.alreadySubmitted,true);
  assert.equal((await store.read(event.eventId)).state.operations[participant.id+':'+noOpId],undefined);

  await service.mutate({id:event.eventId,actor:participant,action:'withdraw',operationId:'website-withdrawal'},{joinChannel:'browser'});
  const withdrawn=(await service.readOverview(event.eventId,participant)).entry;
  assert.equal(withdrawn.status,'withdrawn');
  const {destination}=await service.projectDestination(repositoryId,participant);
  assert.equal(destination.entryRevision,withdrawn.revision);
  await assert.rejects(submit(noOpId,accepted.revision),{status:409,message:/entry changed/});
  assert.equal((await service.readOverview(event.eventId,participant)).entry.status,'withdrawn');
  assert.equal(visits,1,'stale replay cannot verify or mutate the current entry');
  const republish=await submit('withdraw-confirmed-republish',destination.entryRevision);
  assert.equal(republish.status,'submitted');
  assert.equal((await service.readOverview(event.eventId,participant)).entry.revision,republish.revision);
  assert.equal(visits,2);
});

test('Manage projects edits only the owner’s Game Jam display name and keeps the verified entry and republish binding',async()=>{
  const {service,setTime,store}=fixture({pagesBindingReader:verifiedPages});
  const {eventId:id,revision}=await register(service,creator,'rename-game-project');
  const path='/api/desktop/jams/'+id;
  const options=actor=>({env,service,fetchImpl:transport(actor,()=>assert.fail('A rename must not read or write the repository'))});
  const rename=(body,actor=participant,headers)=>desktopJamProjectChangeResponse(
    desktopRequest(path+'/projects',{method:'PATCH',body,headers}),id,options(actor));
  const read=async()=>(await getDesktopJamJoinResponse(desktopRequest(path+'/join'),id,options(participant))).json();

  const original=(await read()).projectNames[repositoryId];
  assert.deepEqual(original,{title:'Project',previousTitle:''});
  const first={operationId:'name-before-publish',repositoryId,projectRevision:'',title:' Night Bus ',previousTitle:''};
  assert.equal((await rename(first,creator)).status,409);
  assert.equal((await rename(first,participant,{Origin:origin})).status,403);
  assert.equal((await rename({...first,repositoryId:'203'})).status,409);
  assert.equal((await rename({...first,title:'Line\nbreak'})).status,400);
  assert.equal((await (await rename(first)).json()).status,'project-renamed');

  const publish=(operationId,entryRevision,runId)=>service.mutate({id,actor:participant,operationId,
    action:'submit',revision,publication:{repositoryId,pagesUrl,commit,runId,entryRevision,projectRevision:''}},
  {verifyPublication:async({pagesUrl,commit,runId})=>({pagesUrl,commit,runId})});
  const initial=(await publish('named-first-publish','','30')).revision;
  const originalEntry=(await service.readOverview(id,participant)).entry;
  assert.equal(originalEntry.title,'Night Bus');
  assert.equal(originalEntry.demoUrl,pagesUrl);
  assert.equal(originalEntry.revision,initial);

  setTime('2030-01-03T12:00:00Z');
  const later={...first,operationId:'name-after-publish',title:'Midnight Bus',previousTitle:'Night Bus'};
  assert.equal((await (await rename(later)).json()).status,'project-renamed');
  assert.equal((await (await rename(later,participant,{'X-Zero-Check-Project-Change':'1'})).json()).settlement,'applied');
  assert.equal((await rename({...later,operationId:'stale-project-name'})).status,409);
  assert.equal((await read()).projectRevision,'');
  assert.deepEqual((await service.readOverview(id,participant)).entry,{...originalEntry,title:'Midnight Bus'});
  assert.equal((await store.read(id)).state.entries[participant.id].length,1);
  assert.equal((await service.read(id)).event.entries.length,0);

  const latest=(await publish('named-second-publish',initial,'31')).revision;
  setTime('2030-01-05T12:00:00Z');
  await service.mutate({id,actor:creator,action:'pick-winner',operationId:'name-winner-selected',participantId:participant.id,revision:latest});
  const game=(await service.read(id)).event.entries[0];
  assert.equal(game.title,'Midnight Bus');
  assert.deepEqual(game.repository,originalEntry.repository);
  assert.equal(game.demoUrl,pagesUrl);
  assert.equal(game.winner,true);
  assert.equal((await rename({...later,operationId:'name-after-deadline',previousTitle:later.title})).status,409);
});

test('a name retained by an older unlink writer leaves the Jam readable without exposing a detached project',async()=>{
  const {service,store}=fixture();
  const {eventId:id}=await register(service,creator,'legacy-writer-project-names');
  await service.mutate({id,actor:participant,action:'rename-project',operationId:'earlier-project-name',
    repositoryId,projectRevision:'',title:'New title',previousTitle:''},{joinChannel:'editor'});
  const {state}=await store.read(id);
  const registration=state.registrations[participant.id];
  registration.repositories=[];
  registration.projectRevision='a'.repeat(64);
  delete registration.repository;
  assert.deepEqual(registration.projectTitles,{[repositoryId]:'New title'});
  assert.equal(await store.compareAndSwap(id,(await store.snapshot()).revision,state),true);
  assert.deepEqual((await service.readEditorJoin(id,participant)).projectNames,{});
  assert.equal((await service.read(id)).event.entries.length,0);
  await service.mutate({id,actor:participant,action:'add-project',operationId:'relink-after-older-unlink',
    repositoryId,repositoryUrl,projectRevision:registration.projectRevision},{joinChannel:'editor'});
  const managed=await service.readEditorJoin(id,participant);
  assert.deepEqual(managed.projectNames[repositoryId],{title:'Project',previousTitle:''});
  assert.equal(managed.registration.projectTitles,undefined);
});


test('desktop publication accepts a verified 61-emoji repository title through HTTP and durable Game Jam projections',async()=>{
 const f=fixture(),{service,store,setTime}=f,event=await register(service,creator,'unicode-title-event');
 const title='😀'.repeat(61),bytes=Buffer.from(JSON.stringify({schema:1,title}));
 const sha=createHash('sha1').update(Buffer.from(`blob ${bytes.length}\0`)).update(bytes).digest('hex');
 const github=transport(participant,url=>{
  if(url.endsWith('/pages'))return Response.json({html_url:pagesUrl,public:true,build_type:'workflow'});
  if(url.endsWith('/actions/runs/'+runId))return Response.json(workflowRun);
  assert.fail('Unexpected GitHub URL '+url);
 });
 const options={env,service,fetchImpl:async(url,init)=>{
  if(url===`https://api.github.com/repos/student/project/contents/zerohub/project.json?ref=${commit}`)
   return Response.json({type:'file',path:'zerohub/project.json',sha,size:bytes.length,encoding:'base64',content:bytes.toString('base64')});
  return github(url,init);
 },readPublishedMarker:async()=>new Response(commit+'\n'+runId)};
 const body={operationId:'unicode-title-submit',revision:event.revision,repositoryId,pagesUrl,commit,runId,entryRevision:''};
 const submit=()=>postDesktopJamSubmitResponse(desktopRequest('/api/desktop/jams/'+event.eventId+'/submit',{body}),event.eventId,options);
 const response=await submit();assert.equal(response.status,200,await response.clone().text());
 const accepted=await response.json();assert.equal(accepted.status,'submitted');
 assert.equal(store.records.get(event.eventId).state.entries[participant.id][0].title,title);
 assert.equal((await service.readEditorJoin(event.eventId,participant)).projectNames[repositoryId].title,title);
 assert.equal((await service.projectDestination(repositoryId,participant)).destination.projectTitle,title);
 setTime('2030-01-05T00:00:00Z');
 assert.equal((await service.readGalleryCards(event.eventId,undefined,{offset:0})).galleryCards[0].title,title);
 assert.deepEqual(await (await submit()).json(),accepted);
});
