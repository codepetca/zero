import {ACCOUNT, ID, LIMITS, SHA, fail, registrationRepositories, validateState} from './schema.mjs';
import {gameJamWinningEntry} from './winner.mjs';

/** Build a decision from one complete, trusted atomic store snapshot. The caller
 * must obtain a fresh snapshot and a trusted clock for each public response;
 * this function does not establish freshness or enforce any route/cache policy.
 * Any failure rejects the whole decision, so callers must deny discovery. */
export async function projectVisibility(snapshot, now) {
  try {
    if (!snapshot || !SHA.test(snapshot.revision || '') || !Array.isArray(snapshot.ids) ||
        snapshot.ids.length > LIMITS.events || typeof snapshot.read !== 'function' ||
        !Number.isSafeInteger(now) || now < 0) throw Error();
    const ids = [...snapshot.ids];
    if (ids.some(id => typeof id !== 'string' || !ID.test(id)) || new Set(ids).size !== ids.length) throw Error();
    const rules=[];
    for (const id of ids) {
      const result = await snapshot.read(id);
      rules.push(visibilityRule(validateState(result?.state,id,LIMITS,{enforceReserve:false})));
    }
    return visibilityFromRules(snapshot.revision,rules,now);
  } catch {
    fail(503,'Project visibility is unavailable.');
  }
}

// Only these inputs can affect a future decision for an unchanged document.
// Evaluate the clock after every read, including a warm fingerprint hit.
export function visibilityRule(state) {
  const id=state.id;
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
  if(state.hosting==='zero'&&state.accepted?.manifest.type==='game'&&state.moderation.status==='deleted')return {deleted:id};
  const reveal=state.accepted?.manifest.schedule.galleryRevealAt;
  if(!reveal)return {};
  let unbound=false;
  for (const registration of Object.values(state.registrations)) {
    // Only an explicit empty project list records that the player has no
    // linked projects. A missing legacy binding still fails closed.
    if (!registration.repository&&!Object.hasOwn(registration,'repositories')) unbound=true;
    for (const repository of registrationRepositories(registration)) eventHeld.add(repository.id);
  }
  for (const repositoryId of state.replacedRepositoryIds??[]) eventHeld.add(repositoryId);
  for (const history of Object.values(state.entries)) {
    for (const entry of history) if (entry.repository) eventHeld.add(entry.repository.id);
  }
  const winner=gameJamWinningEntry(state,Number.MAX_SAFE_INTEGER);
  const decision=winner&&state.history.findLast(record=>record?.action==='pick-winner');
  return {reveal:Date.parse(reveal),unbound,held:[...eventHeld],
    ...(winner?{winner:winner.repository.id+'/'+winner.repository.ownerId,
      winnerAt:Math.max(Date.parse(decision.at),Date.parse(state.accepted.manifest.schedule.submissionsCloseAt))}:{})};
}

export function visibilityFromRules(revision,rules,now) {
  try {
    if(!SHA.test(revision)||!Number.isSafeInteger(now)||now<0)throw Error();
    const held = new Set(), winners = new Set(), deletedGameJams = new Set();
    for(const rule of rules){
      if(rule.deleted)deletedGameJams.add(rule.deleted);
      if(rule.reveal===undefined)continue;
      if(!Number.isSafeInteger(rule.reveal))throw Error();
      if(now>=rule.reveal){
        if(rule.winner&&now>=rule.winnerAt)winners.add(rule.winner);
      }else{
        if(rule.unbound)throw Error();
        for(const id of rule.held)held.add(id);
      }
    }
    return Object.freeze({revision, observedAt:now, heldRepositoryIds:()=>Object.freeze([...held]),
      isHeld(repositoryId) {
        if (typeof repositoryId !== 'string' || !ACCOUNT.test(repositoryId)) fail(503,'Project visibility is unavailable.');
        return held.has(repositoryId);
      },
      heldProjectListingRepositoryIds() {
        return Object.freeze([...held]);
      },
      deletedGameJamIds() { return Object.freeze([...deletedGameJams]); },
      isProjectListingHeld(entry) {
        if(typeof entry?.repositoryId!=='string'||!ACCOUNT.test(entry.repositoryId))fail(503,'Project visibility is unavailable.');
        const match=typeof entry.jamReleaseKey==='string'&&/^(jam-(?:[1-9][0-9]{0,19}|zero-[a-f0-9]{32})):[a-f0-9]{64}$/.exec(entry.jamReleaseKey);
        return held.has(entry.repositoryId)||!!(match&&deletedGameJams.has(match[1]));
      },
      isGameJamWinner(repositoryId, ownerId) {
        return !held.has(repositoryId) && winners.has(repositoryId + '/' + ownerId);
      }
    });
  } catch {
    fail(503,'Project visibility is unavailable.');
  }
}
