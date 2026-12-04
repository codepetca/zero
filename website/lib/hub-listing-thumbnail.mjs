// Serves optional committed artwork only for a currently listed publication.
// Fixed GitHub raw URLs bind the image to the card's source commit.
import {configuredListingsStore, listingsEnabled} from './hub-listings-store.mjs';
import {listingRepositoryReader} from './hub-listings-github-app.mjs';
import {hubVisibilityDecision, hubTargetVisible} from './hub-project-status.mjs';
import {assertJamVisibilityTime, readJamHubVisibility} from './jam-hub-visibility.mjs';
import {readProjectPublicationThumbnail} from './verified-project-publish-details.mjs';

const ID = /^[1-9][0-9]{0,19}$/, COMMIT = /^[a-f0-9]{40}$/;

export const listingThumbnailPath = (repositoryId, commit) =>
  ID.test(String(repositoryId)) && COMMIT.test(String(commit)) ? `/api/hub/listings/thumbnail/${repositoryId}/${commit}` : undefined;

const missing = () => new Response(null, {status:404, headers:{'Cache-Control':'no-store'}});

export async function hubListingThumbnailResponse(_request, {repositoryId, commit}, {env = process.env,
  getStore = configuredListingsStore, fetchImpl = fetch, destinationReader, visibilityReader = readJamHubVisibility} = {}) {
  if (!ID.test(String(repositoryId)) || !COMMIT.test(String(commit)) || !listingsEnabled(env)) return missing();
  try {
    const store = getStore(env);
    const entry = store && await store.listedPublication(repositoryId, commit);
    if (!entry || entry.repositoryId !== repositoryId || entry.commit !== commit || !ID.test(entry.accountId) ||
        !ID.test(entry.runId) || !ID.test(entry.order)) return missing();
    const signal = AbortSignal.any([_request.signal,AbortSignal.timeout(12_000)]);
    const target = {kind:'game',repositoryId};
    const visibility = await hubVisibilityDecision({env,signal,visibilityReader});
    if (!hubTargetVisible(target,visibility)) return missing();
    assertJamVisibilityTime(visibility,Date.now,env);
    const repositoryFullName = entry.repositoryUrl?.slice('https://github.com/'.length);
    const bytes = await readProjectPublicationThumbnail(repositoryFullName,commit,{fetchImpl,
      signal:AbortSignal.any([signal,AbortSignal.timeout(4000)])});
    if (!bytes) return missing();
    // Art is optional, so spend repository-auth work only when there are valid
    // bytes to serve. The bound numeric owner/repository IDs come from storage.
    const readDestination = destinationReader ?? listingRepositoryReader(env);
    if (!readDestination || !await readDestination(entry,{signal})) return missing();
    const current = await store.listedPublication(repositoryId,commit);
    const same = ['accountId','repositoryId','repositoryUrl','pagesUrl','commit','runId','order'];
    if (!current || same.some(key=>current[key] !== entry[key])) return missing();
    const fresh = await hubVisibilityDecision({env,signal,visibilityReader});
    if ((visibility === null) !== (fresh === null) || !hubTargetVisible(target,fresh)) return missing();
    assertJamVisibilityTime(fresh,Date.now,env);
    signal.throwIfAborted();
    return new Response(bytes, {status:200, headers:{'Content-Type':'image/png',
      'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'none'; sandbox"}});
  } catch { return missing(); }
}
