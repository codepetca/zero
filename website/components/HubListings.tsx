'use client';

import {useEffect, useRef, useState} from 'react';
import {HubAccount, useHubGitHub} from './HubGitHub';
import styles from '@/app/hub/hub.module.css';
import {listingSlotsMessage} from '../lib/hub-listings-copy.mjs';
import {requestListings, updateListing} from '../lib/hub-listings-client.mjs';

type Listing = {repositoryId:string; title:string; pagesUrl:string; listed:boolean; protected:boolean; repositoryTitle?:boolean};
type Action = 'protect' | 'unprotect' | 'move' | 'unlist' | 'list' | 'rename';
type Listings = {account:string; limit:number|null; projects:Listing[]; next:string|null};

function MyListings({account, csrfToken}:{account:string; csrfToken:string}) {
  const [data, setData] = useState<Listings|null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState<{id:string; previousTitle:string}|null>(null);
  const [title, setTitle] = useState('');
  const editInput = useRef<HTMLInputElement|null>(null);
  const editButtons = useRef(new Map<string, HTMLButtonElement>());
  const restoreFocus = useRef<string|null>(null);
  const [retry, setRetry] = useState(0);
  const [before, setBefore] = useState<string|null>(null);
  const [loading, setLoading] = useState(true);
  const [stale, setStale] = useState(false);
  const inFlight = useRef(false);
  const pendingOutcome = useRef<{outcome:string;message:string}|null>(null);
  const lifetime = useRef<AbortController|null>(null);
  useEffect(() => {const controller = new AbortController(); lifetime.current = controller; return () => controller.abort();}, []);
  useEffect(() => {
    if (editing) editInput.current?.focus();
    else if (restoreFocus.current && !busy && !stale && !loading) {
      editButtons.current.get(restoreFocus.current)?.focus();
      restoreFocus.current = null;
    }
  }, [editing, busy, stale, loading]);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]);
    void requestListings({before, account, signal}).then(result => {
      if (!controller.signal.aborted) {
        setData(result); setStale(false);
        if (pendingOutcome.current) {
          setMessage(pendingOutcome.current.outcome === 'uncertain'
            ? 'Your apps were refreshed. A delayed change may still appear; check the list before acting.'
            : pendingOutcome.current.outcome === 'conflict' ? 'Your apps were refreshed. Review the current name before saving again.'
            : pendingOutcome.current.message);
          pendingOutcome.current = null;
        }
      }
    }).catch(() => {
      if (!controller.signal.aborted) setMessage(stale && pendingOutcome.current ? `${pendingOutcome.current.message} Your apps could not be refreshed. Try again.` : 'Your apps could not be loaded.');
    }).finally(()=>{if (!controller.signal.aborted) setLoading(false);});
    return () => controller.abort();
  }, [account, before, retry]);

  async function manage(project:Listing, action:Action, title?:string) {
    if (inFlight.current || stale || loading) return;
    inFlight.current = true;
    setBusy(true);
    setMessage('');
    const controller = lifetime.current;
    try {
      const result = await updateListing({csrfToken, project, action, title,
        signal:AbortSignal.any([controller!.signal, AbortSignal.timeout(15_000)])});
      if (controller?.signal.aborted) return;
      setMessage(result.message);
      if (result.outcome === 'rejected') return;
      if (result.outcome === 'confirmed' && action === 'rename') {restoreFocus.current = project.repositoryId; setEditing(null);}
      pendingOutcome.current = result;
      setStale(true);
      if (result.outcome !== 'confirmed') return;
      try {
        const current = await requestListings({before, account,
          signal:AbortSignal.any([controller!.signal, AbortSignal.timeout(10_000)])});
        if (!controller?.signal.aborted) {setData(current); setStale(false); pendingOutcome.current = null;}
      } catch {
        if (!controller?.signal.aborted) setMessage(`${result.message} Your apps could not be refreshed.`);
      }
    } finally {
      inFlight.current = false;
      if (!controller?.signal.aborted) setBusy(false);
    }
  }

  function action(project:Listing, name:Action, label:string, disabled=false) {
    return <button className={styles.retry} type="button" disabled={loading || busy || stale || disabled}
      aria-label={`${label} ${project.title}`} onClick={()=>void manage(project, name)}>{label}</button>;
  }
  function rename(project:Listing) {
    if (project.repositoryTitle) return <span>Change name in Zero, then publish again.</span>;
    if (editing?.id !== project.repositoryId) return <button className={styles.retry} type="button"
      ref={node=>{if (node) editButtons.current.set(project.repositoryId, node); else editButtons.current.delete(project.repositoryId);}}
      disabled={loading || busy || stale} onClick={()=>{setEditing({id:project.repositoryId,previousTitle:project.title});setTitle(project.title);}}>
      Change name<span className="sr-only"> for {project.title}</span></button>;
    const changed = Boolean(title.trim()) && title.trim() !== project.title;
    const nameChanged = project.title !== editing.previousTitle;
    const canSave = !loading && !busy && !stale && changed;
    return <form onSubmit={event=>{
      event.preventDefault();
      if (!nameChanged && canSave) void manage({...project,title:editing.previousTitle}, 'rename', title);
    }}>
      <label>Project name <input ref={editInput} value={title} maxLength={100} required disabled={busy || stale}
        onChange={event=>setTitle(event.target.value)} /></label>{' '}
      {nameChanged?<>
        <p role="status">Current name changed to <strong>{project.title}</strong>.</p>
        <button className={styles.retry} type="button" disabled={!canSave}
          onClick={()=>void manage(project, 'rename', title)}>Replace current name</button>
      </>:<button className={styles.retry} type="submit" disabled={!canSave}>Save name</button>}{' '}
      <button className={styles.retry} type="button" disabled={busy} onClick={()=>{restoreFocus.current = project.repositoryId; setEditing(null);}}>Cancel</button>
    </form>;
  }
  function changePage(cursor:string|null) {
    setData(null);
    setEditing(null);
    setLoading(true);
    setMessage('');
    setBefore(cursor);
  }

  if (!data) return <div role="status">{message || 'Loading your apps…'} {message &&
    <button type="button" className={styles.retry} onClick={()=>{setLoading(true);setMessage('');setRetry(value=>value+1);}}>Try again</button>}</div>;
  const active = data.projects.filter(project=>project.listed);
  const unlisted = data.projects.filter(project=>!project.listed);
  return <>
    <p>{listingSlotsMessage(active.length, data.limit)}</p>
    <p role="status" aria-live="polite">{message}</p>
    {stale && <button type="button" className={styles.retry} disabled={loading || busy}
      onClick={()=>{setLoading(true);setRetry(value=>value+1);}}>Refresh your apps</button>}
    {active.length > 0 && <ol aria-label="Replacement queue">{active.map((project, index)=><li key={project.repositoryId}>
      <a href={project.pagesUrl}>{project.title}</a> {project.protected && <span>· Protected</span>}
      <div className="resource-links">
        {project.protected ? action(project,'unprotect','Clear protection') : action(project,'protect','Do not replace')}
        {active.length > 1 && action(project,'move','Move to back',index === active.length - 1)}
        {action(project,'unlist','Remove from ZeroHub')}
        {rename(project)}
      </div>
    </li>)}</ol>}
    {!active.length && <p>Publish an app through Zero to add it here.</p>}
    {unlisted.length > 0 && <><h2>Apps not on ZeroHub</h2><ul>{unlisted.map(project=><li key={project.repositoryId}>
      <a href={project.pagesUrl}>{project.title}</a> {action(project,'list','Add to ZeroHub',data.limit === null)} {rename(project)}
    </li>)}</ul></>}
    {(before || data.next) && <div className="resource-links">
      {before && <button className={styles.retry} disabled={loading || busy || stale} type="button" onClick={()=>changePage(null)}>First page of apps</button>}
      {data.next && <button className={styles.retry} disabled={loading || busy || stale} type="button" onClick={()=>changePage(data.next)}>More apps</button>}
    </div>}
  </>;
}

export function HubListings() {
  const {user} = useHubGitHub();
  return <><HubAccount showSignOut={false} showZeroAccountStatus />{user && <MyListings key={user.id} account={user.id} csrfToken={user.csrfToken} />}</>;
}
