import {listingThumbnailPath} from './hub-listing-thumbnail.mjs';
import {createHash} from 'node:crypto';
import contracts from '../../extension/src/sharing/contracts.js';
import projects from '../content/projects.json' with {type:'json'};
import previews from '../content/project-previews.json' with {type:'json'};
import sharedGameDates from '../content/shared-game-publication-dates.json' with {type:'json'};
import authors from '../content/release-authors.json' with {type:'json'};
import {hubDiscoveryResponse, maintainedTarget, presentationFor, MAX_MAINTAINED_DISCOVERY_PROJECTS} from './hub-discovery.mjs';
import {readCatalog} from './sharing-catalog.mjs';
import {selectMaintainedProjects, selectReleases} from './sharing-client.mjs';
import {hubTargetVisible, hubProjectListingVisible, hubVisibilityDecision} from './hub-project-status.mjs';
import {readJamHubVisibility, assertJamVisibilityTime} from './jam-hub-visibility.mjs';
import {bindProjectListingEntries, claimPublicHubRequest, observeProjectListingPlay} from './hub-listings-http.mjs';
import {configuredListingsStore, listingsEnabled, projectDirectoryEnabled} from './hub-listings-store.mjs';
import {claimProjectDirectoryRequest, ProjectDirectoryPending, projectDirectoryKey, projectDirectoryRead} from './hub-project-directory.mjs';
import {hubConfig, json, seal, unseal} from './hub-github-auth.mjs';
import {jamsPreviewAvailable} from './jams-visibility.mjs';
import {createHubRequestDeadline} from './hub-request-deadline.mjs';
import {createOpensStore,listingOpenId} from './hub-opens.mjs';
import {projectPlayRef} from './hub-play-reference.mjs';
import {readPlayHealth} from './play-health-store.mjs';

export const PROJECT_PAGE_SIZE = 24;
const SCAN_LIMIT = 96;
const ORDER_MAX = 9223372036854775807n;
const CURSOR_PURPOSE = 'project-discovery-listing';
const error = () => json({error:'ZeroHub projects are temporarily unavailable. Try again.'}, 503);
const pending = () => json({code:'checking'},202);
const invalid = () => json({error:'Invalid Projects page.'}, 400);
const restart = () => json({code:'restart',error:'Projects changed. Return to the first page.'}, 409);
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function readCursor(token, search, config) {
  if (!token || !/^[A-Za-z0-9_-]{1,2048}$/.test(token)) return null;
  try {
    const cursor = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
    if (cursor?.search !== hash(search) || !/^[a-f0-9]{64}$/.test(cursor.revision)) return null;
    if (cursor.v === 1 || cursor.v === 2 && cursor.sealed !== !!config) return {restart:true};
    if (cursor.v !== 2 || typeof cursor.position !== 'string') return null;
    const decoded = config ? unseal(cursor.position,CURSOR_PURPOSE,config) : JSON.parse(cursor.position);
    if (decoded?.search !== cursor.search || decoded.revision !== cursor.revision) return null;
    const position = decoded.position;
    if (!Array.isArray(position) || position.length !== 3) return null;
    const [time,lane,key] = position;
    if (!Number.isSafeInteger(time) || time < 0 || time > 8.64e15 || ![0,1,2].includes(lane) || typeof key !== 'string') return null;
    if (lane === 2 ? !config || time === 0 || !/^[1-9][0-9]{0,18}$/.test(key) || BigInt(key) > ORDER_MAX
      : !/^[a-z0-9:@.-]{1,180}$/.test(key)) return null;
    return {revision:cursor.revision,position};
  } catch { return null; }
}

function writeCursor(search, revision, position, config) {
  const payload = {search:hash(search),revision,position};
  return Buffer.from(JSON.stringify({v:2,search:payload.search,revision,sealed:!!config,
    position:config ? seal(payload,CURSOR_PURPOSE,config) : JSON.stringify(payload)})).toString('base64url');
}

const maintainedKey = project => `m:${project.id}`;
const releaseKey = release => `r:${release.id}@${release.version}`;
const listingKey = entry => `l:${entry.repositoryId}`;
const epoch = value => {
  const time = value instanceof Date ? value.getTime() : typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isSafeInteger(time) && time > 0 ? time : 0;
};

// Equal dates keep a stable order across sources and listing pages.
function comparePosition(left,right) {
  const [leftTime,leftLane,leftKey] = left;
  const [rightTime,rightLane,rightKey] = right;
  if (leftTime !== rightTime) return rightTime - leftTime;
  if (leftLane !== rightLane) return leftLane - rightLane;
  if (leftKey === rightKey) return 0;
  return leftLane === 2 ? (BigInt(leftKey) > BigInt(rightKey) ? -1 : 1) : (leftKey < rightKey ? -1 : 1);
}

function listingPosition(entry) {
  const time = epoch(entry.runCreatedAt);
  if (!time) throw new Error('Invalid listing publication date.');
  return [time,2,entry.order];
}

const publicRelease = release => ({kind:'game',repositoryId:release.repository.id});
const publicListing = entry => ({kind:'game',repositoryId:entry.repositoryId});

function selectCandidates(projectRecords, catalog, search, dates) {
  if (!Array.isArray(projectRecords) || projectRecords.length > MAX_MAINTAINED_DISCOVERY_PROJECTS)
    throw new Error('Invalid maintained projects.');
  const original = new Map();
  for (const project of projectRecords) {
    const target = maintainedTarget(project);
    if (!target) continue;
    if (original.has(target.id)) throw new Error('Duplicate maintained project.');
    original.set(target.id, {project,target});
  }
  const maintained = selectMaintainedProjects([...original.values()].map(item=>item.target), {search});
  const releases = catalog ? selectReleases(catalog, {kind:'game',search}) : [];
  const candidates = maintained.map(target=>{
    const {project} = original.get(target.id);
    const key = maintainedKey(target);
    return {key,position:[epoch(project.publishedAt),0,key],target,project};
  });
  for (const release of releases) {
    const key = releaseKey(release);
    candidates.push({key,position:[epoch(dates[key.slice(2)]),1,key],target:publicRelease(release),release});
  }
  candidates.sort((left,right)=>comparePosition(left.position,right.position));
  return candidates;
}

function listingDto(entry, visibility, env, opens, site, directory) {
  const winner = jamsPreviewAvailable(env) && visibility?.isGameJamWinner?.(entry.repositoryId, entry.accountId);
  const playRef=projectPlayRef('listing',entry);
  return {id:entry.repositoryId,title:entry.title,author:entry.author,repositoryUrl:entry.repositoryUrl,
    identity:hash([entry.repositoryId,entry.accountId,entry.repositoryUrl,entry.pagesUrl,entry.commit,entry.runId]),
    playRef,...(directory ? {sourceRef:projectPlayRef('listing',entry,{source:true})} : {}),
    ...(Number.isSafeInteger(opens) && opens >= 0 ? {opens} : {}),
    stars:entry.feedback?.stars ?? null, issuesEnabled:entry.feedback?.issuesEnabled ?? null,
    thumbnail:listingThumbnailPath(entry.repositoryId, entry.commit),
    ...(entry.playUrl ? {pagesUrl:entry.playUrl} : {}),
    ...(site ? {site} : {}),
    ...(winner ? {gameJamWinner:true} : {})};
}

// Include source identity and release content so a changed source cannot inherit
// the verification of a previous publication. Titles for listing cards come
// from the current listing row, including owner edits made since verification.
function directorySelector({project,release,entry,key}, active) {
  if (entry) return projectDirectoryKey('listing',[entry.accountId,entry.repositoryId],
    [active,entry.ownerBindings,entry.order,entry.repositoryUrl,entry.pagesUrl,entry.commit,entry.runId]);
  return projectDirectoryKey('catalog-candidate',key,[active,project ?? release]);
}

/** Only the page and lookahead receive destination checks. The cursor selects
 * a position in a validated catalog, and never authorizes a visibility result. */
export async function hubProjectPageResponse(request, {env=process.env, catalogReader=readCatalog,
  visibilityReader=readJamHubVisibility, destinationReader, pagesBindingReader, projects:projectRecords=projects,
  previews:previewRecords=previews, authors:authorRecords=authors, releaseDates=sharedGameDates,
  getStore=configuredListingsStore, listingDestinationReader, playReader, opensStore=createOpensStore({env}),
  responseBudgetMs=18_000, decisionNow=Date.now, getHealthStore}={}) {
  const params = new URL(request.url).searchParams;
  const search = (params.get('q') ?? '').trim();
  const cursorValue = params.get('cursor');
  const revalidate = params.get('revalidate');
  const check = params.get('check');
  if (search.length > 200 || [...params.keys()].some(key=>!['q','cursor','revalidate','check'].includes(key) || params.getAll(key).length!==1) ||
      revalidate !== null && revalidate !== '1' || check !== null && (check !== '1' || revalidate !== null)) return invalid();
  const config = listingsEnabled(env) ? hubConfig(env) : null;
  const cursor = cursorValue === null ? null : readCursor(cursorValue, search, config);
  if (cursorValue !== null && !cursor) return invalid();
  if (cursor?.restart) return restart();
  const after = cursor?.position;
  const listingBefore = after ? {publishedAt:new Date(after[0]).toISOString(),order:after[1]===2 ? after[2] : null} : null;
  const useDirectory = revalidate === null && projectDirectoryEnabled(env) && !!config;
  const releaseAdmission = useDirectory ? claimProjectDirectoryRequest() : claimPublicHubRequest();
  if (!releaseAdmission) return useDirectory ? pending() : error();
  let releaseProvider;
  function admitProviderChecks() {
    if (!useDirectory || releaseProvider) return;
    releaseProvider = claimPublicHubRequest();
    if (!releaseProvider) throw new ProjectDirectoryPending();
  }
  const started = performance.now();
  const optionalBudget = ceiling => Math.min(ceiling,Math.max(0,responseBudgetMs-(performance.now()-started)-3500));
  const deadline = createHubRequestDeadline({budgetMs:responseBudgetMs,signal:request.signal});
  try {
    const store = config ? getStore(env) : null;
    const refresh = check === '1';
    const directory = useDirectory && store
      ? projectDirectoryRead(store.projectDirectory,{refresh,now:decisionNow}) : null;
    let initial;
    const readVisibility = async ({signal}={}) => {
      const value = await hubVisibilityDecision({visibilityReader,env,signal});
      assertJamVisibilityTime(value,decisionNow,env);
      if (initial!==undefined && (initial===null)!==(value===null)) throw new Error('Visibility mode changed.');
      return value;
    };
    async function readCurrentCatalog() {
      admitProviderChecks();
      const catalogDeadline = createHubRequestDeadline({budgetMs:Math.min(8000,responseBudgetMs),signal:deadline.signal});
      try { return contracts.validateCatalog(await catalogDeadline.run(signal=>catalogReader({env,signal}))); }
      catch { deadline.check(); return null; }
      finally { catalogDeadline.dispose(); }
    }
    async function readProjectCatalog() {
      if (!directory) return readCurrentCatalog();
      const selector = projectDirectoryKey('shared-catalog',null,
        [env.ZERO_SHARING_CATALOG_URL,env.ZERO_SHARING_REGISTRY_URL,env.ZERO_SHARING_ARTIFACT_ORIGIN]);
      const [record] = await directory.resolve([selector],async()=>{
        const catalog = await readCurrentCatalog();
        await store.projectDirectory.prune().catch(()=>{});
        deadline.check();
        return [catalog ?? {unavailable:true}];
      });
      return record.unavailable ? null : contracts.validateCatalog(record);
    }
    const [visibility, catalog] = await Promise.all([
      deadline.run(signal=>readVisibility({signal})),
      // Check holds even on a cold directory. Its pending result can only
      // describe the absence of records when the hold authority is available.
      deadline.run(readProjectCatalog).catch(error=>{
        if (error instanceof ProjectDirectoryPending) return error;
        throw error;
      })
    ]);
    if (catalog instanceof ProjectDirectoryPending) throw catalog;
    initial = visibility;
    const candidates = selectCandidates(projectRecords,catalog,search,releaseDates);
    const revision = hash([catalog,projectRecords,releaseDates,!!config]);
    if (cursor && cursor.revision!==revision) return restart();

    const eligible = candidates.filter(item=>(!after || comparePosition(item.position,after)>0) && hubTargetVisible(item.target,initial));
    const excluded = initial?.heldProjectListingRepositoryIds?.() ?? initial?.heldRepositoryIds?.() ?? [];
    const deletedJamIds = initial?.deletedGameJamIds?.() ?? [];
    const listingRows = [];
    let nextListingCursor = listingBefore;
    let listingsExhausted = !store;
    let catalogIndex = 0;
    let scanned = 0;
    const confirmed = [];
    const verificationFailures = new Map();
    const shownListingIds = new Set();

    async function verifyWindow(window) {
      admitProviderChecks();
      const catalogWindow = window.filter(item=>!item.entry);
      const bound = new Map();
      if (catalogWindow.length) {
        try {
          const response = await deadline.run(signal=>hubDiscoveryResponse(new Request(new URL('/api/hub/discovery',request.url),{signal}),{
            env,visibilityReader:readVisibility,destinationReader,pagesBindingReader,decisionNow,
            omitMissingDestination:!!directory,
            projects:catalogWindow.flatMap(item=>item.project?[item.project]:[]),previews:[],authors:[],
            catalogReader:async()=>({...catalog,schema:1,revision:catalog?.revision ?? '0'.repeat(40),
              releases:catalogWindow.flatMap(item=>item.release?[item.release]:[])})
          }));
          if (!response.ok) throw new Error('Project projection unavailable.');
          const projection = await deadline.run(()=>response.json());
          if (projection.catalog===null) throw new Error('Project projection unavailable.');
          for (const project of projection.maintained) bound.set(maintainedKey(project),{project,target:{...project,kind:'game'}});
          for (const release of projection.catalog.releases) bound.set(releaseKey(release),{release,target:publicRelease(release)});
        } catch (error) {
          if (!directory) throw error;
          deadline.check();
          // Fence previous positives when the current provider result is uncertain.
          for (const {key} of catalogWindow) bound.set(key,{unavailable:true,reason:'catalog-binding'});
        }
      }
      const listingWindow = window.flatMap(item=>item.entry?[item.entry]:[]);
      const linkedListings = new Map();
      const unavailable = new Map();
      if (listingWindow.length) {
        const entries = await deadline.run(signal=>bindProjectListingEntries(listingWindow,{
          env,signal,visibility:initial,destinationReader:listingDestinationReader,
          onUnavailable:(reason,entry)=>unavailable.set(entry.order,reason)
        }));
        for (const entry of entries) linkedListings.set(entry.order,entry);
      }
      return window.map(({key,entry})=>{
        if (!entry) return bound.get(key) ?? null;
        if (unavailable.has(entry.order)) return {unavailable:true,reason:unavailable.get(entry.order)};
        const linked = linkedListings.get(entry.order);
        return linked ? {feedback:linked.feedback ?? null} : null;
      });
    }

    // Merge raw candidates first so repository checks are spent on the page
    // and its lookahead. Refill either lane only when the merge needs it.
    while (confirmed.length <= PROJECT_PAGE_SIZE && scanned < SCAN_LIMIT) {
      const window = [];
      const limit = Math.min(PROJECT_PAGE_SIZE+1-confirmed.length,SCAN_LIMIT-scanned);
      while (window.length < limit) {
        if (!listingRows.length && !listingsExhausted) {
          const rows = await deadline.run(()=>store.discover(nextListingCursor,search,excluded,PROJECT_PAGE_SIZE+1,{
            byPublication:true,ownerBindings:!!directory,...(deletedJamIds.length ? {deletedJamIds} : {})
          }));
          for (const entry of rows) {
            if (hubProjectListingVisible(entry,initial)) {
              listingRows.push({key:listingKey(entry),position:listingPosition(entry),entry,target:publicListing(entry)});
            }
          }
          listingsExhausted = rows.length < PROJECT_PAGE_SIZE+1;
          const last = rows.at(-1);
          if (last) nextListingCursor = {publishedAt:last.runCreatedAt,order:last.order};
        }
        const catalogItem = eligible[catalogIndex];
        const listingItem = listingRows[0];
        if (!catalogItem && !listingItem) break;
        if (listingItem && (!catalogItem || comparePosition(listingItem.position,catalogItem.position)<0)) {
          window.push(listingRows.shift());
        } else {
          window.push(catalogItem);
          catalogIndex++;
        }
      }
      if (!window.length) break;
      scanned += window.length;
      const observations = directory
        ? await deadline.run(()=>directory.resolve(window.map(item=>directorySelector(item,initial!==null)),
          indexes=>verifyWindow(indexes.map(index=>window[index]))))
        : await verifyWindow(window);
      for (const [index,{key,position,entry,target}] of window.entries()) {
        const observation = observations[index];
        if (observation?.unavailable) {
          const {reason} = observation;
          verificationFailures.set(reason,(verificationFailures.get(reason) ?? 0)+1);
        } else if (observation && (!entry || !shownListingIds.has(entry.repositoryId))) {
          if (entry) shownListingIds.add(entry.repositoryId);
          confirmed.push(entry ? {key,position,entry:{...entry,feedback:observation.feedback},target}
            : {key,position,...observation});
        }
      }
    }
    if (verificationFailures.size && env.VERCEL_ENV==='production')
      console.warn('ZeroHub project bindings unavailable',Object.fromEntries(verificationFailures));
    const moreUnscanned = catalogIndex < eligible.length || listingRows.length > 0 || !listingsExhausted;
    if (store && revalidate==='1') {
      const shown = confirmed.slice(0,PROJECT_PAGE_SIZE).filter(item=>item.entry);
      const entries = shown.map(item=>item.entry);
      await deadline.run(signal=>observeProjectListingPlay(entries,{signal,playReader,
        playBudgetMs:()=>optionalBudget(4000)}));
      shown.forEach((item,index)=>{item.entry=entries[index];});
    }
    const verifiedListings = confirmed.flatMap(item=>item.entry?[item.entry]:[]);
    const opens = new Map();
    const countBudget = optionalBudget(1000);
    if ((!directory || refresh) && opensStore && verifiedListings.length && countBudget>0) {
      // Counts are optional and cannot delay the whole gallery on a slow store.
      const counterDeadline = createHubRequestDeadline({budgetMs:countBudget,signal:deadline.signal});
      try {
        const ids = [...new Set(verifiedListings.filter(entry=>projectPlayRef('listing',entry)).map(listingOpenId))];
        const batches = Array.from({length:Math.ceil(ids.length/12)},(_,index)=>ids.slice(index*12,index*12+12));
        const results = await counterDeadline.run(()=>Promise.allSettled(batches.map(batch=>opensStore.counts(batch))));
        for (const result of results) if (result.status==='fulfilled') {
          for (const [id,count] of Object.entries(result.value)) opens.set(id,count);
        }
      } catch { deadline.check(); }
      finally { counterDeadline.dispose(); }
    }
    const refs=verifiedListings.map(entry=>projectPlayRef('listing',entry)).filter(Boolean);
    const health=(!directory || refresh) ? await readPlayHealth(refs,{env,signal:deadline.signal,getStore:getHealthStore}) : null;
    // Confirm the publication is still listed after the optional reads.
    const currentOrders = new Set(verifiedListings.length
      ? (await deadline.run(()=>store.stillListed(verifiedListings)))
        .map(entry=>entry.order) : []);
    const final = await deadline.run(signal=>readVisibility({signal}));
    const visible = confirmed.filter(item=>item.entry
      ? currentOrders.has(item.entry.order) && hubProjectListingVisible(item.entry,final)
      : hubTargetVisible(item.target,final));
    if ((visible.length<=PROJECT_PAGE_SIZE && moreUnscanned) || (!visible.length && verificationFailures.size)) return error();
    const page = visible.slice(0,PROJECT_PAGE_SIZE);
    const next = visible.length>PROJECT_PAGE_SIZE
      ? writeCursor(search,revision,page.at(-1).position,config) : null;
    const projectedCatalog = catalog && {schema:1,revision:catalog.revision,releases:page.flatMap(item=>
      item.release?[{...item.release,playRef:projectPlayRef('release',item.release),
        ...(directory ? {sourceRef:projectPlayRef('release',item.release,{source:true})} : {})}]:[])};
    const verifiedForMs = directory && directory.expiresAt - decisionNow();
    if (directory && verifiedForMs <= 0) throw new ProjectDirectoryPending();
    const result = {schema:1,maintained:page.flatMap(item=>
      item.project?[{...item.project,playRef:projectPlayRef('maintained',item.project),
        ...(directory ? {sourceRef:projectPlayRef('maintained',item.project,{source:true})} : {})}]:[]),
      catalog:projectedCatalog,presentation:presentationFor(projectedCatalog,previewRecords,authorRecords),
      listings:page.flatMap(item=>item.entry?[listingDto(item.entry,final,env,opens.get(listingOpenId(item.entry)),health?.get(projectPlayRef('listing',item.entry)),directory)]:[]),
      order:page.map(item=>item.key),next,...(directory ? {verifiedForMs} : {})};
    deadline.check();
    assertJamVisibilityTime(final,decisionNow,env);
    return json(result);
  } catch (failure) { return failure instanceof ProjectDirectoryPending ? pending() : error(); }
  finally { deadline.dispose(); releaseProvider?.(); releaseAdmission(); }
}
