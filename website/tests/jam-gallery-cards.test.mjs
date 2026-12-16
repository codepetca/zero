import test from 'node:test';
import assert from 'node:assert/strict';
import zeroApp from '../../extension/src/github-app/config.json' with {type:'json'};
import {createJamService} from '../../jams/service.mjs';
import {digest} from '../../jams/schema.mjs';
import {creator,fixture,hostedManifest,participant,verifiedPages,approved,submission} from '../../jams/test/fixtures.mjs';
import {getJamResponse} from '../lib/jams-http.mjs';
import {projectPlayRef} from '../lib/hub-play-reference.mjs';

const env={NODE_ENV:'test',ZERO_JAMS_ENABLED:'1',ZERO_HUB_ORIGIN:'http://127.0.0.1:3000',
  ZERO_HUB_GITHUB_CLIENT_ID:zeroApp.clientId,ZERO_HUB_GITHUB_CLIENT_SECRET:'a'.repeat(32),
  ZERO_HUB_GITHUB_SESSION_SECRET:Buffer.alloc(32,7).toString('base64url')};
const reveal=Date.parse('2030-01-05T00:00:00Z');

async function gallery(count,{type='game'}={}) {
  const f=fixture({pagesBindingReader:verifiedPages});
  const {eventId:id,revision}=await f.service.propose({actor:creator,operationId:'cards-proposal',manifest:hostedManifest({type})});
  const repositoryUrl='https://github.com/student/project';
  await f.service.mutate({id,actor:participant,operationId:'cards-join',action:'join',revision,repositoryUrl});
  await f.service.mutate({id,actor:participant,operationId:'cards-submit',action:'submit',revision,
    title:'A game',description:'A game description.',demoUrl:'https://student.github.io/project/'});
  const state=f.store.records.get(id).state;
  const registration=state.registrations[participant.id],template=state.entries[participant.id][0];
  state.registrations={};state.entries={};
  const names=new Map();
  for(let i=0;i<count;i++) {
    const participantId=String(i+1000),login='student'+participantId;
    const repository={id:String(3000+i),ownerId:participantId,fullName:login+'/project'};
    const pagesUrl='https://'+login+'.github.io/project/';
    names.set('https://github.com/'+repository.fullName,repository);
    state.registrations[participantId]={...registration,id:participantId,login,repository};
    state.entries[participantId]=[{...template,participantId,login,title:'Entry '+participantId,repository,
      demoUrl:pagesUrl,revision:digest({participantId}),pagesVerification:{...template.pagesVerification,pagesUrl,
        repositoryId:repository.id,ownerId:participantId}}];
  }
  let providerCalls=0,time=reveal;
  const now=()=>time;
  const service=createJamService({store:f.store,now,verifySource:()=>assert.fail('no source verification'),
    pagesBindingReader:(...args)=>{providerCalls++;return verifiedPages(...args);}});
  const options={env,service,now,destinationReader:async url=>{
    providerCalls++;
    const repository=names.get(url);
    return {repositoryUrl:url,repositoryId:repository.id,ownerId:repository.ownerId,owner:repository.fullName.split('/')[0],repo:'project'};
  },visibilityReader:async()=>({revision:(await f.store.snapshot()).revision,observedAt:time,isHeld:()=>false})};
  function read(cursor,view='gallery-cards',override={}) {
    const url=new URL('/api/jams/'+id,env.ZERO_HUB_ORIGIN);url.searchParams.set('view',view);
    if(cursor)url.searchParams.set('cursor',cursor);
    return getJamResponse(new Request(url),id,{...options,...override});
  }
  return {f,id,state,service,read,calls:()=>providerCalls,setTime:value=>{time=value;}};
}

test('Game Jam detail loads 30 eligible public cards per page without provider checks',async()=>{
  for(const count of [0,29,30,31,60,61,200]) {
    const g=await gallery(count);
    let offset=0,cursor=null;
    const seen=[];
    do {
      const response=await g.read(cursor);assert.equal(response.status,200);
      assert.equal(response.headers.get('cache-control'),'no-store');
      const body=await response.json();
      assert.equal(body.event.title,'Jam title');assert.deepEqual(body.event.entries,[]);
      assert.equal(body.entry,null);assert.deepEqual(body.galleryPage,{offset,total:count});
      assert.equal(body.galleryCards.length,Math.min(count-offset,30));
      assert.doesNotMatch(JSON.stringify(body.galleryCards),/repository|demoUrl|github\.io|pagesVerification|revision/);
      for(const card of body.galleryCards) {
        const entry={eventId:g.id,...g.state.entries[card.participantId][0]};
        assert.equal(card.playRef,projectPlayRef('jam',entry));
        assert.equal(card.playable,true);
        seen.push(card.participantId);
      }
      offset+=body.galleryCards.length;cursor=body.nextCursor;
    } while(cursor);
    assert.deepEqual(seen,Array.from({length:count},(_,i)=>String(1000+i)));
    assert.equal(g.calls(),0);
  }
});

test('counts only revealed active entries after all holds, before taking 30, and applies the same rules at Play',async()=>{
  const g=await gallery(34);
  const hold=await g.f.service.propose({actor:{id:'888',login:'organizer'},operationId:'cards-cross-jam',
    manifest:hostedManifest({schedule:{...hostedManifest().schedule,galleryRevealAt:'2030-02-01T00:00:00Z'}})});
  g.f.store.records.get(hold.eventId).state.registrations['1000']={...g.state.registrations['1000'],revision:hold.revision};
  g.state.registrations['1001'].status='left';
  g.state.entries['1002'].push({...g.state.entries['1002'][0],status:'withdrawn'});
  delete g.state.entries['1003'][0].pagesVerification;
  g.setTime(reveal-1);
  assert.deepEqual((await (await g.read()).json()).galleryPage,{offset:0,total:0});
  const own=await g.service.readGalleryCards(g.id,{id:'1000',login:'student1000'},{offset:0});
  assert.equal(own.entry.participantId,'1000');assert.deepEqual(own.galleryCards,[]);
  g.setTime(reveal);
  const body=await (await g.read()).json();
  assert.equal(body.nextCursor,null);assert.deepEqual(body.galleryPage,{offset:0,total:30});
  assert.equal(body.galleryCards[0].participantId,'1004');
  assert.deepEqual((await g.service.listPublicPlayEntries()).map(item=>item.participantId),body.galleryCards.map(card=>card.participantId));
  for(const id of ['1000','1001','1002','1003'])assert.equal(await g.service.readPublicPlayEntry(g.id,id),null);
  for(const status of ['suspended','cancelled']) {
    g.state.moderation.status=status;g.f.store.bump();
    g.setTime(reveal-1);
    assert.deepEqual((await (await g.read()).json()).galleryCards,[]);
    assert.equal(await g.service.readPublicPlayEntry(g.id,'1004'),null);
    g.setTime(reveal);
    assert.equal((await (await g.read()).json()).galleryCards.length,30);
    assert.equal((await g.service.readPublicPlayEntry(g.id,'1004')).participantId,'1004');
  }
  assert.equal(g.calls(),0);
});

test('a registry update, foreign-view cursor or reveal horizon requires starting over',async()=>{
  const g=await gallery(31);
  await g.f.service.propose({actor:{id:'888',login:'organizer'},operationId:'cards-next-hold',
    manifest:hostedManifest({schedule:{...hostedManifest().schedule,galleryRevealAt:'2030-01-05T01:00:00Z'}})});
  const first=await (await g.read()).json();assert.equal(typeof first.nextCursor,'string');
  assert.equal((await g.read(first.nextCursor,'gallery')).status,409);
  const old=await (await g.read(null,'gallery')).json();assert.equal(old.event.entries.length,8);
  assert.equal((await g.read(old.nextCursor)).status,409);
  g.f.store.bump();assert.equal((await g.read(first.nextCursor)).status,409);
  g.setTime(reveal+59*60_000);
  const fresh=await (await g.read()).json();
  g.setTime(reveal+60*60_000);
  assert.equal((await g.read(fresh.nextCursor)).status,409);
});

test('App Jams retain current eight-candidate proofs and page through the new URL',async()=>{
  const g=await gallery(9,{type:'app'});
  const first=await (await g.read()).json();
  assert.equal(first.galleryCards,undefined);assert.equal(first.event.entries.length,8);
  const last=await (await g.read(first.nextCursor)).json();assert.equal(last.event.entries.length,1);
  assert.equal(last.nextCursor,null);assert.equal(g.calls(),18);
  assert.deepEqual(await g.service.listPublicPlayEntries(),[]);assert.equal(await g.service.readPublicPlayEntry(g.id,'1000'),null);
});

test('archived Game Jam cards retain exact source and authored demo actions and stay out of the checker',async()=>{
  const f=fixture(),revision=await approved(f),id='jam-101';
  await f.service.mutate({id,revision,actor:participant,operationId:'archive-join',action:'join'});
  await f.service.mutate(submission(revision));
  const card=(await f.service.readGalleryCards(id,undefined,{offset:0})).galleryCards[0];
  assert.equal(card.playable,false);assert.equal(card.hasDemo,true);assert.equal(card.sourceLabel,'Exact source');
  const entry=await f.service.readPublicPlayEntry(id,participant.id);
  assert.equal(entry.repository.commit,'a'.repeat(40));assert.equal(entry.demoUrl,submission(revision).demoUrl);
  assert.deepEqual(await f.service.listPublicPlayEntries(),[]);
});

test('stored health marks a playable card and never overrides fresh registry authority',async()=>{
  const g=await gallery(1);
  const site={status:'unreachable',checkedAt:new Date(reveal).toISOString()};
  const getHealthStore=()=>({async getMany(refs){assert.equal(refs.length,1);return new Map([[refs[0],site]]);}});
  const body=await (await g.read(null,'gallery-cards',{getHealthStore})).json();
  assert.equal(body.galleryCards[0].siteStatus,'unreachable');
  assert.equal(body.galleryPage.total,1);
  const stale=await g.read(null,'gallery-cards',{getHealthStore:()=>({async getMany(){g.f.store.bump();return new Map();}})});
  assert.equal(stale.status,409);
  assert.equal(g.calls(),0);
});
