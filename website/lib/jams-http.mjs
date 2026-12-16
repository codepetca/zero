import {checkGitHubAppUserToken, hubConfig, readSession, sameOrigin, equalSecret, githubUser, json, updatedGitHubSession} from './hub-github-auth.mjs';
import {createJamRuntime, jamServiceConfig} from './jams-runtime.mjs';
import {JamError,JAM_PROJECTION_REVISION,JAM_PAGE_METADATA,GAME_GALLERY_PAGE_SIZE} from '../../jams/service.mjs';
import {createJamGalleryCursor,readJamGalleryCursor} from './jam-gallery-cursor.mjs';
import {projectPlayRef} from './hub-play-reference.mjs';
import {readPlayHealth} from './play-health-store.mjs';
import {createHubRequestDeadline} from './hub-request-deadline.mjs';
import {readJamDestinationBinding} from './jam-destination-binding.mjs';
import {readJamHubVisibility} from './jam-hub-visibility.mjs';
import {repositoryParts} from './hub-project-status.mjs';
import {LIMITS} from '../../jams/schema.mjs';
import {localJamAuthorityRequested} from './jams-default-authority.mjs';
import {ACTIONS} from '../../jams/requests.mjs';
import {verifyLinkedProjectPublication} from './hub-listings-verification.mjs';
import {jamProjectListingsEnabled, editorGameJamJoinRequired} from './jams-visibility.mjs';
import {jamThumbnailPath} from './jam-thumbnail-path.mjs';
import {jamRepoLightConnection,requestJamReport} from './jam-repolight.mjs';

const actions = new Set(ACTIONS);
const actionKeys = new Set(['operationId','action','revision','reason','participantId','source','title','description','demoUrl','instructions','repositoryUrl','schedule']);
const proposalKeys = new Set(['operationId','manifest']);
const reportKeys = new Set(['participantId','revision','replayOnly']);
const desktopJoinKeys = ['operationId','revision','repositoryUrl','repositoryId'];
const desktopSubmitKeys = ['operationId','revision','repositoryId','pagesUrl','commit','runId','entryRevision'];
const unavailable = () => json({configured:false,error:'ZeroJams participation is not available yet. You can still prepare your proposal.'},503);
const validId = value => typeof value === 'string' && /^jam-(?:[1-9][0-9]{0,19}|zero-[a-f0-9]{32})$/.test(value);
export const MAX_PUBLIC_JAM_DESTINATIONS = LIMITS.participants;
const numericId = value => typeof value === 'string' && /^[1-9][0-9]{0,19}(?![\s\S])/.test(value);
const githubLogin = value => typeof value==='string' && /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(value);
const galleryUnavailable = () => {throw new JamError(503,'The public jam gallery is unavailable. Try again shortly.');};
const FINAL_VISIBILITY_TIME=Symbol('ZeroJams final visibility time');

// Only event.entries is public discovery. Personal registration/entry/proposal
// fields remain the participant's or maintainer's unchanged private projection.
async function publicGallery(result, options, deadline, directory, actor) {
  const events=directory?result.events:[result.event];
  if(!Array.isArray(events))galleryUnavailable();
  const destinations=new Map();
  for(const event of events) {
    if(!event||event.entries!==undefined&&!Array.isArray(event.entries))galleryUnavailable();
    for(const entry of event.entries??[]) {
      const repository=entry?.repository,url=`https://github.com/${repository?.fullName}`;
      const parts=repositoryParts(url);
      if(!numericId(repository?.id)||!numericId(repository?.ownerId)||!parts||
          `${parts.owner}/${parts.repo}`!==repository.fullName)galleryUnavailable();
      destinations.set(url,null);
      if(destinations.size>MAX_PUBLIC_JAM_DESTINATIONS) {
        // A directory can contain more projects than one event. Preserve event
        // discovery and the maintainer inbox without returning unverified links;
        // individual event pages remain available under the per-event limit.
        if(directory) {
          const summaries=events.map(({entries:ignored,...summary})=>summary);
          return {...result,events:summaries,galleriesDeferred:true};
        }
        galleryUnavailable();
      }
    }
  }
  if(!destinations.size)return result;
  // Names and Pages observations are slower than the service projection. Its
  // pinned revision must survive this boundary so a later withdrawal, entry
  // replacement or event moderation cannot authorize stale public entry data.
  const projectionRevision=result[JAM_PROJECTION_REVISION];
  if(typeof projectionRevision!=='string'||!/^[a-f0-9]{40}$/.test(projectionRevision))galleryUnavailable();
  const urls=[...destinations.keys()];let next=0;
  await deadline.run(async signal=>{
    await Promise.all(Array.from({length:Math.min(4,urls.length)},async()=>{
      while(next<urls.length) {
        deadline.check();const url=urls[next++];
        const binding=await (options.destinationReader??readJamDestinationBinding)(url,{signal});
        deadline.check();
        const parts=repositoryParts(binding?.repositoryUrl);
        if(!numericId(binding?.repositoryId)||!numericId(binding?.ownerId)||!parts||
            binding.owner!==parts.owner||binding.repo!==parts.repo||
            binding.repositoryUrl.toLowerCase()!==url.toLowerCase())galleryUnavailable();
        destinations.set(url,binding);
      }
    }));
  });
  // Service discovery is older than the potentially slow namespace lookups.
  // Re-read complete trusted authority before serializing either public lane.
  const visibility=await deadline.run(signal=>(options.visibilityReader??readJamHubVisibility)({env:options.env,signal}));
  if(!visibility||typeof visibility.revision!=='string'||!/^[a-f0-9]{40}$/.test(visibility.revision)||
      !Number.isSafeInteger(visibility.observedAt)||visibility.observedAt<0||
      typeof visibility.isHeld!=='function'||visibility.revision!==projectionRevision)galleryUnavailable();
  const held=id=>{const value=visibility.isHeld(id);if(typeof value!=='boolean')galleryUnavailable();return value;};
  const projected=events.map(event=>{
    if(!event.entries)return {...event};
    let identityMismatch=false;
    const entries=event.entries.filter(entry=>{
      const repository=entry.repository,binding=destinations.get(`https://github.com/${repository.fullName}`);
      // Check both identities even on a confirmed namespace replacement. Neither
      // a historical ID nor a previously revealed event authorizes its new owner.
      const storedHeld=held(repository.id),currentHeld=held(binding.repositoryId);
      const mismatch=binding.repositoryId!==repository.id||binding.ownerId!==repository.ownerId;
      identityMismatch ||= mismatch;
      return !storedHeld&&!currentHeld&&!mismatch;
    });
    return {...event,entries,...(identityMismatch?{galleryIncomplete:true}:{})};
  });
  deadline.check();
  const response={...result,...(directory?{events:projected}:{event:projected[0]})};
  if(!directory&&actor&&result.canMaintain===true) {
    const publicParticipants=new Set(projected[0].entries.map(entry=>entry.participantId));
    if(result.moderationEntries!==undefined&&!Array.isArray(result.moderationEntries))galleryUnavailable();
    const moderation=new Map();
    for(const entry of [...result.moderationEntries??[],...events[0].entries]) {
      if(!publicParticipants.has(entry.participantId)&&!moderation.has(entry.participantId))moderation.set(entry.participantId,entry);
    }
    response.moderationEntries=[...moderation.values()];
  }
  return Object.defineProperty(response,FINAL_VISIBILITY_TIME,{value:visibility.observedAt});
}

function failure(error,signal) {
  if(signal?.aborted)return json({error:'ZeroJams could not confirm this request. Keep it and retry with the same operation ID.',configured:true},503);
  if (error instanceof JamError && [400,401,403,404,409,413,415,429,503].includes(error.status))
    return json({error:error.message,configured:true}, error.status);
  return json({error:'ZeroJams could not confirm this request. Keep your details and retry with the same request.',configured:true},503);
}

function optionsFor(options) {
  const now = typeof options.now === 'function' ? options.now : () => options.now ?? Date.now();
  return {...options,env:options.env ?? process.env,fetchImpl:options.fetchImpl ?? fetch,now};
}

function enabled(options) {
  return options.env.ZERO_JAMS_ENABLED === '1' &&
    (options.service !== undefined || localJamAuthorityRequested(options.env) || jamServiceConfig(options.env) !== null);
}

async function serviceFor(options, sourceToken) {
  return options.service ?? await createJamRuntime({...options,sourceToken});
}

async function bodyJson(request,maxBytes=16_384) {
  const reader = request.body?.getReader();
  if (!reader) throw new JamError(400,'Enter the request details.');
  const chunks = []; let size = 0;
  try {
    while (true) {
      const value = await reader.read();
      if (value.done) break;
      size += value.value.byteLength;
      if (size > maxBytes) throw new JamError(413,'This request is too large. Shorten the project details.');
      chunks.push(value.value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch { throw new JamError(400,'Enter valid request details.'); }
}

export async function getJamsResponse(request, inputOptions = {}) {
  const options = optionsFor(inputOptions);
  if (!enabled(options)) return unavailable();
  // Each response obtains fresh registry authority for cross-gallery holds.
  const deadline=createHubRequestDeadline({budgetMs:options.responseBudgetMs??18_000,signal:request.signal,now:options.deadlineNow});
  try {
    const config = hubConfig(options.env);
    const session = config && await deadline.run(() => readSession(request,config,options.now(),options.env));
    const actor = session ? {id:session.id,login:session.login} : undefined;
    const service = await deadline.run(()=>serviceFor(options));
    const summaries=new URL(request.url).searchParams.get('view')==='summaries';
    const projection=await deadline.run(signal=>summaries?service.listSummaries(actor,{signal}):service.list(actor,{signal}));
    const visible=await publicGallery(projection,options,deadline,true,actor);
    // Legacy full directories have no reveal-horizon fence; a generic warning
    // could disclose that an entry became held after an earlier observation.
    const events=visible.events.map(({galleryIncomplete:ignored,...event})=>event);
    const checkedAt=options.now();
    if(visible[FINAL_VISIBILITY_TIME]!==undefined&&(!Number.isSafeInteger(checkedAt)||checkedAt<visible[FINAL_VISIBILITY_TIME]))galleryUnavailable();
    const result = {configured:true,...visible,events,checkedAt:new Date(checkedAt).toISOString()};
    deadline.check();
    return json(result);
  } catch (error) { return failure(error,deadline.signal); }
  finally {deadline.dispose();}
}

export async function getJamResponse(request, id, inputOptions = {}) {
  if (!validId(id)) return json({error:'Unknown jam.'},404);
  const options = optionsFor(inputOptions);
  if (!enabled(options)) return unavailable();
  const deadline=createHubRequestDeadline({budgetMs:options.responseBudgetMs??18_000,signal:request.signal,now:options.deadlineNow});
  try {
    const config = hubConfig(options.env);
    const session = config && await deadline.run(() => readSession(request,config,options.now(),options.env));
    const actor = session ? {id:session.id,login:session.login} : undefined;
    const service = await deadline.run(()=>serviceFor(options));
    const params=new URL(request.url).searchParams,view=params.get('view');
    const cards=view==='gallery-cards',paged=cards||view==='gallery',organizer=view==='organizer';
    const overview=organizer||view==='overview',moderation=view==='moderation';
    if(organizer&&!actor)throw new JamError(401,'Sign in to open organizer tools.');
    if(params.get('view')==='winner') {
      const result=await deadline.run(signal=>service.readWinnerSelection(id,actor,{signal}));
      deadline.check();
      return json({configured:true,...result,checkedAt:new Date(options.now()).toISOString()});
    }
    if(moderation) {
      const result=await deadline.run(signal=>service.readModeration(id,actor,{signal}));
      deadline.check();
      return json({configured:true,...result,checkedAt:new Date(options.now()).toISOString()});
    }
    let page;
    if(paged) {
      if(!config||params.getAll('cursor').length>1)galleryUnavailable();
      const cursor=params.get('cursor');
      page=cursor===null?{offset:0}:readJamGalleryCursor(cursor,id,options.now(),config,{cards});
      if(!page)throw new JamError(409,'The gallery changed or its page expired. Start again from the first page.');
    }
    const projection=await deadline.run(signal=>{
      if(cards)return service.readGalleryCards(id,actor,{signal,...page});
      if(paged)return service.readPage(id,actor,{signal,...page});
      return overview?service.readOverview(id,actor,{signal}):service.read(id,actor,{signal});
    });
    if(organizer&&!(projection.event.type==='game'&&(projection.canOpenOrganizer||projection.canMaintain)))
      throw new JamError(403,'Only the jam organizer or a Zero maintainer can open these tools.');
    const metadata=paged?projection[JAM_PAGE_METADATA]:null;
    if(paged&&(!metadata||typeof metadata.revision!=='string'||!/^[a-f0-9]{40}$/.test(metadata.revision)||metadata.revision!==projection[JAM_PROJECTION_REVISION]||!Number.isSafeInteger(metadata.observedAt)||metadata.observedAt<0||
        !(metadata.validUntil===null||Number.isSafeInteger(metadata.validUntil)&&metadata.validUntil>0)||
        metadata.nextOffset!==null&&(!Number.isSafeInteger(metadata.nextOffset)||metadata.nextOffset<=page.offset)))galleryUnavailable();
    const gameCards=cards && projection.event.type==='game';
    let visible;
    if(gameCards) {
      const {galleryCards,galleryPage}=projection;
      if(!Array.isArray(galleryCards)||!Array.isArray(projection.event.entries)||projection.event.entries.length||
          !galleryPage||galleryPage.offset!==page.offset||!Number.isInteger(galleryPage.total)||galleryPage.total<0||
          galleryPage.total>LIMITS.participants||galleryCards.length!==Math.max(0,Math.min(GAME_GALLERY_PAGE_SIZE,galleryPage.total-page.offset)))
        galleryUnavailable();
      const publicCards=galleryCards.map(card=>{
        const {participantId,revision,login,title,description,instructions,submittedAt,playable,sourceLabel,winner,hasDemo,hasThumbnail,coverPattern}=card;
        const playRef=projectPlayRef('jam',{eventId:id,participantId,revision});
        if(!playRef)galleryUnavailable();
        return {participantId,login,title,description,instructions,submittedAt,playRef,playable,sourceLabel,coverPattern,
          ...(hasThumbnail?{thumbnailUrl:jamThumbnailPath(playRef)}:{}),
          ...(winner?{winner:true}:{}),...(hasDemo?{hasDemo:true}:{})};
      });
      const health=await readPlayHealth(publicCards.filter(card=>card.playable).map(card=>card.playRef),
        {env:options.env,signal:deadline.signal,getStore:options.getHealthStore});
      visible={...projection,galleryCards:publicCards};
      if(health) {
        const final=await deadline.run(signal=>(options.visibilityReader??readJamHubVisibility)({env:options.env,signal}));
        if(!final||final.revision!==metadata.revision||!Number.isSafeInteger(final.observedAt)||final.observedAt<metadata.observedAt)
          throw new JamError(409,'The gallery changed. Start again from the first page.');
        for(const card of publicCards) {
          const status=health.get(card.playRef)?.status;
          if(status==='reachable'||status==='unreachable'||status==='unknown')card.siteStatus=status;
        }
        Object.defineProperty(visible,FINAL_VISIBILITY_TIME,{value:final.observedAt});
      }
    } else {
      visible=await publicGallery(projection,options,deadline,false,actor);
    }
    const visibilityTime=visible[FINAL_VISIBILITY_TIME];
    if(!paged) {
      // Only paged responses fence clock/reveal transitions through the final
      // HTTP check. Keep legacy projections neutral about withheld entries.
      const {galleryIncomplete:ignored,...event}=visible.event;
      visible={...visible,event};
    }
    const checkedAt=options.now();
    if(visibilityTime!==undefined&&(!Number.isSafeInteger(checkedAt)||checkedAt<visibilityTime))galleryUnavailable();
    if(paged&&(!Number.isSafeInteger(checkedAt)||checkedAt<metadata.observedAt||metadata.validUntil!==null&&checkedAt>=metadata.validUntil))
      throw new JamError(409,'The gallery changed. Start again from the first page.');
    let nextCursor=null;
    if(paged&&metadata.nextOffset!==null) {
      nextCursor=createJamGalleryCursor({id,offset:metadata.nextOffset,revision:metadata.revision,validUntil:metadata.validUntil,now:checkedAt},config,{cards,pageSize:gameCards?GAME_GALLERY_PAGE_SIZE:8});
      if(!nextCursor)galleryUnavailable();
    }
    const result = {configured:true,...visible,...(paged?{nextCursor}:{}),
      ...(visible.event.type==='game'&&editorGameJamJoinRequired(options.env)?{editorGameJamJoinRequired:true}:{}),
      ...(visible.event.type==='game'&&visible.event.hosting==='zero'&&jamProjectListingsEnabled(options.env)?{listsEntriesInProjects:true}:{}),
      checkedAt:new Date(checkedAt).toISOString()};
    deadline.check();
    return json(result);
  } catch (error) { return failure(error,deadline.signal); }
  finally {deadline.dispose();}
}

export async function getJamRepoLightResponse(request,id,inputOptions={}) {
  const options=optionsFor(inputOptions);
  if(!enabled(options))return unavailable();
  if(!validId(id))return json({error:'Unknown jam.'},404);
  const deadline=createHubRequestDeadline({budgetMs:options.responseBudgetMs??18_000,signal:request.signal,now:options.deadlineNow});
  try {
    const config=hubConfig(options.env);
    const session=config&&await deadline.run(()=>readSession(request,config,options.now(),options.env));
    if(!session)return json({error:'Sign in to Zero to review submissions.'},401);
    if(!jamRepoLightConnection(options.env,session.id))return json({configured:true,entries:null});
    const service=await deadline.run(()=>serviceFor(options));
    const entries=await deadline.run(signal=>service.readRepoLightEntries(id,{id:session.id,login:session.login},{signal}));
    deadline.check();
    return json({configured:true,entries});
  } catch(error) {return failure(error,deadline.signal);}
  finally {deadline.dispose();}
}

async function postResponse(request, id, proposal, inputOptions,settlement=false,repoLight=false) {
  const options = optionsFor(inputOptions);
  if (!enabled(options)) return unavailable();
  if (!proposal && !settlement && !validId(id)) return json({error:'Unknown jam.'},404);
  const config = hubConfig(options.env);
  if (!config) return json({error:'GitHub sign-in is unavailable.'},503);
  if (!sameOrigin(request,config)) return json({error:'Open this action on Zero to continue.'},403);
  let deadline;
  try {
    deadline=createHubRequestDeadline({budgetMs:options.responseBudgetMs??18_000,signal:request.signal,now:options.deadlineNow});
    let session = await deadline.run(() => readSession(request,config,options.now(),options.env));
    if (!session) return json({error:'Sign in to GitHub to continue.'},401);
    if (!equalSecret(request.headers.get('x-hub-csrf'),session.csrf))
      return json({error:'Your session changed. Reconnect GitHub and try again.'},403);
    if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('content-type') || ''))
      return json({error:'Expected JSON request details.'},415);
    const body = await deadline.run(()=>bodyJson(request,settlement?17_408:16_384));
    const allowed = repoLight?reportKeys:settlement?new Set(['operationId','scope','payload']):proposal ? proposalKeys : actionKeys;
    if (Object.keys(body).some(key => !allowed.has(key)) || !proposal && !settlement && !repoLight && !actions.has(body.action))
      return json({error:'This jam request contains unsupported details.'},400);
    if(repoLight&&(!numericId(body.participantId)||typeof body.revision!=='string'||!/^[a-f0-9]{64}(?![\s\S])/.test(body.revision)||
       body.replayOnly!==undefined&&typeof body.replayOnly!=='boolean'))
      return json({error:'Choose a submitted entry revision.'},400);
    if(settlement&&Buffer.byteLength(JSON.stringify({operationId:body.operationId,...body.payload}))>16_384)return json({error:'The original request is too large.',configured:true},413);
    // Session identity is sealed, but an expired/revoked GitHub authorization
    // must not continue accepting official actions for the remaining cookie age.
    let user;
    try { user = await deadline.run(() => githubUser(session.token,options.fetchImpl)); }
    catch (error) {
      const updated = await deadline.run(() => updatedGitHubSession(request,session,config,options.now(),options.env));
      if (!updated) throw error;
      session = updated;
      user = await deadline.run(() => githubUser(session.token,options.fetchImpl));
    }
    if (String(user.id) !== session.id || !githubLogin(user.login))
      return json({error:'Your GitHub account changed. Reconnect to continue.'},401);
    const actor = {id:session.id,login:user.login};
    const connection=repoLight?jamRepoLightConnection(options.env,actor.id):null;
    if(repoLight&&!connection)return json({error:'RepoLight is unavailable for this organizer.'},403);
    const service = await deadline.run(()=>serviceFor(options,session.token));
    if(repoLight) {
      const {participantId,revision,replayOnly=false}=body;
      const source=await deadline.run(signal=>service.readRepoLightSource(id,actor,{participantId,revision,replayOnly,signal}));
      const result=await deadline.run(signal=>requestJamReport({connection,source,participantId,revision,replayOnly,fetchImpl:options.fetchImpl,signal,readBody:bodyJson}));
      const current=await deadline.run(signal=>service.readRepoLightSource(id,actor,{participantId,revision,replayOnly:true,signal}));
      return json({configured:true,...result,state:current.state});
    }
    // Expiry stops waiting, but cannot undo a dispatched registry write. Keep
    // the original operation ID until its durable settlement is confirmed.
    const result = await deadline.run(signal=>settlement?service.settle({...body,actor}):proposal?service.propose({...body,actor}):service.mutate({...body,id,actor},
      {signal,joinChannel:'browser',editorJoinRequired:editorGameJamJoinRequired(options.env)}));
    if(!settlement&&result.settlement==='not-applied')return json({configured:true,...result,error:'This earlier request was closed without being applied. Reload Zero to start a new action.'},409);
    return json({configured:true,...result});
  } catch (error) {
    if(repoLight&&deadline?.signal.aborted)return json({configured:true,error:'Zero could not confirm the report. Retry the selected entry.'},503);
    return failure(error,deadline?.signal);
  }
  finally { deadline?.dispose(); }
}

export const postJamProposalResponse = (request, options = {}) => postResponse(request,null,true,options);
export const postJamActionResponse = (request, id, options = {}) => postResponse(request,id,false,options);
export const postJamRepoLightResponse = (request, id, options = {}) => postResponse(request,id,false,options,false,true);

export const postJamSettlementResponse = (request,options={})=>postResponse(request,null,false,options,true);

const desktopError = (error,status) => json({configured:true,error},status);
function desktopEventId(id) {
  if (!validId(id)) throw new JamError(404,'Unknown jam.');
}
async function desktopBody(request,keys,error,optional=[]) {
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(request.headers.get('content-type') || ''))
    throw new JamError(415,'Expected JSON request details.');
  const body = await bodyJson(request,4096);
  if (keys.some(key=>typeof body[key]!=='string') ||
      Object.keys(body).some(key=>!(keys.includes(key)||optional.includes(key))||typeof body[key]!=='string'))
    throw new JamError(400,error);
  return body;
}
function desktopMutationResult(result) {
  if (result.settlement==='not-applied') {
    const error=result.publicationSuperseded===true?'A newer build is live on GitHub Pages. Choose Publish to Jam again to submit the current build.':
      'This earlier request was closed without being applied. Start again in Zero.';
    return json({configured:true,...result,error},409);
  }
  return json({configured:true,...result});
}

async function desktopJamResponse(request,inputOptions,readInput,perform) {
  const options = optionsFor(inputOptions);
  if (!enabled(options)) return unavailable();
  if (request.headers.get('x-zero-desktop')!=='1' || request.headers.has('origin') ||
      request.headers.has('sec-fetch-site') || request.headers.has('cookie'))
    return desktopError('Open the project in Zero to continue.',403);
  const config = hubConfig(options.env);
  if (!config) return desktopError('GitHub sign-in is unavailable.',503);
  const token = /^Bearer (ghu_[A-Za-z0-9_]{10,512})$/.exec(request.headers.get('authorization') || '')?.[1];
  const signIn = () => desktopError('Sign in with GitHub in Zero to continue.',401);
  if (!token) return signIn();
  let deadline;
  try {
    deadline=createHubRequestDeadline({budgetMs:options.responseBudgetMs??18_000,signal:request.signal,now:options.deadlineNow});
    const input = await deadline.run(readInput);
    const accountId = await deadline.run(signal=>checkGitHubAppUserToken(token,config,signal,options.fetchImpl));
    if (!accountId) return signIn();
    const user = await deadline.run(signal=>githubUser(token,(url,init)=>options.fetchImpl(url,{...init,signal})));
    if (String(user.id)!==accountId || !githubLogin(user.login)) return signIn();
    const actor = {id:accountId,login:user.login};
    const service = await deadline.run(()=>serviceFor(options,token));
    return await perform(input,{service,actor,deadline,token,fetchImpl:options.fetchImpl,readPublishedMarker:options.readPublishedMarker});
  } catch(error) { return failure(error,deadline?.signal); }
  finally { deadline?.dispose(); }
}

export function getDesktopJamJoinResponse(request,id,options={}) {
  return desktopJamResponse(request,options,()=>desktopEventId(id),async(_,{service,actor,deadline})=>{
    const {event,registration,hasRegistrationSpace,canManageProjects,canOpenLateProjects,leaveRevision,entry,projectNames} = await deadline.run(signal=>service.readEditorJoin(id,actor,{signal}));
    if (event.type!=='game' || !event.revision) return desktopError('Choose an approved Game Jam in Zero.',409);
    const {type,title,revision,rules,eligibility,timezone,schedule,registrationOpen} = event;
    const repository = registration?.repository;
    return json({configured:true,event:{id,type,title,revision,rules,eligibility,timezone,schedule,registrationOpen},hasRegistrationSpace,
      // Older editors open the first registered project when the management
      // flag is absent. Newer editors can choose from all existing links.
      ...(canOpenLateProjects?{canOpenLateProjects}:registration?.status==='joined'&&typeof canManageProjects==='boolean'?{canManageProjects,projectRevision:registration.projectRevision??''}:{}),
      ...(leaveRevision?{leaveRevision}:{}),
      ...(projectNames?{projectNames}:{}),
      ...(entry?.status==='active'&&entry.repository?{submittedRepositoryId:entry.repository.id}:{}),
      registration:registration ? {status:registration.status,...(repository?{
        repository:{id:repository.id,ownerId:repository.ownerId,fullName:repository.fullName}
      }:{}),...(Array.isArray(registration.repositories)?{repositories:registration.repositories}:{})} : null});
  });
}

export function postDesktopJamJoinResponse(request,id,options={}) {
  const message='Choose a Game Jam and your public GitHub repository in Zero.';
  return desktopJamResponse(request,options,async()=>{
    desktopEventId(id);
    const body=await desktopBody(request,desktopJoinKeys,message);
    if (!repositoryParts(body.repositoryUrl)||!numericId(body.repositoryId)) throw new JamError(400,message);
    return body;
  },async(body,{service,actor,deadline})=>{
    const result=await deadline.run(signal=>service.mutate({...body,id,actor,action:'join'},{signal,joinChannel:'editor'}));
    return desktopMutationResult(result);
  });
}

export function deleteDesktopJamJoinResponse(request,id,options={}) {
  const message='Review this Game Jam in Zero before leaving.';
  const check=request.headers.get('x-zero-check-project-change')==='1';
  return desktopJamResponse(request,options,async()=>{
    desktopEventId(id);
    const body=await desktopBody(request,['operationId','participationRevision'],message);
    if(!/^[a-f0-9]{64}$/.test(body.participationRevision))throw new JamError(400,message);
    return body;
  },async({operationId,participationRevision},{service,actor,deadline})=>{
    const payload={action:'leave',participationRevision};
    const result=await deadline.run(signal=>check?service.settle({actor,scope:id,operationId,payload}):
      service.mutate({...payload,id,actor,operationId},{signal,joinChannel:'editor'}));
    return check?json({configured:true,...result}):desktopMutationResult(result);
  });
}

export function desktopJamProjectChangeResponse(request,id,options={}) {
  const message='Choose a project to change in this Game Jam in Zero.';
  const add=request.method==='POST',rename=request.method==='PATCH';
  const check=request.headers.get('x-zero-check-project-change')==='1';
  return desktopJamResponse(request,options,async()=>{
    desktopEventId(id);
    if(!add&&!rename&&request.method!=='DELETE')throw new JamError(405,message);
    const body=await desktopBody(request,['operationId','repositoryId','projectRevision',...(add?['repositoryUrl']:[]),...(rename?['title','previousTitle']:[])],message);
    if(!numericId(body.repositoryId)||add&&!repositoryParts(body.repositoryUrl)||
        body.projectRevision!==''&&!/^[a-f0-9]{64}$/.test(body.projectRevision))
      throw new JamError(400,message);
    return body;
  },async({operationId,...body},{service,actor,deadline})=>{
    const payload={...body,action:rename?'rename-project':add?'add-project':'remove-project'};
    const result=await deadline.run(signal=>check?service.settle({actor,scope:id,operationId,payload}):
      service.mutate({...payload,id,actor,operationId},{signal,joinChannel:'editor'}));
    if(check)return json({configured:true,...result});
    return desktopMutationResult(result);
  });
}

export function getDesktopJamProjectResponse(request,options={}) {
  return desktopJamResponse(request,options,()=>{
    const params=new URL(request.url).searchParams,repositoryId=params.get('repositoryId');
    const include=params.get('includeDestinations'),destinationId=params.get('jamId');
    if(params.size!==1+Number(include!==null)+Number(destinationId!==null)||!numericId(repositoryId)||
        include!==null&&include!=='1'||destinationId!==null&&(include!=='1'||!validId(destinationId)))
      throw new JamError(400,'Choose a GitHub project and Game Jam in Zero.');
    return {repositoryId,includeDestinations:include==='1',destinationId};
  },async({repositoryId,includeDestinations,destinationId},{service,actor,deadline})=>{
    const result=await deadline.run(signal=>service.projectDestination(repositoryId,actor,{signal,
      ...(includeDestinations?{includeDestinations}:{}),...(destinationId?{destinationId}:{})}));
    if(!jamProjectListingsEnabled(options.env))return json({configured:true,...result});
    const mark=destination=>destination?.id?.startsWith('jam-zero-')?{...destination,listsEntriesInProjects:true}:destination;
    return json({configured:true,...result,
      ...(result.destination?{destination:mark(result.destination)}:{}),
      ...(result.destinations?{destinations:result.destinations.map(mark)}:{})});
  });
}

export function postDesktopJamSubmitResponse(request,id,options={}) {
  return desktopJamResponse(request,options,async()=>{
    desktopEventId(id);
    return desktopBody(request,desktopSubmitKeys,'Publish the linked project in Zero to submit its verified build.',['projectRevision']);
  },async({operationId,revision,...publication},{service,actor,deadline,token,fetchImpl,readPublishedMarker})=>{
    const verifyPublication=(receipt,repository,{signal})=>verifyLinkedProjectPublication(receipt,repository,
      {token,signal,fetchImpl,readPublic:readPublishedMarker});
    const result=await deadline.run(signal=>service.mutate({id,actor,action:'submit',operationId,revision,publication},
      {signal,verifyPublication}));
    return desktopMutationResult(result);
  });
}
