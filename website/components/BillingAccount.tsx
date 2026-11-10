'use client';
import {useEffect, useRef, useState} from 'react';
import {HubAccount, useHubGitHub} from './HubGitHub';
import {billingActions, shouldReconcile, stripeDestination} from './billing-redirect.mjs';
import './BillingAccount.css';

type Billing = {available:boolean; csrfToken:string|null; hasCustomer:boolean};

export function BillingAccount() {
  const {user, managed, configured, error: connectionError} = useHubGitHub();
  const [billing, setBilling] = useState<Billing|null>(null);
  const [status, setStatus] = useState<'loading'|'signed-out'|'error'|'ready'>('loading');
  const [busy, setBusy] = useState<'checkout'|'portal'|null>(null);
  const [message, setMessage] = useState('');
  const [retry, setRetry] = useState(0);
  const [reconcileAttempt, setReconcileAttempt] = useState(0);
  const [reconcileStatus, setReconcileStatus] = useState<'idle'|'checking'|'checked'|'error'>('idle');
  const identity = `${managed}:${user?.id ?? ''}`;
  const currentIdentity = useRef(identity);
  currentIdentity.current = identity;

  useEffect(() => {
    const controller = new AbortController();
    setBilling(null); setStatus('loading'); setMessage(''); setReconcileStatus('idle');
    fetch('/api/billing', {cache:'no-store', credentials:'same-origin', redirect:'error', signal:controller.signal})
      .then(async response => {
        if (response.status === 401) { if (!controller.signal.aborted) setStatus('signed-out'); return; }
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (typeof data.available !== 'boolean' || typeof data.hasCustomer !== 'boolean' ||
            !(data.csrfToken === null || typeof data.csrfToken === 'string' && data.csrfToken.length > 0)) throw new Error();
        if (!controller.signal.aborted) {setBilling(data); setStatus('ready');}
      }).catch(() => {if (!controller.signal.aborted) setStatus('error');});
    return () => controller.abort();
  }, [user?.id, managed, retry]);

  useEffect(() => {
    if (status !== 'ready' || !billing?.available || !billing.csrfToken || !user || !managed ||
        !shouldReconcile({checkoutReturn:new URLSearchParams(window.location.search).get('billing') === 'return', hasCustomer:billing.hasCustomer, requested:reconcileAttempt > 0})) return;
    const controller = new AbortController();
    setReconcileStatus('checking');
    fetch('/api/billing/reconcile', {method:'POST', credentials:'same-origin', redirect:'error',
      headers:{'Content-Type':'application/json','X-Hub-CSRF':billing.csrfToken}, body:'{}', signal:controller.signal})
      .then(async response => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (data?.ok !== true) throw new Error();
        if (!controller.signal.aborted) setReconcileStatus('checked');
      }).catch(() => {if (!controller.signal.aborted) setReconcileStatus('error');});
    return () => controller.abort();
  }, [status, billing, user?.id, managed, reconcileAttempt]);

  async function openBilling(action:'checkout'|'portal') {
    if (!billing?.available || !billing.csrfToken || busy || !user || !managed) return;
    const capturedIdentity = identity;
    setBusy(action); setMessage('');
    try {
      const response = await fetch(`/api/billing/${action}`, {method:'POST', credentials:'same-origin', redirect:'error',
        headers:{'Content-Type':'application/json','X-Hub-CSRF':billing.csrfToken}, body:'{}', signal:AbortSignal.timeout(10000)});
      if (response.status === 409 && action === 'checkout') {
        setMessage('A Pro subscription already exists. Use Manage billing to review it.'); setBusy(null); return;
      }
      if (!response.ok) throw new Error();
      const data = await response.json();
      const destination = stripeDestination(data?.url, action);
      if (!destination || currentIdentity.current !== capturedIdentity) throw new Error();
      window.location.assign(destination);
    } catch {setMessage('Could not open billing. Please try again.'); setBusy(null);}
  }

  return <main id="page-content" tabIndex={-1} className="billing-page">
    <h1>Account</h1>
    <HubAccount showSignOut={false} />
    <section aria-labelledby="billing-title">
      <h2 id="billing-title">Pro billing</h2>
      <p>Manage an individual Pro subscription through Stripe.</p>
      {status === 'loading' && <p role="status">Checking billing…</p>}
      {status === 'signed-out' && <p><a href="/zero-account/sign-in">Sign in to GitHub</a> to manage billing.</p>}
      {status === 'error' && <p role="status">Could not check billing. <button type="button" onClick={() => setRetry(value => value + 1)}>Retry</button></p>}
      {status === 'ready' && !billing?.available && <p role="status">Billing is unavailable right now. Please try again later.</p>}
      {status === 'ready' && billing?.available && (!user || !managed) && <p>Connect your GitHub account to Zero before managing billing. {connectionError ? 'Check your connection and try again.' : configured === null ? 'Checking connection…' : <a href="/api/hub/github/login?returnTo=%2Fhub">Connect GitHub</a>}</p>}
      {status === 'ready' && billing?.available && user && managed && !billing.csrfToken && <p role="status">Billing is unavailable right now. Please try again later.</p>}
      {status === 'ready' && billing?.available && billing.csrfToken && user && managed && <>
        <div className="billing-actions">
          {billingActions(billing.hasCustomer).checkout && <button type="button" disabled={!!busy} onClick={() => void openBilling('checkout')}>{busy === 'checkout' ? 'Opening checkout…' : 'Subscribe to Pro'}</button>}
          {billingActions(billing.hasCustomer).portal && <button type="button" disabled={!!busy} onClick={() => void openBilling('portal')}>{busy === 'portal' ? 'Opening billing…' : 'Manage billing'}</button>}
        </div>
        <p>Changes may take a little time to appear after returning from Stripe.</p>
        <button type="button" disabled={reconcileStatus === 'checking'} onClick={() => setReconcileAttempt(value => value + 1)}>Refresh billing access</button>
      </>}
      {reconcileStatus === 'checking' && <p role="status">Checking your billing update…</p>}
      {reconcileStatus === 'checked' && <p role="status">Billing update checked. Access may take a little time to update.</p>}
      {reconcileStatus === 'error' && <p role="status">Could not check your billing update. <button type="button" onClick={() => setReconcileAttempt(value => value + 1)}>Retry</button></p>}
      {message && <p role="alert">{message}</p>}
    </section>
  </main>;
}
