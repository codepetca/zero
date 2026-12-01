import test from 'node:test';
import assert from 'node:assert/strict';
import {creator, fixture, hostedManifest, maintainer, participant, verifiedPages} from './fixtures.mjs';
import {projectVisibility} from '../project-visibility.mjs';

async function game(options={}) {
  const registry=fixture({pagesBindingReader:verifiedPages,scheduleEditsEnabled:true,lateSubmissionEditsEnabled:true,...options});
  const manifest=hostedManifest({style:{theme:'violet',backdrop:'stars'}});
  const {eventId:id,revision}=await registry.service.propose({actor:creator,operationId:'create-schedule-jam',manifest});
  const edit=(schedule,overrides={})=>registry.service.mutate({
    id,actor:creator,operationId:'edit-schedule-jam',action:'edit-schedule',revision,schedule,...overrides
  });
  return {...registry,id,revision,edit};
}

test('schedule edits are disabled during the reader compatibility rollout', async () => {
  const {service,id,revision,edit}=await game({scheduleEditsEnabled:false});
  assert.equal((await service.read(id,creator)).canEditSchedule,undefined);
  await assert.rejects(edit({galleryRevealAt:'2030-01-06T00:00:00Z'}),{status:503});
  assert.equal((await service.read(id)).event.revision,revision);
});

test('late deadline edits can stay off during rollout while regular schedule edits work',async()=>{
  const {service,id,edit}=await game({lateSubmissionEditsEnabled:false});
  const detail=await service.readOverview(id,creator);
  assert.equal(detail.canEditSchedule,true);
  assert.equal(detail.canEditLateSubmissions,undefined);
  await assert.rejects(edit({lateSubmissionsCloseAt:'2030-01-06T00:00:00Z'}),{status:503});
  assert.equal((await edit({galleryRevealAt:'2030-01-06T00:00:00Z'})).status,'schedule-updated');
});

test('the owner edits upcoming times in the same jam and can recover the receipt after reveal', async () => {
  const {service,id,revision,edit,setTime}=await game();
  assert.equal((await service.read(id,creator)).canEditSchedule,true);
  assert.equal((await service.read(id,participant)).canEditSchedule,undefined);
  assert.equal((await service.read(id)).canEditSchedule,undefined);
  const schedule={submissionsCloseAt:'2030-01-03T18:00:00Z',galleryRevealAt:'2030-01-04T00:00:00Z'};
  for(const actor of [participant,maintainer]) await assert.rejects(edit(schedule,{actor}),{status:403});

  const result=await edit(schedule);
  assert.equal(result.eventId,id);
  assert.equal(result.status,'schedule-updated');
  assert.notEqual(result.revision,revision);
  const {event}=await service.read(id);
  assert.equal(event.revision,result.revision);
  assert.equal(event.schedule.submissionsCloseAt,'2030-01-03T18:00:00.000Z');
  assert.equal(event.schedule.galleryRevealAt,'2030-01-04T00:00:00.000Z');
  assert.equal(event.schedule.registrationClosesAt,'2030-01-03T00:00:00.000Z');
  assert.deepEqual(event.style,{theme:'violet',backdrop:'stars'});
  assert.deepEqual(event.approvalHistory.map(item=>item.revision),[revision,result.revision]);
  assert.equal(event.approvalHistory[0].manifest.schedule.submissionsCloseAt,'2030-01-04T00:00:00.000Z');

  setTime('2030-01-04T00:00:00Z');
  assert.equal((await service.read(id,creator)).canEditSchedule,undefined);
  assert.deepEqual(await edit(schedule),result);
  await assert.rejects(edit({galleryRevealAt:'2030-01-05T00:00:00Z'},{
    revision:result.revision,operationId:'move-revealed-gallery'
  }),{status:409});
});

test('passed dates, already-passed destinations, and stale or inconsistent edits are rejected', async () => {
  const {service,id,revision,edit,setTime}=await game();
  setTime('2030-01-03T00:00:00Z');
  await assert.rejects(edit({registrationClosesAt:'2030-01-03T12:00:00Z'}),{status:409});
  await assert.rejects(edit({submissionsCloseAt:'2030-01-03T00:00:00Z'}),{status:400});
  await assert.rejects(edit({galleryRevealAt:'2030-01-04T00:00:00Z'}),{status:400});
  await assert.rejects(edit({submissionsCloseAt:'2030-01-04T00:00:00Z'}),{status:400});
  await assert.rejects(edit({theme:'ocean'}),{status:400});
  assert.equal((await service.read(id)).event.revision,revision);

  const result=await edit({galleryRevealAt:'2030-01-06T00:00:00Z'});
  await assert.rejects(edit({galleryRevealAt:'2030-01-07T00:00:00Z'},{operationId:'stale-schedule-form'}),{status:409});
  const restored=await edit({galleryRevealAt:'2030-01-05T00:00:00Z'},{
    operationId:'restore-schedule-date',revision:result.revision
  });
  const {event}=await service.read(id);
  assert.equal(new Set([revision,result.revision,restored.revision]).size,3);
  assert.equal(event.schedule.galleryRevealAt,event.approvalHistory[0].manifest.schedule.galleryRevealAt);
});

test('an edit rechecks the current deadline after a rejected concurrent write', async () => {
  const {edit,id,service,setTime,store}=await game();
  store.beforeCas=()=>{store.beforeCas=null;setTime('2030-01-04T00:00:00Z');store.bump();};
  await assert.rejects(edit({submissionsCloseAt:'2030-01-04T12:00:00Z'}),{status:409});
  assert.equal((await service.read(id)).event.schedule.submissionsCloseAt,'2030-01-04T00:00:00.000Z');
});

test('registrations and entries survive a schedule change and a selected winner survives a later gallery edit', async () => {
  const {service,store,id,revision,edit,setTime}=await game();
  await service.mutate({id,actor:participant,operationId:'schedule-test-join',action:'join',revision,
    repositoryUrl:'https://github.com/student/project'});
  const submitted=await service.mutate({id,actor:participant,operationId:'schedule-test-submit',action:'submit',revision,
    title:'First entry',description:'A tiny game',demoUrl:'https://student.github.io/project/'});

  const edited=await edit({submissionsCloseAt:'2030-01-03T12:00:00Z'});
  const {registration,entry}=await service.read(id,participant);
  assert.equal(registration.revision,revision);
  assert.equal(entry.eventRevision,revision);
  assert.equal(entry.revision,submitted.revision);
  assert.deepEqual((await service.read(id)).event.entries,[]);

  setTime('2030-01-03T12:00:00Z');
  const picked=await service.mutate({id,actor:creator,operationId:'schedule-test-winner',action:'pick-winner',
    revision:submitted.revision,participantId:participant.id});
  assert.equal(picked.status,'winner-selected');
  assert.equal((await service.read(id,creator)).canEditSchedule,true);
  await edit({galleryRevealAt:'2030-01-06T00:00:00Z'},{operationId:'move-future-gallery',revision:edited.revision});

  const oldReveal='2030-01-05T00:00:00Z';
  setTime(oldReveal);
  assert.deepEqual((await service.read(id)).event.entries,[]);
  assert.equal((await projectVisibility(await store.snapshot(),Date.parse(oldReveal))).isHeld('202'),true);
  setTime('2030-01-06T00:00:00Z');
  const {event}=await service.read(id);
  assert.deepEqual(event.entries.map(item=>[item.participantId,item.winner]),[[participant.id,true]]);
});

test('a previously settled schedule edit cannot mutate the jam', async () => {
  const {service,id,revision,edit}=await game();
  const schedule={galleryRevealAt:'2030-01-06T00:00:00Z'};
  const result=await service.settle({scope:id,actor:creator,operationId:'edit-schedule-jam',
    payload:{action:'edit-schedule',revision,schedule}});
  assert.equal(result.settlement,'not-applied');
  assert.deepEqual(await edit(schedule),result);
  assert.equal((await service.read(id)).event.revision,revision);
});

test('only the organizer can set a future late deadline, including after gallery reveal', async () => {
  const {service,id,revision,edit,setTime}=await game();
  await assert.rejects(edit({lateSubmissionsCloseAt:'2030-01-04T00:00:00Z'}),{status:400});
  await assert.rejects(edit({lateSubmissionsCloseAt:'2030-01-05T01:30:00Z'}),{status:400});
  setTime('2030-01-05T00:00:00Z');
  const schedule={lateSubmissionsCloseAt:'2030-01-05T04:00:00Z'};
  const host=await service.readOverview(id,creator);
  assert.equal(host.canEditSchedule,undefined);
  assert.equal(host.canEditLateSubmissions,true);
  for(const actor of [participant,maintainer]) {
    assert.equal((await service.readOverview(id,actor)).canEditLateSubmissions,undefined);
    await assert.rejects(edit(schedule,{actor}),{status:403});
  }
  await assert.rejects(edit({lateSubmissionsCloseAt:'2030-01-05T00:00:00Z'}),{status:400});
  await assert.rejects(edit({...schedule,galleryRevealAt:'2030-01-06T00:00:00Z'}),{status:409});
  assert.equal((await service.read(id)).event.revision,revision);
  const receipt=await edit(schedule);
  const {event}=await service.read(id);
  assert.equal(event.schedule.submissionsCloseAt,'2030-01-04T00:00:00.000Z');
  assert.equal(event.schedule.lateSubmissionsCloseAt,'2030-01-05T04:00:00.000Z');
  assert.equal(event.registrationOpen,false);
  assert.equal(event.galleryRevealed,true);
  assert.equal(event.submissionsOpen,true);
  setTime(schedule.lateSubmissionsCloseAt);
  assert.equal((await service.read(id)).event.submissionsOpen,false);
  assert.deepEqual(await edit(schedule),receipt);
  await edit({lateSubmissionsCloseAt:'2030-01-06T00:00:00Z'},{operationId:'reopen-late-window',revision:receipt.revision});
  assert.equal((await service.read(id)).event.submissionsOpen,true);
});

test('a winner stays visible while late entries are accepted and changing the deadline preserves them',async()=>{
  const other={id:'34',login:'another-student'};
  const {service,id,revision,edit,setTime}=await game({verifyRepository:async({actor})=>({repository:{
    id:actor.id===participant.id?'202':'203',ownerId:actor.id,fullName:actor.login+'/project'
  }})});
  const submit=(actor,revision,operationId)=>service.mutate({id,actor,operationId,action:'submit',revision,
    title:'Game',description:'A small game',demoUrl:`https://${actor.login}.github.io/project/`});
  for(const actor of [participant,other])
    await service.mutate({id,actor,operationId:'join-before-deadline',action:'join',revision,repositoryUrl:`https://github.com/${actor.login}/project`});
  const early=await submit(participant,revision,'submit-regular-entry');
  setTime('2030-01-05T00:00:00Z');
  const pick=(participantId,revision,operationId)=>service.mutate({id,actor:creator,operationId,action:'pick-winner',participantId,revision});
  await pick(participant.id,early.revision,'pick-first-winner');
  const extension=await edit({lateSubmissionsCloseAt:'2030-01-06T00:00:00Z'});
  await assert.rejects(service.readWinnerSelection(id,creator),{status:409});
  assert.equal((await service.read(id)).event.entries[0].winner,true);
  const late=await submit(other,extension.revision,'submit-late-entry');
  assert.equal((await service.readPage(id,undefined,{offset:0})).event.entries.length,2);

  await edit({lateSubmissionsCloseAt:null},{operationId:'close-late-window',revision:extension.revision});
  const {event}=await service.read(id);
  assert.equal(event.submissionsOpen,false);
  assert.equal(event.schedule.lateSubmissionsCloseAt,undefined);
  assert.deepEqual(event.entries.map(entry=>entry.participantId),[participant.id,other.id]);
  await pick(other.id,late.revision,'choose-late-winner');
  assert.equal((await service.read(id)).event.entries.find(entry=>entry.participantId===other.id).winner,true);
});
