import test from 'node:test';
import assert from 'node:assert/strict';
import {creator, participant, maintainer, fixture, hostedManifest, verifiedPages} from './fixtures.mjs';
import {hostedManifestData} from '../manifest.mjs';
import {prepareJamScheduleEdit} from '../../website/lib/jam-draft.mjs';

const due='2030-01-03T00:00:00Z';
test('checkpoint validates local hour, ordering and optional schedule editing', async()=>{
  const base=hostedManifest(), make=value=>hostedManifest({...base,schedule:{...base.schedule,testPublishDueAt:value}});
  assert.equal(hostedManifestData(make(due)).schedule.testPublishDueAt,'2030-01-03T00:00:00.000Z');
  for(const value of ['2030-01-02T00:00:00Z','2030-01-04T00:00:00Z','2030-01-03T00:30:00Z'])
    assert.throws(()=>hostedManifestData(make(value)),{status:400});
  assert.throws(()=>hostedManifestData({...make(due),type:'app'}),{status:400});
  const f=fixture({scheduleEditsEnabled:true});
  const {eventId:id,revision}=await f.service.propose({actor:creator,operationId:'checkpoint-create',manifest:base});
  const edit=(schedule,revision,operationId)=>f.service.mutate({id,actor:creator,action:'edit-schedule',schedule,revision,operationId});
  const added=await edit({testPublishDueAt:due},revision,'checkpoint-add');
  const removed=await edit({testPublishDueAt:null},added.revision,'checkpoint-remove');
  assert.equal((await f.service.read(id)).event.schedule.testPublishDueAt,undefined);
  await assert.rejects(edit({testPublishDueAt:'2030-01-03T00:30:00Z'},removed.revision,'checkpoint-minute'),{status:400});
  assert.deepEqual(prepareJamScheduleEdit(base.schedule,base.timezone,{testPublishDueAt:'2030-01-02T19:00'}).changes,{testPublishDueAt:'2030-01-03T00:00:00.000Z'});
  assert.deepEqual(prepareJamScheduleEdit({...base.schedule,testPublishDueAt:due},base.timezone,{testPublishDueAt:''}).changes,{testPublishDueAt:null});
});

test('only host and joined participant see their progress; accepted history survives withdrawal and retries',async()=>{
  const f=fixture({pagesBindingReader:verifiedPages});
  const base=hostedManifest();
  const {eventId:id,revision}=await f.service.propose({actor:creator,operationId:'progress-create',manifest:{...base,schedule:{...base.schedule,testPublishDueAt:due}}});
  await f.service.mutate({id,actor:participant,operationId:'progress-join',action:'join',revision,repositoryUrl:'https://github.com/student/project'});
  const submit={id,actor:participant,operationId:'progress-submit',action:'submit',revision,title:'First',description:'Game',demoUrl:'https://student.github.io/project/'};
  const receipt=await f.service.mutate(submit);
  f.setTime(due);
  assert.deepEqual(await f.service.mutate(submit),receipt);
  await f.service.mutate({...submit,operationId:'progress-second',title:'Second'});
  await f.service.mutate({id,actor:participant,operationId:'progress-withdraw',action:'withdraw'});
  const host=await f.service.read(id,creator), own=await f.service.read(id,participant);
  assert.equal(host.canOpenOrganizer,true);
  assert.deepEqual(host.organizerProgress,[{participantId:participant.id,login:participant.login,firstAcceptedAt:'2030-01-02T12:00:00.000Z',latestAcceptedAt:'2030-01-03T00:00:00.000Z',checkpointMet:true}]);
  assert.deepEqual(own.checkpointProgress,{firstAcceptedAt:'2030-01-02T12:00:00.000Z',latestAcceptedAt:'2030-01-03T00:00:00.000Z',checkpointMet:true});
  for(const actor of [undefined,participant,maintainer]) assert.equal((await f.service.read(id,actor)).organizerProgress,undefined);
});
