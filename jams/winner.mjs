import {hostedManifestData} from './manifest.mjs';
import {submissionDeadline} from './schedule.mjs';

function pagesBeforeDeadline(entry, deadlineAt) {
  const deadline = Date.parse(deadlineAt);
  return !!entry?.pagesVerification && Date.parse(entry.pagesVerification.verifiedAt) < deadline &&
    Date.parse(entry.submittedAt) < deadline;
}

export function onTimePages(state, entry) {
  const schedule=state.accepted?.manifest.schedule;
  if(!schedule)return false;
  if(pagesBeforeDeadline(entry,schedule.submissionsCloseAt))return true;
  // Ending or reopening the late window must preserve previously accepted entries.
  if(!acceptsGameJamEntryRevision(state,entry?.eventRevision))return false;
  const approved=state.proposals.find(proposal=>proposal.revision===entry.eventRevision&&proposal.status==='approved');
  return pagesBeforeDeadline(entry,approved?.manifest.schedule.lateSubmissionsCloseAt);
}

function isActiveHostedGameJam(state) {
  return state.hosting === 'zero' && state.accepted?.manifest.type === 'game' && state.moderation.status === 'active';
}

export function canPickGameJamWinner(state, time) {
  return isActiveHostedGameJam(state) && time >= Date.parse(submissionDeadline(state.accepted.manifest.schedule));
}

function nonScheduleManifest(manifest) {
  const {schedule,...details}=hostedManifestData(manifest);
  return JSON.stringify(details);
}

// Schedule edits publish a new acknowledgment revision. Entries submitted
// under the same approved details stay eligible without rewriting their history.
export function acceptsGameJamEntryRevision(state, revision) {
  const accepted=state.accepted;
  if(!accepted||!revision)return false;
  if(revision===accepted.revision)return true;
  if(state.hosting!=='zero'||!accepted.approvalMode)return false;
  const earlier=state.proposals.find(proposal=>proposal.revision===revision&&proposal.status==='approved');
  return !!earlier&&earlier.approvalMode===accepted.approvalMode&&
    nonScheduleManifest(earlier.manifest)===nonScheduleManifest(accepted.manifest);
}

export function eligibleGameJamEntry(state, participantId) {
  const entry = state.entries[participantId]?.at(-1);
  if (entry?.status !== 'active' || state.registrations[participantId]?.status !== 'joined' ||
      !acceptsGameJamEntryRevision(state,entry.eventRevision) || !onTimePages(state, entry)) return null;
  return entry;
}

export function gameJamWinningEntry(state, time) {
  if (!isActiveHostedGameJam(state) || time < Date.parse(state.accepted.manifest.schedule.submissionsCloseAt)) return null;
  const decision = state.history.findLast(record => record?.action === 'pick-winner');
  if (!decision || time < Date.parse(decision.at)) return null;
  const entry = eligibleGameJamEntry(state, decision.participantId);
  return entry?.revision === decision.revision ? entry : null;
}
