import {eligibleGameJamEntry} from './winner.mjs';
import {submissionDeadline} from './schedule.mjs';

// Deletion replaces moderation status, so recover the immediately preceding
// moderation decision from the validated history, including an organizer's
// cancellation without a preceding suspension.
export function publicationEligibleAt(state, now) {
  if(state.hosting!=='zero'||state.accepted?.manifest.type!=='game')return null;
  const status=state.moderation.status;
  if(status!=='active'&&status!=='deleted')return null;
  const schedule=state.accepted.manifest.schedule;
  const close=Math.max(Date.parse(submissionDeadline(schedule)),Date.parse(schedule.galleryRevealAt));
  const deletion=status==='deleted'?Date.parse(state.moderation.updatedAt):Infinity;
  let eligible=Math.min(close,deletion);
  if(status==='deleted') {
    const decisions=state.history.filter(record=>['suspend','resume','cancel'].includes(record.action));
    const prior=decisions.at(-1);
    if(prior?.action==='suspend')return null;
    if(prior?.action==='cancel') {
      if(prior.actorId!==state.creator.id||decisions.at(-2)?.action==='suspend')return null;
      if(Date.parse(prior.at)<=close)eligible=deletion;
    }
  }
  return Number.isFinite(eligible)&&now>=eligible?new Date(eligible).toISOString():null;
}

export function publicationEntries(state, now) {
  const eligibleAt=publicationEligibleAt(state,now);
  if(!eligibleAt)return [];
  return Object.keys(state.entries).flatMap(id=>{
    const entry=eligibleGameJamEntry(state,id);
    return entry?.publicationReceipt?[{entry,eligibleAt}]:[];
  });
}
