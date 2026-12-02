import {Pool} from 'pg';
import {createHubRequestDeadline} from './hub-request-deadline.mjs';

const pools = new Map();
const validRef = value => typeof value === 'string' && value.length <= 512 && /^[A-Za-z0-9._-]+$/.test(value);
const validStatus = value => ['reachable', 'unreachable', 'unknown'].includes(value);
const stamp = value => {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error('Invalid observation time');
  return date;
};

// Health is advisory side data. A reference is derived from a trusted publication,
// and its digest changes when the publication changes; it never grants access.
export function createPlayHealthStore(pool) {
  async function getMany(refs) {
    if (!Array.isArray(refs) || refs.length > 250 || refs.some(ref => !validRef(ref))) throw new Error('Invalid references');
    if (!refs.length) return new Map();
    const {rows} = await pool.query(`SELECT ref, status, checked_at FROM zero_play_health.observations WHERE ref = ANY($1::text[]) AND status IS NOT NULL`, [refs]);
    return new Map(rows.map(row => [row.ref, {status:row.status, checkedAt:new Date(row.checked_at).toISOString()}]));
  }
  async function recordObservation(ref, {status, startedAt, checkedAt}) {
    if (!validRef(ref) || !validStatus(status)) throw new Error('Invalid observation');
    const started = stamp(startedAt), checked = stamp(checkedAt);
    if (checked < started) throw new Error('Invalid observation time');
    await pool.query(`INSERT INTO zero_play_health.observations (ref,status,started_at,evidence_started_at,checked_at,next_due)
      VALUES ($1,$2,$3,CASE WHEN $2 <> 'unknown' THEN $3::timestamptz END,$4,$4::timestamptz + CASE WHEN $2 = 'unknown' THEN interval '1 hour' ELSE interval '1 day' END)
      ON CONFLICT (ref) DO UPDATE SET
      status=CASE WHEN EXCLUDED.status <> 'unknown' AND (zero_play_health.observations.evidence_started_at IS NULL OR zero_play_health.observations.evidence_started_at < EXCLUDED.evidence_started_at) THEN EXCLUDED.status
        WHEN zero_play_health.observations.status IS NULL THEN EXCLUDED.status ELSE zero_play_health.observations.status END,
      checked_at=CASE WHEN EXCLUDED.status <> 'unknown' AND (zero_play_health.observations.evidence_started_at IS NULL OR zero_play_health.observations.evidence_started_at < EXCLUDED.evidence_started_at) THEN EXCLUDED.checked_at
        WHEN zero_play_health.observations.status IS NULL THEN EXCLUDED.checked_at ELSE zero_play_health.observations.checked_at END,
      evidence_started_at=CASE WHEN EXCLUDED.status <> 'unknown' AND (zero_play_health.observations.evidence_started_at IS NULL OR zero_play_health.observations.evidence_started_at < EXCLUDED.evidence_started_at) THEN EXCLUDED.evidence_started_at ELSE zero_play_health.observations.evidence_started_at END,
      started_at=CASE WHEN zero_play_health.observations.started_at IS NULL OR zero_play_health.observations.started_at < EXCLUDED.started_at THEN EXCLUDED.started_at ELSE zero_play_health.observations.started_at END,
      next_due=CASE WHEN zero_play_health.observations.started_at IS NULL OR zero_play_health.observations.started_at < EXCLUDED.started_at THEN EXCLUDED.next_due ELSE zero_play_health.observations.next_due END,
      last_seen_at=clock_timestamp()`, [ref,status,started,checked]);
  }
  async function enqueue(refs) {
    if (!Array.isArray(refs) || refs.length > 250 || refs.some(ref => !validRef(ref))) throw new Error('Invalid references');
    if (refs.length) await pool.query(`INSERT INTO zero_play_health.observations (ref) SELECT DISTINCT unnest($1::text[])
      ON CONFLICT (ref) DO UPDATE SET last_seen_at=clock_timestamp()`, [refs]);
  }
  async function claim(limit, leaseId) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 10 || !/^[a-f0-9-]{36}$/.test(leaseId)) throw new Error('Invalid claim');
    const {rows} = await pool.query(`WITH candidates AS (
      SELECT ref FROM zero_play_health.observations WHERE next_due <= clock_timestamp()
      AND (lease_until IS NULL OR lease_until < clock_timestamp()) ORDER BY next_due, ref
      FOR UPDATE SKIP LOCKED LIMIT $1
    ) UPDATE zero_play_health.observations h SET lease_id=$2, lease_until=clock_timestamp() + interval '2 minutes'
      FROM candidates c WHERE h.ref=c.ref RETURNING h.ref`, [limit,leaseId]);
    return rows.map(row=>row.ref);
  }
  async function finish(ref, leaseId, {status,startedAt,checkedAt}, {defer=false}={}) {
    if (!validRef(ref) || !validStatus(status) || !/^[a-f0-9-]{36}$/.test(leaseId)) throw new Error('Invalid observation');
    const started=stamp(startedAt), checked=stamp(checkedAt);
    if (checked < started) throw new Error('Invalid observation time');
    await pool.query(`UPDATE zero_play_health.observations SET
      status=CASE WHEN $2 <> 'unknown' AND (evidence_started_at IS NULL OR evidence_started_at < $3::timestamptz) THEN $2 WHEN status IS NULL THEN $2 ELSE status END,
      checked_at=CASE WHEN $2 <> 'unknown' AND (evidence_started_at IS NULL OR evidence_started_at < $3::timestamptz) THEN $4 WHEN status IS NULL THEN $4 ELSE checked_at END,
      evidence_started_at=CASE WHEN $2 <> 'unknown' AND (evidence_started_at IS NULL OR evidence_started_at < $3::timestamptz) THEN $3 ELSE evidence_started_at END,
      next_due=CASE WHEN started_at IS NULL OR started_at < $3::timestamptz THEN $4::timestamptz + CASE WHEN $2='unknown' AND NOT $6::boolean THEN interval '1 hour' ELSE interval '1 day' END ELSE next_due END,
      started_at=CASE WHEN started_at IS NULL OR started_at < $3::timestamptz THEN $3 ELSE started_at END,
      lease_id=NULL, lease_until=NULL WHERE ref=$1 AND lease_id=$5 AND lease_until > clock_timestamp()`, [ref,status,started,checked,leaseId,defer]);
  }
  async function prune() {
    // Only long-unseen references are eligible; active scans and clicks refresh
    // the heartbeat. Limit each pass and never remove an active worker lease.
    await pool.query(`DELETE FROM zero_play_health.observations WHERE ref IN (
      SELECT ref FROM zero_play_health.observations WHERE last_seen_at < clock_timestamp() - interval '30 days'
      AND (lease_until IS NULL OR lease_until < clock_timestamp()) ORDER BY last_seen_at LIMIT 100
      FOR UPDATE SKIP LOCKED)`);
  }
  async function cursor(lane) {
    const {rows} = await pool.query('SELECT position FROM zero_play_health.cursors WHERE lane=$1', [lane]);
    return rows[0]?.position ?? null;
  }
  async function setCursor(lane, position) {
    await pool.query(`INSERT INTO zero_play_health.cursors (lane,position) VALUES ($1,$2)
      ON CONFLICT (lane) DO UPDATE SET position=EXCLUDED.position`, [lane,position]);
  }
  return {getMany,recordObservation,enqueue,claim,finish,prune,cursor,setCursor};
}

export function configuredPlayHealthStore(env=process.env) {
  const connectionString=env.ZERO_PLAY_HEALTH_DATABASE_URL;
  if (!connectionString || env.ZERO_PLAY_HEALTH_ENABLED !== '1' || env.VERCEL_ENV === 'preview') return null;
  const url=new URL(connectionString);
  const local=!env.VERCEL && ['development','test'].includes(env.NODE_ENV) && url.hostname === '127.0.0.1';
  if (url.protocol !== 'postgresql:' || !url.hostname || !url.username || !url.pathname.slice(1) || url.search || url.hash) throw new Error('Invalid health database configuration');
  if (!pools.has(connectionString)) {
    const pool=new Pool({connectionString,ssl:local?false:{rejectUnauthorized:true},max:4,connectionTimeoutMillis:2500,
      idleTimeoutMillis:10_000,statement_timeout:2500,idle_in_transaction_session_timeout:5000});
    pool.on('error',()=>{});
    pools.set(connectionString,createPlayHealthStore(pool));
  }
  return pools.get(connectionString);
}

/** Advisory only. Returning null means no health read was attempted. */
export async function readPlayHealth(refs,{env,signal,getStore=configuredPlayHealthStore}={}) {
  if(!refs.length)return null;
  let store;
  try {store=getStore(env);}catch{return null;}
  if(!store)return null;
  const deadline=createHubRequestDeadline({budgetMs:350,signal});
  try {return await deadline.run(()=>store.getMany(refs));}
  catch {return new Map();}
  finally {deadline.dispose();}
}
