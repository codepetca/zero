// A reference selects a publication. Every use resolves trusted current records
// and checks authority again. Knowing or replaying the digest grants no access.
import {createHash} from 'node:crypto';
import {maintainedPlayLink, playLink} from './sharing-client.mjs';
import {canonicalPagesUrl} from './hub-project-status.mjs';

export function projectPlayRef(lane, record, {source=false}={}) {
  let id, fields;
  if (lane === 'jam') {
    if (!/^jam-(?:[1-9][0-9]{0,19}|zero-[a-f0-9]{32})(?![\s\S])/.test(record.eventId || '') ||
        !/^[1-9][0-9]{0,19}(?![\s\S])/.test(record.participantId || '') || !/^[a-f0-9]{64}(?![\s\S])/.test(record.revision || '')) return;
    const digest = createHash('sha256').update(JSON.stringify([record.eventId, record.participantId, record.revision])).digest('hex');
    return `1.jam.${record.eventId}.${digest}.${record.participantId}`;
  } else if (lane === 'listing') {
    if (!source && (!record.pagesUrl || canonicalPagesUrl(record.repositoryUrl) !== record.pagesUrl)) return;
    id = record.repositoryId;
    fields = [record.accountId, record.repositoryUrl, record.pagesUrl, record.commit, String(record.runId)];
  } else if (lane === 'maintained') {
    if (!source && !maintainedPlayLink(record)) return;
    id = record.id;
    fields = [record.repositoryId, record.ownerId, record.repositoryUrl, record.sourceCommit];
    if (!source) fields.push(record.web.url, record.web.runId);
  } else if (lane === 'release') {
    if (!source && !playLink(record)) return;
    id = record.id;
    fields = [record.version, record.repository.id, record.repository.ownerId, record.repository.url,
      record.source.commit, record.source.folder];
    if (!source) fields.push(record.web.url, record.web.runId);
  } else return;
  const digest = createHash('sha256').update(JSON.stringify(source ? ['source',...fields] : fields)).digest('hex');
  return `1.${lane}.${id}.${digest}${lane === 'listing' ? '.' + record.runId : ''}`;
}
