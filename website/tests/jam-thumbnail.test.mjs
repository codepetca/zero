import test from 'node:test';
import assert from 'node:assert/strict';
import zeroApp from '../../extension/src/github-app/config.json' with {type:'json'};
import patterns from '../../extension/src/project-pattern.js';
import {jamThumbnailResponse} from '../lib/jam-thumbnail.mjs';
import {jamThumbnailPath} from '../lib/jam-thumbnail-path.mjs';
import {projectPlayRef} from '../lib/hub-play-reference.mjs';
import {getJamResponse} from '../lib/jams-http.mjs';
import {fixture,creator,participant,hostedManifest} from '../../jams/test/fixtures.mjs';

const commit='a'.repeat(40),bytes=Buffer.from('checked PNG bytes');
const image={repositoryFullName:'student/project',commitSha:commit,path:'zerohub/thumbnail.png',sha:'b'.repeat(40)};
const env={NODE_ENV:'test',ZERO_JAMS_ENABLED:'1'};
async function setup() {
 const f=fixture();
 const {eventId:id,revision}=await f.service.propose({actor:creator,operationId:'image-create',manifest:hostedManifest()});
 await f.service.mutate({id,revision,actor:participant,operationId:'image-join',action:'join',repositoryUrl:'https://github.com/student/project'});
 await f.service.mutate({id,revision,actor:participant,operationId:'image-submit',action:'submit',publication:{repositoryId:'202',commit,runId:'30',pagesUrl:'https://student.github.io/project/',entryRevision:''}},
   {verifyPublication:async()=>({commit,runId:'30',pagesUrl:'https://student.github.io/project/',title:'Accepted game',thumbnail:image})});
 f.setTime('2030-01-05T00:00:00Z');
 const entry=await f.service.readPublicPlayEntry(id,participant.id),ref=projectPlayRef('jam',entry);
 const now=()=>Date.parse('2030-01-05T00:00:00Z');
 const visibilityReader=async()=>({revision:'a'.repeat(40),observedAt:now(),isHeld:()=>false});
 const destinationReader=async()=>({repositoryId:'202',ownerId:participant.id,repositoryUrl:'https://github.com/student/project',owner:'student',repo:'project'});
 let reads=0;
 const options={env,service:f.service,now,visibilityReader,destinationReader,readThumbnail:async(identity)=>{reads++;assert.deepEqual(identity,image);return bytes;}};
 const read=(overrides={},reference=ref)=>jamThumbnailResponse(new Request('https://zero.test'+jamThumbnailPath(reference)),{...options,...overrides});
 return {...f,id,ref,options,read,reads:()=>reads};
}

test('cover uses accepted entry identity and no-store same-origin PNG response',async()=>{
 const f=await setup(),response=await f.read();
 assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'image/png');assert.equal(response.headers.get('cache-control'),'no-store');
 assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);assert.equal(f.reads(),1);
 const oldRef=f.ref.replace(/\.[a-f0-9]{64}\./,'.'+'f'.repeat(64)+'.');
 assert.equal((await f.read({},oldRef)).status,404);assert.equal(f.reads(),1);
});

test('unrevealed, withdrawn, foreign-held and destination-replaced entries never yield a cover',async()=>{
 for(const cause of ['unrevealed','left','withdrawn','held','replaced','missing']) {
  const f=await setup();let override={};
  const state=f.store.records.get(f.id).state;
  if(cause==='unrevealed')f.setTime('2030-01-04T00:00:00Z');
  if(cause==='left')state.registrations[participant.id].status='left';
  if(cause==='withdrawn')state.entries[participant.id].push({...state.entries[participant.id][0],status:'withdrawn'});
  if(cause==='held')override={visibilityReader:async()=>({revision:'a'.repeat(40),observedAt:f.options.now(),isHeld:()=>true})};
  if(cause==='replaced')override={destinationReader:async()=>({...await f.options.destinationReader(),repositoryId:'999'})};
  if(cause==='missing')override={readThumbnail:async()=>null};
  assert.equal((await f.read(override)).status,404,cause);
 }
});

test('authority changes during the byte read revoke the pending cover',async()=>{
 const f=await setup();
 assert.equal((await f.read({readThumbnail:async()=>{
  f.store.records.get(f.id).state.registrations[participant.id].status='left';return bytes;
 }})).status,404);
});


test('gallery sends a local cover reference and matching derived default art without image provider reads',async()=>{
 const f=await setup();
 const galleryEnv={...env,ZERO_HUB_ORIGIN:'http://127.0.0.1:3000',ZERO_HUB_GITHUB_CLIENT_ID:zeroApp.clientId,
   ZERO_HUB_GITHUB_CLIENT_SECRET:'secret-'.repeat(6),ZERO_HUB_GITHUB_SESSION_SECRET:'a'.repeat(64)};
 const response=await getJamResponse(new Request(`http://127.0.0.1:3000/api/jams/${f.id}?view=gallery-cards`),f.id,
   {env:galleryEnv,service:f.service,now:f.options.now,getHealthStore:()=>null,fetchImpl:()=>assert.fail('gallery provider read')});
 assert.equal(response.status,200);
 const card=(await response.json()).galleryCards[0];
 assert.equal(card.thumbnailUrl,jamThumbnailPath(f.ref));
 assert.equal(card.coverPattern,patterns.projectPatternKey(patterns.projectPatternSeed('student','project')));
 assert.equal(card.title,'Accepted game');assert.equal(f.reads(),0);
 assert.doesNotMatch(JSON.stringify(card),/repositoryFullName|thumbnail.png|commitSha|github.io/);
});
