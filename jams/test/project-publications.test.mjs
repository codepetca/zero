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

test('publication listing waits for close and reveal and preserves editor receipt fields',async()=>{
  const f=await setup();
  f.setTime('2030-01-04T23:59:59Z');assert.deepEqual(await f.service.listProjectPublications(),[]);
  f.setTime('2030-01-05T00:00:00Z');
  const [item]=await f.service.listProjectPublications();
  assert.deepEqual(item,{eventId:f.id,entryRevision:f.entryRevision,eligibleAt:'2030-01-05T00:00:00.000Z',submittedAt:'2030-01-02T12:00:00.000Z',repositoryId:'202',repositoryUrl:'https://github.com/student/project',accountId:'33',title:'My game',author:'student',pagesUrl,commit,runId:'30',repositoryTitle:true});
  f.setTime('2030-01-06T00:00:00Z');await remove(f);
  assert.equal((await f.service.listProjectPublications())[0].eligibleAt,item.eligibleAt);
});

test('deletion releases only eligible current repositories and respects another jam hold',async()=>{
  const f=await setup();
  await remove(f);
  assert.equal((await projectVisibility(await f.store.snapshot(),f.clock)).isHeld('202'),true);
  assert.equal((await projectVisibility(await f.store.snapshot(),f.clock,{releaseDeletedEntries:true})).isHeld('202'),false);
  assert.equal((await f.service.listProjectPublications())[0].eligibleAt,'2030-01-02T12:00:00.000Z');
  assert.equal(await f.service.readPublicPlayEntry(f.id,participant.id),null);
  const other=await f.service.propose({actor:creator,operationId:'other-jam-create',manifest:hostedManifest()});
  await f.service.mutate({id:other.eventId,revision:other.revision,actor:participant,operationId:'other-jam-join',action:'join',repositoryUrl:'https://github.com/student/project'});
  assert.deepEqual(await f.service.listProjectPublications(),[]);
});

test('withdrawn and suspended before deletion cannot release a publication',async()=>{
  for(const action of ['leave','suspend','cancel']) {
    const f=await setup();
    await f.service.mutate({id:f.id,actor:action==='leave'?participant:maintainer,operationId:`publication-${action}`,action,...(action!=='leave'?{reason:'Review'}:{})});
    await remove(f);
    assert.deepEqual(await f.service.listProjectPublications(),[]);
    assert.equal((await projectVisibility(await f.store.snapshot(),f.clock,{releaseDeletedEntries:true})).isHeld('202'),true);
  }
});

test('a later late deadline gates listing even after gallery opening',async()=>{
  const f=await setup();
  const state=f.store.records.get(f.id).state;
  for(const proposal of [...state.proposals,state.accepted])proposal.manifest.schedule.lateSubmissionsCloseAt='2030-01-06T00:00:00.000Z';
  f.setTime('2030-01-05T12:00:00Z');assert.deepEqual(await f.service.listProjectPublications(),[]);
  f.setTime('2030-01-06T00:00:00Z');assert.equal((await f.service.listProjectPublications())[0].eligibleAt,'2030-01-06T00:00:00.000Z');
});

test('an entry without editor publication receipt cannot release a deleted event hold',async()=>{
  const f=await setup();
  const entry=f.store.records.get(f.id).state.entries[participant.id][0];
  delete entry.publicationReceipt;delete entry.publishDetails;
  await remove(f);
  assert.deepEqual(await f.service.listProjectPublications(),[]);
  assert.equal((await projectVisibility(await f.store.snapshot(),f.clock,{releaseDeletedEntries:true})).isHeld('202'),true);
});

test('creator cancellation permits deletion release, but cannot bypass suspension',async()=>{
  const f=await setup();
  await f.service.mutate({id:f.id,actor:creator,operationId:'owner-cancel-001',action:'cancel',reason:'Closing'});
  f.setTime('2030-01-06T00:00:00Z');await remove(f);
  assert.equal((await f.service.listProjectPublications())[0].eligibleAt,'2030-01-06T00:00:00.000Z');
  const blocked=await setup();
  await blocked.service.mutate({id:blocked.id,actor:maintainer,operationId:'moderator-suspend',action:'suspend',reason:'Review'});
  await blocked.service.mutate({id:blocked.id,actor:creator,operationId:'owner-cancel-001',action:'cancel',reason:'Closing'});
  await remove(blocked);
  assert.deepEqual(await blocked.service.listProjectPublications(),[]);
  assert.equal((await projectVisibility(await blocked.store.snapshot(),blocked.clock,{releaseDeletedEntries:true})).isHeld('202'),true);
});
