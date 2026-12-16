// Used by both the gallery and the server. Valid syntax identifies a requested
// publication. Its availability and visibility are decided by the server.
export function parseProjectPlayRef(value) {
  if (typeof value !== 'string' || value.length > 220) return null;
  const parts = value.split('.');
  const [version, lane, id, digest, runId] = parts;
  if (lane === 'jam') {
    if (parts.length !== 5 || version !== '1' || !/^jam-(?:[1-9][0-9]{0,19}|zero-[a-f0-9]{32})(?![\s\S])/.test(id) ||
        !/^[a-f0-9]{64}(?![\s\S])/.test(digest) || !/^[1-9][0-9]{0,19}(?![\s\S])/.test(runId)) return null;
    return {lane, id, participantId:runId};
  }
  if (parts.length !== (lane === 'listing' ? 5 : 4) || version !== '1' || !['maintained','release','listing'].includes(lane) ||
      !/^[a-z0-9][a-z0-9-]{0,127}(?![\s\S])/.test(id) || digest.length !== 64 || /[^a-f0-9]/.test(digest) ||
      lane === 'listing' && (!/^[1-9][0-9]{0,19}$/.test(id) ||
        !/^[1-9][0-9]{0,18}(?![\s\S])/.test(runId) || BigInt(runId) > 9223372036854775807n)) return null;
  return {lane,id,runId};
}

export function parseHubPlayQuery(query) {
  const ref = query.get('ref'), parsed = parseProjectPlayRef(ref);
  const action = query.get('action');
  if (!parsed || query.size !== (action ? 2 : 1) ||
      action && !(parsed.lane === 'jam' ? ['source','demo'] : ['source','report']).includes(action)) return null;
  return {...parsed,ref,action};
}
