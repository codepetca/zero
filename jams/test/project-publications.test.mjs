import test from 'node:test';
import assert from 'node:assert/strict';
import {projectVisibility} from '../project-visibility.mjs';
import {fixture,creator,participant,maintainer,hostedManifest,verifiedPages} from './fixtures.mjs';
import {createJamService} from '../service.mjs';

const commit='a'.repeat(40), pagesUrl='https://student.github.io/project/';
async function setup() {
  const f=fixture({jamDeletionEnabled:true,pagesBindingReader:verifiedPages});
  f.service=createJamService({store:f.store,verifySource:async()=>{},verifyRepository:async({actor})=>({repository:{id:'202',ownerId:actor.id,fullName:`${actor.login}/project`}}),pagesBindingReader:verifiedPages,canCreateJam:()=>true,maintainerIds:[maintainer.id],jamDeletionEnabled:true,jamProjectListingsEnabled:true,now:()=>f.clock});
  f.clock=Date.parse('2030-01-02T12:00:00Z');
  f.setTime=value=>{f.clock=typeof value==='number'?value:Date.parse(value);};
  const {eventId:id,revision}=await f.service.propose({actor:creator,operationId:'publication-create',manifest:hostedManifest()});
  await f.service.mutate({id,revision,actor:participant,operationId:'publication-join',action:'join',repositoryId:'202',repositoryUrl:'https://github.com/student/project'},{joinChannel:'editor'});
  const result=await f.service.mutate({id,revision,actor:participant,operationId:'publication-submit',action:'submit',publication:{repositoryId:'202',commit,runId:'30',pagesUrl,entryRevision:''}},
    {verifyPublication:async()=>({commit,runId:'30',pagesUrl,title:'My game'})});
  return {...f,id,revision,entryRevision:result.revision};
}
const remove=f=>f.service.mutate({id:f.id,actor:creator,operationId:'publication-delete',action:'delete-jam'});

test('completed active game qualifies after final close and reveal; deletion denies attributed listings',async()=>{
  const f=await setup();
  f.setTime('2030-01-04T23:59:59Z');assert.deepEqual(await f.service.listProjectPublications(),[]);
  f.setTime('2030-01-05T00:00:00Z');
  const [item]=await f.service.listProjectPublications();
  assert.equal(item.eligibleAt,'2030-01-05T00:00:00.000Z');
  assert.equal(item.entryRevision,f.entryRevision);
  f.setTime('2030-01-06T00:00:00Z');await remove(f);
  assert.deepEqual(await f.service.listProjectPublications(),[]);
  assert.deepEqual(await f.service.listDeletedGameJams(),[f.id]);
  const visibility=await projectVisibility(await f.store.snapshot(),f.clock);
  assert.deepEqual(visibility.deletedGameJamIds(),[f.id]);
  assert.equal(visibility.isHeld('202'),false);
  assert.equal(visibility.isProjectListingHeld({repositoryId:'202',jamReleaseKey:`${f.id}:${f.entryRevision}`}),true);
  assert.equal(visibility.isProjectListingHeld({repositoryId:'202'}),false);
  assert.equal(await f.service.readPublicPlayEntry(f.id,participant.id),null);
});

test('early deletion removes all event holds, retaining separate event holds and private retry receipts',async()=>{
  const f=await setup();
  await remove(f);
  const visibility=await projectVisibility(await f.store.snapshot(),f.clock);
  assert.equal(visibility.isHeld('202'),false);
  assert.deepEqual(visibility.heldProjectListingRepositoryIds(),[]);
  assert.equal(visibility.isProjectListingHeld({repositoryId:'202',jamReleaseKey:`${f.id}:${f.entryRevision}`}),true);
  assert.deepEqual(await f.service.listProjectPublications(),[]);
  assert.equal((await remove(f)).status,'deleted');
  const other=await f.service.propose({actor:creator,operationId:'other-jam-create',manifest:hostedManifest()});
  await f.service.mutate({id:other.eventId,revision:other.revision,actor:participant,operationId:'other-jam-join',action:'join',repositoryUrl:'https://github.com/student/project'});
  const combined=await projectVisibility(await f.store.snapshot(),f.clock);
  assert.equal(combined.isHeld('202'),true);
  assert.equal(combined.isProjectListingHeld({repositoryId:'202'}),true);
});

test('a later late deadline gates listing even after gallery opening',async()=>{
  const f=await setup();
  const state=f.store.records.get(f.id).state;
  for(const proposal of [...state.proposals,state.accepted])proposal.manifest.schedule.lateSubmissionsCloseAt='2030-01-06T00:00:00.000Z';
  f.setTime('2030-01-05T12:00:00Z');assert.deepEqual(await f.service.listProjectPublications(),[]);
  f.setTime('2030-01-06T00:00:00Z');assert.equal((await f.service.listProjectPublications())[0].eligibleAt,'2030-01-06T00:00:00.000Z');
});

test('deleted app jams are not reported as deleted game jams',async()=>{
  const f=await setup();
  const app=await f.service.propose({actor:creator,operationId:'app-jam-create',manifest:hostedManifest({type:'app'})});
  await f.service.mutate({id:app.eventId,revision:app.revision,actor:participant,operationId:'app-jam-join',action:'join',repositoryUrl:'https://github.com/student/project'});
  await f.service.mutate({id:app.eventId,actor:creator,operationId:'app-jam-delete',action:'delete-jam'});
  assert.deepEqual(await f.service.listDeletedGameJams(),[]);
  const visibility=await projectVisibility(await f.store.snapshot(),f.clock);
  assert.deepEqual(visibility.deletedGameJamIds(),[]);
  assert.equal(visibility.isHeld('202'),true);
});

test('tombstone reads obey scoped cancellation',async()=>{
  const f=await setup(),controller=new AbortController();controller.abort();
  await assert.rejects(f.service.listDeletedGameJams({signal:controller.signal}),{status:503});
});
