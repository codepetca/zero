import {createHash} from 'node:crypto';
import {JamError} from '../../jams/schema.mjs';

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}(?![\s\S])/;
const statuses = new Set(['queued','running','succeeded','failed']);

export function jamRepoLightConnection(env, organizerId) {
  try {
    const binding = JSON.parse(env.ZERO_JAM_REPOLIGHT_CONNECTION || 'null');
    if (!binding || binding.organizerId !== organizerId ||
        typeof binding.key !== 'string' || !/^rl_v2_[a-f0-9-]{36}\.[A-Za-z0-9_-]{43}$/.test(binding.key) ||
        typeof binding.installationRef !== 'string' || !/^[A-Za-z0-9._~-]{1,128}$/.test(binding.installationRef)) return null;
    const origin = new URL(binding.origin);
    const local = env.NODE_ENV !== 'production' && origin.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(origin.hostname);
    if (origin.origin !== binding.origin || (origin.protocol !== 'https:' && !local)) return null;
    return {origin:origin.origin,key:binding.key,installationRef:binding.installationRef};
  } catch { return null; }
}

export async function requestJamReport({connection,source,participantId,revision,replayOnly,fetchImpl,signal,readBody}) {
  const {receipt,login,startsAt,timezone} = source;
  const subjectRef = 'zero-jam-' + createHash('sha256').update(JSON.stringify([receipt.eventId,participantId])).digest('hex');
  const end = Date.parse(receipt.acceptedAt) + 1;
  const endAt = new Date(end).toISOString();
  const startAt = new Date(Math.max(Date.parse(startsAt),end - 366 * 24 * 60 * 60 * 1000)).toISOString();
  const body = {
    version:1, installationRef:connection.installationRef, subjectRef, sourceRevisionRef:revision,
    receipt,
    request:{
      repositoryUrl:receipt.repositoryUrl, branch:'main', githubUsername:login,
      period:{startAt,endAt,timezone}, scheduledProjectDates:null,
      exclusions:{commitShas:[],pathPrefixes:[],botLogins:[]}, baselineReviewed:false,
    },
    ...(replayOnly ? {replayOnly:true} : {}),
  };
  const response = await fetchImpl(connection.origin + '/api/integrations/zero/jam-analyses', {
    method:'POST', redirect:'error', cache:'no-store', signal,
    headers:{Authorization:'Bearer '+connection.key,'Content-Type':'application/json'},
    body:JSON.stringify(body),
  });
  if (replayOnly && response.status === 404) throw new JamError(404,'There is no saved report for this entry.');
  if (response.status === 429) throw new JamError(429,'The report queue is full. Retry after the current analyses finish.');
  if (response.status === 409) throw new JamError(409,'This saved report has a different receipt. Refresh the entries before retrying.');
  if (response.status !== 202) throw new JamError(503,'RepoLight is unavailable. Retry this entry to recover any saved report.');
  const result = await readBody(response,4096);
  if (Object.keys(result).length !== 3 || result.sourceRevisionRef !== revision ||
      typeof result.analysisId !== 'string' || !uuid.test(result.analysisId) || !statuses.has(result.status))
    throw new JamError(503,'RepoLight did not confirm the selected entry. Retry this entry to check its report.');
  return {revision,status:result.status,reportUrl:connection.origin+'/workspace/reports?analysis='+result.analysisId};
}
