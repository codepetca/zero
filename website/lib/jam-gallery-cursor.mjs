import {seal,unseal} from './hub-github-auth.mjs';
import {ID,SHA,LIMITS} from '../../jams/schema.mjs';

const purpose=cards=>cards?'jam-gallery-cards-page':'jam-gallery-page';
const lifetime=30*60*1000;
const validKey=config=>Buffer.isBuffer(config?.key)&&config.key.length===32;
const validEvent=id=>typeof id==='string'&&ID.test(id);
const validOffset=(offset,size)=>Number.isSafeInteger(offset)&&offset>0&&offset<=LIMITS.participants&&offset%size===0;
const validClock=now=>Number.isSafeInteger(now)&&now>=0;

// The cursor is routing data, never authority: service and HTTP must each
// recheck fresh registry/visibility authority before disclosing any page.
// Encryption keeps the pinned Git revision out of public response bodies.
export function createJamGalleryCursor({id,offset,revision,validUntil,now},config,{cards=false,pageSize=8}={}) {
  if(pageSize!==8&&!(cards&&pageSize===30))return null;
  if(!validKey(config)||!validEvent(id)||!validOffset(offset,pageSize)||typeof revision!=='string'||!SHA.test(revision)||!validClock(now)||
      !(validUntil===null||validClock(validUntil)&&validUntil>now))return null;
  return seal({v:cards?2:1,id,offset,revision,validUntil,issuedAt:now,...(cards?{pageSize}:{})},purpose(cards),config);
}

export function readJamGalleryCursor(value,id,now,config,{cards=false}={}) {
  if(!validKey(config)||!validEvent(id)||!validClock(now))return null;
  const payload=unseal(value,purpose(cards),config);
  const pageSize=cards?payload?.pageSize:8;
  if(pageSize!==8&&pageSize!==30)return null;
  if(!payload||typeof payload!=='object'||Array.isArray(payload)||
      Object.keys(payload).sort().join(',')!==(cards?'id,issuedAt,offset,pageSize,revision,v,validUntil':'id,issuedAt,offset,revision,v,validUntil')||
      payload.v!==(cards?2:1)||payload.id!==id||!validOffset(payload.offset,pageSize)||
      typeof payload.revision!=='string'||!SHA.test(payload.revision)||
      !validClock(payload.issuedAt)||payload.issuedAt>now||now-payload.issuedAt>lifetime||
      !(payload.validUntil===null||validClock(payload.validUntil)&&payload.validUntil>now))return null;
  return {offset:payload.offset,revision:payload.revision,validUntil:payload.validUntil,notBefore:payload.issuedAt};
}
