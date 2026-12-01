import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,creator,hostedManifest,participant} from './fixtures.mjs';

test('rollback reader preserves saved checkpoint history and rejects new checkpoint writes',async()=>{
  const f=fixture({scheduleEditsEnabled:true});
  const base=hostedManifest();
  const testPublishDueAt='2030-01-03T00:00:00.000Z';
  await assert.rejects(f.service.propose({actor:creator,operationId:'rollback-block-create',
    manifest:{...base,schedule:{...base.schedule,testPublishDueAt}}}),{status:409});
  const {eventId:id,revision}=await f.service.propose({actor:creator,operationId:'rollback-reader-proposal',manifest:base});
  const {state}=await f.store.read(id);
  for(const proposal of [...state.proposals,state.accepted])proposal.manifest.schedule.testPublishDueAt=testPublishDueAt;
  assert.equal(await f.store.compareAndSwap(id,(await f.store.snapshot()).revision,state),true);
  const details=await f.service.read(id);
  assert.equal(details.event.schedule.testPublishDueAt,testPublishDueAt);
  assert.equal(details.event.approvalHistory[0].manifest.schedule.testPublishDueAt,testPublishDueAt);
  const edit={id,actor:creator,action:'edit-schedule',revision};
  await assert.rejects(f.service.mutate({...edit,operationId:'rollback-block-edit',schedule:{testPublishDueAt:null}}),{status:409});
  const updated=await f.service.mutate({...edit,operationId:'rollback-retain-edit',
    schedule:{submissionsCloseAt:'2030-01-04T01:00:00Z'}});
  assert.equal(updated.status,'schedule-updated');
  assert.equal((await f.service.read(id)).event.schedule.testPublishDueAt,testPublishDueAt);

  const editor={joinChannel:'editor'},repositoryId='202';
  await f.service.mutate({id,actor:participant,action:'join',operationId:'rollback-editor-join',
    revision:updated.revision,repositoryId,repositoryUrl:'https://github.com/student/project'},editor);
  const operationId='rollback-editor-rename';
  const payload={action:'rename-project',projectRevision:'',repositoryId,title:'Named game',previousTitle:''};
  assert.equal((await f.service.mutate({id,actor:participant,operationId,...payload},editor)).status,'project-renamed');
  assert.equal((await f.service.settle({scope:id,actor:participant,operationId,payload})).settlement,'applied');
});
