// Server-only, disposable indexes. Bump the version whenever validation,
// visibility rules, pilot limits or directory fields change.
import {createHmac,timingSafeEqual} from 'node:crypto';
import {LIMITS,validateState,validateSettlements} from './schema.mjs';
import {visibilityRule} from './project-visibility.mjs';
import {directoryInputs} from './service.mjs';

const version='zero-jams/read-models/v1';
const fingerprint=/^[0-9a-f]{64}$/;
export const modelSelect=`WITH source AS MATERIALIZED (SELECT epoch,generation,read_models,
  pg_catalog.encode(pg_catalog.sha256(pg_catalog.jsonb_send(document)), 'hex') AS fingerprint
  FROM zerojams_production_private.registry WHERE singleton OPERATOR(pg_catalog.=) 1)
  SELECT epoch,generation,fingerprint,
    CASE WHEN fingerprint OPERATOR(pg_catalog.=) $2::pg_catalog.text THEN NULL
      ELSE pg_catalog.jsonb_extract_path(read_models,$1::pg_catalog.text) END AS model FROM source`;
export const modelUpdate=`UPDATE zerojams_production_private.registry SET read_models=$1::pg_catalog.jsonb
  WHERE singleton OPERATOR(pg_catalog.=) 1 AND epoch OPERATOR(pg_catalog.=) $2
  AND generation OPERATOR(pg_catalog.=) $3
  AND pg_catalog.encode(pg_catalog.sha256(pg_catalog.jsonb_send(document)), 'hex') OPERATOR(pg_catalog.=) $4`;

// Domain-separated from the login. Rotation simply invalidates old indexes.
// The signed payload is text so JSONB key ordering cannot change its bytes.
export function createReadModels(secret,participants){
  const key=createHmac('sha256',secret).update(version).digest();
  function tag(kind,row,body){
    return createHmac('sha256',key).update(JSON.stringify([kind,row.epoch,String(row.generation),row.fingerprint,body])).digest();
  }
  function build(row){
    if(!fingerprint.test(row.fingerprint))throw Error('Invalid registry fingerprint');
    const states=Object.keys(row.document.events).sort().map(id=>row.document.events[id]);
    const visibility=states.map(visibilityRule);
    const data={visibility};
    // The hosted directory has stricter pilot limits than the Hub reader.
    // Omit it if full discovery would have rejected the state.
    const limits={...LIMITS,participants};
    try{
      validateSettlements(row.document.settlements,limits);
      for(const state of states)validateState(state,state.id,limits);
      const unboundUntil=Math.max(0,...visibility.filter(rule=>rule.unbound).map(rule=>rule.reveal));
      const directory={...directoryInputs(states),unboundUntil};
      data['directory'+participants]=directory;
      data['public'+participants]={events:directory.events,unboundUntil};
    }catch{/* Keep full validation on the fallback path. */}
    return Object.fromEntries(Object.entries(data).map(([kind,value])=>{
      const body=JSON.stringify(value);
      return [kind,{body,tag:tag(kind,row,body).toString('hex')}];
    }));
  }
  function read(kind,row){
    const {body,tag:mac}=row.model??{};
    if(typeof body!=='string'||typeof mac!=='string'||!fingerprint.test(mac)||
      !timingSafeEqual(tag(kind,row,body),Buffer.from(mac,'hex')))return null;
    return JSON.parse(body);
  }
  return {build,read};
}
