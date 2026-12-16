'use client';
import {useEffect, useRef, useState} from 'react';
import {HubAccount, useHubGitHub} from './HubGitHub';
import {billingActions, shouldReconcile, stripeDestination} from './billing-redirect.mjs';
import './BillingAccount.css';

type Subscription = {state:'none'|'active'|'canceling'|'grace'|'past_due'|'pending'; accessUntil:string|null};
type Billing = {available:boolean; csrfToken:string|null; hasCustomer:boolean; subscription:Subscription};

function validSubscription(value:Subscription): boolean {
  return !!value && ['none','active','canceling','grace','past_due','pending'].includes(value.state) &&
    (value.accessUntil === null || typeof value.accessUntil === 'string' && !Number.isNaN(Date.parse(value.accessUntil)));
}

const descriptions = {
  none:'You don’t have a paid Pro subscription.',
  active:'Your Pro subscription is active.',
  canceling:'Your subscription won’t renew. You can keep using Pro until the end of your paid year.',
  grace:'Your renewal payment failed. Update your payment method in Manage billing before your seven-day grace period ends.',
  past_due:'Your payment is overdue. Open Manage billing to restore your subscription.',
  pending:'Your subscription is awaiting payment confirmation.'
};

export function BillingAccount() {
  const {user, managed, configured, error:connectionError} = useHubGitHub();
  const [billing, setBilling] = useState<Billing|null>(null);
  const [billingIdentity, setBillingIdentity] = useState('');
  const [status, setStatus] = useState<'loading'|'signed-out'|'error'|'ready'>('loading');
  const [busy, setBusy] = useState<'checkout'|'portal'|null>(null);
  const [message, setMessage] = useState('');
  const [retry, setRetry] = useState(0);
  const [reconcileAttempt, setReconcileAttempt] = useState(0);
  const [reconcileStatus, setReconcileStatus] = useState<'idle'|'checking'|'checked'|'error'>('idle');
  const identity = `${managed}:${user?.id ?? ''}:${user?.csrfToken ?? ''}`;
  const currentIdentity = useRef(identity);
  currentIdentity.current = identity;

  useEffect(() => { setMessage(''); }, [identity]);

  useEffect(() => {
    const controller = new AbortController();
    setBilling(null); setStatus('loading'); setReconcileStatus('idle');
    if (!user || !managed) {
      if (configured !== null || connectionError) setStatus('signed-out');
      return;
    }
    fetch('/api/billing', {cache:'no-store', credentials:'same-origin', redirect:'error', signal:controller.signal})
      .then(async response => {
        if (response.status === 401) { if (!controller.signal.aborted) setStatus('signed-out'); return; }
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (typeof data.available !== 'boolean' || typeof data.hasCustomer !== 'boolean' ||
            !(data.csrfToken === null || typeof data.csrfToken === 'string' && data.csrfToken.length > 0)) throw new Error();
        if (data.available && (data.csrfToken !== user.csrfToken || !validSubscription(data.subscription))) throw new Error();
        if (!controller.signal.aborted) {setBilling(data); setBillingIdentity(identity); setStatus('ready');}
      }).catch(() => {if (!controller.signal.aborted) setStatus('error');});
    return () => controller.abort();
  }, [identity, configured, connectionError, retry]);

  useEffect(() => {
    if (status !== 'ready' || billingIdentity !== identity || !billing?.available || !billing.csrfToken || !user || !managed ||
        !shouldReconcile({checkoutReturn:new URLSearchParams(window.location.search).get('billing') === 'return', hasCustomer:billing.hasCustomer, requested:reconcileAttempt > 0})) return;
    const controller = new AbortController();
    setReconcileStatus('checking');
    fetch('/api/billing/reconcile', {method:'POST', credentials:'same-origin', redirect:'error',
      headers:{'Content-Type':'application/json','X-Hub-CSRF':billing.csrfToken}, body:'{}', signal:controller.signal})
      .then(async response => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (data?.ok !== true || typeof data.hasCustomer !== 'boolean' || !validSubscription(data.subscription)) throw new Error();
        if (!controller.signal.aborted) {setBilling(previous => previous ? {...previous, hasCustomer:data.hasCustomer, subscription:data.subscription} : previous); setReconcileStatus('checked');}
      }).catch(() => {if (!controller.signal.aborted) setReconcileStatus('error');});
    return () => controller.abort();
  }, [status, billingIdentity, identity, billing?.available, billing?.csrfToken, billing?.hasCustomer, user?.id, managed, reconcileAttempt]);

  async function openBilling(action:'checkout'|'portal') {
    if (!billing?.available || billingIdentity !== identity || !billing.csrfToken || busy || !user || !managed) return;
    const capturedIdentity = identity;
    setBusy(action); setMessage('');
    try {
      const response = await fetch(`/api/billing/${action}`, {method:'POST', credentials:'same-origin', redirect:'error',
        headers:{'Content-Type':'application/json','X-Hub-CSRF':billing.csrfToken}, body:'{}', signal:AbortSignal.timeout(30000)});
      if (currentIdentity.current !== capturedIdentity) {setBusy(null); return;}
      if (response.status === 409 && action === 'checkout') {
        setRetry(value => value + 1);
        setMessage('A Pro subscription already exists. Use Manage billing to review it.'); setBusy(null); return;
      }
      if (!response.ok) throw new Error();
      const data = await response.json();
      const destination = stripeDestination(data?.url, action);
      if (!destination || currentIdentity.current !== capturedIdentity) throw new Error();
      window.location.assign(destination);
    } catch {if (currentIdentity.current === capturedIdentity) setMessage('Could not open billing. Please try again.'); setBusy(null);}
  }

  return <main id="page-content" tabIndex={-1} className="billing-page">
    <h1>Account</h1>
    <HubAccount showSignOut={false} showZeroAccountStatus />
    <section aria-labelledby="billing-title">
      <h2 id="billing-title">Zero Pro</h2>
      {(status === 'loading' || billingIdentity !== identity && status === 'ready') && <p role="status">Checking billing…</p>}
      {status === 'signed-out' && !connectionError && (user
        ? <p><a href="/zero-account/sign-in?returnTo=%2Fzero-account">Sign in again</a> to manage billing.</p>
        : <p>Sign in to Zero with GitHub to manage your subscription.</p>)}
      {status === 'error' && <p role="status">Could not check billing. <button type="button" onClick={() => setRetry(value => value + 1)}>Retry</button></p>}
      {status === 'ready' && billingIdentity === identity && !billing?.available && <p role="status">Billing is unavailable right now. Please try again later.</p>}
      {status === 'ready' && billingIdentity === identity && billing?.available && user && managed && !billing.csrfToken && <p role="status">Billing is unavailable right now. Please try again later.</p>}
      {status === 'ready' && billingIdentity === identity && billing?.available && billing.csrfToken && user && managed && <>
        <p><strong>US$36 per year</strong> for 10 ordinary listings and jam hosting.</p>
        {['none','active'].includes(billing.subscription.state) &&
          <p>Pro renews automatically each year. You can cancel anytime and keep access until your paid year ends.</p>}
        <p role="status">{descriptions[billing.subscription.state]}</p>
        {billing.subscription.accessUntil && <p>Pro access until <strong><time dateTime={billing.subscription.accessUntil}>{new Date(billing.subscription.accessUntil).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})}</time></strong>.</p>}
        <div className="billing-actions">
          {billingActions(billing.hasCustomer, billing.subscription.state).checkout && <button type="button" disabled={!!busy || reconcileStatus === 'checking'} onClick={() => void openBilling('checkout')}>{busy === 'checkout' ? 'Opening checkout…' : 'Subscribe to Pro'}</button>}
          {billingActions(billing.hasCustomer, billing.subscription.state).portal && <button type="button" disabled={!!busy} onClick={() => void openBilling('portal')}>{busy === 'portal' ? 'Opening billing…' : 'Manage billing'}</button>}
        </div>
        {billing.hasCustomer && <div className="billing-refresh">
          <p>Changes may take a little time to appear after returning from Stripe.</p>
          <button type="button" disabled={reconcileStatus === 'checking'} onClick={() => setReconcileAttempt(value => value + 1)}>Refresh billing access</button>
        </div>}
      </>}
      {billingIdentity === identity && reconcileStatus === 'checking' && <p role="status">Checking your billing update…</p>}
      {billingIdentity === identity && reconcileStatus === 'checked' && reconcileAttempt > 0 && <p role="status">Billing update checked.</p>}
      {billingIdentity === identity && reconcileStatus === 'error' && <p role="status">Could not check your billing update. <button type="button" onClick={() => setReconcileAttempt(value => value + 1)}>Retry</button></p>}
      {billingIdentity === identity && message && <p role="alert">{message}</p>}
    </section>
  </main>;
}
