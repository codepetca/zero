'use client';
import Link from 'next/link';
import {gameJamAppLink} from '../lib/game-jam-app-link.mjs';
import {defaultHostedJamDraft,prepareHostedJamDraft,hostedJamDraftStyle,browserJamTimezone,formatJamDateTime,jamScheduleLocalValues,prepareJamScheduleEdit,JAM_DRAFT_LIMITS} from '../lib/jam-draft.mjs';
import {jamStyleClass,JAM_THEMES,JAM_BACKDROPS} from '../lib/jam-style.mjs';
import {jamVisibilityStatus} from '../lib/jam-visibility-status.mjs';
import {createContext,useCallback,useContext,useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import styles from '@/app/hub/hub.module.css';
import {HubAccount,useHubGitHub} from './HubGitHub';
import {Icon} from './Icon';

type Source = {repositoryUrl:string;commit:string};
type Repository = {id:string;ownerId:string;fullName:string;commit?:string};
type Manifest = {type:'game'|'app';title:string;summary:string;theme:string;rules:string;eligibility:string;websiteUrl?:string;timezone:string;schedule:Record<string,string>;style?:{theme:string;backdrop:string}};
type Entry = {participantId:string;login:string;title:string;description:string;demoUrl?:string;instructions?:string;repository:Repository;submittedAt:string;status?:string;winner?:boolean;moderatedBy?:string;reason?:string};
type Event = Manifest & {creator?:{id:string;login:string};id:string;revision:string|null;approvalHistory?:{revision:string;approvedAt:string;manifest:Manifest}[];approvalMode?:string;reviewStatus:string;moderation:{status:string;reason?:string};registrationOpen:boolean;submissionsOpen:boolean;participantCount:number;participantLimit:number;galleryIncomplete?:boolean;participants:{id:string;login:string}[];entries:Entry[];updatedAt:string};
type Detail = {configured:boolean;event:Event;registration:{status:string;revision?:string;repository?:Repository}|null;entry:Entry|null;moderationEntries?:Entry[];canMaintain:boolean;canEditSchedule?:boolean;checkedAt?:string;canHostRemoveEntry?:boolean;canPickWinner?:boolean;proposal?:{revision:string;manifest:Manifest;repository?:Repository;hosting?:string;organizerId?:string;organizerLogin?:string;status:string;reason?:string}};
type Mutation = Record<string,unknown>;
type HostedJam = {id:string;type:string;title:string;revision:string|null;reviewStatus:string;moderation:{status:string;reason?:string};schedule:Record<string,string>;timezone:string;listed:boolean;registrationOpen:boolean;submissionsOpen:boolean;participantCount:number};
type Directory = {configured:boolean;events:Event[];hosted?:HostedJam[];hostingAccess?:{accountId:string;canCreate:boolean|null};canMaintain?:boolean;proposals?:{id:string;title:string;type:string;revision:string;status:string;organizerLogin:string;submittedAt:string}[]};
// No online checkout exists yet; the rules page explains how to get Zero Pro.
const ZERO_PRO_HREF='/hub/jams/rules#creating-a-jam';
const kindLabel = (type:string) => type === 'app' ? 'App Jam' : 'Game Jam';
const reviewLabel = (status:string) => ({submitted:'Awaiting review',approved:'Approved','changes-requested':'Changes requested',rejected:'Rejected'}[status] || status);
function message(error:unknown) { return error instanceof Error ? error.message : 'The request failed. Your form is kept; try again.'; }
async function jsonResponse(response:Response) {
  let body;try {body=await response.json();}catch {throw new Error('ZeroJams returned an unreadable response. Try again.');}
  if(!response.ok || body.configured===false) throw new Error(typeof body.error==='string' ? body.error : 'ZeroJams is unavailable. Keep your work and try again later.');
  return body;
}
function useResource<T>(path:string|null,discardOnError=false) {
  const {user}=useHubGitHub(),identity=`${path}:${user?.id||'public'}`;
  const [resource,setResource]=useState<{identity:string;value:T}|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
  const generation=useRef(0);
  const refresh=useCallback(async()=>{
    if(path===null){setResource(null);setError('');setLoading(true);return;}
    const current=++generation.current;setLoading(true);setError('');if(discardOnError)setResource(null);
    try { const body=await jsonResponse(await fetch(path,{credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(22000)}));if(current===generation.current)setResource({identity,value:body}); }
    catch(e){if(current===generation.current){if(discardOnError)setResource(null);setError(message(e));}}
    finally {if(current===generation.current)setLoading(false);}
  },[path,identity,discardOnError]);
  useEffect(()=>{void refresh();return()=>{generation.current++;};},[refresh]);
  return {data:resource?.identity===identity?resource.value:null,error,loading,refresh};
}
const JamDirectoryContext=createContext({
  data:null as Directory|null,error:'',loading:true,refresh:async()=>{},canCreate:false,hostingUnavailable:false
});
export function JamDirectoryProvider({children,enabled=true}:{children:ReactNode;enabled?:boolean}) {
  const {user}=useHubGitHub();
  const directory=useResource<Directory>(enabled?'/api/jams?view=summaries':null);
  const access=directory.data?.hostingAccess;
  const decision=!directory.error&&user&&access?.accountId===user.id?access.canCreate:undefined;
  return <JamDirectoryContext.Provider value={{...directory,canCreate:decision===true,hostingUnavailable:decision===null}}>
    {children}
  </JamDirectoryContext.Provider>;
}
export function useJamDirectory(){return useContext(JamDirectoryContext);}
function useDraft<T extends object>(name:string,initial:T,initializeFresh?:()=>T):[T,(value:T,touched?:readonly string[])=>void] {
  const [value,setValue]=useState(initial),[restoredName,setRestoredName]=useState<string|null>(null);
  const loadedName=useRef<string|null>(null),earlyEdits=useRef<{name:string;fields:Record<string,unknown>}|null>(null);
  useEffect(()=>{
    if(loadedName.current===name)return;
    let savedDraft:T|undefined;
    try {const saved=sessionStorage.getItem(`zero-jam-draft:${name}`);if(saved){const parsed=JSON.parse(saved);if(parsed&&typeof parsed==='object'&&Object.entries(initial).every(([key,item])=>typeof parsed[key]===typeof item))savedDraft=parsed;}}catch{/* Storage is optional. */}
    const base=savedDraft??(initializeFresh?initializeFresh():initial);
    const fields=earlyEdits.current?.name===name?earlyEdits.current.fields:{};
    setValue({...base,...fields});earlyEdits.current=null;loadedName.current=name;
    setRestoredName(name);
  },[name]);
  // Do not persist server defaults or another draft's state before restoration.
  useEffect(()=>{if(restoredName===name)try{sessionStorage.setItem(`zero-jam-draft:${name}`,JSON.stringify(value));}catch{/* In-memory editing remains available. */}},[name,value,restoredName]);
  const visible=restoredName===name||earlyEdits.current?.name===name?value:initial;
  const change=(next:T,touched?:readonly string[])=>{
    if(loadedName.current!==name){
      const edited=next as Record<string,unknown>,shown=visible as Record<string,unknown>;
      const keys=touched??Object.keys(edited).filter(key=>edited[key]!==shown[key]);
      const fields=earlyEdits.current?.name===name?{...earlyEdits.current.fields}:{};
      for(const key of keys)if(Object.hasOwn(edited,key))fields[key]=edited[key];
      earlyEdits.current={name,fields};
    }
    setValue(next);
  };
  return [visible,change];
}
function useTopLevel() {
  const [top,setTop]=useState(false);
  useEffect(()=>{setTop(window.self===window.top);},[]);
  return top;
}
function useMutation(path:string) {
  const {user}=useHubGitHub(); const [busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
  const operationKeys=useRef(new Map<string,string>()),inFlight=useRef(false);
  async function send(payload:Mutation,{requireStoredOperation=false,onPrepared}:{requireStoredOperation?:boolean;onPrepared?:()=>boolean}={}) {
    if(inFlight.current)return null;
    if(window.self!==window.top){setError('Open this page directly on Zero to confirm this action.');return null;}
    if(!user){setError('Sign in to Zero, then retry. Your form is kept.');return null;}
    // Keep the same operation key after errors/timeouts, including unknown outcomes.
    const signature=JSON.stringify([user.id,path,payload]);let operationId=operationKeys.current.get(signature);
    const storageKey=`zero-jam-operation:${signature}`;
    let stored;try{stored=sessionStorage.getItem(storageKey);}catch{/* Storage is optional for ordinary actions. */}
    if(requireStoredOperation){
      if(stored&&/^[0-9a-f-]{36}$/.test(stored))operationId=stored;
      else if(!operationId){setError('The original cancellation request is unavailable. Reload the jam to check its status.');return null;}
    }else if(!operationId&&stored&&/^[0-9a-f-]{36}$/.test(stored))operationId=stored;
    if(!operationId){operationId=crypto.randomUUID();}
    operationKeys.current.set(signature,operationId);
    let persisted=false;try{sessionStorage.setItem(storageKey,operationId);persisted=sessionStorage.getItem(storageKey)===operationId;}catch{/* Storage is optional for ordinary actions. */}
    if(onPrepared){
      let ready=false;try{ready=persisted&&onPrepared();}catch{/* A cancellation must remain recoverable after reload. */}
      if(!ready){setError('Zero could not save this cancellation request for recovery. Check browser storage and retry.');return null;}
    }
    inFlight.current=true;setBusy(true);setError('');setSuccess('');
    try {
      const body=await jsonResponse(await fetch(path,{method:'POST',credentials:'same-origin',redirect:'error',headers:{'Content-Type':'application/json','x-hub-csrf':user.csrfToken},body:JSON.stringify({...payload,operationId}),signal:AbortSignal.timeout(20000)}));
      if(body.configured!==true||body.operationId!==operationId)throw new Error('Zero did not confirm this operation. Keep this form and retry.');
      operationKeys.current.delete(signature);try{sessionStorage.removeItem(storageKey);}catch{/* No credential data is stored. */}setSuccess('Confirmed by Zero.');return body;
    }catch(e){setError(message(e));return null;}finally{inFlight.current=false;setBusy(false);}
  }
  return {send,busy,error,success};
}
function Feedback({error,success}:{error?:string;success?:string}) {return <>{error&&<p role="alert" className="jam-error">{error}</p>}{success&&<p role="status">{success}</p>}</>;}
function SourceFields({source,setSource,disabled=false,fixedRepository}:{source:Source;setSource:(source:Source)=>void;disabled?:boolean;fixedRepository?:string}) {
  return <><label>Public GitHub repository<input name="repositoryUrl" type="url" required maxLength={500} placeholder="https://github.com/your-name/your-jam" value={fixedRepository||source.repositoryUrl} readOnly={Boolean(fixedRepository)} onChange={e=>setSource({...source,repositoryUrl:e.target.value})} disabled={disabled}/></label><label>Full commit SHA<input name="commit" required pattern="[0-9a-fA-F]{40}" minLength={40} maxLength={40} spellCheck={false} autoCapitalize="none" value={source.commit} onChange={e=>setSource({...source,commit:e.target.value})} disabled={disabled}/><small>The exact 40-character commit in your own public repository.</small></label></>;
}
function Retry({error,loading,refresh}:{error:string;loading:boolean;refresh:()=>Promise<void>}) {
  return <>{loading&&<p role="status">Checking ZeroJams…</p>}{error&&<div className="jam-notice"><p role="alert">{error}</p><button type="button" onClick={()=>void refresh()} disabled={loading}>Retry loading</button><p className="jam-muted">Keep your project links and form details while you retry.</p></div>}</>;
}
function participantRemovalNotice(entry?:Entry|null) {
  return entry?.status==='withdrawn'&&entry.moderatedBy&&
    <div className="jam-notice" role="status"><p>Your submission was removed from the jam gallery.</p><p className="jam-prose">{entry.reason}</p></div>;
}
function DirectPage({path}:{path:string}) {return <p className="jam-notice">Participation and review need a direct Zero page. <a href={path} target="_blank" rel="noopener noreferrer">Open this page on Zero</a>. If a new tab is blocked, copy or open this link directly.</p>;}
function JoinGameJamInZero({id,registrationOpen=true}:{id:string;registrationOpen?:boolean}) {
  const appLink=gameJamAppLink(id);
  return <section className="jam-notice jam-review jam-app-handoff" aria-labelledby="join-game-jam-heading">
    <h2 id="join-game-jam-heading">{registrationOpen?'Join in the Zero app':'Manage your projects in Zero'}</h2>
    <div className="jam-actions jam-join-actions">
      {appLink&&<a className="jam-button jam-primary" href={appLink}>Open in Zero</a>}
    </div>
    <p>In Zero, choose this jam under <strong>Open Game Jams</strong> on the <strong>Start Page</strong>. In earlier versions, sign in and choose <strong>Project → Join a Game Jam</strong>.</p>
  </section>;
}
function JamHelpLink() {return <p className="jam-muted"><Link href="/hub/jams/rules">How ZeroJams works</Link></p>;}
const jamScheduleLabels = {
  registrationOpensAt:'Registration opens',
  registrationClosesAt:'Registration closes',
  startsAt:'Jam starts',
  submissionsOpenAt:'Submissions open',
  submissionsCloseAt:'Submissions close',
  galleryRevealAt:'Gallery opens',
} as const;
function EventFacts({event,intro=true}:{event:Manifest;intro?:boolean}) {
  const labels=jamScheduleLabels;
  return <>{intro?<><p className="jam-muted">{kindLabel(event.type)} · {event.timezone}</p><p className="lead">{event.summary}</p></>:<p className="jam-muted">Schedule times use {event.timezone}.</p>}<dl className="jam-facts">{Object.entries(labels).filter(([key])=>event.schedule[key]).map(([key,label])=><div key={key}><dt>{label}</dt><dd><time dateTime={event.schedule[key]}>{formatJamDateTime(event.schedule[key],event.timezone)}</time></dd></div>)}</dl><h2>Theme</h2><p className="jam-prose">{event.theme}</p><h2>Rules</h2><p>{event.type==='game'?'Use your own public project and choose Publish to Jam in Zero before the deadline.':event.schedule.galleryRevealAt?'Use your own public GitHub repository. Sign in on Zero and link it when you join. Before submissions close, submit its published GitHub Pages URL or a custom domain configured for that repository. No commit is required.':'Use GitHub for your project. Your repository must be public. Sign in on Zero to join and submit your repository URL and exact commit.'}</p><p className="jam-prose">{event.rules}</p><h2>Who can take part</h2><p className="jam-prose">{event.eligibility}</p></>;
}
function EventStatus({event,now=Number.NEGATIVE_INFINITY,showRevision=true}:{event:Event;now?:number;showRevision?:boolean}) {
  const status=event.moderation?.status || 'active';
  const registrationOpen=event.registrationOpen&&!(Date.parse(event.schedule.registrationClosesAt)<=now);
  const submissionsOpen=event.submissionsOpen&&!(Date.parse(event.schedule.submissionsCloseAt)<=now);
  return <div className="jam-notice"><p className="jam-status">{!event.revision?'Not approved':status==='suspended'?'Suspended':status==='cancelled'?'Cancelled':'Approved'} · {registrationOpen?'Registration open':'Registration closed'} · {submissionsOpen?'Submissions open':'Submissions closed'}</p>{event.moderation?.reason&&<p>{event.moderation.reason}</p>}{showRevision&&event.revision&&<p className="jam-source">Accepted revision: <code>{event.revision}</code></p>}</div>;
}
// Active approved jams show their timing in the hero; other states keep the
// full status notice with any public moderation reason.
const listedActive=(event:Event)=>Boolean(event.revision)&&(event.moderation?.status||'active')==='active';
function isOpen(open:boolean,closesAt:string,now:number|null) {
  return open&&(now===null||!(Date.parse(closesAt)<=now));
}
function canOpenGameJam(event:Event,joined:boolean,now:number|null) {
  return event.type==='game'&&listedActive(event)&&(isOpen(event.registrationOpen,event.schedule.registrationClosesAt,now)||
    isOpen(event.submissionsOpen,event.schedule.submissionsCloseAt,now)||joined&&(now===null||Date.parse(event.schedule.submissionsCloseAt)>now));
}
function JamHero({id,event,joined,now}:{id:string;event:Event;joined:boolean;now:number|null}) {
  const appLink=canOpenGameJam(event,joined,now)?gameJamAppLink(id):null;
  return <header className={`jam-hero jam-art ${jamStyleClass(event)}`}>
    <p className="jam-chip">{kindLabel(event.type)}</p>
    <h1>{event.title}</h1>
    <p className="jam-hero-summary">{event.summary}</p>
    <ul className="jam-hero-chips" aria-label="Jam summary">{!event.revision?<li className="jam-chip">Not published</li>:event.moderation?.status==='suspended'?<li className="jam-chip">Suspended</li>:event.moderation?.status==='cancelled'?<li className="jam-chip">Cancelled</li>:null}<li className="jam-chip">{event.participantCount} {event.participantCount===1?'participant':'participants'}</li><li className="jam-chip">{isOpen(event.registrationOpen,event.schedule.registrationClosesAt,now)?'Registration open':'Registration closed'}</li><li className="jam-chip">{isOpen(event.submissionsOpen,event.schedule.submissionsCloseAt,now)?'Submissions open':'Submissions closed'}</li>{listedActive(event)&&<JamScheduleStatus event={event} now={now} compact/>}</ul>
    <div className="jam-actions">
      {appLink&&<a className="jam-button jam-primary" href={appLink}>Open in Zero</a>}
      {event.type==='app'&&event.revision&&<Link className="jam-button jam-primary" href={`/hub/jams/${id}/participate`}>Review and take part</Link>}
      {event.websiteUrl&&<a className="jam-button" href={event.websiteUrl} target="_blank" rel="noopener noreferrer">Creator’s jam page</a>}
    </div>
    {appLink&&<p>Or in Zero, choose this jam under <strong>Open Game Jams</strong> on the <strong>Start Page</strong>.</p>}
  </header>;
}
function JamVisibility({event}:{event:Pick<Event,'revision'|'reviewStatus'|'moderation'|'schedule'|'timezone'>}) {
  const visibility=jamVisibilityStatus(event);
  return <div className="jam-notice jam-visibility"><p className="jam-status">{visibility.headline}</p>{visibility.details.map(detail=><p key={detail}>{detail}</p>)}</div>;
}
function jamTimeRemaining(schedule:Manifest['schedule'],now:number) {
  const closes=Date.parse(schedule.submissionsCloseAt),reveal=Date.parse(schedule.galleryRevealAt);
  const target=closes>now?closes:reveal;
  if(!(target>now))return null;
  const minutes=Math.ceil((target-now)/60_000);
  const days=Math.floor(minutes/1440),hours=Math.floor(minutes%1440/60);
  const duration=days?`${days}d ${hours}h`:hours?`${hours}h ${minutes%60}m`:`${minutes}m`;
  return `${target===closes?'Submissions due':'Gallery opens'} in ${duration}`;
}
function useJamClock(schedule?:Manifest['schedule'],onBoundary?:()=>void) {
  const [now,setNow]=useState<number|null>(null);
  const callback=useRef(onBoundary);
  callback.current=onBoundary;
  const {registrationOpensAt,registrationClosesAt,submissionsOpenAt,submissionsCloseAt,galleryRevealAt}=schedule??{};
  useEffect(()=>{
    let timer:number|undefined,previous=Date.now();
    const boundaries=[registrationOpensAt,registrationClosesAt,submissionsOpenAt,submissionsCloseAt,galleryRevealAt]
      .map(value=>Date.parse(value||'')).filter(Number.isFinite);
    const tick=()=>{
      const time=Date.now();
      setNow(time);
      if(boundaries.some(value=>previous<value&&value<=time))callback.current?.();
      previous=Math.max(previous,time);
      const future=boundaries.filter(value=>value>previous);
      if(future.length)timer=window.setTimeout(tick,Math.min(30_000,...future.map(value=>value-time)));
    };
    tick();
    return ()=>{if(timer!==undefined)window.clearTimeout(timer);};
  },[registrationOpensAt,registrationClosesAt,submissionsOpenAt,submissionsCloseAt,galleryRevealAt]);
  return now;
}
function JamScheduleStatus({event,now,compact=false}:{event:Event;now:number|null;compact?:boolean}) {
  const remaining=event.moderation.status==='active'&&now!==null?jamTimeRemaining(event.schedule,now):null;
  if(compact)return remaining?<li className="jam-chip">{remaining}</li>:null;
  return <><EventStatus event={event} now={now??undefined}/>{remaining&&<p className="jam-status">{remaining}</p>}</>;
}
function OwnGameJamReceipt({entry,timezone}:{entry:Entry;timezone:string}) {
  return <section className="jam-notice" aria-label="Your submission"><h2>Your submission</h2><p>Only you can see this receipt.</p><p><strong>{entry.title}</strong></p><p>Project: {entry.repository.fullName}</p><p>Submitted: <time dateTime={entry.submittedAt}>{formatJamDateTime(entry.submittedAt,timezone)}</time> ({timezone})</p></section>;
}
function ApprovedVersions({event}:{event:Event}) {
  const versions=event.approvalHistory||[];
  if(!versions.length)return null;
  return <details className="jam-review"><summary>Approved versions</summary><p>Compare the accepted rules and dates for this jam. Pending proposals are excluded.</p>{versions.map(version=><details key={version.revision}><summary>{version.revision===event.revision?'Current approved version':'Earlier approved version'} · <time dateTime={version.approvedAt}>{formatJamDateTime(version.approvedAt,'UTC')} UTC</time></summary><h2>{version.manifest.title}</h2><EventFacts event={version.manifest}/><p className="jam-source">Version: <code>{version.revision}</code></p></details>)}</details>;
}
export function JamDiscovery() {
  const {user}=useHubGitHub();
  const {data,error,loading,refresh,hostingUnavailable}=useJamDirectory();
  const [type,setType]=useState('all'),[search,setSearch]=useState('');
  const terms=search.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const events=(data?.events||[]).filter(event=>{
    if(type!=='all'&&event.type!==type)return false;
    const searchable=[event.title,event.summary,event.theme,event.creator?.login,kindLabel(event.type)].join(' ').toLowerCase();
    return terms.every(term=>searchable.includes(term));
  });
  return <section className={styles.catalog} aria-labelledby="jams-heading">
      <h1 id="jams-heading">ZeroJams</h1>
      <p className="jam-lede">Join for free. Host with <Link href={ZERO_PRO_HREF}>Zero Pro</Link>.</p>
      {hostingUnavailable&&<HostingUnavailable/>}
      <div className="jam-filter">
      <div className={styles.search}><Icon name="search"/><input type="search" aria-label="Search jams" placeholder="Search jams" maxLength={200} value={search} onChange={event=>setSearch(event.target.value)}/></div>
        <select aria-label="Jam type" value={type} onChange={e=>setType(e.target.value)}><option value="all">All jams</option><option value="game">Game Jams</option><option value="app">App Jams</option></select>
      </div>
      {user&&Boolean(data?.hosted?.length)&&<section aria-labelledby="hosted-jams-heading">
        <h2 id="hosted-jams-heading">Your jams</h2>
        <p className="jam-muted">Only you see this list. It includes jams that are not listed on ZeroHub.</p>
        <ul className="jam-hosted">{data!.hosted!.map(jam=>{const visibility=jamVisibilityStatus(jam);return <li key={jam.id}><Link href={`/hub/jams/${jam.id}`}>{jam.title}</Link> · {kindLabel(jam.type)} · {jam.participantCount} participants<p className="jam-status">{visibility.headline}</p><p className="jam-muted">{visibility.details.join(' ')}</p></li>;})}</ul>
      </section>}
      {data?.canMaintain&&Boolean(data.proposals?.length)&&<section>
        <h2>Review proposals</h2>
        <ul>{data.proposals!.map(proposal=><li key={proposal.id}><Link href={`/hub/jams/${proposal.id}`}>{proposal.title}</Link> · {kindLabel(proposal.type)} · @{proposal.organizerLogin} · {reviewLabel(proposal.status)}</li>)}</ul>
      </section>}
      <Retry error={error} loading={loading} refresh={refresh}/>
      {data&&!loading&&!error&&!events.length&&<p role="status">{terms.length?'No jams match your search.':`No ${type==='all'?'jams':kindLabel(type)+'s'} are listed yet.`}</p>}
      <div className="jam-cards">{events.map(event=><article className={`jam-card ${jamStyleClass(event)}`} key={event.id}>
        <div className="jam-card-cover jam-art"><p className="jam-chip">{kindLabel(event.type)}</p></div>
        <div className="jam-card-body">
        <h2><Link href={`/hub/jams/${event.id}`}>{event.title}</Link></h2>
        <p>{event.summary}</p>
        <p className="jam-muted">{event.registrationOpen?'Registration open':'Registration closed'} · {event.participantCount} participants</p>
        <p><Link href={`/hub/jams/${event.id}`}>View rules and schedule</Link></p>
        </div>
      </article>)}</div>
  </section>;
}
function HostingUnavailable() {
  return <p className="jam-muted">Hosting access is temporarily unavailable. Try again later.</p>;
}
export function JamCreationPane() {
  const {user}=useHubGitHub();
  const {canCreate,loading,error,refresh,hostingUnavailable}=useJamDirectory();
  if(canCreate)return <JamCreate/>;
  return <><h1>Create a ZeroJam</h1>
    {!user?<HubAccount showSignOut={false}/>:<Retry error={error} loading={loading} refresh={refresh}/>}
    {hostingUnavailable?<HostingUnavailable/>:!user||!loading&&!error?<p>A Zero Pro license is required to host a jam.</p>:null}
  </>;
}
function JamLookPicker({draft,disabled,onChange}:{draft:{type:string;title:string;styleTheme?:string;styleBackdrop?:string};disabled:boolean;onChange:(field:string,value:string)=>void}) {
  const look=hostedJamDraftStyle(draft);
  return <fieldset className="jam-look"><legend>Look</legend><p className="jam-muted">Pick colors and a background for your jam page and card. You can’t change them after the jam is created.</p>
    <div className={`jam-look-preview jam-art jam-theme-${look.theme} jam-backdrop-${look.backdrop}`} aria-hidden="true"><span className="jam-chip">{kindLabel(draft.type)}</span><strong>{draft.title.trim()||'Your jam title'}</strong></div>
    <fieldset className="jam-swatches"><legend>Colors</legend>{JAM_THEMES.map(theme=><label className="jam-swatch" key={theme.id}><input type="radio" name="styleTheme" value={theme.id} checked={look.theme===theme.id} disabled={disabled} onChange={()=>onChange('styleTheme',theme.id)}/><span className={`jam-art jam-theme-${theme.id} jam-backdrop-plain`}/>{theme.label}</label>)}</fieldset>
    <fieldset className="jam-swatches"><legend>Background</legend>{JAM_BACKDROPS.map(backdrop=><label className="jam-swatch" key={backdrop.id}><input type="radio" name="styleBackdrop" value={backdrop.id} checked={look.backdrop===backdrop.id} disabled={disabled} onChange={()=>onChange('styleBackdrop',backdrop.id)}/><span className={`jam-art jam-theme-${look.theme} jam-backdrop-${backdrop.id}`}/>{backdrop.label}</label>)}</fieldset>
  </fieldset>;
}
export function JamCreate() {
  const {user}=useHubGitHub(),top=useTopLevel();
  const [draft,setDraft]=useDraft('hosted-create',defaultHostedJamDraft(),()=>defaultHostedJamDraft('game',browserJamTimezone()));
  const [errors,setErrors]=useState<Record<string,string>>({}),[eventId,setEventId]=useState('');
  const mutation=useMutation('/api/jams/proposals');
  function change(field:string,value:string){setDraft({...draft,[field]:value},[field]);setErrors({...errors,[field]:''});}
  async function propose(e:FormEvent){
    e.preventDefault();if(eventId)return;const result=prepareHostedJamDraft(draft);setErrors(result.errors as Record<string,string>);
    if(!result.manifest)return;
    const response=await mutation.send({manifest:result.manifest});if(response?.eventId)setEventId(response.eventId);
  }
  function field(name:string,label:string,options:{multiline?:boolean;date?:boolean;optional?:boolean;help?:string}={}) {
    const value=(draft as Record<string,string>)[name];
    const props={name,value,required:!options.optional,disabled:mutation.busy,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>change(name,e.target.value),'aria-invalid':Boolean(errors[name]),'aria-describedby':errors[name]?`${name}-error`:undefined};
    return <label>{label}{options.multiline?<textarea {...props} rows={name==='rules'?5:3} maxLength={(JAM_DRAFT_LIMITS as Record<string,number>)[name]}/>:<input {...props} type={options.date?'datetime-local':'text'} maxLength={options.date?undefined:(JAM_DRAFT_LIMITS as Record<string,number>)[name]}/>} {options.help&&<small>{options.help}</small>}{errors[name]&&<span id={`${name}-error`} className="jam-error">{errors[name]}</span>}</label>;
  }
  return <><h1>Create a ZeroJam</h1><JamHelpLink/><HubAccount showSignOut={false}/>{!top?<DirectPage path="/hub/jams/create"/>:<form className="jam-form" noValidate onSubmit={e=>void propose(e)}>
    <label>Jam type<select value={draft.type} onChange={e=>change('type',e.target.value)} disabled={mutation.busy}><option value="game">Game Jam</option><option value="app">App Jam</option></select></label>
    {field('title','Title')}{field('summary','Description',{multiline:true})}{field('theme','Theme',{multiline:true})}<JamLookPicker draft={draft} disabled={mutation.busy} onChange={change}/>{field('rules','Rules',{multiline:true})}{field('eligibility','Who can take part',{multiline:true})}
    <fieldset><legend>Schedule</legend><p>Dates and times use <strong>{draft.timezone||'the timezone in More schedule options'}</strong>.</p>{field('registrationOpensAt','Registration opens',{date:true})}{field('startsAt','Jam starts',{date:true})}{field('submissionsCloseAt','Submissions close',{date:true})}{field('galleryRevealAt','Gallery opens',{date:true,help:'The gallery opens after submissions close.'})}<details open={Boolean(errors.timezone||errors.registrationClosesAt||errors.submissionsOpenAt)||undefined}><summary>More schedule options</summary>{field('timezone','Timezone',{help:'Use an IANA timezone, such as Asia/Tokyo. Changing it reinterprets the dates and times above.'})}<p>By default, registration closes and submissions open when the jam starts.</p>{field('registrationClosesAt','Registration closes',{date:true,optional:true})}{field('submissionsOpenAt','Submissions open',{date:true,optional:true})}</details></fieldset>
    {Object.values(errors).some(Boolean)&&<p role="alert" className="jam-error">{errors.form||'Review the highlighted details and try again.'}</p>}
    <button className="jam-primary" disabled={!user||mutation.busy||Boolean(eventId)}>{mutation.busy?'Creating jam…':'Create jam'}</button><Feedback error={mutation.error} success={mutation.success}/>{eventId&&<p><Link href={`/hub/jams/${eventId}`}>View your jam</Link>.</p>}
  </form>}</>;
}

function Proposal({id,data,onChanged}:{id:string;data:Detail;onChanged:()=>Promise<void>}) {
  const {user}=useHubGitHub(),top=useTopLevel(),mutation=useMutation(`/api/jams/${id}/actions`);
  const [reason,setReason]=useState('');
  const proposal=data.proposal; const creator=Boolean(user&&(data.event.creator?.id===user.id||proposal?.repository?.ownerId===user.id));
  if(!top)return null;
  async function review(action:string){const result=await mutation.send({action,revision:proposal?.revision,...(reason?{reason}:{})});if(result)await onChanged();}
  return <>{proposal&&<details className="jam-review" open={!data.event.revision}><summary>Proposal · {reviewLabel(proposal.status)}</summary>{proposal.repository?<p className="jam-source">Source: <a href={`https://github.com/${proposal.repository.fullName}/tree/${proposal.repository.commit}`} target="_blank" rel="noopener noreferrer">{proposal.repository.fullName} at {proposal.repository.commit}</a></p>:<p>Proposed by {data.event.creator?.login?`@${data.event.creator.login}`:'the organizer'} · Hosted on Zero</p>}{proposal.reason&&<p className="jam-notice">Review note: {proposal.reason}</p>}<h2>{proposal.manifest.title}</h2><EventFacts event={proposal.manifest}/>{proposal.manifest.websiteUrl&&<p><a href={proposal.manifest.websiteUrl} target="_blank" rel="noopener noreferrer">Proposed creator page</a></p>}{data.canMaintain&&proposal.status==='submitted'&&<div className="jam-form"><p>Review the exact proposed details above. Approval makes this revision official. Existing accepted details stay active until a replacement is approved.</p><label>Review reason<textarea value={reason} onChange={e=>setReason(e.target.value)} maxLength={2000} disabled={mutation.busy}/></label>{creator&&<p>You cannot review your own proposal. Another person must propose the jam for you to review.</p>}<div className="jam-actions"><button className="jam-primary" disabled={creator||mutation.busy} onClick={()=>void review('approve')}>Approve this revision</button><button disabled={creator||mutation.busy||!reason.trim()} onClick={()=>void review('request-changes')}>Request changes</button><button disabled={creator||mutation.busy||!reason.trim()} onClick={()=>void review('reject')}>Reject proposal</button></div><Feedback error={mutation.error} success={mutation.success}/></div>}</details>}{data.canMaintain&&data.event.revision&&<Moderation id={id} event={data.event} onChanged={onChanged}/>}</>;
}
function CreatorCancel({id,event,onChanged,onConfirmed,confirmedByParent=false}:{id:string;event:Event;onChanged:()=>Promise<void>;onConfirmed?:()=>void;confirmedByParent?:boolean}) {
  const {user}=useHubGitHub(),top=useTopLevel(),[reason,setReason]=useState(''),[pending,setPending]=useState(''),[recoveryLoaded,setRecoveryLoaded]=useState(false),[recoveryInvalid,setRecoveryInvalid]=useState(false),[confirmed,setConfirmed]=useState(false),mutation=useMutation(`/api/jams/${id}/actions`);
  const marker=user?`zero-jam-cancel-pending:${user.id}:${id}`:'';
  useEffect(()=>{
    setPending('');setRecoveryInvalid(false);setRecoveryLoaded(false);
    if(!marker){setRecoveryLoaded(true);return;}
    try{
      const saved=sessionStorage.getItem(marker);
      if(saved&&saved.length<=256&&saved.trim()===saved){
        const signature=JSON.stringify([user!.id,`/api/jams/${id}/actions`,{action:'cancel',reason:saved}]);
        const operationId=sessionStorage.getItem(`zero-jam-operation:${signature}`);
        if(operationId&&/^[0-9a-f-]{36}$/.test(operationId))setPending(saved);else setRecoveryInvalid(true);
      }else if(saved!==null)setRecoveryInvalid(true);
    }catch{setRecoveryInvalid(true);}
    setRecoveryLoaded(true);
  },[marker,id,user?.id]);
  if(!top||!user||event.creator?.id!==user.id||event.approvalMode!=='pro-license-v1')return null;
  if(!recoveryLoaded)return null;
  const cancelled=event.moderation?.status==='cancelled';
  if(confirmed||confirmedByParent)return null;
  if(recoveryInvalid)return <p role="alert" className="jam-error">The earlier cancellation request cannot be recovered from browser storage. Check the jam status and contact Codepet for help.</p>;
  if(cancelled&&!pending)return null;
  async function cancel(e:FormEvent){
    e.preventDefault();const value=pending||reason.trim();if(!value||mutation.busy)return;
    const result=await mutation.send({action:'cancel',reason:value},{requireStoredOperation:Boolean(pending),onPrepared:()=>{sessionStorage.setItem(marker,value);if(sessionStorage.getItem(marker)!==value)return false;setPending(value);return true;}});
    if(result){setConfirmed(true);onConfirmed?.();setPending('');try{sessionStorage.removeItem(marker);}catch{/* Recovery can be checked again safely. */}try{await onChanged();}catch{/* The confirmed receipt remains visible while refresh is unavailable. */}}
  }
  if(pending)return <details className="jam-review"><summary>Check previous cancellation</summary><form className="jam-form" onSubmit={e=>void cancel(e)}><p>{cancelled?'The jam is cancelled.':'Your earlier cancellation has not been confirmed.'} Check whether your earlier cancellation was confirmed by Zero.</p><p>Original public reason: {pending}</p><button disabled={mutation.busy}>{mutation.busy?'Checking cancellation…':'Check cancellation status'}</button><Feedback error={mutation.error} success={mutation.success}/></form></details>;
  return <details className="jam-review"><summary>Cancel this jam</summary><form className="jam-form" onSubmit={e=>void cancel(e)}><p>Cancellation closes the jam and stops participation. It cannot be undone. Existing project visibility holds remain until the scheduled gallery reveal.</p><label>Public reason<textarea required maxLength={256} value={reason} onChange={e=>setReason(e.target.value)} disabled={mutation.busy}/></label><p>The reason will be visible on the jam page.</p><button disabled={!reason.trim()||mutation.busy}>{mutation.busy?'Cancelling jam…':'Confirm cancellation'}</button><Feedback error={mutation.error} success={mutation.success}/></form></details>;
}
function Moderation({id,event,onChanged}:{id:string;event:Event;onChanged:()=>Promise<void>}) {
  const [reason,setReason]=useState(''),mutation=useMutation(`/api/jams/${id}/actions`);
  async function act(action:string){const result=await mutation.send({action,reason});if(result)await onChanged();}
  return <details className="jam-review"><summary>Maintainer moderation</summary><div className="jam-form"><label>Public reason<textarea value={reason} onChange={e=>setReason(e.target.value)} maxLength={256} disabled={mutation.busy}/></label><p>Suspension stops participation. Cancellation closes this event. The reason is visible on its official page.</p><div className="jam-actions">{event.moderation.status==='active'&&<button disabled={!reason.trim()||mutation.busy} onClick={()=>void act('suspend')}>Suspend jam</button>}{event.moderation.status==='suspended'&&<button disabled={!reason.trim()||mutation.busy} onClick={()=>void act('resume')}>Resume jam</button>}{event.moderation.status!=='cancelled'&&<button disabled={!reason.trim()||mutation.busy} onClick={()=>void act('cancel')}>Cancel jam</button>}</div><Feedback error={mutation.error} success={mutation.success}/></div></details>;
}
function EntryModeration({id,participantId,onChanged,host=false}:{id:string;participantId:string;onChanged:()=>Promise<void>;host?:boolean}) {
  const top=useTopLevel(),[reason,setReason]=useState(''),mutation=useMutation(`/api/jams/${id}/actions`);
  async function withdraw(e:FormEvent) {
    e.preventDefault();
    if(!reason.trim())return;
    const result=await mutation.send({action:'withdraw-entry',participantId,reason});
    if(result?.status==='withdrawn')await onChanged();
  }
  if(!top)return null;
  return <details className="jam-review"><summary>{host?'Remove from jam gallery':'Maintainer review'}</summary><form className="jam-form" onSubmit={e=>void withdraw(e)}><label>Reason (visible to the participant)<textarea required value={reason} onChange={e=>setReason(e.target.value)} maxLength={256} disabled={mutation.busy}/></label><p>{host?'The entry will leave this jam gallery. If it won, it will also lose this jam’s winner badge.':'This removes the entry from the gallery. The participant stays registered and can submit a corrected entry while submissions are open.'}</p><button disabled={!reason.trim()||mutation.busy}>{mutation.busy?'Removing entry…':'Remove entry'}</button><Feedback error={mutation.error} success={mutation.success}/></form></details>;
}
function HeldEntryModeration({id,entries,onChanged,all=false}:{id:string;entries:Entry[];onChanged:()=>Promise<void>;all?:boolean}) {
  return <details className="jam-review"><summary>{all?'All submissions for maintainer review':'Held entries for maintainer review'} · {entries.length}</summary><p>{all?'This private review list includes submissions that may not appear in the public gallery.':'These entries are hidden from the public gallery until the applicable reveal.'} Review links carefully; GitHub Pages content can change.</p><ul className="jam-entries">{entries.map(entry=><li key={entry.participantId}><h3>{entry.title}</h3><p className="jam-muted">@{entry.login}</p>{entry.description&&<p className="jam-prose">{entry.description}</p>}{entry.instructions&&<p className="jam-prose">{entry.instructions}</p>}<div className="jam-actions"><a href={`https://github.com/${entry.repository.fullName}${entry.repository.commit?`/tree/${entry.repository.commit}`:''}`} target="_blank" rel="noopener noreferrer">{entry.repository.commit?'Exact source':'Project source'}</a>{entry.demoUrl&&<a href={entry.demoUrl} target="_blank" rel="noopener noreferrer">Open demo</a>}</div><EntryModeration id={id} participantId={entry.participantId} onChanged={onChanged}/></li>)}</ul></details>;
}
function ModerationInbox({id,onChanged}:{id:string;onChanged:()=>Promise<void>}) {
  const {data,error,loading,refresh}=useResource<{moderationEntries:Entry[]}>(`/api/jams/${encodeURIComponent(id)}?view=moderation`,true);
  const updated=async()=>{await Promise.all([refresh(),onChanged()]);};
  return <><Retry error={error} loading={loading} refresh={refresh}/>{Boolean(data?.moderationEntries.length)&&<HeldEntryModeration id={id} entries={data!.moderationEntries} onChanged={updated} all/>}</>;
}
function JamAccountTools({id,onModeration,onWinner,isCurrent,galleryError=''}:{
  id:string;onModeration:()=>Promise<void>;onWinner:()=>Promise<void>;isCurrent:()=>boolean;galleryError?:string
}) {
  const {user}=useHubGitHub();
  const {data,error,loading,refresh}=useResource<Detail>(`/api/jams/${encodeURIComponent(id)}?view=overview`,true);
  if(error)return error===galleryError?<button type="button" disabled={loading} onClick={()=>void refresh()}>Retry account view</button>:<Retry error={error} loading={loading} refresh={refresh}/>;
  return <>
    {user && data?.event?.type==='game' && data.event.creator?.id===user.id && <JamRepoLightReports key={id} id={id} timezone={data.event.timezone}/>}
    {data?.canPickWinner && <WinnerPicker id={id} onChanged={onWinner} isCurrent={isCurrent}/>}
    {data?.canMaintain && <ModerationInbox id={id} onChanged={onModeration}/>}
  </>;
}
type JamReportEntry = {participantId:string;revision:string;title:string;login:string;repositoryName:string;acceptedAt:string;hasReceipt:boolean;canAnalyze:boolean;state:'current'|'superseded'|'withdrawn'};
type JamReportLink = {revision:string;status:'queued'|'running'|'succeeded'|'failed';reportUrl:string;state:JamReportEntry['state']};
const jamReportStatus = {queued:'Queued',running:'Analyzing',succeeded:'Report ready',failed:'Analysis failed'};

function JamRepoLightReports({id,timezone}:{id:string;timezone:string}) {
  const {user}=useHubGitHub(),top=useTopLevel();
  const path=`/api/jams/${encodeURIComponent(id)}/repolight`;
  const {data,error,loading,refresh}=useResource<{entries:JamReportEntry[]|null}>(top?path:null,true);
  const [busy,setBusy]=useState(''),[actionError,setActionError]=useState('');
  const [links,setLinks]=useState<Record<string,JamReportLink>>({});
  async function open(entry:JamReportEntry) {
    if(!user||busy||!top)return;
    setBusy(entry.revision);setActionError('');
    try {
      const body=await jsonResponse(await fetch(path,{
        method:'POST',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(22000),
        headers:{'Content-Type':'application/json','x-hub-csrf':user.csrfToken},
        body:JSON.stringify({participantId:entry.participantId,revision:entry.revision,replayOnly:!entry.canAnalyze}),
      })) as JamReportLink;
      const url=new URL(body.reportUrl);
      const local=url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname);
      if(body.revision!==entry.revision||!Object.hasOwn(jamReportStatus,body.status)||
         (!local&&url.protocol!=='https:')||url.username||url.password||url.hash||
         url.pathname!=='/workspace/reports'||!/^\?analysis=[a-f0-9-]{36}$/.test(url.search))
        throw new Error('Zero could not confirm this report. Retry the selected entry.');
      setLinks(previous=>({...previous,[entry.revision]:body}));
      if(body.state!==entry.state)void refresh();
    } catch(caught) {setActionError(message(caught));}
    finally {setBusy('');}
  }
  if(!top||(!data&&loading)||data?.entries===null)return null;
  return <section className="jam-review" aria-labelledby="jam-repolight-heading">
    <h2 id="jam-repolight-heading">Submission reports</h2>
    <Retry error={error} loading={loading} refresh={refresh}/>
    {actionError&&<p className="jam-error" role="alert">{actionError}</p>}
    {data?.entries?.length===0&&<p>No entries have been submitted yet.</p>}
    {Boolean(data?.entries?.length)&&<ul className="jam-entries">
      {data?.entries?.map(entry=>{
        const link=links[entry.revision];
        return <li key={entry.revision}>
          <h3>{entry.title}</h3>
          <p className="jam-muted">@{entry.login} · {entry.repositoryName} · {{current:'Current submission',superseded:'Superseded',withdrawn:'Withdrawn'}[entry.state]}</p>
          <p className="jam-muted"><time dateTime={entry.acceptedAt}>{formatJamDateTime(entry.acceptedAt,timezone)}</time> · {entry.revision.slice(0,8)}</p>
          {!entry.hasReceipt?<p>Exact version unavailable</p>:link?<div className="jam-actions">
            <span role="status">{jamReportStatus[link.status]}</span>
            <a href={link.reportUrl} target="_blank" rel="noopener noreferrer">Open in RepoLight</a>
          </div>:<button type="button" disabled={Boolean(busy)} onClick={()=>void open(entry)}>
            {busy===entry.revision?'Checking report…':entry.canAnalyze?'Analyze submission':'Open saved report'}
          </button>}
        </li>;
      })}
    </ul>}
  </section>;
}
type WinnerCandidate = {participantId:string;revision:string;title:string;login:string;demoUrl?:string};
type WinnerSelection = {configured:boolean;winnerSelection:{currentRevision:string|null;entries:WinnerCandidate[]}};
function WinnerPicker({id,onChanged,isCurrent}:{id:string;onChanged:()=>Promise<void>;isCurrent:()=>boolean}) {
  const top=useTopLevel();
  const {data,error,loading,refresh}=useResource<WinnerSelection>(`/api/jams/${encodeURIComponent(id)}?view=winner`,true);
  const mutation=useMutation(`/api/jams/${encodeURIComponent(id)}/actions`);
  async function pick(entry:WinnerCandidate) {
    const result=await mutation.send({action:'pick-winner',participantId:entry.participantId,revision:entry.revision});
    if(result?.status==='winner-selected'&&isCurrent())await onChanged();
  }
  const selection=data?.winnerSelection;
  return <section className="jam-review">
    <h2>Choose a winner</h2>
    <p>Choose one submitted game. You can change your choice later.</p>
    {top ? <>
      <Retry error={error} loading={loading} refresh={refresh}/>
      {selection && !loading && (selection.entries.length ? <ul className="jam-entries">
        {selection.entries.map(entry=><li key={entry.revision}>
          <h3>{entry.title}</h3>
          <p className="jam-muted">@{entry.login}</p>
          {entry.demoUrl && <p><a href={entry.demoUrl} target="_blank" rel="noopener noreferrer">Open game</a></p>}
          {entry.revision===selection.currentRevision ? <p className="jam-winner">Current winner</p>
            : <button type="button" disabled={mutation.busy} onClick={()=>void pick(entry)}
                aria-label={`Choose ${entry.title} by ${entry.login} as winner`}>
              {mutation.busy?'Confirming…':'Choose winner'}
            </button>}
        </li>)}
      </ul> : <p>No eligible submissions are available to choose.</p>)}
      <Feedback error={mutation.error} success={mutation.success}/>
    </> : <DirectPage path={`/hub/jams/${id}`}/>}
  </section>;
}
function EditSchedule({id,event,checkedAt,onChanged}:{
  id:string;event:Event;checkedAt?:string;onChanged:()=>Promise<void>;
}) {
  const top = useTopLevel();
  const [values,setValues] = useState<Record<string,string>>(() => jamScheduleLocalValues(event.schedule,event.timezone));
  const [errors,setErrors] = useState<Record<string,string>>({});
  const [confirmationError,setConfirmationError] = useState('');
  const [confirmed,setConfirmed] = useState(false);
  const mutation = useMutation(`/api/jams/${encodeURIComponent(id)}/actions`);
  const observed = Date.parse(checkedAt||'');
  const [now,setNow] = useState(() => Number.isFinite(observed) ? observed : Date.now());
  useEffect(() => {
    const base = Number.isFinite(observed) ? observed : Date.now();
    const start = performance.now();
    const boundaries = Object.values(event.schedule).map(date=>Date.parse(date)).sort((a,b)=>a-b);
    let timer:number|undefined;
    function checkDates() {
      const time = base+performance.now()-start;
      setNow(time);
      const next = boundaries.find(boundary=>boundary>time);
      if(next!==undefined)timer=window.setTimeout(checkDates,Math.min(Math.ceil(next-time),2_147_483_647));
    }
    checkDates();
    return () => window.clearTimeout(timer);
  },[observed,event.schedule]);

  async function save(e:FormEvent) {
    e.preventDefault();
    if(confirmed||mutation.busy)return;
    setConfirmationError('');
    const {changes,errors:nextErrors} = prepareJamScheduleEdit(event.schedule,event.timezone,values);
    setErrors(nextErrors);
    if(Object.keys(nextErrors).length)return;
    if(!Object.keys(changes).length) {
      setConfirmationError('Change a date or time before saving.');
      return;
    }
    const outdated = Object.keys(changes).filter(field=>Date.parse(event.schedule[field])<=now);
    if(outdated.length) {
      const saved = jamScheduleLocalValues(event.schedule,event.timezone);
      setValues(current=>({...current,...Object.fromEntries(outdated.map(field=>[field,saved[field]]))}));
      setConfirmationError('A date passed while this form was open. Review the remaining changes and save again.');
      return;
    }
    const result = await mutation.send({action:'edit-schedule',revision:event.revision,schedule:changes});
    if(result?.eventId===id&&result.status==='schedule-updated'&&typeof result.revision==='string'&&result.revision!==event.revision) {
      setConfirmed(true);
      await onChanged();
    } else if(result) {
      setConfirmationError('Zero did not confirm the schedule update. Reload the jam to check its schedule.');
    }
  }

  if(!top)return <p className="jam-notice">
    <a href={`/hub/jams/${id}`} target="_blank" rel="noopener noreferrer">Open the jam on Zero to edit its schedule</a>.
  </p>;
  return <details className="jam-review">
    <summary>Edit schedule</summary>
    <form className="jam-form" onSubmit={e=>void save(e)}>
      <p>Dates and times use <strong>{event.timezone}</strong>. Dates lock when they pass.</p>
      {Object.entries(jamScheduleLabels).filter(([field])=>field in values).map(([field,label])=>
        <label key={field}>{label}
          <input
            name={field}
            type="datetime-local"
            required
            value={values[field]}
            disabled={confirmed||mutation.busy||Date.parse(event.schedule[field])<=now}
            aria-invalid={Boolean(errors[field])}
            aria-describedby={errors[field]?`${field}-edit-error`:undefined}
            onChange={e=>setValues({...values,[field]:e.target.value})}
          />
          {errors[field]&&<span id={`${field}-edit-error`} className="jam-error">{errors[field]}</span>}
        </label>
      )}
      <button className="jam-primary" disabled={confirmed||mutation.busy}>
        {mutation.busy?'Saving schedule…':'Save schedule'}
      </button>
      <Feedback error={confirmationError||mutation.error} success={confirmationError?'':mutation.success}/>
    </form>
  </details>;
}
export function JamDetail({id}:{id:string}) {
  const {user}=useHubGitHub();
  const identity=`${id}:${user?.id||'public'}`;
  const [page,setPage]=useState<{id:string;cursor:string|null;previous:(string|null)[]}>({id,cursor:null,previous:[]});
  const [accountVersion,setAccountVersion]=useState(0);
  const [moderationNotice,setModerationNotice]=useState<{id:string;userId:string}|null>(null);
  const [cancelNotice,setCancelNotice]=useState<{id:string;userId:string}|null>(null);
  const cursor=page.id===id?page.cursor:null,previous=page.id===id?page.previous:[];
  const path=`/api/jams/${encodeURIComponent(id)}?view=gallery${cursor?`&cursor=${encodeURIComponent(cursor)}`:''}`;
  const contextRef=useRef({identity,generation:0});
  if(contextRef.current.identity!==identity)contextRef.current={identity,generation:contextRef.current.generation+1};
  const generation=contextRef.current.generation;
  const {data,error,loading,refresh}=useResource<Detail & {nextCursor:string|null}>(path,true);
  const now=useJamClock(data?.event.schedule,()=>{
    if(cursor)setPage({id,cursor:null,previous:[]});
    else void refresh();
  });
  const galleryRef=useRef({cursor,refresh});
  galleryRef.current={cursor,refresh};
  const cancelConfirmed=Boolean(user&&cancelNotice?.id===id&&cancelNotice.userId===user.id);
  const refreshAfterModeration=async()=>{
    if(contextRef.current.generation!==generation)return;
    if(user)setModerationNotice({id,userId:user.id});
    await refreshAfterHostChange();
  };
  async function refreshAfterHostChange() {
    setAccountVersion(version=>version+1);
    const current=galleryRef.current;
    if(current.cursor) setPage({id,cursor:null,previous:[]});
    else await current.refresh();
  }
  return <>{cursor&&<button type="button" onClick={()=>setPage({id,cursor:null,previous:[]})}>Start gallery again</button>}{data?<JamHero id={id} event={data.event} joined={data.registration?.status==='joined'} now={now}/>:<h1>Jam details</h1>}{moderationNotice?.id===id&&moderationNotice.userId===user?.id&&<p role="status">Most recent confirmed moderation: submission withdrawn.</p>}{cancelConfirmed&&data?.event.moderation?.status!=='cancelled'&&<p role="status">Cancellation confirmed by Zero.</p>}<Retry error={error} loading={loading} refresh={refresh}/>{data&&<div className={`jam-themed ${jamStyleClass(data.event)}`}>{!listedActive(data.event)&&<JamScheduleStatus event={data.event} now={now}/>}{user&&(data.canMaintain||data.event.creator?.id===user.id)&&<JamVisibility event={data.event}/>}{data.event.type==='game'&&user&&participantRemovalNotice(data.entry)}{data.event.type==='game'&&user&&data.entry?.status==='active'&&data.entry.participantId===user.id&&now!==null&&Date.parse(data.event.schedule.submissionsCloseAt)<=now&&<OwnGameJamReceipt entry={data.entry} timezone={data.event.timezone}/>}<EventFacts event={data.event} intro={false}/>{user?.id===data.event.creator?.id&&data.canEditSchedule&&data.event.revision&&<EditSchedule key={`${identity}:${data.event.revision}`} id={id} event={data.event} checkedAt={data.checkedAt} onChanged={refreshAfterHostChange}/>}<ApprovedVersions event={data.event}/><h2>Participants · {data.event.participantCount}</h2>{data.event.participants.length?<p>{data.event.participants.map(p=>`@${p.login}`).join(', ')}</p>:<p>No participants yet.</p>}<h2>Submitted work</h2>{data.event.galleryIncomplete&&<div className="jam-notice"><p role="status">Some submissions could not be verified. Try again later to see the complete gallery.</p><button type="button" disabled={loading} onClick={()=>void refresh()}>Retry verification for this page</button></div>}{data.event.entries.length?<ul className="jam-entries">{data.event.entries.map(entry=><li key={entry.participantId}><h3>{entry.title}</h3>{entry.winner&&<p className="jam-winner">Game Jam winner</p>}<p className="jam-muted">@{entry.login}</p>{entry.description&&<p className="jam-prose">{entry.description}</p>}{entry.instructions&&<p className="jam-prose">{entry.instructions}</p>}<div className="jam-actions"><a href={`https://github.com/${entry.repository.fullName}${entry.repository.commit?`/tree/${entry.repository.commit}`:''}`} target="_blank" rel="noopener noreferrer">{entry.repository.commit?'Exact source':'Project source'}</a>{entry.demoUrl&&<a href={entry.demoUrl} target="_blank" rel="noopener noreferrer">Open demo</a>}</div>{user&&(data.canMaintain||data.canHostRemoveEntry)&&<EntryModeration key={identity} id={id} participantId={entry.participantId} onChanged={refreshAfterModeration} host={!data.canMaintain}/>}</li>)}</ul>:<p>{data.event.schedule.galleryRevealAt&&Date.parse(data.event.schedule.galleryRevealAt)>Date.now()?'The gallery opens after submissions close, at the time shown in the schedule.':data.event.galleryIncomplete?'No verified submissions are available right now.':data.nextCursor||previous.length?'No visible submissions on this page.':'No submissions are available to display.'}</p>}{previous.length>0&&<button type="button" disabled={loading} onClick={()=>setPage({id,cursor:previous.at(-1)??null,previous:previous.slice(0,-1)})}>Previous gallery page</button>}{data.nextCursor&&<button type="button" disabled={loading} onClick={()=>setPage({id,cursor:data.nextCursor,previous:[...previous,cursor]})}>Next gallery page</button>}{data.event.type==='app'&&<HubAccount showSignOut={false}/>}<CreatorCancel key={`${id}:${user?.id||'public'}`} id={id} event={data.event} onChanged={refreshAfterHostChange} confirmedByParent={cancelConfirmed} onConfirmed={()=>{if(user)setCancelNotice({id,userId:user.id});}}/><Proposal id={id} data={data} onChanged={refresh}/></div>}{user&&<JamAccountTools key={`${identity}:${accountVersion}`} id={id} onModeration={refreshAfterModeration} onWinner={refreshAfterHostChange} isCurrent={()=>contextRef.current.generation===generation} galleryError={error}/>}</>;
}
export function JamParticipate({id,pagesInstallLink}:{id:string,pagesInstallLink:string|null}) {
  const {user}=useHubGitHub();
  return <JamParticipateForm key={`${id}:${user?.id||'public'}`} id={id} pagesInstallLink={pagesInstallLink}/>;
}
function JamParticipateForm({id,pagesInstallLink}:{id:string,pagesInstallLink:string|null}) {
  const top=useTopLevel(),{user}=useHubGitHub(),{data,error,loading,refresh}=useResource<Detail>(`/api/jams/${encodeURIComponent(id)}?view=overview`);
  const mutation=useMutation(`/api/jams/${encodeURIComponent(id)}/actions`);
  const [ack,setAck]=useState(''),[source,setSource]=useDraft<Source>(`entry-source:${id}:${user?.id||'public'}`,{repositoryUrl:'',commit:''});
  const [repositoryEdited,setRepositoryEdited]=useState(false);
  const [entryDraft,setEntryDraft]=useDraft(`entry-details:${id}:${user?.id||'public'}`,{title:'',description:'',demoUrl:'',instructions:''});
  const {title,description,demoUrl,instructions}=entryDraft;
  const setTitle=(title:string)=>setEntryDraft({...entryDraft,title}),setDescription=(description:string)=>setEntryDraft({...entryDraft,description}),setDemoUrl=(demoUrl:string)=>setEntryDraft({...entryDraft,demoUrl}),setInstructions=(instructions:string)=>setEntryDraft({...entryDraft,instructions});
  async function act(action:string,extra:Mutation={}){if(data?.event.type!=='app')return;if(['join','submit'].includes(action)&&(!data.event.revision||ack!==data.event.revision))return;const result=await mutation.send({action,...(['join','submit'].includes(action)?{revision:data.event.revision}:{}),...extra});if(result)await refresh();}
  async function submit(e:FormEvent){e.preventDefault();await act('submit',{...(!showcase?{source}:{}),title,description,demoUrl,...(instructions?{instructions}:{})});}
  const showcase=Boolean(data?.event.schedule.galleryRevealAt);
  const boundRepository=data?.registration?.repository;
  const repositoryUrl=source.repositoryUrl||(!repositoryEdited&&boundRepository?`https://github.com/${boundRepository.fullName}`:'');
  const joined=data?.registration?.status==='joined',activeEntry=data?.entry?.status==='active';
  const removalNotice=user&&participantRemovalNotice(data?.entry);
  const now=useJamClock(data?.event.schedule,()=>{if(data?.event?.type==='game')void refresh();});
  if(data?.event?.type==='game')return <>
    <h1>{data.event.title}</h1>
    <Retry error={error} loading={loading} refresh={refresh}/>
    {canOpenGameJam(data.event,joined,now)?<JoinGameJamInZero id={id} registrationOpen={isOpen(data.event.registrationOpen,data.event.schedule.registrationClosesAt,now)}/>:
      <EventStatus event={data.event} now={now??undefined} showRevision={false}/>}
    {removalNotice}
    <p><Link href={`/hub/jams/${id}`}>Rules, schedule, and entries</Link></p>
  </>;
  const changedSinceJoining=Boolean(joined&&data?.event.revision&&data.registration?.revision!==data.event.revision);
  const fresh=Boolean(data?.event.revision&&ack===data.event.revision),allowed=Boolean(user&&data?.event.revision&&!loading&&!error);
  const acknowledgment=<label className="jam-check"><input type="checkbox" checked={fresh} onChange={e=>setAck(e.target.checked?data?.event.revision||'':'')} disabled={mutation.busy}/><span>I reviewed the current approved rules, eligibility and schedule above.</span></label>;
  const pagesAccess=showcase?<section><h2>GitHub Pages access</h2><p>You can join before publishing. To verify your published site at submission and again when the gallery is revealed, Zero needs read access to GitHub Pages for your project repository. Use the existing Codepet Zero GitHub App. If it is already installed, add your project repository to its selection and keep any repositories you still use with Zero. The App also requests broader repository permissions for Zero development; review the permissions GitHub displays. You can change or revoke access later in GitHub.</p>{pagesInstallLink?<p><a className="jam-button" href={pagesInstallLink} target="_blank" rel="noopener noreferrer">Set up GitHub Pages access</a></p>:<p className="jam-muted">GitHub Pages access setup is unavailable in this preview.</p>}<p>Already using Zero? <a href="https://github.com/settings/installations" target="_blank" rel="noopener noreferrer">Manage your existing GitHub App installation</a>.</p><p>Returning from GitHub does not confirm installation or verification. Submit your published URL to request verification.</p></section>:null;
  const manualSubmission=data&&(showcase&&!boundRepository?<p>Open Zero to add a project before submitting.</p>:<>
    <h2>{activeEntry?'Replace your submission':'Submit your work'}</h2>
    <p>{showcase?'Submit the published GitHub Pages URL for your linked repository before submissions close. A custom domain configured for that repository is also accepted. Zero checks GitHub metadata at submission and again for the gallery. This confirms the reported association, not the site contents or source commit; the site can change. Verification and Zero’s final check must finish before the deadline. GitHub may confirm afterward; the submission is accepted only when Zero confirms it. If verification is unavailable, check that Pages is published for this repository and retry before the deadline.':'Submit your own public source at an exact commit.'} A replacement keeps one active entry; leaving withdraws it, and joining again does not restore it.</p>
    <form className="jam-form" onSubmit={e=>void submit(e)}>{showcase?<p>Linked repository: <a href={`https://github.com/${boundRepository?.fullName}`} target="_blank" rel="noopener noreferrer">{boundRepository?.fullName}</a></p>:<SourceFields source={source} setSource={setSource} disabled={mutation.busy}/>}<label>Entry title<input value={title} onChange={e=>setTitle(e.target.value)} required maxLength={120} disabled={mutation.busy}/></label><label>Description<textarea value={description} onChange={e=>setDescription(e.target.value)} required maxLength={2000} disabled={mutation.busy}/></label><label>{showcase?'Published GitHub Pages URL':'Demo URL'}<input type="url" required value={demoUrl} onChange={e=>setDemoUrl(e.target.value)} maxLength={500} disabled={mutation.busy}/></label><label>Instructions (optional)<textarea value={instructions} onChange={e=>setInstructions(e.target.value)} maxLength={2000} disabled={mutation.busy}/></label><button className="jam-primary" disabled={!allowed||!fresh||!data.event.submissionsOpen||mutation.busy}>{mutation.busy?'Confirming submission…':activeEntry?'Replace my submission':'Submit my work'}</button>{!data.event.submissionsOpen&&<p className="jam-muted">Submissions are closed. Your draft stays in this page while you check the schedule.</p>}</form>
  </>);
  return <><h1>{data?`Take part in ${data.event.title}`:'Take part in a jam'}</h1><p><Link href={`/hub/jams/${id}`}>Official jam details and entries</Link></p><Retry error={error} loading={loading} refresh={refresh}/>{data&&<HubAccount showSignOut={false}/>}
    {!top?<DirectPage path={`/hub/jams/${id}/participate`}/>:data&&<>
      <EventStatus event={data.event}/>
      {changedSinceJoining&&<p className="jam-notice" role="status">This jam has a newer approved version since you last agreed. Review the current rules and schedule before submitting. You can compare earlier approved versions below.</p>}
      <EventFacts event={data.event}/><ApprovedVersions event={data.event}/>
      {!data.event.revision?<p>This jam has no approved revision. Participation is unavailable until maintainer approval.</p>:<>
        <p>Your GitHub identity, source links and submission details will be public. Coursework links still go separately to Pika.</p>
        {acknowledgment}<p className="jam-status">{joined?'You are registered.':'You are not registered.'}{activeEntry?' You have an active submission.':''}</p>
        {removalNotice}
        {showcase&&!joined&&<div className="jam-form"><label>Public GitHub repository<input name="repositoryUrl" type="url" required maxLength={256} placeholder="https://github.com/your-name/your-project" value={repositoryUrl} onChange={e=>{setRepositoryEdited(true);setSource({...source,repositoryUrl:e.target.value});}} disabled={mutation.busy}/></label><p>Use the public repository owned by your signed-in GitHub account. You can join before publishing. When rejoining, enter the current URL if you renamed your repository. It must still be the same GitHub repository.</p></div>}
        {pagesAccess}<p className="jam-muted">Participants: {data.event.participantCount} · Limit: {data.event.participantLimit}</p><JamHelpLink/>
        <div className="jam-actions">{joined?<button disabled={!allowed||mutation.busy} onClick={()=>void act('leave')}>Leave jam and withdraw my entry</button>:
          <button className="jam-primary" disabled={!allowed||!fresh||!data.event.registrationOpen||mutation.busy||showcase&&!repositoryUrl.trim()} onClick={()=>void act('join',showcase?{repositoryUrl}:{})}>{mutation.busy?'Confirming…':'Join this jam'}</button>}
          {activeEntry&&<button disabled={!allowed||mutation.busy} onClick={()=>void act('withdraw')}>Withdraw my submission</button>}
        </div>
        {!data.event.registrationOpen&&!joined&&<p className="jam-muted">Registration is closed. Check the schedule or return to the official jam page.</p>}
        {joined&&manualSubmission}<Feedback error={mutation.error} success={mutation.success}/>
      </>}
    </>}
  </>;
}
