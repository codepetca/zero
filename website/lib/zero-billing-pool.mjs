import {Pool} from 'pg';
const pools=new Map();
// Billing holds locks while contacting Stripe. Keep it isolated from the small,
// latency-sensitive entitlement pool used by listing and jam requests.
export function configuredBillingPool(env=process.env) {
  const value=env.ZERO_ENTITLEMENTS_DATABASE_URL;
  let url; try {url=new URL(value);} catch {throw new Error('Billing unavailable');}
  const local=!env.VERCEL && ['development','test'].includes(env.NODE_ENV) && url.hostname==='127.0.0.1';
  if (url.protocol!=='postgresql:' || !url.hostname || !url.username || !url.password || !url.pathname.slice(1) || url.search || url.hash) throw new Error('Billing unavailable');
  if (!pools.has(value)) {
    const pool=new Pool({connectionString:value,ssl:local?false:{rejectUnauthorized:true},max:2,connectionTimeoutMillis:1000,idleTimeoutMillis:10000,query_timeout:5000,statement_timeout:4000,idle_in_transaction_session_timeout:30000});
    pool.on('error',()=>{});
    pools.set(value,pool);
  }
  return pools.get(value);
}
