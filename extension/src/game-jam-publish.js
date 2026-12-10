'use strict';

const {randomUUID} = require('node:crypto');
const core = require('./core');
const {assertShareable} = require('./lesson-projects');
const {safePagesUrl} = require('./web-pages-verification');
const {validPublishTitle} = require('./project-publish-details');

const ORIGIN = 'https://zero.codepet.ca';
const JAM_LISTING_NOTICE = 'Your verified game can appear in ZeroHub Projects when the jam finishes. If you have one listing slot, the game takes that slot until you publish another project.';
const JAM = /^jam-(?:[1-9][0-9]{0,19}|zero-[a-f0-9]{32})$/;
const REVISION = /^[a-f0-9]{64}$/;
const validEntryRevision = value => value==='' || typeof value==='string' && value.length===64 && REVISION.test(value);
const POSITIVE = /^[1-9][0-9]{0,19}$/;
const unavailable = 'Zero could not check where this project should publish. Try publishing again.';
const changed = 'The Game Jam publishing account or repository changed. Choose Publish again.';
const retryMessage = 'Your Pages site is live. Choose Publish to Jam again to check the submission.';
const knownKey = (account,repository) => 'zero.gameJam.link:'+account+':'+repository.toLowerCase();
const pendingPrefix = (account,repositoryId) => 'zero.gameJam.submission:'+account+':'+repositoryId+':';
const gameJamPage = id => typeof id==='string' && JAM.test(id) ? ORIGIN+'/hub/jams/'+id : undefined;
function validDestination(result) {
  return result && JAM.test(result.id) && REVISION.test(result.revision) && validEntryRevision(result.entryRevision) &&
    (result.projectRevision===undefined||validEntryRevision(result.projectRevision)) &&
    (result.listsEntriesInProjects===undefined||typeof result.listsEntriesInProjects==='boolean') &&
    (result.replacesProject===undefined||typeof result.replacesProject==='string'&&/^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9_.-]{1,100}$/.test(result.replacesProject)) &&
    (result.projectTitle===undefined || typeof result.projectTitle==='string' && Boolean(result.projectTitle.trim()) &&
      (result.projectTitle.length<=120 || validPublishTitle(result.projectTitle)) &&
      !/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(result.projectTitle)) &&
    typeof result.title==='string' && Boolean(result.title.trim()) && typeof result.submissionsOpen==='boolean';
}

async function readRepository(root) {
  await assertShareable(root);
  if (await core.repositoryRoot(root)!==root) throw Error(changed);
  const [fetchUrl,pushUrl]=await Promise.all([
    core.git(root,['remote','get-url','--all','origin']),
    core.git(root,['remote','get-url','--push','--all','origin'])
  ]);
  const source=core.parseRepositoryUrl(fetchUrl);
  if(core.parseRepositoryUrl(pushUrl).remote!==source.remote)throw Error(changed);
  return source.page;
}

function createGameJamPublish({authentication,repositories,globalState,onChange=()=>{},request=globalThis.fetch,repositoryForRoot=readRepository}) {
  const writing = new Set();
  function pendingFor(account,repositoryId) {
    const prefix=pendingPrefix(account,repositoryId);
    const key=globalState.keys().find(key=>key.startsWith(prefix));
    if (!key) return;
    const item=globalState.get(key);
    if (!item || !JAM.test(item.id) || typeof item.title!=='string' ||
        key!==prefix+item.body?.operationId || item.body?.repositoryId!==repositoryId ||
        !REVISION.test(item.body?.revision) || !validEntryRevision(item.body?.entryRevision) ||
        item.body.projectRevision!==undefined&&!validEntryRevision(item.body.projectRevision) ||
        typeof item.body.commit!=='string' || !/^[a-f0-9]{40}$/.test(item.body.commit) || !POSITIVE.test(item.body.runId)) {
      throw Error('The saved Game Jam submission could not be read.');
    }
    return {key,item};
  }
  function hasKnownLink(account,repository) {
    if (!account || !repository) return false;
    const saved=globalState?.get(knownKey(account,repository));
    return saved==='ambiguous' || JAM.test(saved);
  }
  async function remember(account,repository,value) {
    const key=knownKey(account,repository);
    if (globalState.get(key)!==value) {await globalState.update(key,value);onChange();}
  }
  function headers(ticket) {
    const session=authentication.assertCurrentNow(ticket);
    return {'X-Zero-Desktop':'1',Authorization:'Bearer '+session.accessToken};
  }
  async function resolve(root,{signal,beforeSend=()=>{},destinationId}={}) {
    if(destinationId!==undefined&&!JAM.test(destinationId))throw Error(unavailable);
    const repository=await repositoryForRoot(root);
    const ticket=await authentication.capture();
    const account=String(ticket.session.accountId);
    signal?.throwIfAborted();beforeSend();
    const repo=await repositories.readOwnedRepository(repository,{ticket,signal});
    const repositoryId=String(repo.id);
    if (!POSITIVE.test(repositoryId) || String(repo.owner?.id)!==account ||
        repo.html_url?.toLowerCase()!==repository.toLowerCase()) throw Error(changed);
    authentication.assertCurrentNow(ticket);
    signal?.throwIfAborted();beforeSend();
    const context=Object.freeze({account,repositoryId,repository,root});
    const pending=pendingFor(account,repositoryId);
    if (pending) {
      const {id,title,body}=pending.item;
      if(destinationId!==undefined&&destinationId!==id)throw Error('A previous submission for this repository still needs confirmation. Choose Publish again.');
      await remember(account,repository,id);
      return {...context,id,title,revision:body.revision,entryRevision:body.entryRevision,projectRevision:body.projectRevision,
        submissionsOpen:false,pending:true};
    }
    const known=()=>hasKnownLink(account,repository) || hasKnownLink(account,repositoryId);
    const routingFailure=()=>{
      signal?.throwIfAborted();authentication.assertCurrentNow(ticket);beforeSend();
      const error=Error(unavailable);
      if (!known() && !pendingFor(account,repositoryId)) {
        error.code='ZERO_JAM_STATUS_UNKNOWN';
        error.publishTarget=context;
      }
      return error;
    };
    const url=ORIGIN+'/api/desktop/jams/project?repositoryId='+repositoryId;
    const requestSignal=AbortSignal.any([AbortSignal.timeout(20_000),...(signal?[signal]:[])]);
    const lookup=async suffix=>{
      requestSignal.throwIfAborted();beforeSend();
      const response=await request(url+suffix,{method:'GET',headers:headers(ticket),redirect:'error',
        cache:'no-store',signal:requestSignal});
      return {response,data:await response.json().catch(()=>undefined)};
    };
    let response,data,legacyLookup=false;
    try {
      ({response,data}=await lookup('&includeDestinations=1'+(destinationId!==undefined?'&jamId='+encodeURIComponent(destinationId):'')));
      // Older servers reject extra query parameters. Their unqualified result
      // can still satisfy an exact lookup if it names the same saved jam.
      if(response.status===400&&data?.configured===true&&data.error==='Choose a GitHub project in Zero.') {
        ({response,data}=await lookup(''));
        legacyLookup=true;
      }
    } catch {throw routingFailure();}
    signal?.throwIfAborted();authentication.assertCurrentNow(ticket);beforeSend();
    if (response.status===401 || response.status===403) throw Error('Reconnect the GitHub account that owns this project to check its Game Jam.');
    if(destinationId!==undefined&&data?.configured===true&&(response.status===409||
        legacyLookup&&response.ok&&(data.destination===null||validDestination(data.destination)&&data.destination.id!==destinationId)))
      throw Object.assign(Error('Zero could not verify this project for the selected Game Jam.'),{
        code:'ZERO_JAM_DESTINATION_UNAVAILABLE',publishTarget:context});
    if(destinationId!==undefined&&(!response.ok||data?.configured!==true||data.destination?.id!==destinationId))
      throw Error('This project could not be checked for the selected Game Jam. Choose Publish again.');
    if (response.ok && data?.configured===true && data.ambiguous===true) {
      const candidates=data.destinations;
      if(candidates!==undefined&&(!Array.isArray(candidates)||candidates.length<2||candidates.length>100||
          candidates.some(item=>!validDestination(item))||new Set(candidates.map(item=>item.id)).size!==candidates.length))throw Error(unavailable);
      await remember(account,repository,'ambiguous');
      await remember(account,repositoryId,'ambiguous');
      throw Object.assign(Error('This repository is linked to more than one Game Jam. Check your registrations before submitting.'),
        {code:'ZERO_JAM_DESTINATION_AMBIGUOUS',publishTarget:context,
          ...(candidates?{destinations:candidates.map(item=>Object.freeze({...item,...context}))}:{})});
    }
    const wasKnown=known();
    if (!wasKnown && (response.status===404 && data?.configured!==true || data?.configured===false)) return context;
    if (response.status===402 || response.status>=500 || response.ok && !data) throw routingFailure();
    if (!response.ok || data?.configured!==true) throw Error(unavailable);
    const result=data.destination;
    if (result!==null && !validDestination(result)) throw Error(unavailable);
    await remember(account,repository,result?.id);
    await remember(account,repositoryId,result?.id);
    signal?.throwIfAborted();authentication.assertCurrentNow(ticket);beforeSend();
    if (wasKnown && !result) throw Error('This repository is no longer linked to a Game Jam. Review the publishing destination and choose Publish again.');
    return result ? {...result,...context} : context;
  }
  async function send(destination,key,record,{signal,beforeSend=()=>{}},persist=false) {
    const {account,root,repository}=destination;
    const ticket=await authentication.capture();
    if (String(ticket.session.accountId)!==account ||
        (await repositoryForRoot(root)).toLowerCase()!==repository.toLowerCase()) throw Error(changed);
    await authentication.assertCurrent(ticket);
    beforeSend();signal?.throwIfAborted();
    if (persist) {
      await globalState.update(key,record);
      authentication.assertCurrentNow(ticket);beforeSend();signal?.throwIfAborted();
    }
    let response,result;
    const options={method:'POST',headers:{...headers(ticket),'Content-Type':'application/json'},redirect:'error',
      body:JSON.stringify(record.body),signal:AbortSignal.any([AbortSignal.timeout(24_000),...(signal?[signal]:[])])};
    try {
      response=await request(ORIGIN+'/api/desktop/jams/'+record.id+'/submit',options);
      result=await response.json();
    } catch {return {status:'pending',message:retryMessage};}
    authentication.assertCurrentNow(ticket);beforeSend();signal?.throwIfAborted();
    const accepted=response.ok && result?.configured===true && result.status==='submitted' && REVISION.test(result.revision);
    const rejected=result?.configured===true && [400,403,404,409,413,429].includes(response.status);
    if (!accepted && !rejected) return {status:'pending',message:retryMessage};
    if(globalState.get(key)?.body?.operationId===record.body.operationId) await globalState.update(key,undefined);
    return accepted ? {status:'submitted',publication:{url:record.body.pagesUrl,sha:record.body.commit,runId:record.body.runId}} :
      {status:'rejected',message:typeof result.error==='string' ? result.error.slice(0,400) : 'ZeroJams declined this submission.'};
  }
  async function recover(destination,options={}) {
    const pending=pendingFor(destination.account,destination.repositoryId);
    if (!pending) return null;
    if (options.operationId && pending.item.body.operationId!==options.operationId)
      throw Error('The saved Game Jam submission changed. Check the current submission.');
    if (pending.item.id!==destination.id) throw Error('A previous submission for this repository still needs confirmation. Choose Publish again.');
    return send(destination,pending.key,pending.item,options);
  }
  async function submit(destination,live,options={}) {
    const {account,repositoryId,repository}=destination;
    const receipt=live?.resume;
    if (!JAM.test(destination.id) || !REVISION.test(destination.revision) || !validEntryRevision(destination.entryRevision) || !POSITIVE.test(repositoryId) ||
        live?.status!=='live' || String(receipt?.repositoryId)!==repositoryId ||
        receipt.repository?.toLowerCase()!==repository.toLowerCase() ||
        typeof live.sha!=='string' || !/^[a-f0-9]{40}$/.test(live.sha) ||
        receipt.sha!==live.sha || receipt.destination?.url!==live.url ||
        !Number.isSafeInteger(receipt.runId) || receipt.runId<1 ||
        !safePagesUrl(live.url,receipt.destination?.cname)) throw Error('Verify the live Pages build for the linked repository before submitting.');
    const prefix=pendingPrefix(account,repositoryId);
    if (writing.has(prefix)) return {status:'pending',message:retryMessage};
    writing.add(prefix);
    try {
      const pending=pendingFor(account,repositoryId);
      if (pending) {
        const {body}=pending.item;
        if (pending.item.id!==destination.id || body.runId!==String(receipt.runId) || body.commit!==live.sha ||
            body.pagesUrl!==live.url || body.revision!==destination.revision || body.entryRevision!==destination.entryRevision ||
            body.projectRevision!==destination.projectRevision) {
          return {status:'pending',message:'The previous jam submission needs confirmation. Choose Publish to Jam again.'};
        }
        return await send(destination,pending.key,pending.item,options);
      }
      const operationId=randomUUID();
      const key=prefix+operationId;
      const record={id:destination.id,title:destination.title,body:{operationId,revision:destination.revision,entryRevision:destination.entryRevision,
        ...(destination.projectRevision!==undefined?{projectRevision:destination.projectRevision}:{}),
        repositoryId,pagesUrl:live.url,commit:live.sha,runId:String(receipt.runId)}};
      return await send(destination,key,record,options,true);
    } finally {writing.delete(prefix);}
  }
  async function rememberJoined(account,repository,id,repositoryId) {
    await remember(account,repository,id);
    if(POSITIVE.test(repositoryId))await remember(account,repositoryId,id);
  }
  function pendingSubmissionId(account,repositoryId) {
    if(!POSITIVE.test(account) || !POSITIVE.test(repositoryId))return;
    try {return pendingFor(account,String(repositoryId))?.item.body.operationId;}catch{return;}
  }
  return {resolve,submit,recover,hasKnownLink,pendingSubmissionId,rememberJoined};
}

module.exports={createGameJamPublish,gameJamPage,JAM_LISTING_NOTICE};
