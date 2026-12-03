import {createJamRuntime,jamServiceConfig} from './jams-runtime.mjs';
import {localJamAuthorityRequested} from './jams-default-authority.mjs';
import {projectPlayRef} from './hub-play-reference.mjs';
import {parseProjectPlayRef} from './hub-play-selector.mjs';
import {readVerifiedProjectThumbnail} from './verified-project-publish-details.mjs';
import {bindHubProjectDestination,hubVisibilityDecision} from './hub-project-status.mjs';
import {createHubRequestDeadline} from './hub-request-deadline.mjs';

const missing=()=>new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});

// Every image rechecks the same current public entry and repository authority as
// Play, including after the slow bytes read. No mutable Pages image is consulted.
export async function jamThumbnailResponse(request,{env=process.env,service,fetchImpl=fetch,
  readThumbnail=readVerifiedProjectThumbnail,visibilityReader,destinationReader,now=Date.now}={}) {
  const query=new URL(request.url).searchParams,ref=query.get('ref'),parsed=parseProjectPlayRef(ref);
  if(env.ZERO_JAMS_ENABLED!=='1'||!parsed||parsed.lane!=='jam'||query.size!==1||
      service===undefined&&!localJamAuthorityRequested(env)&&!jamServiceConfig(env))return missing();
  const deadline=createHubRequestDeadline({budgetMs:8000,signal:request.signal});
  try {
    service??=await deadline.run(()=>createJamRuntime({env,fetchImpl,now}));
    const read=signal=>service.readPublicPlayEntry(parsed.id,parsed.participantId,{signal});
    const entry=await deadline.run(read);
    if(!entry?.thumbnail||projectPlayRef('jam',entry)!==ref)return missing();
    const target={kind:'game',repositoryId:entry.repository.id,ownerId:entry.repository.ownerId,
      repositoryUrl:`https://github.com/${entry.repository.fullName}`};
    const visibility=await deadline.run(signal=>hubVisibilityDecision({env,visibilityReader,signal}));
    const bind=()=>deadline.run(signal=>bindHubProjectDestination(target,visibility,
      {env,visibilityReader,destinationReader,decisionNow:now,signal,check:deadline.check}));
    if(!await bind())return missing();
    const bytes=await deadline.run(signal=>readThumbnail(entry.thumbnail,{fetchImpl,signal}));
    if(!bytes)return missing();
    const final=await deadline.run(read);
    if(!final||projectPlayRef('jam',final)!==ref||!await bind())return missing();
    deadline.check();
    return new Response(bytes,{headers:{'Content-Type':'image/png','Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});
  }catch{return missing();}finally{deadline.dispose();}
}
