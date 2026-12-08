import {ACCOUNT, ID, LIMITS, SHA, fail, registrationRepositories, validateState} from './schema.mjs';
import {gameJamWinningEntry} from './winner.mjs';
import {publicationEntries} from './project-publications.mjs';

/** Build a decision from one complete, trusted atomic store snapshot. The caller
 * must obtain a fresh snapshot and a trusted clock for each public response;
 * this function does not establish freshness or enforce any route/cache policy.
 * Any failure rejects the whole decision, so callers must deny discovery. */
export async function projectVisibility(snapshot, now, {releaseDeletedEntries=false}={}) {
  try {
    if (!snapshot || !SHA.test(snapshot.revision || '') || !Array.isArray(snapshot.ids) ||
        snapshot.ids.length > LIMITS.events || typeof snapshot.read !== 'function' ||
        !Number.isSafeInteger(now) || now < 0) throw Error();
    const ids = [...snapshot.ids];
    if (ids.some(id => typeof id !== 'string' || !ID.test(id)) || new Set(ids).size !== ids.length) throw Error();
    const held = new Set(), winners = new Set(), listingHolds = new Map();
    for (const id of ids) {
      const result = await snapshot.read(id);
      const state = validateState(result?.state, id, LIMITS, {enforceReserve:false});
      // The shared schema's regex checks coerce numbers to strings. Require
      // canonical string IDs before building a Set used with string lookups.
      const validRepositoryId = repository => {
        if (typeof repository?.id !== 'string' || !ACCOUNT.test(repository.id)) throw Error();
      };
      for (const proposal of state.proposals) if (state.hosting !== 'zero') validRepositoryId(proposal.repository);
      if (state.accepted) {if (state.hosting !== 'zero') validRepositoryId(state.accepted.repository);}
      else if (state.proposals.some(proposal => proposal.status === 'approved') ||
        Object.keys(state.registrations).length || Object.keys(state.entries).length) throw Error();
      const eventHeld = new Set();
      for (const registration of Object.values(state.registrations)) {
        if (registration.repository) validRepositoryId(registration.repository);
      }
      for (const history of Object.values(state.entries)) {
        for (const entry of history) if (entry.repository) validRepositoryId(entry.repository);
      }
      const reveal = state.accepted?.manifest.schedule.galleryRevealAt;
      if (!reveal) continue;
      if (now >= Date.parse(reveal)) {
        const winner = gameJamWinningEntry(state,now);
        if (winner) winners.add(winner.repository.id + '/' + winner.repository.ownerId);
        continue;
      }
      for (const registration of Object.values(state.registrations)) {
        // Only an explicit empty project list records that the player has no
        // linked projects. A missing legacy binding still fails closed.
        if (!registration.repository&&!Object.hasOwn(registration,'repositories')) throw Error();
        for (const repository of registrationRepositories(registration)) eventHeld.add(repository.id);
      }
      for (const repositoryId of state.replacedRepositoryIds??[]) eventHeld.add(repositoryId);
      for (const history of Object.values(state.entries)) {
        for (const entry of history) if (entry.repository) eventHeld.add(entry.repository.id);
      }
      const exemptions=new Map();
      if(releaseDeletedEntries&&state.moderation.status==='deleted')
        for(const {entry} of publicationEntries(state,now)) {
          const item={repositoryId:entry.repository.id,repositoryUrl:`https://github.com/${entry.repository.fullName}`,
            accountId:entry.participantId,pagesUrl:entry.demoUrl,commit:entry.publicationReceipt.commit,
            runId:entry.publicationReceipt.runId,jamReleaseKey:`${id}:${entry.revision}`};
          const candidates=exemptions.get(item.repositoryId)??[];candidates.push(item);exemptions.set(item.repositoryId,candidates);
        }
      for(const repositoryId of eventHeld) {
        held.add(repositoryId);
        const holds=listingHolds.get(repositoryId)??[];holds.push(exemptions.get(repositoryId)??[]);listingHolds.set(repositoryId,holds);
      }
    }
    return Object.freeze({revision:snapshot.revision, observedAt:now, heldRepositoryIds:()=>Object.freeze([...held]),
      isHeld(repositoryId) {
        if (typeof repositoryId !== 'string' || !ACCOUNT.test(repositoryId)) fail(503,'Project visibility is unavailable.');
        return held.has(repositoryId);
      },
      heldProjectListingRepositoryIds() {
        return Object.freeze([...listingHolds].filter(([,holds])=>holds.length!==1||!holds[0].length).map(([id])=>id));
      },
      isProjectListingHeld(entry) {
        if(typeof entry?.repositoryId!=='string'||!ACCOUNT.test(entry.repositoryId))fail(503,'Project visibility is unavailable.');
        const holds=listingHolds.get(entry.repositoryId);
        if(!holds)return false;
        return !holds.every(candidates=>candidates.some(candidate=>Object.keys(candidate).every(key=>candidate[key]===entry[key])));
      },
      isGameJamWinner(repositoryId, ownerId) {
        return !held.has(repositoryId) && winners.has(repositoryId + '/' + ownerId);
      }
    });
  } catch {
    fail(503,'Project visibility is unavailable.');
  }
}
