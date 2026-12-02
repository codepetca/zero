'use client';

import {useEffect, useState} from 'react';
import {recordListingPlayOpen,recordPlayOpen} from '@/lib/hub-metrics-client.mjs';
import {parseProjectPlayRef} from '@/lib/hub-play-selector.mjs';
import styles from '@/app/hub/hub.module.css';

export function HubPlayLaunch({reference,action}:{reference:string|null;action?:'source'|'demo'}) {
  const [attempt,setAttempt] = useState(0);
  const [error,setError] = useState('');
  useEffect(()=>{
    if (!reference) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ref:reference});
    if (action) params.set('action',action);
    async function launch() {
      try {
        const response = await fetch(`/api/hub/projects/play?${params}`,{cache:'no-store', redirect:'error',
          signal:AbortSignal.any([controller.signal,AbortSignal.timeout(17_000)])});
        if (!response.ok) throw new Error('unavailable');
        const result = await response.json();
        if (controller.signal.aborted) return;
        if (!action && result.siteStatus === 'unreachable') {
          setError('This game is temporarily unavailable. Try again shortly.');
          return;
        }
        if (typeof result.url !== 'string' || new URL(result.url).protocol !== 'https:') throw new Error('unavailable');
        if (!action && parseProjectPlayRef(reference)?.lane === 'listing') recordListingPlayOpen(reference);
        else if (!action && typeof result.projectId === 'string') recordPlayOpen(result.projectId);
        window.location.replace(result.url);
      } catch {
        if (!controller.signal.aborted) setError('This project could not be opened.');
      }
    }
    void launch();
    return ()=>controller.abort();
  },[reference,attempt,action]);
  if (reference && !error) return <>
    <p className={styles.progress} role="status">Loading…</p>
    <noscript>Enable JavaScript to check and open this project.</noscript>
  </>;
  const message = reference ? error : 'This Play link is invalid.';
  return <section>
    <h1>Play a project</h1>
    <p role="status">{message}</p>
    {reference && error && <button type="button" className={styles.retry} onClick={()=>{setError('');setAttempt(value=>value+1);}}>Try again</button>}
    <p><a href="/hub">Back to Projects</a></p>
  </section>;
}
