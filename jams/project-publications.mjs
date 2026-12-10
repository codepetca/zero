import {eligibleGameJamEntry} from './winner.mjs';
import {submissionDeadline} from './schedule.mjs';
export function publicationEligibleAt(state, now) {
  if(state.hosting!=='zero'||state.accepted?.manifest.type!=='game'||state.moderation.status!=='active')return null;
  const schedule=state.accepted.manifest.schedule;
  const eligible=Math.max(Date.parse(submissionDeadline(schedule)),Date.parse(schedule.galleryRevealAt));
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
