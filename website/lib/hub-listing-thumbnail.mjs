// Serves optional committed artwork only for a currently listed publication.
// Fixed GitHub raw URLs bind the image to the card's source commit.
import {configuredListingsStore, listingsEnabled} from './hub-listings-store.mjs';
import {readProjectPublicationThumbnail} from './verified-project-publish-details.mjs';

const ID = /^[1-9][0-9]{0,19}$/, COMMIT = /^[a-f0-9]{40}$/;

export const listingThumbnailPath = (repositoryId, commit) =>
  ID.test(String(repositoryId)) && COMMIT.test(String(commit)) ? `/api/hub/listings/thumbnail/${repositoryId}/${commit}` : undefined;

const missing = () => new Response(null, {status:404, headers:{'Cache-Control':'public, max-age=300, s-maxage=3600'}});

export async function hubListingThumbnailResponse(_request, {repositoryId, commit}, {env = process.env,
  getStore = configuredListingsStore, fetchImpl = fetch} = {}) {
  if (!ID.test(String(repositoryId)) || !COMMIT.test(String(commit)) || !listingsEnabled(env)) return missing();
  try {
    const store = getStore(env);
    const entry = store && await store.listedPublication(repositoryId, commit);
    if (!entry) return missing();
    const repositoryFullName = entry.repositoryUrl?.slice('https://github.com/'.length);
    const bytes = await readProjectPublicationThumbnail(repositoryFullName,commit,{fetchImpl,
      signal:AbortSignal.any([_request.signal,AbortSignal.timeout(4000)])});
    if (!bytes) return missing();
    return new Response(bytes, {status:200, headers:{'Content-Type':'image/png',
      'Cache-Control':'public, max-age=3600, s-maxage=86400', 'X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'none'; sandbox"}});
  } catch { return missing(); }
}
