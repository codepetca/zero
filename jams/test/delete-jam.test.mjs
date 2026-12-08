import test from 'node:test';
import assert from 'node:assert/strict';
import {projectVisibility} from '../project-visibility.mjs';
import {createJamService} from '../service.mjs';
import {digest, operationCounts} from '../schema.mjs';
import {fixture, creator, maintainer, participant, hostedManifest, approved, verifiedPages} from './fixtures.mjs';

const status = code => error => error.status === code;
const deleteRequest = (id, actor=creator) => ({id, actor, operationId:'delete-jam-0001', action:'delete-jam'});
const propose = (service, operationId='create-jam-0001', type='game') =>
  service.propose({actor:creator, operationId, manifest:hostedManifest({type})});

test('a revoked creator can delete a cancelled Zero-hosted jam without releasing its existing project hold', async () => {
  let pro = true;
  const {service, store} = fixture({jamDeletionEnabled:true, canCreateJam:() => pro});
  const proposal = await propose(service);
  const id = proposal.eventId;
  const unrelated = await propose(service, 'create-another-jam');
  assert.equal((await service.readOverview(id, creator)).canDeleteJam, true);
  assert.equal((await service.readOverview(id, participant)).canDeleteJam, undefined);
  assert.equal((await service.readOverview(id, maintainer)).canDeleteJam, undefined);
  for (const actor of [participant, maintainer]) {
    await assert.rejects(service.mutate(deleteRequest(id, actor)), status(403));
  }
  const join = {id, actor:participant, operationId:'join-before-delete', action:'join', revision:proposal.revision,
    repositoryUrl:'https://github.com/student/project'};
  const joined = await service.mutate(join);
  await service.mutate({id, actor:creator, operationId:'cancel-before-delete', action:'cancel', reason:'Fixture cancellation'});
  pro = false;
  const request = deleteRequest(id);
  const deleted = await service.mutate(request);
  assert.deepEqual(deleted, {eventId:id, operationId:request.operationId, status:'deleted'});
  assert.deepEqual(await service.mutate(request), deleted);
  assert.deepEqual(await service.mutate(join), joined);
  assert.deepEqual(await service.settle({actor:creator, scope:id, operationId:request.operationId, payload:{action:request.action}}),
    {...deleted, scope:id, settlement:'applied'});
  const disabled = createJamService({store, verifySource:async () => {throw new Error('Unexpected source lookup');}});
  assert.deepEqual(await disabled.mutate(request), deleted);
  assert.equal((await disabled.list()).events[0].id, unrelated.eventId);

  for (const read of [() => service.read(id), () => service.readOverview(id, creator),
    () => service.readEditorJoin(id, participant), () => service.readModeration(id, maintainer),
    () => service.readWinnerSelection(id, creator), () => service.readGalleryCards(id, creator, {offset:0}),
    () => service.readRepoLightEntries(id, creator)]) {
    await assert.rejects(read(), status(404));
  }
  await assert.rejects(service.readOverview(id, creator), {status:404,message:'Jam deleted'});
  await assert.rejects(service.readGalleryCards(id, creator, {offset:0}), {status:404,message:'Jam deleted'});
  await assert.rejects(service.readOverview(id, participant), {status:404,message:'Jam not found.'});
  assert.deepEqual((await service.listSummaries(creator)).hosted.map(jam => jam.id), [unrelated.eventId]);
  assert.deepEqual((await service.listSummaries()).events.map(jam => jam.id), [unrelated.eventId]);
  await assert.rejects(service.mutate({...join, operationId:'join-after-delete'}), status(404));
  await assert.rejects(service.mutate({...request, operationId:'delete-again'}), status(404));

  const snapshot = await store.snapshot();
  assert.equal((await projectVisibility(snapshot, Date.parse('2030-01-04T23:59:59Z'))).isHeld('202'), true);
  assert.equal((await projectVisibility(snapshot, Date.parse('2030-01-05T00:00:00Z'))).isHeld('202'), false);
});

test('deletion removes a released gallery and its winner from public play and ZeroHub', async () => {
  const f = fixture({jamDeletionEnabled:true, pagesBindingReader:verifiedPages});
  const {service, store} = f;
  const {eventId:id, revision} = await propose(service);
  await service.mutate({id, actor:participant, action:'join', operationId:'join-winner-0001', revision,
    repositoryUrl:'https://github.com/student/project'});
  const accepted = await service.mutate({id, actor:participant, action:'submit', operationId:'submit-winner-01', revision,
    title:'Winning game', description:'A game', demoUrl:'https://student.github.io/project/'});
  f.setTime('2030-01-05T00:00:00Z');
  await service.mutate({id, actor:creator, action:'pick-winner', operationId:'choose-winner-01',
    participantId:participant.id, revision:accepted.revision});
  const isWinner = async () => (await projectVisibility(await store.snapshot(), Date.parse('2030-01-05T00:00:00Z')))
    .isGameJamWinner('202', '33');
  assert.equal(await isWinner(), true);
  assert.ok(await service.readPublicPlayEntry(id, participant.id));

  await service.mutate(deleteRequest(id));
  assert.equal(await isWinner(), false);
  assert.equal(await service.readPublicPlayEntry(id, participant.id), null);
});

test('deletion obeys the rollout switch and leaves archived GitHub-hosted events intact', async () => {
  const off = fixture();
  const {eventId} = await propose(off.service, 'create-app-jam', 'app');
  assert.equal((await off.service.readOverview(eventId, creator)).canDeleteJam, undefined);
  await assert.rejects(off.service.mutate(deleteRequest(eventId)), status(503));
  assert.equal((await off.service.read(eventId)).event.type, 'app');

  const on = fixture({jamDeletionEnabled:true, limits:{activeJams:1}});
  await approved(on);
  await assert.rejects(on.service.mutate(deleteRequest('jam-101')), status(403));
  on.setTime('2030-01-04T00:00:00Z');
  const app = await propose(on.service, 'create-app-jam', 'app');
  await assert.rejects(propose(on.service, 'blocked-active-jam'), status(429));
  await on.service.mutate(deleteRequest(app.eventId));
  assert.equal((await propose(on.service, 'new-after-delete')).status, 'approved');
  assert.equal((await on.service.read('jam-101')).event.id, 'jam-101');
});

test('a join verified before deletion cannot commit after it', async () => {
  let releaseJoin, reachJoin;
  const joining = new Promise(resolve => {reachJoin = resolve;});
  const f = fixture({jamDeletionEnabled:true, verifyRepository:async () => {
    await new Promise(resolve => {releaseJoin = resolve; reachJoin();});
    return {repository:{id:'202',ownerId:participant.id,fullName:'student/project'}};
  }});
  const {eventId:id, revision} = await propose(f.service);
  const pending = f.service.mutate({id, actor:participant, operationId:'pending-join-01',
    action:'join', revision, repositoryUrl:'https://github.com/student/project'});
  await joining;
  try {
    await f.service.mutate(deleteRequest(id));
  } finally {
    releaseJoin();
  }
  await assert.rejects(pending, status(404));
  assert.deepEqual((await f.store.read(id)).state.registrations, {});
});

test('the terminal deletion receipt fits after all ordinary moderation slots are used', async () => {
  const {service, store} = fixture({jamDeletionEnabled:true, limits:{participants:1}});
  const {eventId:id} = await propose(service);
  const moderation = (actor, action, operationId) => service.mutate({id, actor, action, operationId, reason:'Fixture moderation'});
  for (let attempt=0; attempt<2; attempt++) {
    await moderation(maintainer, 'suspend', `fixture-suspend-${attempt}`);
    await moderation(maintainer, 'resume', `fixture-resume-${attempt}`);
  }
  await moderation(creator, 'cancel', 'fixture-cancel');
  const before = (await store.read(id)).state;
  assert.equal(operationCounts(before).safety, 3);
  const request = deleteRequest(id);
  assert.equal((await service.mutate(request)).status, 'deleted');
  const after = (await store.read(id)).state;
  assert.equal(operationCounts(after).safety, 4);
  assert.deepEqual(after.history.slice(0, -1), before.history);
  assert.deepEqual(await service.mutate(request), {eventId:id, operationId:request.operationId, status:'deleted'});
});

test('a deletion closed by an earlier reader keeps its original not-applied receipt', async () => {
  const {service, store} = fixture({jamDeletionEnabled:true});
  const {eventId:id} = await propose(service);
  const request = deleteRequest(id);
  const payload = {action:request.action};
  const snapshot = await store.snapshot();
  snapshot.settlements.operations[`${id}:${creator.id}:${request.operationId}`] = {
    scope:id, actorId:creator.id, operationId:request.operationId,
    payloadDigest:digest({invalidJSON:JSON.stringify(payload)}), settledAt:Date.parse('2030-01-02T12:00:00Z')
  };
  assert.equal(await store.compareAndSwap(null, snapshot.revision, null, {settlements:snapshot.settlements}), true);
  const result = await service.mutate(request);
  assert.equal(result.settlement, 'not-applied');
  assert.deepEqual(await service.settle({actor:creator, scope:id, operationId:request.operationId, payload}), result);
  assert.equal((await service.readOverview(id, creator)).event.moderation.status, 'active');
});
