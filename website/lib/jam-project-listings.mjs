import {isDeepStrictEqual} from 'node:util';
import {effectiveListingLimit} from './hub-listings-http.mjs';
import {configuredListingsStore, jamProjectListingsEnabled} from './hub-listings-store.mjs';
import {verifyJamListingPublication} from './hub-listings-verification.mjs';
import {createHubRequestDeadline} from './hub-request-deadline.mjs';
import {createJamPagesRuntimeReader} from './jam-pages-runtime.mjs';
import {createJamRuntime} from './jams-runtime.mjs';

const batchSize = 12;
const concurrency = 4;
const compareCandidates = (a,b) => Date.parse(b.eligibleAt) - Date.parse(a.eligibleAt) ||
  (a.sourceKey > b.sourceKey ? -1 : a.sourceKey === b.sourceKey ? 0 : 1);

export async function reconcileJamProjectListings({env=process.env, signal,
  listingsFactory=configuredListingsStore, jamFactory=createJamRuntime,
  readPages, verify=verifyJamListingPublication, listingLimit=effectiveListingLimit, itemBudgetMs=5_500}={}) {
  if (!jamProjectListingsEnabled(env)) return {status:'disabled'};
  // This pass runs alongside the independent health pass. Both deadlines fit
  // within the protected endpoint's 25-second function limit.
  const deadline = createHubRequestDeadline({budgetMs:22_000,signal});
  try {
    const listings = listingsFactory(env);
    const service = await deadline.run(()=>jamFactory({env}));
    if (!listings || !service) return {status:'unavailable'};
    async function readCandidates() {
      const candidates = await deadline.run(signal=>service.listProjectPublications({signal}));
      const byKey = new Map(candidates.map(candidate=>{
        const sourceKey = `${candidate.eventId}:${candidate.entryRevision}`;
        return [sourceKey,Object.freeze({...candidate,sourceKey})];
      }));
      if (byKey.size !== candidates.length) throw new Error('Ambiguous Jam publication source');
      return byKey;
    }
    const byKey = await readCandidates();
    if (!byKey.size) return {status:'ok'};
    const orderedKeys = [...byKey.values()].sort(compareCandidates).map(candidate=>candidate.sourceKey);
    const keys = await deadline.run(()=>listings.pendingJamPublications(orderedKeys,batchSize));
    const pending = keys.slice(0,batchSize).map(key=>byKey.get(key)).filter(Boolean);
    if (!pending.length) return {status:'ok'};
    const readBoundPages = readPages ?? createJamPagesRuntimeReader({env});
    const results = [];
    for (let offset=0; offset<pending.length; offset+=concurrency) {
      deadline.check();
      const batch = await Promise.all(pending.slice(offset,offset+concurrency).map(async candidate=>{
        const itemDeadline = createHubRequestDeadline({budgetMs:itemBudgetMs,signal:deadline.signal});
        try {
          const publication = await itemDeadline.run(signal=>verify(candidate,{signal,readPages:readBoundPages}));
          const limit = publication && await itemDeadline.run(()=>listingLimit(candidate.accountId,env));
          return {candidate,publication,limit};
        } catch { return {candidate}; }
        finally { itemDeadline.dispose(); }
      }));
      results.push(...batch);
    }
    // Re-read the full authority after provider I/O. An entry may have been
    // held, deleted, replaced, or edited without changing the selection key.
    const current = await readCandidates();
    let status = 'ok';
    for (const {candidate,publication,limit} of results) {
      if (!jamProjectListingsEnabled(env)) return {status:'disabled'};
      if (!isDeepStrictEqual(current.get(candidate.sourceKey),candidate)) continue;
      try {
        await deadline.run(()=>publication && (limit === 1 || limit === 10)
          ? listings.promoteJamPublication(candidate.accountId,limit,publication,candidate)
          : listings.deferJamPublication(candidate));
      } catch {
        deadline.check();
        status = 'unavailable';
      }
    }
    return {status};
  } catch { return {status:'unavailable'}; }
  finally { deadline.dispose(); }
}
