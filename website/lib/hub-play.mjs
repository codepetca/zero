import projects from '../content/projects.json' with {type:'json'};
import {maintainedTarget} from './hub-discovery.mjs';
import {hubConfig, json} from './hub-github-auth.mjs';
import {listingThumbnailPath} from './hub-listing-thumbnail.mjs';
import {listingRepositoryReader} from './hub-listings-github-app.mjs';
import {claimPublicHubRequest} from './hub-listings-http.mjs';
import {configuredListingsStore, listingsEnabled} from './hub-listings-store.mjs';
import {observeListingPlay} from './hub-listings-verification.mjs';
import {projectPlayRef} from './hub-play-reference.mjs';
import {parseHubPlayQuery} from './hub-play-selector.mjs';
import {bindHubProjectDestination, canonicalPagesUrl, hubTargetVisible, hubProjectListingVisible, hubVisibilityDecision, hubProjectStatusService, repositoryParts} from './hub-project-status.mjs';
import {createHubRequestDeadline} from './hub-request-deadline.mjs';
import {assertJamVisibilityTime, readJamHubVisibility} from './jam-hub-visibility.mjs';
import {readCatalog} from './sharing-catalog.mjs';
import {playLink, selectReleases} from './sharing-client.mjs';
import {createJamRuntime} from './jams-runtime.mjs';
import {createJamPagesRuntimeReader} from './jam-pages-runtime.mjs';
import {configuredPlayHealthStore} from './play-health-store.mjs';
import {problemLink} from './hub-feedback-client.mjs';
import {jamsPreviewAvailable} from './jams-visibility.mjs';

const missing = () => json({error:'Project unavailable.'}, 404);
const unavailable = () => json({error:'Could not check this project. Try again.'}, 503);
const visibilityUnavailable = () => json({code:'visibility-unavailable',error:'Could not confirm project visibility.'},503);
const optionalHealthStore = env => { try { return configuredPlayHealthStore(env); } catch { return null; } };
let backgroundChecks = 0;

async function checkPage(url, {signal}) {
  const response = await fetch(url, {method:'HEAD', redirect:'manual', cache:'no-store', credentials:'omit', signal});
  try {
    if (response.redirected || response.url && response.url !== url) return 'unknown';
    if (response.ok) return 'reachable';
    return [404,410].includes(response.status) ? 'unreachable' : 'unknown';
  } finally { await response.body?.cancel(); }
}

// Share only a short provider observation for the exact publication. Each
// waiting request owns its own source binding, list membership and Jam decision.
// A tab closing cannot cancel a probe another tab is about to use.
export function createPlayObservationReader({pageReader=checkPage, listingPlayReader, listingObservationReader=observeListingPlay,
  now=()=>performance.now(), wallNow=Date.now, cacheMs=30_000}={}) {
  const ready = new Map(), pending = new Map();
  return async (ref, lane, record, url) => {
    const cached = ready.get(ref);
    if (cached && cached.expires > now()) return cached;
    ready.delete(ref);
    if (pending.has(ref)) return pending.get(ref);
    if (pending.size >= 4) throw new Error('Site checks are busy.');
    const startedAt = new Date(wallNow());
    const timeout = createHubRequestDeadline({budgetMs:3500});
    const probe = timeout.run(async signal => {
      if (lane === 'listing') return listingPlayReader
        ? await listingPlayReader(record, {signal}) === url ? 'reachable' : 'unknown'
        : (await listingObservationReader(record, {signal,pageReader})).siteStatus;
      return pageReader(url, {signal});
    }).catch(()=>'unknown').then(siteStatus => {
      const result = {siteStatus, startedAt, expires:now()+(cacheMs || 30_000)};
      if (siteStatus === 'reachable' && cacheMs > 0) {
        ready.set(ref, result);
        if (ready.size > 128) ready.delete(ready.keys().next().value);
      }
      return result;
    }).finally(()=>{timeout.dispose(); pending.delete(ref);});
    pending.set(ref, probe);
    return probe;
  };
}
const readObservation = createPlayObservationReader();
const readFreshObservation = createPlayObservationReader({cacheMs:0});

export async function hubPlayResponse(request, {env=process.env, visibilityReader=readJamHubVisibility,
  destinationReader, listingDestinationReader, getStore=configuredListingsStore, projectRecords=projects,
  catalogReader=readCatalog, observationReader, decisionNow=Date.now, responseBudgetMs=14_000,
  jamServiceReader=()=>createJamRuntime({env}), jamPagesReader=createJamPagesRuntimeReader({env}),
  healthStore=optionalHealthStore(env), projectFeedbackReader=hubProjectStatusService.statusTarget}={}) {
  const parsed = parseHubPlayQuery(new URL(request.url).searchParams);
  if (!parsed) return json({error:'Invalid Play request.'},400);
  const {lane,id,runId,ref,action} = parsed;
  const source = lane !== 'jam' && !!action;
  const reporting = source && action === 'report';
  const jamEnabled = () => jamsPreviewAvailable(env) && env.ZERO_JAMS_ENABLED === '1';
  if (lane === 'jam' && !jamEnabled()) return missing();
  const background = request.headers.get('X-ZeroHub-Background') === '1';
  const observe = observationReader ?? (background ? readObservation : readFreshObservation);
  if (background && backgroundChecks >= 2) return unavailable();
  const release = claimPublicHubRequest();
  if (!release) return unavailable();
  if (background) backgroundChecks++;
  const deadline = createHubRequestDeadline({budgetMs:responseBudgetMs,signal:request.signal});
  let authorityPending = false, authorityFailed = false, first, latest;
  try {
    const readVisibility = async ({signal}) => {
      authorityPending = true;
      try {
        const decision = await hubVisibilityDecision({visibilityReader,env,signal});
        assertJamVisibilityTime(decision,decisionNow,env);
        if (first !== undefined && (first === null) !== (decision === null)) throw new Error('Visibility mode changed.');
        latest = decision;
        return decision;
      } catch (error) { authorityFailed=true; throw error; }
      finally { authorityPending=false; }
    };
    first = await deadline.run(readVisibility);
    let record, url, target, reportIssues, jamPagesVerified = true;
    // Reread catalog membership for a release after any outstanding site probe.
    const readRelease = async signal => {
      const catalog = await catalogReader({env,signal});
      return selectReleases(catalog,{kind:'game'}).find(item=>item.id === id);
    };
    const bind = input => deadline.run(signal=>bindHubProjectDestination(input,first,{
      env, visibilityReader:readVisibility, destinationReader, signal, decisionNow, check:deadline.check
    }));
    let store, listingReader;
    let readJam;
    if (lane === 'jam') {
      const service = await deadline.run(()=>jamServiceReader());
      if (!service?.readPublicPlayEntry) return unavailable();
      readJam = signal=>service.readPublicPlayEntry(id,parsed.participantId,{signal});
      record = await deadline.run(readJam);
      if (!record || projectPlayRef('jam',record) !== ref) return missing();
      const repositoryUrl = `https://github.com/${record.repository.fullName}`;
      if (!repositoryParts(repositoryUrl)) return missing();
      target = {kind:'game',repositoryId:record.repository.id,ownerId:record.repository.ownerId,repositoryUrl};
      if (!await bind(target)) return missing();
      if (action === 'source') {
        const commit = record.repository.commit;
        if (commit && !/^[a-f0-9]{40}$/.test(commit)) return missing();
        url = commit ? `${repositoryUrl}/tree/${commit}` : repositoryUrl;
      } else if (action === 'demo') {
        if (!record.repository.commit) return missing();
        url = record.demoUrl;
      } else {
        if (record.repository.commit || !record.demoUrl) return missing();
        url = record.demoUrl;
        let receipt;
        try { receipt = await deadline.run(signal=>jamPagesReader({url:repositoryUrl,id:record.repository.id,ownerId:record.repository.ownerId},url,{signal})); }
        catch { deadline.check(); }
        jamPagesVerified = receipt?.status === 'verified' && receipt.pagesUrl === url && receipt.repositoryId === target.repositoryId && receipt.ownerId === target.ownerId;
        if (!jamPagesVerified && url !== canonicalPagesUrl(repositoryUrl)) return unavailable();
      }
      try {
        const safe = new URL(url);
        if (safe.protocol !== 'https:' || safe.username || safe.password || safe.port) return missing();
      } catch { return missing(); }
    } else if (lane === 'listing') {
      target = {kind:'game', repositoryId:id};
      if (!listingsEnabled(env) || !hubConfig(env) ||
          (first!==null && typeof first.isProjectListingHeld!=='function' && !hubTargetVisible(target,first))) return missing();
      store = getStore(env);
      listingReader = listingDestinationReader ?? listingRepositoryReader(env);
      if (!store || !listingReader) return unavailable();
      const entries = await deadline.run(()=>store.listedForPlay(id,runId));
      record = entries.find(item=>item.repositoryId === id && projectPlayRef(lane,item,{source}) === ref);
      if (!hubProjectListingVisible(record,first)) return missing();
      const binding = await deadline.run(signal=>listingReader(record,{signal,...(reporting ? {includeFeedback:true} : {})}));
      if (!binding) return missing();
      reportIssues = binding.issuesEnabled;
      url = source ? record.repositoryUrl : record.pagesUrl;
    } else {
      if (lane === 'maintained') {
        record = projectRecords.find(item=>item.id === id);
        target = maintainedTarget(record);
        url = target?.playUrl;
      } else {
        record = await deadline.run(readRelease);
        if (record) {
          url = playLink(record);
          target = {kind:'game', repositoryId:record.repository.id, ownerId:record.repository.ownerId,
            repositoryUrl:record.repository.url, playUrl:url};
        }
      }
      if (!target || !source && !url) return missing();
      target = await bind(target);
      if (!target) return missing();
      // Maintained records may acquire their immutable owner ID during binding.
      if (lane === 'maintained') record = {...record, ownerId:target.ownerId};
      if (projectPlayRef(lane,record,{source}) !== ref) return missing();
      if (source) url = target.repositoryUrl;
      if (reporting) {
        try {
          const feedback=await deadline.run(signal=>projectFeedbackReader(target,undefined,{
            env,visibility:first,visibilityReader:readVisibility,destinationReader,decisionNow,signal,metadataOnly:true
          }));
          reportIssues = feedback?.issuesEnabled;
        } catch { deadline.check(); }
      }
    }
    // Reviewed noncanonical URLs are browser destinations. Only the canonical
    // GitHub-controlled address is eligible for a server-side health request.
    const canonical = canonicalPagesUrl(lane === 'listing' ? record.repositoryUrl : target.repositoryUrl);
    const invocationStartedAt = new Date();
    let observation = !action && url === canonical
      ? await deadline.run(()=>observe(ref,lane,record,url))
      : {siteStatus:'not-checked'};
    if (lane === 'jam' && !jamPagesVerified && observation.siteStatus !== 'unreachable') observation = {...observation,siteStatus:'unknown'};
    if (lane === 'listing') {
      if (!await deadline.run(signal=>listingReader(record,{signal})) ||
          !(await deadline.run(()=>store.stillListed([record]))).length) return missing();
    } else {
      if (lane === 'jam') {
        const current = await deadline.run(readJam);
        if (!current || projectPlayRef('jam',current) !== ref || JSON.stringify(current) !== JSON.stringify(record)) return missing();
      }
      if (lane === 'release') {
        const current = await deadline.run(readRelease);
        if (!current || projectPlayRef(lane,current,{source}) !== ref) return missing();
      }
      if (!await bind(target)) return missing();
    }
    let final = await deadline.run(readVisibility);
    if (!(lane==='listing'?hubProjectListingVisible(record,final):hubTargetVisible(target,final))) return missing();
    if (!background && !action && ['jam','listing'].includes(lane) && healthStore && ['reachable','unreachable','unknown'].includes(observation.siteStatus)) {
      // Bound optional persistence; order by observation start so an older slow
      // check cannot replace a newer one. Recheck authority after waiting.
      let timer;
      const write = Promise.resolve().then(()=>healthStore.recordObservation(ref,{status:observation.siteStatus,startedAt:observation.startedAt ?? invocationStartedAt,checkedAt:new Date()})).catch(()=>{});
      try { await Promise.race([write,new Promise(resolve=>{timer=setTimeout(resolve,1000);})]); }
      finally { clearTimeout(timer); }
      deadline.check();
      if (lane === 'jam') {
        const current = await deadline.run(readJam);
        if (!current || projectPlayRef('jam',current) !== ref || JSON.stringify(current) !== JSON.stringify(record)) return missing();
      }
      if (lane === 'listing') {
        if (!await deadline.run(signal=>listingReader(record,{signal})) ||
            !(await deadline.run(()=>store.stillListed([record]))).length) return missing();
      } else if (!await bind(target)) return missing();
      final = await deadline.run(readVisibility);
      if (!(lane==='listing'?hubProjectListingVisible(record,final):hubTargetVisible(target,final))) return missing();
    }
    // The subject lookup is deliberately after the last slow destination and
    // visibility work. A withdrawal or replacement during either cannot launch.
    if (lane === 'jam') {
      if (!jamEnabled()) return missing();
      const current = await deadline.run(readJam);
      if (!current || projectPlayRef('jam',current) !== ref || JSON.stringify(current) !== JSON.stringify(record)) return missing();
      if (!jamEnabled()) return missing();
    }
    if (reporting) url = problemLink({title:record.title,repositoryHref:url,
      playHref:lane === 'listing' ? record.pagesUrl : target.playUrl,
      sourceCommit:record.sourceCommit ?? record.source?.commit,version:record.version},reportIssues);
    const available = observation.siteStatus === 'reachable' || observation.siteStatus === 'not-checked';
    const freshForMs = observation.expires === undefined ? 30_000 : Math.max(0,Math.floor(observation.expires - performance.now()));
    if (available && freshForMs === 0) return unavailable();
    const result = {url:available ? url : null, siteStatus:observation.siteStatus, freshForMs,
      ...(available && !source && lane === 'listing' ? {thumbnail:listingThumbnailPath(record.repositoryId,record.commit)} : {}),
      ...(available && lane !== 'listing' && lane !== 'jam' ? {projectId:id} : {})};
    deadline.check();
    try { assertJamVisibilityTime(final,decisionNow,env); }
    catch { return visibilityUnavailable(); }
    return json(result);
  } catch {
    // A nested source binder also samples the clock after its final lookup.
    if (latest !== undefined) try { assertJamVisibilityTime(latest,decisionNow,env); }
    catch { return visibilityUnavailable(); }
    return authorityFailed || authorityPending ? visibilityUnavailable() : unavailable();
  }
  finally { deadline.dispose(); release(); if (background) backgroundChecks--; }
}
