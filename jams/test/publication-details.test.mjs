import test from 'node:test';
import assert from 'node:assert/strict';
import {creator,participant,fixture,hostedManifest,approved,verifiedPages} from './fixtures.mjs';
import {digest,validateState} from '../schema.mjs';
import {validateState as priorValidateState} from './fixtures/prior-manual-schema.mjs';

const commit='a'.repeat(40),repository={id:'202',ownerId:participant.id,fullName:'student/my-first_game'};
const thumbnail={repositoryFullName:repository.fullName,commitSha:commit,path:'zerohub/thumbnail.png',sha:'b'.repeat(40)};
async function setup() {
  const f=fixture({pagesBindingReader:verifiedPages,verifyRepository:async()=>({repository})});
  const {eventId:id,revision}=await f.service.propose({actor:creator,operationId:'details-create',manifest:hostedManifest()});
  await f.service.mutate({id,revision,actor:participant,operationId:'details-join',action:'join',repositoryId:repository.id,repositoryUrl:'https://github.com/'+repository.fullName},{joinChannel:'editor'});
  const state=f.store.records.get(id).state;
  const request=(operationId='details-submit')=>({id,revision,actor:participant,operationId,action:'submit',publication:{repositoryId:repository.id,commit,runId:'30',pagesUrl:'https://student.github.io/my-first_game/',entryRevision:f.store.records.get(id).state.entries[participant.id]?.at(-1)?.revision??''}});
  const verify=(details={})=>async()=>({commit,runId:'30',pagesUrl:'https://student.github.io/my-first_game/',...details});
  return {...f,id,revision,state,request,verify};
}

test('verified titles replace legacy names immutably and exact-commit cover identities survive accepted retries',async()=>{
 const f=await setup();f.state.registrations[participant.id].projectTitles={202:'Old jam name'};
 const request=f.request(),result=await f.service.mutate(request,{verifyPublication:f.verify({title:'A repository title',thumbnail})});
 const saved=f.store.records.get(f.id).state.entries[participant.id][0];
 assert.equal(saved.title,'A repository title');assert.deepEqual(saved.publishDetails,{titleSource:'repository',thumbnail});
 const state=f.store.records.get(f.id).state;state.registrations[participant.id].projectTitles={'202':'Stale old writer'};
 assert.equal((await f.service.readEditorJoin(f.id,participant)).entry.title,'A repository title');
 assert.equal((await f.service.projectDestination('202',participant)).destination.projectTitle,'A repository title');
 await assert.rejects(f.service.mutate({id:f.id,actor:participant,action:'rename-project',operationId:'details-old-rename',projectRevision:'',repositoryId:'202',title:'Wrong',previousTitle:'Stale old writer'},{joinChannel:'editor'}),{status:409});
 await assert.rejects(f.service.mutate({id:f.id,revision:f.revision,actor:participant,operationId:'details-old-submit',action:'submit',title:'Old client title',description:'old',demoUrl:'https://student.github.io/my-first_game/'}),{status:409});
 assert.deepEqual(await f.service.mutate(request,{verifyPublication:()=>assert.fail('accepted retry reverified')}),result);
 f.setTime('2030-01-05T00:00:00Z');
 assert.equal((await f.service.readGalleryCards(f.id,undefined,{offset:0})).galleryCards[0].hasThumbnail,true);
 assert.deepEqual((await f.service.readPublicPlayEntry(f.id,participant.id)).thumbnail,thumbnail);
 validateState(state,f.id);
});

test('missing manifest retains explicit legacy names and formats a new repository default',async()=>{
 for(const oldTitle of [undefined,'Custom legacy']) {
  const f=await setup();if(oldTitle)f.state.registrations[participant.id].projectTitles={202:oldTitle};
  await f.service.mutate(f.request(),{verifyPublication:f.verify()});
  const entry=f.store.records.get(f.id).state.entries[participant.id][0];
  assert.equal(entry.title,oldTitle??'My First Game');assert.equal(entry.publishDetails,undefined);
 }
});

test('legacy authored title matches repository only and repository title remains adopted after manifest removal',async()=>{
 const f=await setup();
 await f.service.mutate(f.request(),{verifyPublication:f.verify({title:'Adopted name',thumbnail})});
 const request=f.request('details-second');request.publication.entryRevision=f.store.records.get(f.id).state.entries[participant.id][0].revision;request.publication.commit='c'.repeat(40);request.publication.runId='31';
 await f.service.mutate(request,{verifyPublication:async()=>({commit:request.publication.commit,runId:'31',pagesUrl:request.publication.pagesUrl})});
 const entry=f.store.records.get(f.id).state.entries[participant.id].at(-1);
 assert.equal(entry.title,'Adopted name');assert.deepEqual(entry.publishDetails,{titleSource:'repository'});
 await f.service.mutate({id:f.id,actor:participant,operationId:'details-withdraw',action:'withdraw'});
 validateState(f.store.records.get(f.id).state,f.id);
});

test('untrusted, mismatched and malformed metadata cannot become accepted details',async()=>{
 for(const details of [{title:''},{title:'Bad\nname'},{thumbnail:{...thumbnail,commitSha:'c'.repeat(40)}},{thumbnail:{...thumbnail,repositoryFullName:'other/project'}},{thumbnail:{...thumbnail,path:'other.png'}}]) {
  const f=await setup();await assert.rejects(f.service.mutate(f.request(),{verifyPublication:f.verify(details)}),{status:503});
  assert.equal(f.store.records.get(f.id).state.entries[participant.id],undefined);
 }
});


test('publication details retain compatibility with prior manual schema-1 readers',async()=>{
 const f=fixture(),revision=await approved(f),id='jam-101';
 await f.service.mutate({id,revision,actor:participant,operationId:'prior-details-join',action:'join',repositoryId:'202',repositoryUrl:'https://github.com/student/project'},{joinChannel:'editor'});
 await f.service.mutate({id,revision,actor:participant,operationId:'prior-details-submit',action:'submit',publication:{repositoryId:'202',commit,runId:'30',pagesUrl:'https://student.github.io/project/',entryRevision:''}},
   {verifyPublication:async()=>({commit,runId:'30',pagesUrl:'https://student.github.io/project/',title:'Repository title',thumbnail:{...thumbnail,repositoryFullName:'student/project'}})});
 const state=f.store.records.get(id).state;
 assert.deepEqual(priorValidateState(state,id),validateState(state,id));
});


test('old automatic raw-slug names become the formatted default while explicit authored names stay scoped to their repository',async()=>{
 for(const title of ['my-first_game','A custom authored name']) {
  const f=await setup();
  await f.service.mutate({id:f.id,revision:f.revision,actor:participant,operationId:'details-legacy-submit',action:'submit',title,description:'Legacy description',demoUrl:'https://student.github.io/my-first_game/'});
  assert.equal((await f.service.projectDestination('202',participant)).destination.projectTitle,title==='my-first_game'?undefined:title);
  await f.service.mutate(f.request(),{verifyPublication:f.verify()});
  assert.equal(f.store.records.get(f.id).state.entries[participant.id].at(-1).title,title==='my-first_game'?'My First Game':title);
 }
});


test('adoption removes only its repository override and copied old-writer withdrawals keep the event readable',async()=>{
 const f=fixture(),revision=await approved(f),id='jam-101';
 await f.service.mutate({id,revision,actor:participant,operationId:'legacy-copy-join',action:'join',repositoryId:'202',repositoryUrl:'https://github.com/student/project'},{joinChannel:'editor'});
 f.store.records.get(id).state.registrations[participant.id].projectTitles={'202':'Legacy title','203':'Other project title'};
 await f.service.mutate({id,revision,actor:participant,operationId:'legacy-copy-submit',action:'submit',publication:{repositoryId:'202',commit,runId:'30',pagesUrl:'https://student.github.io/project/',entryRevision:''}},
  {verifyPublication:async()=>({commit,runId:'30',pagesUrl:'https://student.github.io/project/',title:'Repository title',thumbnail:{...thumbnail,repositoryFullName:'student/project'}})});
 const state=f.store.records.get(id).state,history=state.entries[participant.id],active=history[0];
 assert.deepEqual(state.registrations[participant.id].projectTitles,{'203':'Other project title'});
 // Exact base writer remove-project shape: it copies the registration name,
 // drops publicationReceipt, and retains all other accepted entry metadata.
 const {publicationReceipt:omitted,...copied}=structuredClone(active);
 const withdrawn={...copied,title:'Legacy title',status:'withdrawn',withdrawnAt:'2030-01-02T12:01:00.000Z',previousRevision:active.revision,revision:digest({oldWriter:'remove-project'})};
 history.push(withdrawn);
 assert.deepEqual(priorValidateState(state,id),validateState(state,id));
 assert.equal((await f.service.readEditorJoin(id,participant)).entry.title,'Repository title');
 assert.equal((await f.service.readEditorJoin(id,participant)).projectNames['202'].title,'Repository title');
 assert.equal((await f.service.projectDestination('202',participant)).destination.projectTitle,'Repository title');
 for(const corrupt of [entry=>{entry.demoUrl='https://other.example/';},entry=>{entry.publishDetails.thumbnail.sha='c'.repeat(40);},entry=>{entry.title='Bad\nlegacy';}]) {
  const bad=structuredClone(state);corrupt(bad.entries[participant.id][1]);
  assert.throws(()=>validateState(bad,id),{status:503});
 }
});

test('61-emoji repository titles publish, validate, recover and project without the legacy UTF-16 limit',async()=>{
 const f=await setup(),title='😀'.repeat(61),request=f.request();
 const result=await f.service.mutate(request,{verifyPublication:f.verify({title})});
 const state=f.store.records.get(f.id).state;
 assert.equal(title.length,122);assert.equal(state.entries[participant.id][0].title,title);
 validateState(state,f.id);
 assert.equal((await f.service.readEditorJoin(f.id,participant)).entry.title,title);
 assert.equal((await f.service.projectDestination('202',participant)).destination.projectTitle,title);
 assert.deepEqual(await f.service.mutate(request,{verifyPublication:()=>assert.fail('accepted retry reverified')}),result);
 f.setTime('2030-01-05T00:00:00Z');
 assert.equal((await f.service.readGalleryCards(f.id,undefined,{offset:0})).galleryCards[0].title,title);
});
