import {createHash, randomUUID, timingSafeEqual} from 'node:crypto';
import {configuredPlayHealthStore} from './play-health-store.mjs';
import {configuredListingsStore, jamProjectListingsEnabled, listingsEnabled} from './hub-listings-store.mjs';
import {reconcileJamProjectListings} from './jam-project-listings.mjs';
import {createJamRuntime} from './jams-runtime.mjs';
import {projectPlayRef} from './hub-play-reference.mjs';
import {canonicalPagesUrl} from './hub-project-status.mjs';
import {createPlayObservationReader, hubPlayResponse} from './hub-play.mjs';
import {createHubRequestDeadline} from './hub-request-deadline.mjs';

// Scan only server-owned sources. Cursors bound the work and wrap to include
// newly published entries; the lease queue prevents concurrent duplicate probes.
async function recheckHealth({env,signal,store,listingsFactory,jamFactory,play,observationFactory,now}) {
  if (!store) return {status:'disabled'};
  const deadline=createHubRequestDeadline({budgetMs:20_000,signal});
  let attempted=0;
  try {
    if (listingsEnabled(env)) {
      const listings=listingsFactory(env), cursor=await deadline.run(()=>store.cursor('listing'));
      if (listings) {
        const items=await deadline.run(()=>listings.listHealthCandidates(cursor,100));
        await deadline.run(()=>store.enqueue(items.map(item=>projectPlayRef('listing',item)).filter(Boolean)));
        await deadline.run(()=>store.setCursor('listing',items.length===100 ? items.at(-1).order : null));
      }
    }
    if (env.ZERO_JAMS_ENABLED === '1') {
      const service=await deadline.run(()=>jamFactory({env}));
      if (service) {
        const items=await deadline.run(signal=>service.listPublicPlayEntries({signal}));
        const refs=items.filter(item=>canonicalPagesUrl('https://github.com/'+item.repository.fullName)===item.demoUrl)
          .map(item=>projectPlayRef('jam',item)).filter(Boolean).sort();
        const cursor=await deadline.run(()=>store.cursor('jam'));
        const page=refs.filter(ref=>!cursor || ref>cursor).slice(0,100);
        await deadline.run(()=>store.enqueue(page));
        await deadline.run(()=>store.setCursor('jam',page.length===100?page.at(-1):null));
      }
    }
    await deadline.run(()=>store.prune());
    const leaseId=randomUUID(), refs=await deadline.run(()=>store.claim(5,leaseId));
    const freshObservation=observationFactory({cacheMs:0});
    for (const ref of refs) {
      deadline.check();
      let startedAt=new Date(now()).toISOString();
      const observationReader=async (...args)=>{
        const observation=await freshObservation(...args);
        startedAt=new Date(observation.startedAt).toISOString();
        return observation;
      };
      let response;
      try {
        const url='https://zero.invalid/api/hub/projects/play?ref='+encodeURIComponent(ref);
        response=await deadline.run(signal=>play(new Request(url,{headers:{'X-ZeroHub-Background':'1'},signal}),{env,observationReader,healthStore:null}));
        attempted++;
        if (response.status===404) {await deadline.run(()=>store.finish(ref,leaseId,{status:'unknown',startedAt,checkedAt:new Date(now()).toISOString()},{defer:true}));continue;}
        const body=response.ok ? await deadline.run(()=>response.json()) : null;
        const status=['reachable','unreachable'].includes(body?.siteStatus) ? body.siteStatus : 'unknown';
        await deadline.run(()=>store.finish(ref,leaseId,{status,startedAt,checkedAt:new Date(now()).toISOString()}));
      } catch { // Lease expires if the total deadline prevents completion.
        if (deadline.signal.aborted) throw new Error('Deadline');
        await deadline.run(()=>store.finish(ref,leaseId,{status:'unknown',startedAt,checkedAt:new Date(now()).toISOString()}));
      }
    }
    return {status:'ok',attempted};
  } catch {return {status:'unavailable',attempted};}
  finally {deadline.dispose();}
}

export async function recheckPlayHealth({env=process.env, signal, store, healthStoreFactory=configuredPlayHealthStore,
  listingsFactory=configuredListingsStore, jamFactory=createJamRuntime, play=hubPlayResponse,
  observationFactory=createPlayObservationReader, reconcileJam=reconcileJamProjectListings, now=Date.now}={}) {
  const health = Promise.resolve().then(()=>recheckHealth({env,signal,
    store:store===undefined ? healthStoreFactory(env) : store,listingsFactory,jamFactory,play,observationFactory,now}))
    .catch(()=>({status:'unavailable',attempted:0}));
  if (!jamProjectListingsEnabled(env)) return health;
  const [healthResult,jamResult] = await Promise.all([health,reconcileJam({env,signal,listingsFactory,jamFactory})]);
  return {status:healthResult.status !== 'unavailable' && jamResult.status === 'ok' ? 'ok' : 'unavailable',
    attempted:healthResult.attempted ?? 0};
}

const json=(body,status)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function recheckPlayHealthResponse(request,{env=process.env,recheck=recheckPlayHealth}={}) {
  const secret=env.ZERO_PLAY_HEALTH_RECHECK_SECRET;
  if ((env.ZERO_PLAY_HEALTH_ENABLED !== '1' && !jamProjectListingsEnabled(env)) || !/^[A-Za-z0-9_-]{32,256}$/.test(secret||'')) return json({status:'disabled'},503);
  const auth=request.headers.get('authorization')||'', token=auth.startsWith('Bearer ')&&auth.length<=263?auth.slice(7):'';
  const digest=value=>createHash('sha256').update(value).digest();
  if (!timingSafeEqual(digest(secret),digest(token))) return json({status:'unauthorized'},401);
  if (request.method!=='POST' || new URL(request.url).search) return json({status:'invalid'},400);
  const bodyDeadline=createHubRequestDeadline({budgetMs:1000,signal:request.signal});
  try {
    if (request.body !== null) {
      const reader=request.body.getReader();
      const cancel=()=>{reader.cancel().catch(()=>{});};
      bodyDeadline.signal.addEventListener('abort',cancel,{once:true});
      try {
        while (true) {
          const {done,value}=await bodyDeadline.run(()=>reader.read());
          if (done) break;
          if (!(value instanceof Uint8Array) || value.byteLength) return json({status:'invalid'},400);
        }
      } finally {bodyDeadline.signal.removeEventListener('abort',cancel);cancel();reader.releaseLock();}
    }
  } catch {return json({status:'invalid'},400);}
  finally {bodyDeadline.dispose();}
  try {
    const result=await recheck({env,signal:request.signal});
    return json({status:result.status==='ok'?'ok':'unavailable',attempted:Number.isSafeInteger(result.attempted)?result.attempted:0},result.status==='ok'?200:503);
  } catch {return json({status:'unavailable'},503);}
}
