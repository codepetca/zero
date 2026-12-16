import test from 'node:test';
import assert from 'node:assert/strict';
import zeroApp from '../../extension/src/github-app/config.json' with {type:'json'};
import {hubConfig,newSession} from '../lib/hub-github-auth.mjs';
import {getJamRepoLightResponse,postJamRepoLightResponse} from '../lib/jams-http.mjs';
import {JamError} from '../../jams/schema.mjs';

const now=1_800_000_000_000;
const jamId='jam-zero-'+'a'.repeat(32);
const zeroOrigin='http://127.0.0.1:3000',reportOrigin='https://reports.example.test';
const token='rl_v2_123e4567-e89b-42d3-a456-426614174000.'+'b'.repeat(43);
const env={NODE_ENV:'test',ZERO_JAMS_ENABLED:'1',ZERO_HUB_ORIGIN:zeroOrigin,
  ZERO_HUB_GITHUB_CLIENT_ID:zeroApp.clientId,ZERO_HUB_GITHUB_CLIENT_SECRET:'client-secret'.repeat(3),
  ZERO_HUB_GITHUB_SESSION_SECRET:'c'.repeat(64),
  ZERO_JAM_REPOLIGHT_CONNECTION:JSON.stringify({organizerId:'123',origin:reportOrigin,installationRef:'zero-123',key:token}),
};
const organizer={id:123,login:'host'};
const {session,cookie}=newSession('ghu_'+'a'.repeat(24),organizer,28800,hubConfig(env),now);
const revisionA='d'.repeat(64),revisionB='e'.repeat(64);
const analysisA='123e4567-e89b-42d3-a456-426614174001',analysisB='123e4567-e89b-42d3-a456-426614174002';
const source=(index,state)=>({state,login:'student',startsAt:'2027-01-15T00:00:00.000Z',timezone:'UTC',
  receipt:{eventId:jamId,repositoryId:index===0?'200':'201',repositoryUrl:index===0?'https://github.com/student/first':'https://github.com/student/second',
    commitSha:(index===0?'f':'1').repeat(40),pagesRunId:index===0?'500':'501',acceptedAt:'2027-01-16T01:00:00.000Z'}});
function request(body,headers={}) {
  return new Request(zeroOrigin+'/api/jams/'+jamId+'/repolight',{
    ...(body?{method:'POST',body:JSON.stringify(body)}:{}),
    headers:{Origin:zeroOrigin,Cookie:cookie.split(';')[0],'X-Hub-CSRF':session.csrf,'Content-Type':'application/json',...headers},
  });
}

test('an organizer queues immutable entry revisions, and a late result is returned as superseded',async()=>{
  let current=revisionA, replaceOnFirstDispatch=true;
  const sent=[];
  const options={env,now,service:{
    readRepoLightEntries:async (id,actor)=>{assert.equal(id,jamId);assert.equal(actor.id,'123');return [{revision:current}];},
    readRepoLightSource:async (id,actor,{participantId,revision,replayOnly})=>{
      assert.equal(id,jamId);assert.deepEqual(actor,{id:'123',login:'host'});assert.equal(participantId,'321');
      if(!replayOnly&&revision!==current)throw new JamError(409,'This entry changed. Refresh the submissions.');
      return source(revision===revisionA?0:1,revision===current?'current':'superseded');
    },
  },fetchImpl:async (url,init)=>{
    if(url==='https://api.github.com/user')return Response.json(organizer);
    assert.equal(url,reportOrigin+'/api/integrations/zero/jam-analyses');
    assert.equal(init.redirect,'error');
    assert.equal(init.headers.Authorization,'Bearer '+token);
    const body=JSON.parse(init.body);
    sent.push(body);
    if(replaceOnFirstDispatch){current=revisionB;replaceOnFirstDispatch=false;}
    return Response.json({analysisId:body.sourceRevisionRef===revisionA?analysisA:analysisB,
      sourceRevisionRef:body.sourceRevisionRef,status:'queued'},{status:202});
  }};
  const list=await getJamRepoLightResponse(request(),jamId,options);
  assert.equal(list.headers.get('cache-control'),'no-store');
  assert.deepEqual((await list.json()).entries,[{revision:revisionA}]);
  const submit=(revision,extra)=>postJamRepoLightResponse(request({participantId:'321',revision,...extra}),jamId,options);
  const a=await submit(revisionA);
  assert.deepEqual(await a.json(),{configured:true,revision:revisionA,status:'queued',state:'superseded',reportUrl:reportOrigin+'/workspace/reports?analysis='+analysisA});
  assert.equal((await submit(revisionA)).status,409);
  const b=await submit(revisionB);
  assert.deepEqual(await b.json(),{configured:true,revision:revisionB,status:'queued',state:'current',reportUrl:reportOrigin+'/workspace/reports?analysis='+analysisB});
  const reopen=await submit(revisionA,{replayOnly:true});
  assert.equal((await reopen.json()).reportUrl,reportOrigin+'/workspace/reports?analysis='+analysisA);
  assert.equal(sent[0].subjectRef,sent[1].subjectRef);
  assert.notEqual(sent[0].sourceRevisionRef,sent[1].sourceRevisionRef);
  assert.deepEqual(sent.map(item=>item.receipt.repositoryId),['200','201','200']);
  assert.equal(sent[0].request.period.endAt,'2027-01-16T01:00:00.001Z');
  assert.deepEqual(sent[2],{...sent[0],replayOnly:true});
});

test('the browser cannot choose the source and a changed GitHub actor cannot dispatch a report',async()=>{
  const options={env,now,service:{},fetchImpl:async url=>{
    assert.equal(url,'https://api.github.com/user');
    return Response.json({id:456,login:'another-user'});
  }};
  const body={participantId:'321',revision:revisionA};
  assert.equal((await postJamRepoLightResponse(request({...body,repositoryUrl:'https://github.com/other/project'}),jamId,options)).status,400);
  assert.equal((await postJamRepoLightResponse(request(body,{'X-Hub-CSRF':'incorrect'}),jamId,options)).status,403);
  assert.equal((await postJamRepoLightResponse(request(body),jamId,options)).status,401);
});
