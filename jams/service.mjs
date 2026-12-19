import patternRules from '../extension/src/project-pattern.js';
import publishRules from '../extension/src/project-publish-details.js';
import {projectVisibility} from './project-visibility.mjs';
import {publicationEntries} from './project-publications.mjs';
import {submissionDeadline} from './schedule.mjs';
import {canPickGameJamWinner, eligibleGameJamEntry, gameJamWinningEntry, onTimePages} from './winner.mjs';
import {JamError, LIMITS, PRO_AUTO_APPROVAL, ID, SHA, ACCOUNT, DELETION_RECORD_BYTES, SAFETY_SLOT_BYTES, safetySlots, operationCounts, stateBudget, actorIdentity, digest, httpsUrl, fail, keys, manifestData, hostedManifestData, repositoryData, participantRepositoryData, registrationRepositories, pagesVerificationData, publicationReceiptData, publicationDetailsData, repositoryUrl, validateState, validateSettlements} from './schema.mjs';
export {JamError} from './schema.mjs';

// Trusted in-process provenance, deliberately absent from JSON and object spreads.
// HTTP must retain this exact result until its final complete-authority check.
export const JAM_PROJECTION_REVISION=Symbol('ZeroJams projection revision');
// Server-only routing metadata. It is never a public cursor or cached authority.
export const GAME_GALLERY_PAGE_SIZE=30;
export const JAM_PAGE_METADATA=Symbol('ZeroJams gallery page metadata');
function taggedProjection(result,revision) {
  if(typeof revision!=='string'||!SHA.test(revision))fail(503,'Project visibility is unavailable.');
  return Object.defineProperty(result,JAM_PROJECTION_REVISION,{value:revision});
}

import {requestPayload,requestDigest,legacyRequestDigest,REVIEW,MODERATION,SAFETY,GAME_PROJECT_ACTIONS} from './requests.mjs';
const isDeleted = state => state?.moderation.status==='deleted';
const ownsHostedJam = (state,actor) => state?.hosting==='zero'&&actor?.id===state.creator.id;
function requireExistingJam(state,actor) {
  if(!state)fail(404,'Jam not found.');
  if(isDeleted(state))fail(404,ownsHostedJam(state,actor)?'Jam deleted':'Jam not found.');
}
const operationKey = (actor,id) => `${actor.id}:${id}`;
const DISCOVERY_TIMEOUT_MS=18_000;
const discoveryUnavailable=()=>fail(503,'Project visibility is unavailable.');
// A rejected ref update is known not to have committed. Spread retrying
// participants out so synchronized requests are less likely to collide again.
// This is not a queue or a fleet-wide admission guarantee.
function waitAfterRejectedUpdate(signal) {
  return new Promise((resolve,reject)=>{
    let timer;
    const cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',abort);};
    const abort=()=>{cleanup();reject(new Error('Request canceled.'));};
    if(signal.aborted)return abort();
    signal.addEventListener('abort',abort,{once:true});
    timer=setTimeout(()=>{cleanup();resolve();},10+Math.floor(Math.random()*291));
  });
}
// One request-local lifetime covers authority, materialization and projection.
// Race noncooperative adapters, observe their
// eventual rejection, and check again before every subsequent dispatch. Cleanup
// never waits for adapters or an advisory cancellation to settle.
async function withDiscoveryDeadline(signal,timeoutMs,work) {
  const controller=new AbortController(),abort=()=>controller.abort();
  const check=()=>{if(controller.signal.aborted)discoveryUnavailable();};
  const interrupted=new Promise((_,reject)=>controller.signal.addEventListener('abort',()=>{
    try{discoveryUnavailable();}catch(error){reject(error);}
  },{once:true}));
  void interrupted.catch(()=>{});
  const timer=setTimeout(abort,timeoutMs);
  signal?.addEventListener('abort',abort,{once:true});
  if(signal?.aborted)abort();
  const scope={signal:controller.signal,check,async run(next) {
    check();
    const pending=Promise.resolve().then(()=>{check();return next();});
    try{const value=await Promise.race([pending,interrupted]);check();return value;}
    catch(error){check();throw error;}
  }};
  try{return await scope.run(()=>work(scope));}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',abort);controller.abort();}
}
function readOptions(options) {
  keys(options,['signal'],[]);
  if(options.signal!==undefined&&!(options.signal instanceof AbortSignal))fail(400,'Invalid jam read options.');
  return options;
}
function pageOptions(options) {
  keys(options,['signal','offset','revision','validUntil','notBefore'],['offset']);
  readOptions({signal:options.signal});
  if(!Number.isInteger(options.offset)||options.offset<0||options.offset>LIMITS.participants||
      options.revision!==undefined&&(typeof options.revision!=='string'||!SHA.test(options.revision))||
      options.validUntil!==undefined&&options.validUntil!==null&&(!Number.isSafeInteger(options.validUntil)||options.validUntil<=0)||
      options.notBefore!==undefined&&(!Number.isSafeInteger(options.notBefore)||options.notBefore<0)||
      options.offset!==0&&(options.revision===undefined||options.validUntil===undefined||options.notBefore===undefined))fail(400,'Invalid gallery page options.');
  return {signal:options.signal,offset:options.offset,revision:options.revision,validUntil:options.validUntil,notBefore:options.notBefore};
}
const participantOrder=(a,b)=>a.participantId.length-b.participantId.length||(a.participantId<b.participantId?-1:a.participantId>b.participantId?1:0);
function operationId(value) { if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{8,100}$/.test(value)) fail(400,'Use a valid operation ID.'); return value; }
function currentTime(now) { const value=now();if(!Number.isSafeInteger(value))fail(503,'Jam clock is unavailable.');return value; }
function inWindow(time,opens,closes) { return time>=Date.parse(opens)&&time<Date.parse(closes); }
function assertJoinChannel(accepted, channel, editorJoinRequired) {
  if (editorJoinRequired && channel==='browser' && accepted?.manifest.type==='game')
    fail(403,'Open the Zero Start Page and choose Join a Game Jam.');
  if (channel==='editor' && accepted?.manifest.type!=='game') fail(409,'Choose a Game Jam in Zero.');
}
function latestEntry(state,actor) {
  return state?.entries[actor.id]?.at(-1);
}
function withdrawnEntry(entry,revision,stamp) {
  const {publicationReceipt:ignoredReceipt,...withdrawn}=structuredClone(entry);
  return {...withdrawn,status:'withdrawn',withdrawnAt:stamp,previousRevision:entry.revision,revision};
}
function participationRevision(eventRevision,registration,entry) {
  return digest({eventRevision,registration,entryRevision:entry?.revision??null});
}
function retainProjectHold(state,repositoryId) {
  const retired=state.replacedRepositoryIds??=[];
  if(!retired.includes(repositoryId)) retired.push(repositoryId);
}
function entryWithProjectTitle(state,entry) {
  if(entry?.publishDetails?.titleSource==='repository') {
    const original=entry.status==='withdrawn'&&state.entries[entry.participantId]?.find(item=>item.status==='active'&&item.revision===entry.previousRevision);
    return original?{...entry,title:original.title}:entry;
  }
  const title=entry?.repository&&state.registrations[entry.participantId]?.projectTitles?.[entry.repository.id];
  return title?{...entry,title}:entry;
}
function retainLinkedTitles(registration,repositories) {
  if(!registration.projectTitles)return;
  const remaining=Object.fromEntries(repositories.flatMap(repo=>{
    const title=registration.projectTitles[repo.id];
    return title?[[repo.id,title]]:[];
  }));
  if(Object.keys(remaining).length)registration.projectTitles=remaining;
  else delete registration.projectTitles;
}
function assignGameProjects(registration,repositories,revision) {
  registration.repositories=repositories;
  registration.projectRevision=revision;
  retainLinkedTitles(registration,repositories);
  // Older website and desktop clients can still read the first linked project.
  if(repositories.length) registration.repository=repositories[0];
  else delete registration.repository;
}
function requireGameProjectManagement(state,actor,time) {
  const registration=state.registrations[actor.id];
  if(state.accepted?.manifest.type!=='game'||state.moderation.status!=='active'||registration?.status!=='joined')
    fail(409,'Join this Game Jam before managing projects.');
  if(time>=Date.parse(state.accepted.manifest.schedule.submissionsCloseAt))
    fail(409,'Project changes are closed for this Game Jam.');
  return registration;
}
function activePublicationReceipt(state,actor,payload) {
  const entry=latestEntry(state,actor);
  if((entry?.revision??'')!==payload.publication.entryRevision)
    fail(409,'Your Game Jam entry changed. Check it before publishing again.');
  if(state?.moderation.status!=='active'||state.registrations[actor.id]?.status!=='joined')return;
  if(entry?.status!=='active'||entry.eventRevision!==state.accepted?.revision)return;
  // The original write used the revision immediately before the active entry.
  const payloadDigest=digest({...payload,publication:{...payload.publication,entryRevision:entry.previousRevision??''}});
  return Object.values(state.operations).find(operation=>operation.actorId===actor.id&&
    operation.payloadDigest===payloadDigest&&operation.result.status==='submitted'&&
    operation.result.revision===entry.revision)?.result;
}
function initial(id,actor,repositoryId,time) {
  return {schema:1,id,creator:actor,repositoryId,proposals:[],accepted:null,moderation:{status:'active'},registrations:{},entries:{},operations:{},history:[],updatedAt:time};
}

function recordHostedApproval(state,manifest,revision,stamp) {
  const proposal={revision,hosting:'zero',manifest,repository:null,status:'approved',reason:'',proposedAt:stamp,approvalMode:PRO_AUTO_APPROVAL,reviewedBy:null,reviewedAt:stamp};
  state.proposals.push(proposal);
  state.accepted={...structuredClone(proposal),approvedBy:null,approvedAt:stamp};
}

function requireWholeLocalHours(schedule,timezone) {
  const formatter=new Intl.DateTimeFormat('en',{timeZone:timezone,minute:'2-digit',second:'2-digit'});
  for(const value of Object.values(schedule)) {
    if(value===null)continue;
    const time=Date.parse(value),parts=Object.fromEntries(formatter.formatToParts(time).map(part=>[part.type,part.value]));
    if(parts.minute!=='00'||parts.second!=='00'||time%1000!==0)fail(400,'Choose whole hours for Game Jam schedule dates.');
  }
}

function updatedJamSchedule(schedule,changes,time) {
  let changed=false;
  for(const [field,value] of Object.entries(changes)) {
    const previous=Date.parse(schedule[field]), next=value===null?null:Date.parse(value);
    if(previous===next||value===null&&!Object.hasOwn(schedule,field))continue;
    if(field!=='lateSubmissionsCloseAt'&&previous<=time)fail(409,'A schedule date has already passed. Reload the jam before trying again.');
    if(next!==null&&next<=time)fail(400,'Choose future dates and times for the changes.');
    changed=true;
  }
  if(!changed)fail(400,'Change at least one schedule date.');
  const result={...schedule,...changes};
  if(result.testPublishDueAt===null)delete result.testPublishDueAt;
  if(result.lateSubmissionsCloseAt===null)delete result.lateSubmissionsCloseAt;
  return result;
}

// Persistence only stores the directory fields. Clocks, host access and
// maintainer membership are always evaluated for the requesting viewer.
function directoryEvent(state,time) {
  const proposal=state.accepted||state.proposals.at(-1), manifest=proposal.manifest;
  const participants=Object.values(state.registrations).filter(item=>item.status==='joined').map(({id,login})=>({id,login}));
  const active=!!state.accepted&&state.moderation.status==='active';
  const approvalHistory=state.proposals.filter(proposal=>proposal.status==='approved').map(proposal=>({revision:proposal.revision,approvedAt:proposal.reviewedAt,manifest:structuredClone(proposal.manifest)}));
  const galleryRevealed=!manifest.schedule.galleryRevealAt||time>=Date.parse(manifest.schedule.galleryRevealAt);
  return {id:state.id,creator:structuredClone(state.creator),hosting:state.hosting||'creator',revision:state.accepted?.revision||null,...manifest,approvalHistory,...(state.accepted?.approvalMode?{approvalMode:state.accepted.approvalMode}:{}),reviewStatus:state.proposals.at(-1).status,moderation:structuredClone(state.moderation),registrationOpen:active&&inWindow(time,manifest.schedule.registrationOpensAt,manifest.schedule.registrationClosesAt),submissionsOpen:active&&inWindow(time,manifest.schedule.submissionsOpenAt,submissionDeadline(manifest.schedule)),participantCount:participants.length,participants,...(manifest.schedule.galleryRevealAt?{galleryRevealed}:{}),updatedAt:state.updatedAt};
}
// A creator's own directory view includes their unlisted jams so they can
// see why each one is or is not listed. Only display fields and counts are
// exposed; entries and participant identities stay on the event page.
function hostedSummary(state,time) {
  const manifest=(state.accepted||state.proposals.at(-1)).manifest;
  const active=!!state.accepted&&state.moderation.status==='active';
  const participantCount=Object.values(state.registrations).filter(item=>item.status==='joined').length;
  return {id:state.id,type:manifest.type,title:manifest.title,revision:state.accepted?.revision||null,reviewStatus:state.proposals.at(-1).status,moderation:structuredClone(state.moderation),schedule:structuredClone(manifest.schedule),timezone:manifest.timezone,listed:active,registrationOpen:active&&inWindow(time,manifest.schedule.registrationOpensAt,manifest.schedule.registrationClosesAt),submissionsOpen:active&&inWindow(time,manifest.schedule.submissionsOpenAt,submissionDeadline(manifest.schedule)),participantCount};
}
export function directoryInputs(states) {
  const events=[],hosts=[],pending=[];
  for(const state of states){
    if(isDeleted(state))continue;
    if(state.accepted&&state.moderation.status==='active')events.push(directoryEvent(state,0));
    hosts.push([state.creator.id,hostedSummary(state,0)]);
    const proposal=state.proposals.at(-1);
    if(['submitted','changes-requested'].includes(proposal.status))pending.push({id:state.id,title:proposal.manifest.title,type:proposal.manifest.type,revision:proposal.revision,status:proposal.status,organizerLogin:state.creator.login,submittedAt:proposal.proposedAt});
  }
  return {events,hosts,pending};
}

function currentDirectory(inputs,time,participantLimit,canMaintain,hostingAccess) {
  const windows=({schedule},active)=>({
    registrationOpen:active&&inWindow(time,schedule.registrationOpensAt,schedule.registrationClosesAt),
    submissionsOpen:active&&inWindow(time,schedule.submissionsOpenAt,submissionDeadline(schedule))
  });
  const events=inputs.events.map(event=>({...event,participantLimit,...windows(event,true),
    ...(event.schedule.galleryRevealAt?{galleryRevealed:time>=Date.parse(event.schedule.galleryRevealAt)}:{})}));
  const hosted=hostingAccess?inputs.hosts.filter(([id])=>id===hostingAccess.accountId)
    .map(([,item])=>({...item,...windows(item,item.listed)})):[];
  return {events,canMaintain,galleriesDeferred:true,...(canMaintain?{proposals:inputs.pending}:{}),...(hostingAccess?{hostingAccess,hosted}:{})};
}

export function createJamService({store,verifySource,verifyRepository,pagesBindingReader,maintainerIds=[],now=Date.now,limits={},canCreateJam=()=>false,scheduleEditsEnabled=false,lateSubmissionEditsEnabled=false,jamDeletionEnabled=false}={}) {
  if (!store?.snapshot || !store?.compareAndSwap || typeof verifySource !== 'function') fail(503,'ZeroJams is unavailable.');
  if (typeof canCreateJam!=='function') fail(503,'Jam creation access is unavailable.');
  if (store.transact!==undefined&&typeof store.transact!=='function') fail(503,'ZeroJams is unavailable.');
  if (!Array.isArray(maintainerIds) || maintainerIds.some(id=>typeof id!=='string'||!ACCOUNT.test(id))) fail(503,'Jam maintainers are not configured.');
  const maintainers=new Set(maintainerIds), bound={...LIMITS,...limits};
  if (Object.keys(limits).some(key=>!Object.hasOwn(LIMITS,key)) || Object.entries(bound).some(([key,value])=>!Number.isSafeInteger(value)||value<1||value>LIMITS[key])) fail(503,'Invalid jam pilot limits.');
  if(bound.entryHistory<2||bound.stateBytes-safetySlots(bound)*SAFETY_SLOT_BYTES<65536)fail(503,'Jam limits must preserve ordinary capacity and reserved moderation space.');
  async function assertCreationAccess(accountId) {
    let decision;
    try {
      decision=await canCreateJam(accountId);
    } catch {
      fail(503,'Jam creation access is unavailable. Retry with the same operation ID.');
    }
    if(decision!==true)fail(403,'A Pro license is required to propose a jam. Contact info@codepet.ca to request access.');
  }
  async function safeCall(work) { try{return await work();}catch(error){if(error instanceof JamError)throw error;fail(503,'Official jam records are unavailable. Retry with the same operation ID.');} }
  async function load(id,snapshot,scope) {
    if(typeof id!=='string'||!ID.test(id))fail(400,'Invalid jam ID.');
    snapshot ||= await safeCall(()=>scope?scope.run(()=>store.snapshot({signal:scope.signal})):store.snapshot());
    if(!snapshot||!SHA.test(snapshot.revision||'')||typeof snapshot.read!=='function')fail(503,'Official jam records are unavailable.');
    validateSettlements(snapshot.settlements,bound);
    const item=await safeCall(()=>scope?scope.run(()=>snapshot.read(id,{signal:scope.signal})):snapshot.read(id));
    const value={...item,revision:snapshot.revision};
    if(!value || value.state!==null&&(typeof value.revision!=='string'||!value.revision))fail(503,'Official jam records are unavailable.');
    return {...value,snapshot,state:value.state===null?null:validateState(value.state,id,bound)};
  }
  async function ids(snapshot) {
    snapshot ||= await safeCall(()=>store.snapshot());
    const result=snapshot.ids;
    if(!Array.isArray(result)||result.length>bound.events||result.some(id=>typeof id!=='string'||!ID.test(id))||new Set(result).size!==result.length)fail(503,'The jam registry listing is unavailable.');
    return result;
  }
  async function source(input,scope) {
    const result=await safeCall(()=>scope?scope.run(()=>verifySource(input)):verifySource(input));
    if(!result)fail(503,'The public source could not be verified.');
    const repository=repositoryData(result.repository,input.actor,input.commit);
    const expected=repositoryUrl(input.repositoryUrl);
    if(repository.fullName.toLowerCase()!==`${expected.owner}/${expected.repo}`.toLowerCase())fail(403,'The verified source does not match the chosen repository.');
    return {repository,...(input.manifest?{manifest:manifestData(result.manifest)}:{})};
  }
  async function canReplaceGameRepository(type,registration,actor,scope) {
    if(type!=='game'||registration?.status!=='left'||!registration.repository) return false;
    if(typeof verifyRepository!=='function')fail(503,'The public project repository could not be verified.');
    try {
      // GitHub can also return 404 for an inaccessible repository. The old
      // repository's discovery hold survives replacement in either case.
      return await safeCall(()=>scope.run(()=>verifyRepository({repositoryId:registration.repository.id,actor,allowMissing:true})))===null;
    } catch(error) {
      // A repository GitHub returned but rejected on ownership or visibility
      // is still present. Keep the original binding in the editor picker.
      if(error instanceof JamError&&error.status===403)return false;
      throw error;
    }
  }
  function summary(state,time,visibility,{moderation=false,pagesEligible,pagesUnverified,entryParticipants}={}) {
    const event=directoryEvent(state,time),manifest=event;
    const galleryRevealed=event.galleryRevealed??true;
    const entries=Object.values(state.entries).map(history=>history.at(-1)).filter(item=>item?.status==='active'&&state.registrations[item.participantId]?.status==='joined'&&(!entryParticipants||entryParticipants.has(item.participantId))).map(entry=>entryWithProjectTitle(state,entry));
    const publicEntry=({participantId,login,title,description,demoUrl,instructions,repository,submittedAt})=>
      ({participantId,login,title,description,demoUrl,instructions,repository,submittedAt});
    const galleryIncomplete=galleryRevealed&&entries.some(entry=>!visibility.isHeld(entry.repository.id)&&pagesUnverified?.has(pagesKey(entry)));
    const winner = galleryRevealed ? gameJamWinningEntry(state,time) : null;
    const publicEntries = galleryRevealed ? entries.filter(entry=>!visibility.isHeld(entry.repository.id)&&
      (!manifest.schedule.galleryRevealAt||Object.hasOwn(entry.repository,'commit')||onTimePages(state,entry)&&pagesEligible?.has(pagesKey(entry))))
      .map(entry=>entry.participantId===winner?.participantId ? {...publicEntry(entry),winner:true} : publicEntry(entry)) : [];
    const projectedEntries=moderation?entries.map(entry=>({...publicEntry(entry),...(entry.pagesVerification?{pagesVerification:entry.pagesVerification}:{})})):publicEntries;
    return {...event,participantLimit:bound.participants,entries:projectedEntries,...(galleryIncomplete?{galleryIncomplete:true}:{})};
  }
  function recover(state,actor,op,payloadDigest) {
    const previous=state?.operations[operationKey(actor,op)];
    if(!previous)return null;
    if(previous.payloadDigest!==payloadDigest)fail(409,'This operation ID was used for different information.');
    return structuredClone(previous.result);
  }
  const settlementKey=(scope,actor,op)=>`${scope}:${actor.id}:${op}`;
  const closedResult=(scope,op)=>({operationId:op,scope,settlement:'not-applied',status:'not-applied',...(scope==='proposals'?{}:{eventId:scope})});
  function fenced(snapshot,scope,actor,op,payloadDigest,legacyDigest) {
    const previous=snapshot.settlements.operations[settlementKey(scope,actor,op)];
    if(!previous)return null;
    if(previous.payloadDigest!==payloadDigest&&previous.payloadDigest!==legacyDigest)fail(409,'This operation ID was used for different information.');
    return closedResult(scope,op);
  }
  async function proposalResult(snapshot,actor,op,payloadDigest) {
    let result=null;
    for(const id of await ids(snapshot)) {
      const {state}=await load(id,snapshot);
      if(!state)fail(503,'Official jam records are unavailable.');
      const previous=state.creator.id===actor.id&&state.operations[operationKey(actor,op)];
      // Historical proposal records have no action discriminator. Their result
      // references a proposal revision, unlike entry submission/review results.
      const proposal=previous&&state.proposals.find(proposal=>proposal.revision===previous.result.revision);
      if(proposal&&(previous.result.status==='submitted'||previous.result.status==='approved'&&previous.result.approvalMode===PRO_AUTO_APPROVAL&&proposal.approvalMode===PRO_AUTO_APPROVAL)) {
        const recovered=recover(state,actor,op,payloadDigest);
        if(result)fail(503,'Official request history is ambiguous.');
        result=recovered;
      }
    }
    return result;
  }
  // The optional store owns commit/rollback and publishes the callback result
  // only after a confirmed commit. Its facade is local to this callback. Source
  // and Pages verification must finish before entering this boundary; final
  // authority, caps, clock, recovery and state changes use the locked snapshot.
  async function withWriteStore(work,callScope) {
    if(typeof store.transact!=='function')return work(store,false);
    const transaction=()=>{
      const callback=writeStore=>{
        callScope?.check();
        if(!writeStore||typeof writeStore.snapshot!=='function'||typeof writeStore.compareAndSwap!=='function')fail(503,'Official jam records are unavailable.');
        return work(writeStore,true);
      };
      return callScope?store.transact(callback,{signal:callScope.signal}):store.transact(callback);
    };
    // Cancellation can race a dispatched commit. It never establishes that a
    // write was rejected; the unchanged operation ID recovers the durable result.
    return safeCall(()=>callScope?callScope.run(transaction):transaction());
  }
  async function commitLoop(id,actor,op,payloadDigest,change,options={}) {
    return withWriteStore((writeStore,transactional)=>commitOnStore(writeStore,transactional,id,actor,op,payloadDigest,change,options),options.callScope);
  }
  const jamEndTime=({galleryRevealAt,submissionsCloseAt})=>Date.parse(galleryRevealAt||submissionsCloseAt);
  function occupiesOrganizerSlot(state,time) {
    if(isDeleted(state)||state.moderation.status==='cancelled')return false;
    const current=state.accepted||state.proposals.at(-1);
    if(!state.accepted&&!['submitted','changes-requested'].includes(current.status))return false;
    return time<jamEndTime(current.manifest.schedule);
  }
  const canCancelOwnJam=(state,actor)=>ownsHostedJam(state,actor)&&state.accepted?.approvalMode===PRO_AUTO_APPROVAL;
  function ownsEditableGameJam(state,actor) {
    return !!actor&&canCancelOwnJam(state,actor)&&state.accepted.manifest.type==='game'&&state.moderation.status==='active';
  }
  function canHostRemoveEntry(state,actor,time) {
    return !!state.accepted&&state.moderation.status==='active'&&actor?.id===state.creator.id&&
      time>=jamEndTime(state.accepted.manifest.schedule);
  }
  async function assertCreationRate(snapshot,actor,time) {
    let recent=0;
    for(const id of await ids(snapshot)) {
      const existing=(await load(id,snapshot)).state;
      if(!existing)fail(503,'Official jam records are unavailable.');
      if(existing.creator.id!==actor.id)continue;
      const created=Date.parse(existing.proposals[0].proposedAt);
      if(!Number.isFinite(created))fail(503,'Official jam records are unavailable.');
      if(created>time-bound.writeWindowMs)recent++;
    }
    if(recent>=bound.actorCreations)fail(429,'Too many jam creations. Wait a minute and retry with the same operation ID.');
  }
  async function assertOrganizerSlot(snapshot,next,time) {
    if(!occupiesOrganizerSlot(next,time))return;
    let activeJams=0;
    for(const existingId of await ids(snapshot)) {
      if(existingId===next.id)continue;
      const existing=(await load(existingId,snapshot)).state;
      if(!existing)fail(503,'Official jam records are unavailable.');
      if(existing.creator.id!==next.creator.id||!occupiesOrganizerSlot(existing,time))continue;
      activeJams++;
      if(activeJams>=bound.activeJams)fail(429,`You can have up to ${bound.activeJams} active ${bound.activeJams===1?'jam':'jams'} at a time.`);
    }
  }
  async function commitOnStore(writeStore,transactional,id,actor,op,payloadDigest,change,{create=false,safetyAction,scope=id,legacyDigest,callScope,recoverOnly=false,publicationPayload,enforceOrganizerSlot=false,updateEventTimestamp=true}={}) {
    const pool=safetyAction?'safety':'ordinary';
    for(let attempt=0;attempt<(transactional?1:bound.retries);attempt++) {
      callScope?.check();
      const snapshot=await safeCall(()=>callScope?callScope.run(()=>writeStore.snapshot({signal:callScope.signal})):writeStore.snapshot());
      const {state,revision}=await load(id,snapshot,callScope);
      const rejected=fenced(snapshot,scope,actor,op,payloadDigest,legacyDigest);
      const previous=scope==='proposals'?await proposalResult(snapshot,actor,op,payloadDigest):recover(state,actor,op,payloadDigest);
      if(rejected&&previous)fail(503,'Official request history is inconsistent.');
      if(rejected||previous)return rejected||previous;
      if(isDeleted(state))fail(404,'Jam not found.');
      const activeReceipt=publicationPayload&&activePublicationReceipt(state,actor,publicationPayload);
      if(activeReceipt)return {...activeReceipt,operationId:op,alreadySubmitted:true};
      if(recoverOnly)fail(503,'Earlier request history is unavailable. Retry with the same operation ID.');
      // Recover accepted/fenced requests first, including after a grant is revoked.
      // New proposals alone require a current trusted numeric-ID entitlement.
      if(scope==='proposals')await assertCreationAccess(actor.id);
      if(scope==='proposals'&&state?.operations[operationKey(actor,op)])recover(state,actor,op,payloadDigest);
      const time=currentTime(now),stamp=new Date(time).toISOString();
      if(!state&&!create)fail(404,'Jam not found.');
      if(!state&&create)await assertCreationRate(snapshot,actor,time);
      if(!state&&(await ids(snapshot)).length>=bound.events)fail(429,'The jam pilot is at event capacity.');
      const next=state?structuredClone(state):{...initial(id,actor,null,stamp),hosting:'zero'};
      const counts=operationCounts(next);
      if(pool==='safety') {
        const limit=safetySlots(bound);
        if(safetyAction==='delete-jam') {
          if(!ownsHostedJam(next,actor))fail(403,'Only the creator of a Zero-hosted jam can delete it.');
        } else if(!maintainers.has(actor.id)) {
          if(safetyAction==='withdraw-entry') {
            if(!canHostRemoveEntry(next,actor,time))fail(403,'Hosts can remove entries from their own jam once its gallery opens.');
            // Leave room for a maintainer to suspend and cancel the event.
            if(counts.safety>=limit-2)fail(429,'A Zero maintainer must handle further entry removals for this jam.');
          } else if(!(safetyAction==='cancel'&&canCancelOwnJam(next,actor)))fail(403,'A Zero maintainer must perform this action.');
        }
        if(safetyAction!=='delete-jam'&&counts.safety>=limit)fail(429,'Reserved safety moderation capacity is exhausted. Operator intervention is required.');
      } else {
        if(counts.ordinary>=bound.operations)fail(429,'This jam has reached its ordinary operation capacity.');
        const recentWrites=Object.values(next.operations).filter(operation=>operation.pool==='ordinary'&&operation.actorId===actor.id&&Number.isSafeInteger(operation.acceptedAt)&&operation.acceptedAt>time-bound.writeWindowMs).length;
        if(recentWrites>=bound.actorWrites)fail(429,'Too many jam changes. Wait a minute and retry with the same operation ID.');
      }
      const previousBytes=Buffer.byteLength(JSON.stringify(next));
      callScope?.check();
      const detail=change(next,time,stamp);
      if(create||enforceOrganizerSlot)await assertOrganizerSlot(snapshot,next,time);
      const result={eventId:id,operationId:op,...detail};
      if(updateEventTimestamp)next.updatedAt=stamp;
      next.operations[operationKey(actor,op)]={actorId:actor.id,acceptedAt:time,payloadDigest,result,pool};
      const nextBytes=Buffer.byteLength(JSON.stringify(next));
      const safetyBytes=safetyAction==='delete-jam'?DELETION_RECORD_BYTES:SAFETY_SLOT_BYTES;
      if(pool==='safety'&&nextBytes-previousBytes>safetyBytes)fail(413,'This safety action exceeds its reserved record capacity.');
      if(nextBytes>stateBudget(next,bound))fail(413,'This jam has reached its ordinary record capacity; safety moderation space is reserved.');
      validateState(next,id,bound);
      // This is the last admission check. An external entitlement store cannot
      // fence a registry write after this lookup has returned.
      if(scope==='proposals')await assertCreationAccess(actor.id);
      const applied=await safeCall(()=>callScope?callScope.run(()=>writeStore.compareAndSwap(id,revision,next,{signal:callScope.signal})):writeStore.compareAndSwap(id,revision,next));
      if(applied===true)return structuredClone(result);
      if(applied!==false)fail(503,'Official jam records are unavailable. Retry with the same operation ID.');
      if(transactional)fail(503,'The transactional jam registry changed unexpectedly. Retry with the same operation ID.');
      // Unknown outcomes throw above and must never enter this branch. Safety
      // actions remain immediate; the next ordinary attempt rereads authority,
      // recovers the same operation, and checks the clock and limits again.
      if(callScope&&pool==='ordinary'&&attempt+1<bound.retries)await callScope.run(()=>waitAfterRejectedUpdate(callScope.signal));
    }
    fail(409,'This jam changed repeatedly. Retry with the same operation ID.');
  }
  async function readRegistry(scope) {
    const snapshot=await safeCall(()=>scope.run(()=>store.snapshot({signal:scope.signal}))), states=new Map();
    validateSettlements(snapshot?.settlements,bound);
    for(const id of await ids(snapshot)) {
      const {state}=await load(id,snapshot,scope);
      if(!state)fail(503,'Official jam records are unavailable.');
      states.set(id,state);
    }
    return {snapshot,states};
  }
  async function discovery(scope) {
    const {snapshot,states}=await readRegistry(scope);
    const time=currentTime(now);
    const pinned={revision:snapshot.revision,ids:[...states.keys()],async read(id){return {state:structuredClone(states.get(id)||null)};}};
    const visibility=await scope.run(()=>safeCall(()=>projectVisibility(pinned,time)));
    return {states,time,visibility,revision:snapshot.revision};
  }
  async function listDeletedGameJams(options={}) {
    readOptions(options);
    return withDiscoveryDeadline(options.signal,DISCOVERY_TIMEOUT_MS,async scope=>{
      const {visibility}=await discovery(scope);
      return visibility.deletedGameJamIds();
    });
  }
  async function listProjectPublications(options={}) {
    readOptions(options);
    return withDiscoveryDeadline(options.signal,DISCOVERY_TIMEOUT_MS,async scope=>{
      const {states,time,visibility}=await discovery(scope), publications=[];
      for(const state of states.values())for(const {entry,eligibleAt} of publicationEntries(state,time)) {
        const identity={repositoryId:entry.repository.id,repositoryUrl:`https://github.com/${entry.repository.fullName}`,
          accountId:entry.participantId,pagesUrl:entry.demoUrl,commit:entry.publicationReceipt.commit,runId:entry.publicationReceipt.runId};
        if(visibility.isProjectListingHeld({...identity,jamReleaseKey:`${state.id}:${entry.revision}`}))continue;
        const titled=entryWithProjectTitle(state,entry);
        publications.push({eventId:state.id,entryRevision:entry.revision,eligibleAt,submittedAt:entry.submittedAt,
          ...identity,title:titled.title,author:entry.login,
          repositoryTitle:entry.publishDetails?.titleSource==='repository'});
      }
      return publications;
    });
  }
  const pagesKey=entry=>digest({repository:entry.repository,pagesUrl:entry.demoUrl});
  async function observePages(scope,candidates) {
    const pagesEligible=new Set(),pagesUnverified=new Set();
    if(typeof pagesBindingReader!=='function')return {pagesEligible,pagesUnverified:new Set(candidates.keys())};
    const pending=[...candidates];let cursor=0;
    await Promise.all(Array.from({length:Math.min(4,pending.length)},async()=>{
      while(cursor<pending.length) {
        scope.check();const [key,entry]=pending[cursor++],repository=entry.repository;
        let receipt;
        try {
          receipt=await scope.run(()=>pagesBindingReader({url:`https://github.com/${repository.fullName}`,id:repository.id,ownerId:repository.ownerId},entry.demoUrl,{signal:scope.signal}));
        } catch {scope.check();pagesUnverified.add(key);continue;}
        if(receipt?.status==='verified'&&receipt.pagesUrl===entry.demoUrl&&receipt.repositoryId===repository.id&&receipt.ownerId===repository.ownerId)pagesEligible.add(key);
        else pagesUnverified.add(key);
      }
    }));
    return {pagesEligible,pagesUnverified};
  }
  // Eligibility here is decided by Zero's registry. Current link ownership and
  // reachability are separate checks performed when someone opens a destination.
  function galleryCandidates(state,{time,visibility}) {
    const schedule=state?.accepted?.manifest.schedule;
    if(isDeleted(state)||!schedule || schedule.galleryRevealAt && time<Date.parse(schedule.galleryRevealAt))return [];
    return Object.values(state.entries).map(history=>history.at(-1)).filter(entry=>
      entry?.status==='active' && state.registrations[entry.participantId]?.status==='joined' &&
      !visibility.isHeld(entry.repository.id) && (Object.hasOwn(entry.repository,'commit') || onTimePages(state,entry))
    ).sort(participantOrder);
  }
  function publicGameEntries(state,authority) {
    // An already released gallery remains readable on its direct page during
    // suspension or cancellation. Discovery and admission have separate rules.
    if(state?.accepted?.manifest.type!=='game')return [];
    return galleryCandidates(state,authority);
  }
  function publicPlayEntry(eventId,entry) {
    const {participantId,repository,demoUrl}=entry;
    // Older imported entries need an exact identity even without a stored revision.
    const revision=typeof entry.revision==='string' && /^[a-f0-9]{64}$/.test(entry.revision)
      ? entry.revision : digest(entry);
    return {eventId,participantId,revision,repository:{...repository},demoUrl,...(entry.publishDetails?.thumbnail?{thumbnail:structuredClone(entry.publishDetails.thumbnail)}:{})};
  }
  async function readPublicPlayEntry(eventId,participantId,options={}) {
    const {signal}=readOptions(options);
    if(typeof eventId!=='string'||!ID.test(eventId)||typeof participantId!=='string'||!ACCOUNT.test(participantId))
      fail(400,'Choose a Game Jam submission.');
    return withDiscoveryDeadline(signal,DISCOVERY_TIMEOUT_MS,async scope=>{
      const authority=await discovery(scope);
      const entry=publicGameEntries(authority.states.get(eventId),authority).find(item=>item.participantId===participantId);
      return entry?publicPlayEntry(eventId,entry):null;
    });
  }
  async function listPublicPlayEntries(options={}) {
    const {signal}=readOptions(options);
    return withDiscoveryDeadline(signal,DISCOVERY_TIMEOUT_MS,async scope=>{
      const authority=await discovery(scope);
      return [...authority.states].flatMap(([id,state])=>publicGameEntries(state,authority)
        .filter(entry=>!Object.hasOwn(entry.repository,'commit')).map(entry=>publicPlayEntry(id,entry)));
    });
  }
  function galleryCard(state,entry,winner) {
    const {participantId,login,title,description,instructions,submittedAt}=entryWithProjectTitle(state,entry);
    const {revision}=publicPlayEntry(state.id,entry);
    const playable=!Object.hasOwn(entry.repository,'commit');
    let hasDemo=false;
    if(!playable && entry.demoUrl) {
      try {hasDemo=!!httpsUrl(entry.demoUrl);} catch { /* Imported invalid links have no demo action. */ }
    }
    const [owner,repositoryName]=entry.repository.fullName.split('/');
    const coverPattern=patternRules.projectPatternKey(patternRules.projectPatternSeed(owner,repositoryName));
    return {participantId,revision,login,title,description,instructions,submittedAt,playable,coverPattern,
      ...(entry.publishDetails?.thumbnail?{hasThumbnail:true}:{}),
      sourceLabel:playable?'Project source':'Exact source',...(hasDemo?{hasDemo:true}:{}),
      ...(winner?.revision===entry.revision && winner?.participantId===participantId?{winner:true}:{})};
  }
  async function pageDiscovery(scope,eventId,actor,{offset,revision,validUntil,notBefore},cardsView) {
    const initial=await discovery(scope),state=initial.states.get(eventId);
    requireExistingJam(state,actor);
    if(revision!==undefined&&revision!==initial.revision||notBefore!==undefined&&initial.time<notBefore)
      fail(409,'The gallery changed. Restart loading its pages.');
    // Time can change global holds without a Git write, including those recorded
    // by suspended/cancelled events. Never carry an offset across such a boundary.
    let horizon=null;
    for(const state of initial.states.values()) {
      const reveal=Date.parse(state.accepted?.manifest.schedule.galleryRevealAt);
      if(reveal>initial.time&&(horizon===null||reveal<horizon))horizon=reveal;
    }
    if(validUntil!==undefined&&(validUntil!==horizon||validUntil!==null&&initial.time>=validUntil))
      fail(409,'The gallery changed. Restart loading its pages.');
    const gameCards=cardsView && (state?.accepted??state?.proposals.at(-1))?.manifest.type==='game';
    const candidates=gameCards?publicGameEntries(state,initial):galleryCandidates(state,initial);
    const size=gameCards?GAME_GALLERY_PAGE_SIZE:8;
    const selected=candidates.slice(offset,offset+size);
    const entryParticipants=new Set(selected.map(entry=>entry.participantId));
    let final=initial,observations;
    if(!gameCards) {
      observations=await observePages(scope,new Map(selected.filter(entry=>!Object.hasOwn(entry.repository,'commit')).map(entry=>[pagesKey(entry),entry])));
      // Legacy projections contain outbound URLs. Fence the slow provider work.
      final=await discovery(scope);
    }
    if(final.revision!==initial.revision)discoveryUnavailable();
    const finalTime=currentTime(now);
    if(final.time<initial.time||finalTime<final.time||horizon!==null&&(final.time>=horizon||finalTime>=horizon))
      fail(409,'The gallery changed. Restart loading its pages.');
    const winner=gameCards?gameJamWinningEntry(state,initial.time):null;
    return {...final,...observations,entryParticipants,
      ...(gameCards?{galleryCards:selected.map(entry=>galleryCard(state,entry,winner)),galleryPage:{offset,total:candidates.length}}:{}),
      pageMetadata:Object.freeze({nextOffset:offset+selected.length<candidates.length?offset+selected.length:null,revision:initial.revision,validUntil:horizon,observedAt:final.time})};
  }
  async function publicDiscovery(scope,{eventId,directory=false}={}) {
    const initial=await discovery(scope),pagesEligible=new Set(),pagesUnverified=new Set();
    if(directory)return {...initial,pagesEligible,pagesUnverified};
    const candidates=new Map();
    for(const [id,state] of initial.states) {
      if(isDeleted(state)||!state?.accepted||eventId!==undefined&&id!==eventId||eventId===undefined&&state.moderation.status!=='active')continue;
      const schedule=state.accepted.manifest.schedule;
      if(!schedule.galleryRevealAt||initial.time<Date.parse(schedule.galleryRevealAt))continue;
      for(const history of Object.values(state.entries)) {
        const entry=history.at(-1);
        if(entry?.status!=='active'||state.registrations[entry.participantId]?.status!=='joined'||
            Object.hasOwn(entry.repository,'commit')||!onTimePages(state,entry)||initial.visibility.isHeld(entry.repository.id))continue;
        candidates.set(pagesKey(entry),entry);
      }
    }
    // Directory discovery remains useful when several individually bounded
    // events exceed the total provider-observation budget. No destination or
    // entry data leaves this summary projection; detail keeps its own budget.
    if(eventId===undefined&&candidates.size>LIMITS.participants)return {...initial,pagesEligible,galleriesDeferred:true};
    if(!candidates.size)return {...initial,pagesEligible,pagesUnverified};
    if(typeof pagesBindingReader!=='function')return {...initial,pagesEligible,pagesUnverified:new Set(candidates.keys())};
    const observations=await observePages(scope,candidates);
    // A trusted reader can make multiple provider requests per candidate.
    // Recheck all global hold authority after slow observations, within the
    // original caller deadline. A changed registry needs a fresh caller retry.
    const final=await discovery(scope);
    if(final.revision!==initial.revision)discoveryUnavailable();
    return {...final,...observations};
  }
  async function list(actor,options={}) {
    const {signal}=readOptions(options);
    return withDiscoveryDeadline(signal,DISCOVERY_TIMEOUT_MS,scope=>listScoped(actor,scope));
  }
  async function listSummaries(actor,options={}) {
    const {signal}=readOptions(options);
    return withDiscoveryDeadline(signal,DISCOVERY_TIMEOUT_MS,scope=>listScoped(actor,scope,{directory:true}));
  }
  async function listScoped(actor,scope,{directory=false}={}) {
    if(actor)actor=actorIdentity(actor);
    let hostingAccess;
    if(directory&&actor) {
      let canCreate=null;
      try { canCreate=(await scope.run(()=>canCreateJam(actor.id)))===true; }
      catch { scope.check(); }
      hostingAccess={accountId:actor.id,canCreate};
    }
    const events=[],proposals=[],hosted=[],canMaintain=!!actor&&maintainers.has(actor.id);
    // Only the participant limit varies in the certified directory.
    if(directory&&store.directory&&Object.keys(bound).every(key=>key==='participants'||bound[key]===LIMITS[key])){
      const model=await scope.run(()=>store.directory({signal:scope.signal,participants:bound.participants,anonymous:!actor}));
      if(model?.data){
        const time=currentTime(now);
        if(time<0||time<model.data.unboundUntil)discoveryUnavailable();
        return taggedProjection(currentDirectory(model.data,time,bound.participants,canMaintain,hostingAccess),model.revision);
      }
    }
    const {states,time,visibility,pagesEligible,pagesUnverified,galleriesDeferred,revision}=await publicDiscovery(scope,{directory});
    for(const [id,state] of states) {
      if(isDeleted(state))continue;
      if(state?.accepted&&state.moderation.status==='active'){
        const event=summary(state,time,visibility,{pagesEligible,pagesUnverified});
        if(directory||galleriesDeferred)delete event.entries;
        events.push(event);
      }
      const proposal=state?.proposals.at(-1);
      if(hostingAccess&&state&&state.creator?.id===actor.id)hosted.push(hostedSummary(state,time));
      if(canMaintain&&proposal&&['submitted','changes-requested'].includes(proposal.status))proposals.push({id,title:proposal.manifest.title,type:proposal.manifest.type,revision:proposal.revision,status:proposal.status,organizerLogin:state.creator.login,submittedAt:proposal.proposedAt});
    }
    return taggedProjection({events,canMaintain,...(directory||galleriesDeferred?{galleriesDeferred:true}:{}),...(canMaintain?{proposals}:{}),...(hostingAccess?{hostingAccess,hosted}:{})},revision);
  }
  async function read(id,actor,options={}) {
    const {signal}=readOptions(options);
    return withDiscoveryDeadline(signal,DISCOVERY_TIMEOUT_MS,scope=>readScoped(id,actor,scope));
  }
  async function readOverview(id,actor,options={}) {
    const {signal}=readOptions(options);
    return withDiscoveryDeadline(signal,DISCOVERY_TIMEOUT_MS,scope=>readScoped(id,actor,scope,undefined,{overview:true}));
  }
  async function readEditorJoin(id,actor,options={}) {
    actor=actorIdentity(actor);
    const {signal}=readOptions(options);
    return withDiscoveryDeadline(signal,DISCOVERY_TIMEOUT_MS,async scope=>{
      const detail=await readScoped(id,actor,scope,undefined,{overview:true,editor:true});
      if(detail.event.registrationOpen&&await canReplaceGameRepository(detail.event.type,detail.registration,actor,scope)) {
        // An absent binding lets existing editors offer their normal project
        // picker. Only the authenticated join response omits it.
        delete detail.registration.repository;
      }
      const {event,registration}=detail, time=currentTime(now);
      const joinedGame=event.type==='game'&&registration?.status==='joined'&&event.moderation.status==='active';
      detail.canManageProjects=joinedGame&&time<Date.parse(event.schedule.submissionsCloseAt);
      if(joinedGame&&!detail.canManageProjects&&registrationRepositories(registration).length&&
          time<Date.parse(submissionDeadline(event.schedule)))detail.canOpenLateProjects=true;
      if(detail.canManageProjects)detail.leaveRevision=participationRevision(detail.event.revision,detail.registration,detail.entry);
      else if(!detail.canOpenLateProjects)delete detail.projectNames;
      return detail;
    });
  }
  async function projectDestination(repositoryId,actor,options={}) {
    actor=actorIdentity(actor);
    if(typeof repositoryId!=='string'||!ACCOUNT.test(repositoryId))fail(400,'Choose a GitHub project in Zero.');
    keys(options,['signal','includeDestinations','destinationId'],[]);
    const {signal}=readOptions({signal:options.signal});
    const {includeDestinations,destinationId}=options;
    if(includeDestinations!==undefined&&includeDestinations!==true ||
        destinationId!==undefined&&(includeDestinations!==true||typeof destinationId!=='string'||!ID.test(destinationId)))
      fail(400,'Choose a valid Game Jam publishing destination.');
    return withDiscoveryDeadline(signal,DISCOVERY_TIMEOUT_MS,async scope=>{
      const {states}=await readRegistry(scope);
      const time=currentTime(now),upcoming=[],closed=[];
      for(const state of states.values()) {
        const registration=state.registrations[actor.id],accepted=state.accepted;
        if(registration?.status!=='joined'||accepted?.manifest.type!=='game'||state.moderation.status!=='active'||
            !registrationRepositories(registration).some(repo=>repo.id===repositoryId&&repo.ownerId===actor.id))continue;
        const {title,schedule,rules,eligibility}=accepted.manifest;
        const closesAt=submissionDeadline(schedule);
        const entry=latestEntry(state,actor);
        const savedEntry=entryWithProjectTitle(state,(state.entries[actor.id]??[]).findLast(item=>item.repository?.id===repositoryId&&typeof item.title==='string'));
        const projectTitle=savedEntry?.publishDetails?.titleSource==='repository'?savedEntry.title:
          registration.projectTitles?.[repositoryId]??(savedEntry?.title!==savedEntry?.repository?.fullName.split('/')[1]?savedEntry?.title:undefined);
        const destination={id:state.id,title,revision:accepted.revision,
          ...(typeof projectTitle==='string'&&projectTitle.trim()===projectTitle&&(savedEntry?.publishDetails?.titleSource==='repository'?publishRules.validPublishTitle(projectTitle):projectTitle.length<=120)&&!/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(projectTitle)&&projectTitle?{projectTitle}:{}),
          entryRevision:entry?.revision??'',
          projectRevision:registration.projectRevision??'',
          ...(entry?.status==='active'&&entry.repository.id!==repositoryId?{replacesProject:entry.repository.fullName}:{}),
          submissionsOpen:inWindow(time,schedule.submissionsOpenAt,closesAt),
          submissionsCloseAt:closesAt,
          ...(registration.revision!==accepted.revision?{rules,eligibility}:{})};
        const candidates=time<Date.parse(closesAt)?upcoming:closed;
        candidates.push(destination);
      }
      upcoming.sort((a,b)=>Date.parse(a.submissionsCloseAt)-Date.parse(b.submissionsCloseAt)||a.id.localeCompare(b.id));
      const choices=includeDestinations?{destinations:upcoming}:{};
      if(destinationId!==undefined) {
        const destination=[...upcoming,...closed].find(item=>item.id===destinationId);
        if(!destination)fail(409,'This project is no longer linked to the selected Game Jam. Choose Publish again.');
        return {destination,...choices};
      }
      if(upcoming.length>1)return {destination:null,ambiguous:true,...choices};
      const latestClosed=()=>closed.sort((a,b)=>Date.parse(b.submissionsCloseAt)-Date.parse(a.submissionsCloseAt)||a.id.localeCompare(b.id))[0];
      return {destination:upcoming[0]??latestClosed()??null,...choices};
    });
  }
  async function readModeration(id,actor,options={}) {
    // This private lane is separate from public page eligibility. Authorize
    // before any registry read; a held or unverifiable entry still needs review.
    if(!actor)fail(403,'A Zero maintainer must perform this action.');
    actor=actorIdentity(actor);
    if(!maintainers.has(actor.id))fail(403,'A Zero maintainer must perform this action.');
    const {signal}=readOptions(options);
    if(typeof id!=='string'||!ID.test(id))fail(400,'Invalid jam ID.');
    return withDiscoveryDeadline(signal,DISCOVERY_TIMEOUT_MS,async scope=>{
      const {states,time,visibility,revision}=await discovery(scope),state=states.get(id);
      if(!state||isDeleted(state))fail(404,'Jam not found.');
      const moderationEntries=summary(state,time,visibility,{moderation:true}).entries.sort(participantOrder);
      scope.check();
      return taggedProjection({moderationEntries},revision);
    });
  }
  async function readWinnerSelection(id,actor,options={}) {
    if(!actor)fail(403,'Only the host can pick a winner.');
    actor=actorIdentity(actor);
    const {signal}=readOptions(options);
    return withDiscoveryDeadline(signal,DISCOVERY_TIMEOUT_MS,async scope=>{
      const {state}=await load(id,undefined,scope);
      if(isDeleted(state))fail(404,'Jam not found.');
      if(!state||state.creator.id!==actor.id)fail(403,'Only the host can pick a winner.');
      const time=currentTime(now);
      if(!canPickGameJamWinner(state,time))fail(409,'Pick a winner after submissions close for an active Game Jam.');
      const entries=Object.keys(state.entries).map(participantId=>eligibleGameJamEntry(state,participantId))
        .filter(Boolean).sort(participantOrder).map(entry=>entryWithProjectTitle(state,entry)).map(({participantId,revision,title,login,demoUrl})=>({participantId,revision,title,login,demoUrl}));
      return {winnerSelection:{currentRevision:gameJamWinningEntry(state,time)?.revision??null,entries}};
    });
  }
  async function readPage(id,actor,options={}) {
    // Offsets count eligible candidates, including failed current proofs. A page
    // can therefore be empty and incomplete while still having a continuation.
    const page=pageOptions(options);
    return withDiscoveryDeadline(page.signal,DISCOVERY_TIMEOUT_MS,scope=>readScoped(id,actor,scope,page));
  }
  async function readGalleryCards(id,actor,options) {
    const page=pageOptions(options);
    return withDiscoveryDeadline(page.signal,DISCOVERY_TIMEOUT_MS,scope=>readScoped(id,actor,scope,page,{cardsView:true}));
  }
  async function readScoped(id,actor,scope,page,{overview=false,editor=false,cardsView=false}={}) {
    if(actor)actor=actorIdentity(actor);
    if(typeof id!=='string'||!ID.test(id))fail(400,'Invalid jam ID.');
    const discoveryResult=await (page?pageDiscovery(scope,id,actor,page,cardsView):publicDiscovery(scope,{eventId:id,directory:overview}));
    const {states,time,visibility,pagesEligible,pagesUnverified,revision,pageMetadata}=discoveryResult;
    const entryParticipants=overview?new Set():discoveryResult.entryParticipants;
    const state=states.get(id),canMaintain=!!actor&&maintainers.has(actor.id);
    const authorized=state&&!!actor&&(state.creator.id===actor.id||canMaintain);
    requireExistingJam(state,actor);
    if(!state.accepted&&!authorized)fail(404,'Jam not found.');
    const registration=actor&&state.registrations[actor.id]||null;
    const entryHistory=actor&&state.entries[actor.id];
    const latestEntry=entryHistory?.at(-1);
    // Keep the durable safety revision compact while returning useful source
    // metadata to the participant whose submission was removed.
    const ownWinner=latestEntry?.status==='active'&&time>=Date.parse(state.accepted?.manifest.schedule.galleryRevealAt)&&
      gameJamWinningEntry(state,time)?.revision===latestEntry.revision;
    const entry=latestEntry?.moderatedBy
      ?{...entryHistory.find(entry=>entry.revision===latestEntry.previousRevision),...latestEntry}
      :ownWinner?{...latestEntry,winner:true}:latestEntry||null;
    const proposal=authorized?state.proposals.at(-1):null;
    const {galleryCards,galleryPage}=discoveryResult;
    const event=summary(state,time,visibility,{pagesEligible,pagesUnverified,entryParticipants:galleryCards?new Set():entryParticipants});
    if(page)event.entries.sort(participantOrder);
    if(overview)delete event.entries;
    const publicParticipants=new Set((event.entries??[]).map(item=>item.participantId));
    const moderationEntries=canMaintain&&!overview&&!galleryCards?summary(state,time,visibility,{moderation:true,entryParticipants}).entries.filter(item=>!publicParticipants.has(item.participantId)):[];
    if(page)moderationEntries.sort(participantOrder);
    const canPickWinner=overview&&actor?.id===state.creator.id&&canPickGameJamWinner(state,time);
    const canHostRemove=!overview&&canHostRemoveEntry(state,actor,time);
    const ownsSchedule=scheduleEditsEnabled&&ownsEditableGameJam(state,actor);
    const canEditLateSubmissions=ownsSchedule&&lateSubmissionEditsEnabled;
    const canEditSchedule=ownsSchedule&&time<Date.parse(state.accepted.manifest.schedule.galleryRevealAt);
    const joinAvailability=(overview&&actor||page)?{hasRegistrationSpace:!!registration||Object.keys(state.registrations).length<bound.participants}:{};
    const checkpoint=state.accepted?.manifest.type==='game'&&state.accepted.manifest.schedule.testPublishDueAt;
    const progressFor=participantId=>{
      const accepted=(state.entries[participantId]||[]).filter(item=>item.status==='active'&&item.pagesVerification&&Number.isFinite(Date.parse(item.submittedAt)));
      const firstAcceptedAt=accepted[0]?.submittedAt||null,latestAcceptedAt=accepted.at(-1)?.submittedAt||null;
      return {firstAcceptedAt,latestAcceptedAt,checkpointMet:checkpoint?!!firstAcceptedAt&&Date.parse(firstAcceptedAt)<=Date.parse(checkpoint):null};
    };
    const organizerProgress=state.accepted?.manifest.type==='game'&&state.hosting==='zero'&&actor?.id===state.creator.id
      ?Object.values(state.registrations).filter(item=>item.status==='joined').map(item=>({participantId:item.id,login:item.login,...progressFor(item.id)})):null;
    const projectNames=editor&&registration?.status==='joined'?Object.fromEntries(registrationRepositories(registration).map(repo=>{
      const previousTitle=registration.projectTitles?.[repo.id]??'';
      const saved=entryWithProjectTitle(state,entryHistory?.findLast(entry=>entry.repository?.id===repo.id&&entry.title));
      const repositoryTitle=saved?.publishDetails?.titleSource==='repository';
      return [repo.id,{title:repositoryTitle?saved.title:previousTitle||saved?.title||publishRules.suggestedTitle(repo.fullName),previousTitle,...(repositoryTitle?{titleSource:'repository'}:{})}];
    })):null;
    const checkpointProgress=checkpoint&&registration?.status==='joined'?progressFor(actor.id):null;
    const canOpenOrganizer=!!actor&&actor.id===state.creator.id&&(state.accepted||state.proposals.at(-1))?.manifest.type==='game';
    const canDeleteJam=jamDeletionEnabled&&ownsHostedJam(state,actor);
    const result=taggedProjection({event,...(canDeleteJam?{canDeleteJam}:{}),...(galleryCards?{galleryCards,galleryPage}:{}),...(canOpenOrganizer?{canOpenOrganizer:true}:{}),...(organizerProgress?{organizerProgress}:{}),...(checkpointProgress?{checkpointProgress}:{}),registration:structuredClone(registration),entry:structuredClone(entryWithProjectTitle(state,entry)),...(projectNames?{projectNames}:{}),canMaintain,...joinAvailability,...(canHostRemove?{canHostRemoveEntry:true}:{}),...(canPickWinner?{canPickWinner}:{}),...(canEditSchedule?{canEditSchedule}:{}),...(canEditLateSubmissions?{canEditLateSubmissions}:{}),...(canMaintain&&!overview?{moderationEntries}:{}),...(proposal?{proposal:structuredClone(proposal)}:{})},revision);
    return page?Object.defineProperty(result,JAM_PAGE_METADATA,{value:pageMetadata}):result;
  }
  async function repoLightState(id,actor,signal) {
    actor=actorIdentity(actor);
    return withDiscoveryDeadline(signal,DISCOVERY_TIMEOUT_MS,async scope=>{
      const {state}=await load(id,undefined,scope);
      if(!state||isDeleted(state)||state.hosting!=='zero'||state.accepted?.manifest.type!=='game')fail(404,'Game Jam not found.');
      if(state.creator.id!==actor.id)fail(403,'Only the organizer can review reports.');
      return state;
    });
  }
  function repoLightEntryState(state,history,entry) {
    const latest=history.at(-1);
    if(latest===entry&&entry.status==='active'&&state.registrations[entry.participantId]?.status==='joined')return 'current';
    if(latest?.status==='withdrawn'&&latest.previousRevision===entry.revision)return 'withdrawn';
    return 'superseded';
  }
  async function readRepoLightEntries(id,actor,options={}) {
    keys(options,['signal'],[]);
    const state=await repoLightState(id,actor,options.signal);
    return Object.values(state.entries).flatMap(history=>history.filter(entry=>entry.status==='active'&&
      state.proposals.some(proposal=>proposal.revision===entry.eventRevision&&proposal.status==='approved')).reverse().map(entry=>{
      const entryState=repoLightEntryState(state,history,entry),hasReceipt=!!entry.publicationReceipt;
      const title=entryState==='current'?entryWithProjectTitle(state,entry).title:entry.title;
      return {participantId:entry.participantId,revision:entry.revision,title,login:entry.login,
        repositoryName:entry.repository.fullName.split('/')[1],acceptedAt:entry.submittedAt,hasReceipt,state:entryState,
        canAnalyze:hasReceipt&&entryState==='current'&&state.moderation.status==='active'};
    }));
  }
  async function readRepoLightSource(id,actor,options={}) {
    keys(options,['participantId','revision','replayOnly','signal'],['participantId','revision','replayOnly']);
    const {participantId,revision,replayOnly,signal}=options;
    if(typeof participantId!=='string'||!ACCOUNT.test(participantId)||typeof revision!=='string'||! /^[a-f0-9]{64}$/.test(revision)||typeof replayOnly!=='boolean')fail(400,'Choose an accepted entry revision.');
    const state=await repoLightState(id,actor,signal),history=state.entries[participantId]||[];
    const entry=history.find(item=>item.status==='active'&&item.revision===revision);
    const proposal=state.proposals.find(item=>item.revision===entry?.eventRevision&&item.status==='approved');
    if(!entry||!proposal||!entry.publicationReceipt)fail(404,'This entry has no verified publication receipt.');
    const entryState=repoLightEntryState(state,history,entry);
    if(!replayOnly&&(state.moderation.status!=='active'||entryState!=='current'))fail(409,'This entry is no longer current.');
    return {state:entryState,receipt:{eventId:id,repositoryId:entry.repository.id,repositoryUrl:`https://github.com/${entry.repository.fullName}`,
      commitSha:entry.publicationReceipt.commit,pagesRunId:entry.publicationReceipt.runId,acceptedAt:entry.submittedAt},
      login:entry.login,startsAt:proposal.manifest.schedule.startsAt,timezone:proposal.manifest.timezone};
  }
  async function propose(input) {
    // Creator-hosted intake is closed even to direct service callers. Archived
    // records retain their original schema and remain readable/reviewable.
    keys(input,['actor','operationId','manifest']);
    const actor=actorIdentity(input.actor),op=operationId(input.operationId),manifest=hostedManifestData(input.manifest);
    if(manifest.schedule.lateSubmissionsCloseAt)fail(400,'Set a late submission deadline from the Game Jam organizer tools.');
    const payloadDigest=digest({action:'propose',hosting:'zero',manifest});
    // A distinct deterministic namespace avoids numeric repository IDs. The
    // proposal-scope history scan also preserves historical operation keys.
    const id=`jam-zero-${digest({domain:'zero-hosted-jam-v1',creatorId:actor.id,operationId:op}).slice(0,32)}`;
    const proposalRevision=digest({hosting:'zero',creatorId:actor.id,manifest});
    return commitLoop(id,actor,op,payloadDigest,(next,time,stamp)=>{
      if(next.hosting!=='zero'||next.creator.id!==actor.id||next.proposals.length)fail(409,'This jam identifier is already in use.');
      if(manifest.type==='game')requireWholeLocalHours(manifest.schedule,manifest.timezone);
      if(manifest.schedule.testPublishDueAt&&Date.parse(manifest.schedule.testPublishDueAt)<=time)fail(400,'Choose a future test publish deadline.');
      if(Date.parse(manifest.schedule.galleryRevealAt)<=time)fail(400,'Choose a future gallery reveal time after the submission deadline.');
      next.creator.login=actor.login;
      recordHostedApproval(next,manifest,proposalRevision,stamp);
      next.history.push({action:'auto-approve',policy:PRO_AUTO_APPROVAL,actorId:actor.id,revision:proposalRevision,at:stamp});
      return {revision:proposalRevision,status:'approved',approvalMode:PRO_AUTO_APPROVAL};
    },{create:true,scope:'proposals',legacyDigest:legacyRequestDigest('proposals',{manifest:input.manifest})});
  }
  async function mutate(input,options={}) {
    keys(options,['signal','joinChannel','editorJoinRequired','verifyPublication'],[]);
    const {signal,joinChannel,editorJoinRequired,verifyPublication}=options;
    readOptions({signal});
    if(joinChannel!==undefined&&joinChannel!=='browser'&&joinChannel!=='editor')fail(400,'Invalid jam join channel.');
    if(editorJoinRequired!==undefined&&typeof editorJoinRequired!=='boolean')fail(400,'Invalid jam join policy.');
    return withDiscoveryDeadline(signal,DISCOVERY_TIMEOUT_MS,scope=>mutateScoped(input,scope,{joinChannel,editorJoinRequired,verifyPublication}));
  }
  function assertPublicationProjects(publication,revision) {
    if((publication.projectRevision??'')!==revision)
      fail(409,publication.projectRevision===undefined ?
        'Update Zero before publishing to this Game Jam. Your Game Jam projects changed.' :
        'Your Game Jam projects changed. Choose Publish to Jam again.');
  }
  function requirePublishedSubmission(state,actor,payload,time) {
    const accepted=state.accepted,registration=state.registrations[actor.id];
    if(accepted?.manifest.type!=='game'||state.moderation.status!=='active')
      fail(409,'Official participation is not active for this Game Jam.');
    const repository=registrationRepositories(registration).find(repo=>repo.id===payload.publication.repositoryId&&repo.ownerId===actor.id);
    if(registration?.status!=='joined'||!repository)
      fail(409,'Use the public repository linked to your Game Jam registration.');
    assertPublicationProjects(payload.publication,registration.projectRevision??'');
    if(payload.revision!==accepted.revision)fail(409,'Review and acknowledge the current event rules.');
    const schedule=accepted.manifest.schedule;
    if(!inWindow(time,schedule.submissionsOpenAt,submissionDeadline(schedule)))fail(409,'Submissions are closed.');
    return repository;
  }
  async function mutateScoped(input,callScope,{joinChannel,editorJoinRequired,verifyPublication}) {
    keys(input,['id','actor','operationId','action','revision','reason','participantId','repositoryUrl','repositoryId','projectRevision','previousTitle','participationRevision','source','title','description','demoUrl','instructions','publication','schedule'],['id','actor','operationId','action']);
    const actor=actorIdentity(input.actor),op=operationId(input.operationId),{id,action}=input;
    const {id:ignoredId,actor:ignoredActor,operationId:ignoredOperation,...publicInput}=input;
    const payload=requestPayload(id,publicInput),payloadDigest=digest(payload);
    const managesGameProject=GAME_PROJECT_ACTIONS.has(action);
    const desktopLeave=action==='leave'&&joinChannel==='editor';
    if(managesGameProject&&joinChannel!=='editor')fail(403,'Manage your Game Jam projects in Zero.');
    if(payload.publication&&typeof verifyPublication!=='function')fail(403,'Submit your published game from Zero.');
    const legacyDigest=legacyRequestDigest(id,publicInput);
    // Read before expensive source verification so accepted retries still recover
    // if the source becomes unavailable or the deadline passes.
    const loaded=await load(id,undefined,callScope),before=loaded.state;
    if(typeof store.transact==='function') {
      // This first read only avoids unnecessary provider work. The locked final
      // snapshot decides whether the operation was accepted, fenced or changed.
      if(loaded.snapshot.settlements.operations[settlementKey(id,actor,op)]||before?.operations[operationKey(actor,op)])
        return commitLoop(id,actor,op,payloadDigest,null,{legacyDigest,callScope,recoverOnly:true});
    } else {
      const rejected=fenced(loaded.snapshot,id,actor,op,payloadDigest,legacyDigest),previous=recover(before,actor,op,payloadDigest);
      if(rejected&&previous)fail(503,'Official request history is inconsistent.');
      if(rejected||previous)return rejected||previous;
    }
    if(!before||isDeleted(before))fail(404,'Jam not found.');
    if(action==='delete-jam') {
      if(!ownsHostedJam(before,actor))fail(403,'Only the creator of a Zero-hosted jam can delete it.');
      if(!jamDeletionEnabled)fail(503,'Jam deletion is unavailable.');
    }
    if(desktopLeave) {
      requireGameProjectManagement(before,actor,currentTime(now));
      if(!payload.participationRevision)fail(400,'Review this Game Jam before leaving.');
    } else if(payload.participationRevision)fail(400,'Refresh the jam before changing participation.');
    if(managesGameProject)requireGameProjectManagement(before,actor,currentTime(now));
    const reviewedProjects=before.registrations[actor.id]?.projectRevision??'';
    if(managesGameProject&&payload.projectRevision!==undefined&&payload.projectRevision!==reviewedProjects)
      fail(409,'Your Game Jam projects changed. Open Manage jam projects again.');
    if(payload.publication)assertPublicationProjects(payload.publication,reviewedProjects);
    else if(action==='submit'&&reviewedProjects)fail(409,'Submit your published game from an up-to-date Zero editor.');
    const activeReceipt=payload.publication&&activePublicationReceipt(before,actor,payload);
    if(activeReceipt)return commitLoop(id,actor,op,payloadDigest,null,{legacyDigest,callScope,recoverOnly:true,publicationPayload:payload});
    if(action==='join') {
      assertJoinChannel(before.accepted,joinChannel,editorJoinRequired);
      if(joinChannel==='editor'&&!payload.repositoryId)fail(400,'Choose your public project repository to join.');
    }
    if(action==='pick-winner'&&before.creator.id!==actor.id)fail(403,'Only the host can pick a winner.');
    if((REVIEW.has(action)||MODERATION.has(action))&&!maintainers.has(actor.id)&&!(action==='cancel'&&canCancelOwnJam(before,actor)))fail(403,'A Zero maintainer must perform this action.');
    if(action==='withdraw-entry'&&!maintainers.has(actor.id)&&before.creator.id!==actor.id)fail(403,'Only the host or a Zero maintainer can remove this entry.');
    if(action==='approve'&&before.creator.id===actor.id)fail(403,'A different maintainer must approve your jam.');
    let joinedRepository=null,replacedRepositoryId,verified=null,pagesVerification=null,publicationReceipt=null,publishDetails=null,verifiedTitle;
    if((action==='join'||action==='add-project')&&payload.repositoryUrl) {
      if(typeof verifyRepository!=='function')fail(503,'The public project repository could not be verified.');
      joinedRepository=participantRepositoryData((await safeCall(()=>callScope.run(()=>verifyRepository({repositoryUrl:payload.repositoryUrl,actor}))))?.repository,actor);
      const expected=repositoryUrl(payload.repositoryUrl);
      if(joinedRepository.fullName.toLowerCase()!==`${expected.owner}/${expected.repo}`.toLowerCase())fail(403,'The verified repository does not match the chosen repository.');
      if(payload.repositoryId&&joinedRepository.id!==payload.repositoryId)
        fail(409,'The GitHub repository at that address changed. Choose your project again in Zero.');
      const registration=before.registrations[actor.id];
      if(action==='join'&&registration?.repository&&registration.repository.id!==joinedRepository.id&&
          await canReplaceGameRepository(before.accepted?.manifest.type,registration,actor,callScope))
        replacedRepositoryId=registration.repository.id;
    }
    if(action==='submit'&&payload.source)verified=await source({...payload.source,actor,manifest:false},callScope);
    if(action==='submit'&&!payload.source) {
      const registered=payload.publication?requirePublishedSubmission(before,actor,payload,currentTime(now)):before.registrations[actor.id]?.repository;
      if(!registered||(!payload.publication&&!before.accepted?.manifest.schedule.galleryRevealAt))
        fail(409,'Join this showcase with your public project repository first.');
      if(typeof verifyRepository!=='function')fail(503,'The public project repository could not be verified.');
      const current=participantRepositoryData((await safeCall(()=>callScope.run(()=>verifyRepository({repositoryId:registered.id,actor}))))?.repository,actor);
      if(current.id!==registered.id)fail(403,'The linked repository is no longer available under your account.');
      if(payload.publication) {
        const checked=await safeCall(()=>callScope.run(()=>verifyPublication(payload.publication,current,{signal:callScope.signal})));
        if(checked?.superseded===true)
          return settleSupersededPublication(id,actor,op,payloadDigest,callScope);
        if(checked?.pagesUrl!==payload.publication.pagesUrl||checked.commit!==payload.publication.commit||checked.runId!==payload.publication.runId)
          fail(503,'The live Game Jam build could not be verified. Retry with the same operation ID.');
        publicationReceipt=publicationReceiptData({commit:checked.commit,runId:checked.runId});
        if(before.accepted.manifest.type==='game') {
          if(Object.hasOwn(checked,'title')) {
            verifiedTitle=checked.title;
            if(!publishRules.validPublishTitle(verifiedTitle)||verifiedTitle.trim()!==verifiedTitle)fail(503,'The project title could not be verified.');
          }
          if(verifiedTitle!==undefined||checked.thumbnail!==undefined)
            publishDetails=publicationDetailsData({...(verifiedTitle!==undefined?{titleSource:'repository'}:{}),...(checked.thumbnail!==undefined?{thumbnail:checked.thumbnail}:{})},current,checked.commit);
        }
        pagesVerification=pagesVerificationData({pagesUrl:checked.pagesUrl,repositoryId:current.id,ownerId:current.ownerId,
          verifiedAt:new Date(currentTime(now)).toISOString()},current,payload.publication.pagesUrl);
      } else {
        if(typeof pagesBindingReader!=='function')fail(503,'The project Pages association could not be verified. Retry with the same operation ID.');
        const receipt=await safeCall(()=>callScope.run(()=>pagesBindingReader({url:`https://github.com/${current.fullName}`,id:current.id,ownerId:current.ownerId},payload.demoUrl,{signal:callScope.signal})));
        if(receipt?.status!=='verified')fail(503,'The project Pages association could not be verified. Retry with the same operation ID.');
        pagesVerification=pagesVerificationData({pagesUrl:receipt.pagesUrl,repositoryId:receipt.repositoryId,ownerId:receipt.ownerId,verifiedAt:new Date(currentTime(now)).toISOString()},current,payload.demoUrl);
      }
      verified={repository:current};
    }
    return commitLoop(id,actor,op,payloadDigest,(next,time,stamp)=>{
      if(action==='delete-jam') {
        // Preserve private operation receipts and the terminal deletion record.
        next.moderation={status:'deleted',reason:'',updatedAt:stamp};
        next.history.push({action,actorId:actor.id,at:stamp});
        return {status:'deleted'};
      }
      if(action==='edit-schedule') {
        if(!scheduleEditsEnabled)fail(503,'Jam schedule editing is unavailable.');
        if(!ownsEditableGameJam(next,actor))fail(403,'Only the organizer of an active Zero-hosted Game Jam can edit its schedule.');
        if(Object.hasOwn(payload.schedule,'lateSubmissionsCloseAt')&&!lateSubmissionEditsEnabled)
          fail(503,'Late submission deadline editing is unavailable.');
        const accepted=next.accepted;
        if(payload.revision!==accepted.revision)fail(409,'The jam schedule changed. Reload the jam before editing.');
        if(next.proposals.length>=bound.proposals)fail(429,'This jam has reached its schedule revision limit.');
        requireWholeLocalHours(Object.fromEntries(Object.entries(payload.schedule).filter(([field,value])=>value!==accepted.manifest.schedule[field])),accepted.manifest.timezone);
        const schedule=updatedJamSchedule(accepted.manifest.schedule,payload.schedule,time);
        const manifest=hostedManifestData({...accepted.manifest,schedule});
        const revision=digest({action,id,actorId:actor.id,operationId:op,previousRevision:accepted.revision,manifest});
        recordHostedApproval(next,manifest,revision,stamp);
        next.history.push({action,actorId:actor.id,previousRevision:accepted.revision,revision,at:stamp});
        return {status:'schedule-updated',revision};
      }
      if(action==='pick-winner') {
        if(next.creator.id!==actor.id)fail(403,'Only the host can pick a winner.');
        if(!canPickGameJamWinner(next,time))fail(409,'Pick a winner after submissions close for an active Game Jam.');
        const entry=eligibleGameJamEntry(next,payload.participantId);
        if(entry?.revision!==payload.revision)fail(409,'Choose a current eligible submission.');
        next.history.push({action,actorId:actor.id,participantId:entry.participantId,revision:entry.revision,at:stamp});
        return {status:'winner-selected',participantId:entry.participantId,revision:entry.revision};
      }
      if(REVIEW.has(action)) {
        if(!maintainers.has(actor.id))fail(403,'A Zero maintainer must perform this action.');
        const proposal=next.proposals.at(-1);
        if(proposal.revision!==payload.revision||proposal.status!=='submitted')fail(409,'Review the latest submitted proposal.');
        if(action==='approve') {
          if(next.creator.id===actor.id)fail(403,'A different maintainer must approve your jam.');
          if(next.moderation.status==='cancelled')fail(409,'This official jam was cancelled.');
          proposal.status='approved';proposal.reason=payload.reason||'';proposal.reviewedAt=stamp;proposal.reviewedBy=actor.id;
          next.accepted={...structuredClone(proposal),approvedBy:actor.id,approvedAt:stamp};
        } else { proposal.status=action==='reject'?'rejected':'changes-requested';proposal.reason=payload.reason;proposal.reviewedAt=stamp;proposal.reviewedBy=actor.id; }
        next.history.push({action,actorId:actor.id,revision:proposal.revision,reason:payload.reason||'',at:stamp});
        return {revision:proposal.revision,status:proposal.status};
      }
      if(MODERATION.has(action)) {
        if(!maintainers.has(actor.id)&&!(action==='cancel'&&canCancelOwnJam(next,actor)))fail(403,'A Zero maintainer must perform this action.');
        if(next.moderation.status==='cancelled')fail(409,'This official jam was cancelled.');
        if(!next.accepted)fail(409,'Approve the jam before changing official participation.');
        next.moderation={status:action==='suspend'?'suspended':action==='cancel'?'cancelled':'active',reason:payload.reason,updatedAt:stamp};
        next.history.push({action,actorId:actor.id,reason:payload.reason,at:stamp});
        return {status:next.moderation.status};
      }
      if(action==='withdraw-entry') {
        const history=next.entries[payload.participantId],entry=history?.at(-1);
        if(!entry||entry.status!=='active')fail(409,'This participant has no active entry.');
        if(history.length>=bound.entryHistory)fail(429,'This entry has reached its revision capacity.');
        const revision=digest({actor:actor.id,operationId:op,payload});
        history.push({participantId:payload.participantId,status:'withdrawn',withdrawnAt:stamp,previousRevision:entry.revision,revision,moderatedBy:actor.id,reason:payload.reason});
        next.history.push({action,actorId:actor.id,participantId:payload.participantId,reason:payload.reason,revision,at:stamp});
        return {status:'withdrawn',revision};
      }
      if(!next.accepted||next.moderation.status!=='active')fail(409,'Official participation is not active for this jam.');
      const accepted=next.accepted, schedule=accepted.manifest.schedule;
      if(action==='join')assertJoinChannel(accepted,joinChannel,editorJoinRequired);
      if((action==='join'||action==='submit')&&payload.revision!==accepted.revision)fail(409,'Review and acknowledge the current event rules.');
      const registration=next.registrations[actor.id];
      if(managesGameProject) {
        const member=requireGameProjectManagement(next,actor,time);
        if((member.projectRevision??'')!==reviewedProjects)fail(409,'Your Game Jam projects changed. Open Manage jam projects again.');
        const projects=registrationRepositories(member);
        retainLinkedTitles(member,projects);
        if(action==='rename-project') {
          if(!projects.some(repo=>repo.id===payload.repositoryId&&repo.ownerId===actor.id))
            fail(409,'Choose a project linked to your Game Jam registration.');
          if((next.entries[actor.id]??[]).some(entry=>entry.repository?.id===payload.repositoryId&&entry.publishDetails?.titleSource==='repository'))
            fail(409,'Change this project name in Publish Details, then publish it again.');
          const previous=member.projectTitles?.[payload.repositoryId]??'';
          if(previous!==payload.previousTitle)
            fail(409,'The project name changed. Open Manage projects again.');
          member.projectTitles={...member.projectTitles,[payload.repositoryId]:payload.title};
          return {status:'project-renamed'};
        }
        const projectRevision=digest({actor:actor.id,operationId:op,payload});
        if(action==='add-project') {
          const index=projects.findIndex(repo=>repo.id===joinedRepository.id);
          const updated=[...projects];
          if(index<0) updated.push(joinedRepository);
          else updated[index]=joinedRepository;
          // Readers predating the project list only see the first binding and
          // this hold set. They must also hold every additional project.
          if(updated[0].id!==joinedRepository.id)retainProjectHold(next,joinedRepository.id);
          assignGameProjects(member,updated,projectRevision);
        } else if(projects.some(repo=>repo.id===payload.repositoryId)) {
          const entry=latestEntry(next,actor);
          if(entry?.status==='active'&&entry.repository.id===payload.repositoryId) {
            const history=next.entries[actor.id];
            if(history.length>=bound.entryHistory)fail(429,'This entry has reached its revision capacity.');
            history.push(withdrawnEntry(entryWithProjectTitle(next,entry),digest({actor:actor.id,operationId:op,payload}),stamp));
          }
          retainProjectHold(next,payload.repositoryId);
          assignGameProjects(member,projects.filter(repo=>repo.id!==payload.repositoryId),projectRevision);
        }
        member.updatedAt=stamp;
        return {status:action==='add-project'?'project-added':'project-removed'};
      }
      if(action==='join') {
        if(!inWindow(time,schedule.registrationOpensAt,schedule.registrationClosesAt))fail(409,'Registration is closed.');
        if((joinChannel==='editor'||schedule.galleryRevealAt)&&!joinedRepository)fail(400,'Choose your public project repository to join.');
        if(accepted.manifest.type==='game'&&registration?.status==='joined') {
          // New Join requests can acknowledge current rules. Only project
          // management can change the linked list of an existing member.
          if(joinedRepository&&!registrationRepositories(registration).some(repo=>repo.id===joinedRepository.id))
            fail(409,'To use a different repository, open Manage jam projects in Zero.');
          Object.assign(registration,{login:actor.login,revision:accepted.revision,updatedAt:stamp});
          return {status:'joined',revision:accepted.revision};
        }
        if(registration?.repository&&joinedRepository&&registration.repository.id!==joinedRepository.id) {
          if(accepted.manifest.type!=='game'||registration.status!=='left'||registration.repository.id!==replacedRepositoryId)
            fail(409,'This registration is already linked to a different repository.');
          retainProjectHold(next,replacedRepositoryId);
        }
        if(!registration&&Object.keys(next.registrations).length>=bound.participants)fail(429,`This jam has reached its capacity of ${bound.participants} participants.`);
        if(registration)retainLinkedTitles(registration,registrationRepositories(registration));
        next.registrations[actor.id]={id:actor.id,login:actor.login,status:'joined',revision:accepted.revision,joinedAt:registration?.joinedAt||stamp,updatedAt:stamp,...(joinedRepository?{repository:joinedRepository}:registration?.repository?{repository:registration.repository}:{})};
        if(Object.hasOwn(registration??{},'repositories')) {
          const projects=registrationRepositories(registration);
          if(registration.projectTitles)next.registrations[actor.id].projectTitles=registration.projectTitles;
          assignGameProjects(next.registrations[actor.id],joinedRepository?
            [joinedRepository,...projects.filter(repo=>repo.id!==joinedRepository.id&&repo.id!==replacedRepositoryId)]:projects,
            registration.status==='left'?digest({actor:actor.id,operationId:op,payload}):registration.projectRevision);
        } else if(registration?.projectTitles) {
          const updated=next.registrations[actor.id];
          updated.projectTitles=registration.projectTitles;
          retainLinkedTitles(updated,registrationRepositories(updated));
        }
        return {status:'joined',revision:accepted.revision};
      }
      if(!registration||registration.status!=='joined')fail(409,'Join this jam before changing an entry.');
      if(action==='submit') {
        if((registration.projectRevision??'')!==reviewedProjects)fail(409,'Your Game Jam projects changed. Check them before submitting again.');
        if(payload.publication)requirePublishedSubmission(next,actor,payload,time);
        const closesAt=submissionDeadline(schedule);
        if(!inWindow(time,schedule.submissionsOpenAt,closesAt))fail(409,'Submissions are closed.');
        if(schedule.galleryRevealAt&&payload.source)fail(400,'Showcase entries use the live project linked when you joined.');
        if(schedule.galleryRevealAt&&(!pagesVerification||Date.parse(pagesVerification.verifiedAt)>=Date.parse(closesAt)))fail(409,'Verify and submit your GitHub Pages project before submissions close.');
        if(!schedule.galleryRevealAt&&!payload.source&&!payload.publication)fail(400,'Choose an exact source commit.');
        if(!payload.publication&&(Object.hasOwn(registration,'repositories')||registration.repository)&&
            !registrationRepositories(registration).some(repo=>repo.id===verified.repository.id))
          fail(409,'Use a repository linked to your Game Jam registration.');
        const history=next.entries[actor.id]||[];
        // Reserve the final bounded history slot for participant withdrawal or
        // maintainer removal, including after the ordinary entry deadline.
        if(history.length>=bound.entryHistory-1)fail(429,'This entry has reached its submission revision capacity.');
        const project=verified.repository;
        if(!payload.publication&&history.some(item=>item.repository?.id===project.id&&item.publishDetails?.titleSource==='repository'))
          fail(409,'Publish this project from Zero to update its repository-backed details.');
        const authored=payload.publication?entryWithProjectTitle(next,history.findLast(item=>item.repository?.id===project.id&&typeof item.title==='string')):payload;
        const legacyAuthoredTitle=authored?.title===project.fullName.split('/')[1]?undefined:authored?.title;
        const retainedRepositoryTitle=payload.publication&&authored?.publishDetails?.titleSource==='repository';
        const acceptedDetails=retainedRepositoryTitle?{...publishDetails,titleSource:'repository'}:publishDetails;
        const repository=payload.publication&&!schedule.galleryRevealAt?{...project,commit:payload.publication.commit}:project;
        const entry={participantId:actor.id,login:actor.login,title:verifiedTitle??(retainedRepositoryTitle?authored.title:registration.projectTitles?.[project.id]??(payload.publication?legacyAuthoredTitle:authored?.title))??(payload.publication?publishRules.suggestedTitle(project.fullName):project.fullName.split('/')[1]),
          description:authored?.description??'',demoUrl:payload.publication?.pagesUrl??payload.demoUrl,
          instructions:authored?.instructions??'',repository,...(pagesVerification?{pagesVerification}:{}),...(publicationReceipt?{publicationReceipt}:{}),...(acceptedDetails?{publishDetails:acceptedDetails}:{}),submittedAt:stamp,status:'active',
          eventRevision:accepted.revision,revision:digest({actor:actor.id,operationId:op,payload}),previousRevision:history.at(-1)?.revision||null};
        if(acceptedDetails?.titleSource==='repository'&&registration.projectTitles) {
          delete registration.projectTitles[project.id];
          if(!Object.keys(registration.projectTitles).length)delete registration.projectTitles;
        }
        history.push(entry);next.entries[actor.id]=history;registration.revision=accepted.revision;registration.login=actor.login;
        return {status:'submitted',revision:entry.revision};
      }
      if(time>=Date.parse(schedule.submissionsCloseAt))fail(409,'Entry changes are closed.');
      const history=next.entries[actor.id],activeEntry=history?.at(-1);
      if(desktopLeave&&payload.participationRevision!==participationRevision(accepted.revision,registration,activeEntry))
        fail(409,'Your Game Jam participation changed. Open Manage projects and review it before leaving.');
      if(activeEntry?.status==='active') {
        if(history.length>=bound.entryHistory)fail(429,'This entry has reached its revision capacity.');
        history.push(withdrawnEntry(activeEntry,digest({actor:actor.id,operationId:op,payload}),stamp));
      }
      if(action==='leave') {
        if(desktopLeave)assignGameProjects(registration,registrationRepositories(registration),digest({actor:actor.id,operationId:op,payload}));
        registration.status='left';registration.updatedAt=stamp;
      }
      return {status:action==='leave'?'left':'withdrawn'};
    },{safetyAction:SAFETY.has(action)?action:undefined,legacyDigest,callScope,publicationPayload:payload.publication?payload:undefined,
      enforceOrganizerSlot:action==='approve'||action==='resume',
      updateEventTimestamp:action!=='pick-winner'});
  }
  async function settleSupersededPublication(id,actor,op,payloadDigest,callScope) {
    // A concurrent retry might have verified the former live build before it
    // changed. Use the registry's settlement fence before reporting rejection.
    try {
      const result=await withWriteStore((writeStore,transactional)=>
        settleOnStore(writeStore,transactional,id,actor,op,payloadDigest,undefined,callScope),callScope);
      return result.settlement==='not-applied'?{...result,publicationSuperseded:true}:result;
    } catch {
      fail(503,'Zero could not confirm this submission. Retry with the same operation ID.');
    }
  }
  async function settlement(input) {
    keys(input,['actor','scope','operationId','payload']);
    const actor=actorIdentity(input.actor),op=operationId(input.operationId),{scope}=input;
    if(scope!=='proposals'&&(typeof scope!=='string'||!ID.test(scope)))fail(400,'Invalid request scope.');
    if(typeof store.snapshot!=='function')fail(503,'Safe request settlement requires the current registry protocol.');
    const payloadDigest=requestDigest(scope,input.payload,{allowInvalid:true});
    const legacyDigest=legacyRequestDigest(scope,input.payload);
    return withWriteStore((writeStore,transactional)=>settleOnStore(writeStore,transactional,scope,actor,op,payloadDigest,legacyDigest));
  }
  async function settleOnStore(writeStore,transactional,scope,actor,op,payloadDigest,legacyDigest,callScope) {
    const signal=callScope?.signal;
    const run=work=>safeCall(()=>callScope?callScope.run(work):work());
    for(let attempt=0;attempt<(transactional?1:bound.retries);attempt++) {
      const snapshot=await run(()=>writeStore.snapshot({signal}));
      const ledger=validateSettlements(snapshot.settlements,bound);
      const rejected=fenced(snapshot,scope,actor,op,payloadDigest,legacyDigest);
      const state=scope==='proposals'?null:(await run(()=>snapshot.read(scope,{signal}))).state;
      if(state)validateState(state,scope,bound);
      const accepted=scope==='proposals'?await proposalResult(snapshot,actor,op,payloadDigest):recover(state,actor,op,payloadDigest);
      if(rejected&&accepted)fail(503,'Official request history is inconsistent.');
      if(rejected)return rejected;
      if(accepted) {
        const result={...accepted,scope,settlement:'applied'};
        return result;
      }
      const time=currentTime(now),operations=Object.values(ledger.operations),own=operations.filter(item=>item.actorId===actor.id);
      if(operations.length>=bound.settlements||own.length>=bound.actorSettlements)fail(429,'Request settlement capacity is exhausted. Keep the earlier request and contact the maintainer.');
      if(own.filter(item=>item.settledAt>time-bound.writeWindowMs).length>=bound.actorWrites)fail(429,'Too many request settlements. Wait a minute and retry.');
      ledger.operations[settlementKey(scope,actor,op)]={scope,actorId:actor.id,operationId:op,payloadDigest,settledAt:time};
      if(Buffer.byteLength(JSON.stringify(ledger))>bound.settlementBytes)fail(413,'Request settlement storage is full. Keep the earlier request and contact the maintainer.');
      validateSettlements(ledger,bound);
      const applied=await run(()=>writeStore.compareAndSwap(null,snapshot.revision,null,{settlements:ledger,signal}));
      if(applied===true)return closedResult(scope,op);
      if(applied!==false)fail(503,'Official jam records are unavailable. Retry with the same operation ID.');
      if(transactional)fail(503,'The transactional jam registry changed unexpectedly. Retry with the same operation ID.');
    }
    fail(409,'Official records changed repeatedly. Keep the earlier request and retry closing it.');
  }
  return {list,listSummaries,listProjectPublications,listDeletedGameJams,read,readOverview,readEditorJoin,projectDestination,readModeration,readWinnerSelection,readPage,readGalleryCards,readPublicPlayEntry,listPublicPlayEntries,readRepoLightEntries,readRepoLightSource,propose,mutate,settle:settlement};
}
