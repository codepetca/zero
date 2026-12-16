import {JamError, fail, object, keys, text, httpsUrl, manifestData, hostedManifestData} from './manifest.mjs';
export {JamError, fail, object, keys, text, httpsUrl, manifestData, hostedManifestData} from './manifest.mjs';
import publishRules from '../extension/src/project-publish-details.js';
import {createHash} from 'node:crypto';
import {acceptsGameJamEntryRevision, onTimePages} from './winner.mjs';

export const ID = /^jam-(?:[1-9][0-9]{0,19}|zero-[a-f0-9]{32})$/;
export const HOSTED_ID = /^jam-zero-[a-f0-9]{32}$/;
export const SHA = /^[a-f0-9]{40}$/;
export const ACCOUNT = /^[1-9][0-9]{0,19}$/;
export const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
export const LIMITS = Object.freeze({events:100, participants:200, operations:1000, safetyOperations:202, proposals:50, entryHistory:30, retries:8, stateBytes:2_000_000, actorWrites:10, writeWindowMs:60000, actorCreations:3, activeJams:5, settlements:1000, actorSettlements:50, settlementBytes:512000});
export const PRO_AUTO_APPROVAL='pro-license-v1';
export const SAFETY_SLOT_BYTES=4096;
export const DELETION_RECORD_BYTES=1024;
export const MAX_JAM_STATE_BLOB_BYTES=LIMITS.stateBytes+DELETION_RECORD_BYTES+1;
export const safetySlots=limit=>Math.min(limit.safetyOperations,limit.participants+2);
export const operationCounts=state=>Object.values(state.operations).reduce((counts,operation)=>{counts[operation.pool]=(counts[operation.pool]||0)+1;return counts;},{ordinary:0,safety:0});
const deletionSlots=state=>Number(state.moderation.status==='deleted');
const stateBytesLimit=(state,limit)=>limit.stateBytes+deletionSlots(state)*DELETION_RECORD_BYTES;
export const stateBudget=(state,limit)=>stateBytesLimit(state,limit)-
  (safetySlots(limit)+deletionSlots(state)-operationCounts(state).safety)*SAFETY_SLOT_BYTES;
export const canonical = value => Array.isArray(value) ? `[${value.map(canonical).join(',')}]`
  : value && typeof value === 'object' ? `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`
  : JSON.stringify(value);
export const digest = value => createHash('sha256').update(canonical(value)).digest('hex');
export function projectTitleData(value, optional=false) {
  if (typeof value!=='string'||value.trim().length>120||/[\u0000-\u001f\u007f\u2028\u2029]/.test(value)||
      (!optional&&!value.trim())) fail(400,'Enter a project name on one line, up to 120 characters.');
  return value.trim();
}
export function repositoryUrl(value) {
  if (typeof value !== 'string' || value.length > 256) fail(400,'Use a public GitHub repository URL.');
  const match = /^https:\/\/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/([A-Za-z0-9_.-]{1,100})\/?$/.exec(value);
  if (!match || /(?:^\.|\.$|\.\.|\.git$)/i.test(match[2])) fail(400,'Use a public GitHub repository URL.');
  return {owner:match[1],repo:match[2],url:`https://github.com/${match[1]}/${match[2]}`};
}
export function actorIdentity(actor) {
  keys(actor,['id','login']);
  if (typeof actor.id!=='string' || !ACCOUNT.test(actor.id) || typeof actor.login!=='string' || !LOGIN.test(actor.login)) fail(401,'GitHub sign-in required.');
  return {id:actor.id,login:actor.login};
}
export function repositoryData(input, actor, expectedCommit) {
  keys(input,['id','ownerId','fullName','commit']);
  if (!ACCOUNT.test(input.id) || input.ownerId !== actor.id || !SHA.test(input.commit) || input.commit !== expectedCommit || typeof input.fullName !== 'string') fail(403,'The public source must belong to your GitHub account.');
  const parsed = repositoryUrl(`https://github.com/${input.fullName}`);
  if (parsed.owner.toLowerCase() !== actor.login.toLowerCase()) fail(403,'The public source must belong to your GitHub account.');
  return {...input};
}
export function participantRepositoryData(input,actor) {
  keys(input,['id','ownerId','fullName']);
  if(typeof input.id!=='string'||!ACCOUNT.test(input.id)||input.ownerId!==actor.id||typeof input.fullName!=='string')fail(403,'The public project must belong to your GitHub account.');
  const parsed=repositoryUrl(`https://github.com/${input.fullName}`);
  if(parsed.owner.toLowerCase()!==actor.login.toLowerCase())fail(403,'The public project must belong to your GitHub account.');
  return {...input};
}
export function registrationRepositories(registration) {
  return registration?.repositories ?? (registration?.repository ? [registration.repository] : []);
}
// A bounded server-observed receipt records association at submission time.
// It is never client authority or evidence that the mutable site is still bound.
export function pagesVerificationData(input, repository, pagesUrl) {
  keys(input,['pagesUrl','repositoryId','ownerId','verifiedAt']);
  if(input.pagesUrl!==pagesUrl||httpsUrl(input.pagesUrl)!==input.pagesUrl||
      input.repositoryId!==repository?.id||input.ownerId!==repository?.ownerId||
      !ACCOUNT.test(input.repositoryId)||!ACCOUNT.test(input.ownerId)||
      typeof input.verifiedAt!=='string'||!Number.isFinite(Date.parse(input.verifiedAt))||
      new Date(input.verifiedAt).toISOString()!==input.verifiedAt)fail(503,'The project Pages association could not be verified.');
  return {...input};
}
export function publicationReceiptData(input) {
  keys(input,['commit','runId']);
  if(typeof input.commit!=='string'||!SHA.test(input.commit)||typeof input.runId!=='string'||!ACCOUNT.test(input.runId)||!Number.isSafeInteger(Number(input.runId)))fail(503,'The project publication could not be verified.');
  return {...input};
}
// Optional entry metadata stays outside the receipt so prior schema-1 readers
// can keep reading complete registries without weakening receipt validation.
export function publicationDetailsData(input,repository,commit) {
  keys(input,['titleSource','thumbnail'],[]);
  if(!Object.keys(input).length||Object.hasOwn(input,'titleSource')&&input.titleSource!=='repository')
    fail(503,'The project publication details could not be verified.');
  if(Object.hasOwn(input,'thumbnail')) {
    const image=input.thumbnail;
    keys(image,['repositoryFullName','commitSha','path','sha']);
    if(image.repositoryFullName!==repository.fullName||image.commitSha!==commit||
        image.path!=='zerohub/thumbnail.png'||typeof image.sha!=='string'||!SHA.test(image.sha))
      fail(503,'The project publication details could not be verified.');
  }
  return structuredClone(input);
}
function submissionFields(entry) {
  const {status,revision,previousRevision,withdrawnAt,title,...fields}=entry;
  return fields;
}
export function decodeJamState(bytes,id) {
  try {
    const state=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    // Git event files allow one extra byte for the serialization newline.
    if(bytes.length>stateBytesLimit(state,LIMITS)+1)throw Error();
    return validateState(state,id,LIMITS,{enforceReserve:false});
  } catch {
    fail(503,'Official jam records are unavailable.');
  }
}
export function validateState(state, id, limit = LIMITS, {enforceReserve=true} = {}) {
  // The registry is operator-controlled, but malformed/truncated state must never
  // become an empty event or supply authority through an unchecked record.
  try {
    keys(state,['schema','id','creator','repositoryId','hosting','proposals','accepted','moderation','registrations','entries','operations','history','updatedAt','replacedRepositoryIds'],['schema','id','creator','repositoryId','proposals','accepted','moderation','registrations','entries','operations','history','updatedAt']);
    const hosted=state.hosting==='zero';
    if (state.schema !== 1 || state.id !== id || !ID.test(id) || (hosted? !HOSTED_ID.test(id)||state.repositoryId!==null : Object.hasOwn(state,'hosting')||HOSTED_ID.test(id)||state.repositoryId!==id.slice(4))) throw Error();
    actorIdentity(state.creator);
    if (!Array.isArray(state.proposals) || !state.proposals.length || state.proposals.length > limit.proposals || !object(state.registrations) || !object(state.entries) || !object(state.operations) || !Array.isArray(state.history) || !['active','suspended','cancelled','deleted'].includes(state.moderation?.status)) throw Error();
    const deleted=deletionSlots(state);
    if (deleted&&!hosted) throw Error();
    const counts=operationCounts(state);
    if (Object.keys(state.registrations).length > limit.participants || counts.ordinary > limit.operations || counts.safety > safetySlots(limit)+deleted || Buffer.byteLength(JSON.stringify(state)) > (enforceReserve?stateBudget(state,limit):stateBytesLimit(state,limit))) throw Error();
    for (const proposal of state.proposals) {
      if (!/^[a-f0-9]{64}$/.test(proposal.revision) || !['submitted','changes-requested','approved','rejected'].includes(proposal.status)) throw Error();
      if(Object.hasOwn(proposal,'approvalMode')&&(proposal.approvalMode!==PRO_AUTO_APPROVAL||!hosted||proposal.status!=='approved'||proposal.reviewedBy!==null||proposal.reviewedAt!==proposal.proposedAt))throw Error();
      if(hosted) {
        if(proposal.hosting!=='zero'||proposal.repository!==null)throw Error();
        hostedManifestData(proposal.manifest);
      } else {
        if(Object.hasOwn(proposal,'hosting'))throw Error();
        manifestData(proposal.manifest);
        // Archived source names survive an account/repository rename. Numeric
        // ownership is the durable binding; current names were checked on intake.
        repositoryData(proposal.repository,{id:state.creator.id,login:proposal.repository?.fullName?.split('/')[0]},proposal.repository.commit);
        if (proposal.repository.id !== state.repositoryId) throw Error();
      }
    }
    if (state.accepted) {
      const proposal=state.proposals.find(proposal=>proposal.revision===state.accepted.revision&&proposal.status==='approved');
      const {approvedBy,approvedAt,...acceptedProposal}=state.accepted;
      const automatic=proposal?.approvalMode===PRO_AUTO_APPROVAL;
      if(!proposal||canonical(proposal)!==canonical(acceptedProposal)||(automatic?approvedBy!==null:!ACCOUNT.test(approvedBy)||approvedBy===state.creator.id)||approvedAt!==proposal.reviewedAt)throw Error();
    }
    if(Object.hasOwn(state,'replacedRepositoryIds')) {
      const replaced=state.replacedRepositoryIds;
      if(state.accepted?.manifest.type!=='game'||!Array.isArray(replaced)||!replaced.length||
          replaced.length>counts.ordinary||new Set(replaced).size!==replaced.length||
          replaced.some(id=>typeof id!=='string'||!ACCOUNT.test(id)))throw Error();
    }
    for (const [key,value] of Object.entries(state.registrations)) {
      if (!ACCOUNT.test(key) || value.id !== key || !LOGIN.test(value.login) || !['joined','left'].includes(value.status)) throw Error();
      if(value.repository)participantRepositoryData(value.repository,{id:key,login:value.repository.fullName?.split('/')[0]});
      if (Object.hasOwn(value,'repositories')) {
        const repos=value.repositories;
        if (state.accepted?.manifest.type!=='game'||!Array.isArray(repos)||repos.length>counts.ordinary||
            typeof value.projectRevision!=='string'||! /^[a-f0-9]{64}$/.test(value.projectRevision)||
            (!repos.length&&Object.hasOwn(value,'repository'))||
            (repos.length&&canonical(repos[0])!==canonical(value.repository))) throw Error();
        const seen=new Set();
        for (const repo of repos) {
          participantRepositoryData(repo,{id:key,login:repo?.fullName?.split('/')[0]});
          if (seen.has(repo.id)) throw Error();
          seen.add(repo.id);
        }
      }
      if (Object.hasOwn(value,'projectTitles')) {
        if(state.accepted?.manifest.type!=='game'||!object(value.projectTitles))throw Error();
        const titles=Object.entries(value.projectTitles);
        // An older writer can unlink a repository without pruning its title.
        if(!titles.length||titles.length>counts.ordinary||titles.some(([id,title])=>!ACCOUNT.test(id)||projectTitleData(title)!==title))
          throw Error();
      }
    }
    for (const [key,history] of Object.entries(state.entries)) {
      if (!ACCOUNT.test(key) || !state.registrations[key] || !Array.isArray(history) || history.length > limit.entryHistory || history.some(entry => entry.participantId !== key || !['active','withdrawn'].includes(entry.status))) throw Error();
      for(const [index,entry] of history.entries()) {
        if(entry.moderatedBy)continue;
        const repo=entry.repository, owner={id:key,login:repo?.fullName?.split('/')[0]};
        if(Object.hasOwn(repo||{},'commit'))repositoryData(repo,owner,repo.commit);else participantRepositoryData(repo,owner);
        if(Object.hasOwn(entry,'pagesVerification')) {
          pagesVerificationData(entry.pagesVerification,repo,entry.demoUrl);
          if(!Number.isFinite(Date.parse(entry.submittedAt))||Date.parse(entry.pagesVerification.verifiedAt)>Date.parse(entry.submittedAt))throw Error();
        }
        if(Object.hasOwn(entry,'publishDetails')) {
          const original=entry.status==='withdrawn'?history.slice(0,index).find(item=>item.status==='active'&&item.revision===entry.previousRevision):entry;
          if(state.accepted?.manifest.type!=='game'||!original?.publicationReceipt||
              entry.status==='withdrawn'&&canonical(entry.publishDetails)!==canonical(original.publishDetails))throw Error();
          publicationDetailsData(entry.publishDetails,repo,original.publicationReceipt.commit);
          if(entry.publishDetails.titleSource==='repository'&&(!publishRules.validPublishTitle(original.title)||original.title.trim()!==original.title))throw Error();
          if(entry.status==='withdrawn') {
            // The prior writer copied the current registration override into
            // its withdrawal and omitted the receipt. Only the title may vary;
            // every accepted publication fact must still match the original.
            const {publicationReceipt:originalReceipt,...originalFields}=submissionFields(original);
            const {publicationReceipt:withdrawnReceipt,...withdrawnFields}=submissionFields(entry);
            if(entry.title!==original.title&&projectTitleData(entry.title)!==entry.title||
                canonical(originalFields)!==canonical(withdrawnFields))throw Error();
          }
        }
        if(Object.hasOwn(entry,'publicationReceipt')) {
          const receipt=publicationReceiptData(entry.publicationReceipt);
          // Older writers can copy the accepted record on withdrawal and
          // capture a later project name. The publication facts stay identical.
          if(entry.status==='withdrawn') {
            const original=history.slice(0,index).find(item=>item.status==='active'&&item.revision===entry.previousRevision);
            if(!original||entry.title!==original.title&&projectTitleData(entry.title)!==entry.title||
               canonical(submissionFields(original))!==canonical(submissionFields(entry)))throw Error();
          }
          if(!entry.pagesVerification||!state.proposals.some(proposal=>proposal.revision===entry.eventRevision&&proposal.status==='approved')||
              typeof entry.revision!=='string'||! /^[a-f0-9]{64}$/.test(entry.revision)||
              !Number.isFinite(Date.parse(entry.submittedAt))||new Date(entry.submittedAt).toISOString()!==entry.submittedAt||
              (Object.hasOwn(repo,'commit')&&repo.commit!==receipt.commit))throw Error();
        }
      }
      for(const entry of history.filter(entry=>entry.moderatedBy)) {
        keys(entry,['participantId','revision','previousRevision','status','withdrawnAt','moderatedBy','reason']);
        if(entry.status!=='withdrawn'||!ACCOUNT.test(entry.moderatedBy)||text(entry.reason,256)!==entry.reason||!history.some(previous=>previous.revision===entry.previousRevision&&previous.status==='active'))throw Error();
      }
    }
    let deletions=0;
    for(const [key,operation]of Object.entries(state.operations)) {
      keys(operation,['actorId','acceptedAt','payloadDigest','result','pool']);
      if(!['ordinary','safety'].includes(operation.pool)||!ACCOUNT.test(operation.actorId)||!key.startsWith(operation.actorId+':')||!Number.isSafeInteger(operation.acceptedAt)||! /^[a-f0-9]{64}$/.test(operation.payloadDigest)||operation.result?.eventId!==id||operation.result.operationId!==key.slice(operation.actorId.length+1))throw Error();
      if(operation.result.status==='deleted') {
        if(operation.pool!=='safety'||operation.actorId!==state.creator.id||
            operation.payloadDigest!==digest({action:'delete-jam'})||
            operation.acceptedAt!==Date.parse(state.moderation.updatedAt))throw Error();
        deletions++;
      }
    }
    if(deletions!==deleted)throw Error();
    for (const decision of state.history.filter(record => record?.action === 'pick-winner')) {
      keys(decision,['action','actorId','participantId','revision','at']);
      const entry = state.entries[decision.participantId]?.find(item => item.revision === decision.revision && item.status === 'active');
      const accepted = state.accepted;
      const selectedAt = Date.parse(decision.at);
      if (!hosted || accepted?.manifest.type !== 'game' || decision.actorId !== state.creator.id ||
          typeof decision.participantId !== 'string' || !ACCOUNT.test(decision.participantId) ||
          typeof decision.revision !== 'string' || !/^[a-f0-9]{64}$/.test(decision.revision) ||
          !Number.isFinite(selectedAt) || new Date(selectedAt).toISOString() !== decision.at ||
          selectedAt < Date.parse(accepted.manifest.schedule.submissionsCloseAt) ||
          !acceptsGameJamEntryRevision(state,entry?.eventRevision) || !onTimePages(state, entry)) throw Error();
    }
    return structuredClone(state);
  } catch { fail(503,'Official jam records are unavailable.'); }
}

export function validateSettlements(value,limit=LIMITS) {
  try {
    keys(value,['schema','operations']);
    if(value.schema!==1||!object(value.operations)||Object.keys(value.operations).length>limit.settlements||Buffer.byteLength(JSON.stringify(value))>limit.settlementBytes)throw Error();
    const actors=new Map();
    for(const [key,item]of Object.entries(value.operations)) {
      keys(item,['scope','actorId','operationId','payloadDigest','settledAt']);
      if(!(item.scope==='proposals'||ID.test(item.scope))||!ACCOUNT.test(item.actorId)||typeof item.operationId!=='string'||!/^[A-Za-z0-9_-]{8,100}$/.test(item.operationId)||key!==`${item.scope}:${item.actorId}:${item.operationId}`||!/^[a-f0-9]{64}$/.test(item.payloadDigest)||!Number.isSafeInteger(item.settledAt)||item.settledAt<0)throw Error();
      actors.set(item.actorId,(actors.get(item.actorId)||0)+1);
      if(actors.get(item.actorId)>limit.actorSettlements)throw Error();
    }
    return structuredClone(value);
  }catch {fail(503,'Official request settlements are unavailable. Keep the earlier request and retry.');}
}
