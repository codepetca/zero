import {createHash} from 'node:crypto';

const table = 'zero_hub_listings.project_directory';
const refreshAfterMs = 30_000;
const lifetimeMs = 90_000;
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function projectDirectoryKey(lane, id, source) {
  return {key:digest([1,lane,id]),fingerprint:digest(source)};
}

export class ProjectDirectoryPending extends Error {}

let directoryRequests = 0;
export function claimProjectDirectoryRequest() {
  if (directoryRequests >= 12) return null;
  directoryRequests++;
  return ()=>{ directoryRequests--; };
}

// Projection rows are purpose-bound evidence. The caller still checks current
// listing membership and Jam visibility, and Play has its own live checks.
export function createProjectDirectoryStore(pool) {
  async function read(keys) {
    const {rows} = await pool.query(`SELECT key, fingerprint, checked_at, projection FROM ${table}
      WHERE key=ANY($1::text[])`, [keys]);
    return new Map(rows.map(row=>[row.key,{fingerprint:row.fingerprint,checkedAt:row.checked_at.getTime(),value:row.projection.value}]));
  }

  async function startCheck() {
    const {rows:[check]} = await pool.query(`SELECT nextval('zero_hub_listings.project_directory_check') AS generation,
      clock_timestamp() AS checked_at`);
    return check;
  }

  async function write(records, {generation,checked_at}) {
    if (!records.length) return;
    // Order by when checks started. A slow older success cannot overwrite a
    // newer denial. The fingerprint also fences results from an old publication.
    await pool.query(`INSERT INTO ${table} AS current (key, fingerprint, generation, checked_at, projection)
      SELECT key, fingerprint, $2, $3, projection FROM jsonb_to_recordset($1::jsonb)
        AS observation(key text, fingerprint text, projection jsonb)
      ON CONFLICT (key) DO UPDATE SET fingerprint=EXCLUDED.fingerprint,
        generation=EXCLUDED.generation, checked_at=EXCLUDED.checked_at, projection=EXCLUDED.projection
      WHERE current.generation < EXCLUDED.generation`, [JSON.stringify(records),generation,checked_at]);
  }

  async function prune() {
    await pool.query(`DELETE FROM ${table} WHERE key IN (SELECT key FROM ${table}
      WHERE checked_at < clock_timestamp() - interval '1 hour' ORDER BY checked_at LIMIT 100 FOR UPDATE SKIP LOCKED)`);
  }

  return {read,startCheck,write,prune};
}

export function projectDirectoryRead(store, {refresh, now}) {
  let expiresAt = Infinity;

  async function read(selectors) {
    const records = await store.read(selectors.map(item=>item.key));
    const time = now();
    return selectors.map(({key,fingerprint})=>{
      const record = records.get(key);
      if (record?.fingerprint !== fingerprint || record.checkedAt > time || time >= expiration(record)) return undefined;
      return record;
    });
  }

  function expiration(record) {
    return record.checkedAt + lifetimeMs;
  }

  async function resolve(selectors, check) {
    let records = await read(selectors);
    const startedAt = now();
    const due = records.flatMap((record,index)=>
      !record || refresh && startedAt - record.checkedAt >= refreshAfterMs ? [index] : []);
    if (due.length) {
      if (!refresh) throw new ProjectDirectoryPending();
      const observation = await store.startCheck();
      const projections = await check(due);
      const observations = due.flatMap((index,offset)=>projections[offset] === undefined ? [] :
        [{...selectors[index],projection:{value:projections[offset]}}]);
      await store.write(observations,observation);
      // Render from the committed observation, including a newer result from
      // another request that won the update.
      records = await read(selectors);
      if (records.some(record=>!record)) throw new ProjectDirectoryPending();
    }
    return records.map(record=>{
      expiresAt = Math.min(expiresAt,expiration(record));
      return record.value;
    });
  }

  return {resolve,get expiresAt(){return expiresAt;}};
}
