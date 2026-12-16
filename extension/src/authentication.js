'use strict';

// Zero’s registered GitHub App provider owns secure storage; this façade holds only a guarded snapshot.
const scopes = Object.freeze([]);
const changedMessage = 'Your GitHub account or sign-in changed. Check the account shown in Zero and review this step again. A local commit may already be saved.';
function reviewLookupError(error, review) {
  if (error?.code === 'github-unavailable') {
    return Object.assign(new Error('Zero could not verify your GitHub connection. Check your connection and review this step again. A local commit may already be saved.'), {kind:'network'});
  }
  if (error?.code === 'workos-identity-binding') {
    if (review === 'capture') return error;
    return Object.assign(new Error('Sign in to Zero with the matching GitHub account and review this step again.'), {kind:'auth'});
  }
  if (review === 'capture') return new Error('Sign in to Zero before a live upload. Local running and simulation still work.');
  if (!error || ['unauthorized', 'invalid-account', 'invalid-credentials', 'reconnect-required', 'workos-grant-missing', 'connection-removing'].includes(error.code)) {
    return Object.assign(new Error('Sign in to Zero and review this step again. A local commit may already be saved.'), {kind:'auth'});
  }
  if (['account-changed', 'connection-changed'].includes(error.code)) return new Error(changedMessage);
  return new Error('Zero could not verify your GitHub connection. Check the connection in Zero and review this step again. A local commit may already be saved.');
}
function snapshot(session) {
  return session && Object.freeze({id: session.id, accountId: session.account.id, label: session.account.label, accessToken: session.accessToken, scopes: Object.freeze([...(session.scopes || [])])});
}
function same(a, b) {
  return a?.id === b?.id && a?.accountId === b?.accountId && a?.accessToken === b?.accessToken && (a?.scopes || []).join('\0') === (b?.scopes || []).join('\0');
}
// Zero owns this provider and its credentials. Calling the host's getSession
// would additionally ask the user to share Zero's own session back with Zero.
// Keep registration with VS Code for Accounts and other extensions; their
// requests still go through the host's normal consent checks.
function ownedProviderApi(provider, binding) {
  return {
    // This path is private to Zero's captured operation. Normal host/provider
    // lookups retain full remote identity validation.
    async getSessionForOperation(providerId, requestedScopes, expected, options = {}) {
      if (providerId !== 'zero-github') throw new Error('Unsupported authentication provider');
      if (!provider?.getSessionsForOperation) return this.getSession(providerId, requestedScopes, options);
      await binding?.assertBinding(expected?.account?.id);
      const sessions = await provider.getSessionsForOperation(expected, requestedScopes, options.account ? {account:options.account} : undefined);
      for (const session of sessions) await binding?.assertBinding(session.account.id);
      if (sessions.length > 1) throw Object.assign(new Error('Zero requires a single GitHub account'), {code:'connection-changed'});
      return sessions[0];
    },
    async getSession(providerId, requestedScopes, options = {}) {
      if (providerId !== 'zero-github') throw new Error('Unsupported authentication provider');
      if (!provider) return undefined;
      await binding?.assertBinding();
      let sessions;
      try {
        sessions = await provider.getSessions(requestedScopes, options.account ? {account:options.account} : undefined);
        for (const session of sessions) await binding?.assertBinding(session.account.id);
      } catch (error) {
        if (error.code !== 'workos-identity-binding' || options.silent || !options.createIfNone) throw error;
        sessions = [];
      }
      if (sessions.length > 1) throw Object.assign(new Error('Zero requires a single GitHub account'), {code:'connection-changed'});
      if (sessions.length || options.silent || !options.createIfNone) return sessions[0];
      const created = await provider.createSession(requestedScopes);
      await binding?.assertBinding(created.account.id);
      return created;
    },
    async renewRejectedSession(providerId, requestedScopes, rejectedSession, signal) {
      if (providerId !== 'zero-github') throw new Error('Unsupported authentication provider');
      if (!provider?.renewRejectedSession) return undefined;
      await binding?.assertBinding(rejectedSession.accountId);
      const session = await provider.renewRejectedSession(rejectedSession, requestedScopes, signal);
      if (session) await binding?.assertBinding(session.account.id);
      return session;
    },
    onDidChangeSessions(listener) {
      return provider ? provider.onDidChangeSessions(() => listener({provider:{id:'zero-github'}})) : {dispose(){}};
    }
  };
}
function createAuthentication(api, onChange = () => {}, requestedScopes = scopes, preferredAccount, providerId = 'zero-github', binding) {
  const sessionScopes = Object.freeze([...requestedScopes]);
  // Supported native account hint; callers still enforce the captured account.
  const account = preferredAccount && Object.freeze({id:preferredAccount.id,label:preferredAccount.label});
  let current, revision = 0, disposed = false, unavailable = false, pendingRequests = 0, lastError;
  const verifiedSessions = new WeakMap();
  let queue = Promise.resolve();
  function request(options, expected, review) {
    pendingRequests++;
    const next = queue.then(async () => {
      if (disposed) return;
      const rejectedSession = options.rejectedSession;
      if (rejectedSession && (options.signal?.aborted || current && current.accountId !== rejectedSession.accountId)) return;
      let session;
      try {
        const lookupOptions = account ? {...options,account} : options;
        let source;
        if (rejectedSession && api.renewRejectedSession) {
          source = await api.renewRejectedSession(providerId, sessionScopes, rejectedSession, options.signal);
        } else if (expected && api.getSessionForOperation) {
          source = await api.getSessionForOperation(providerId, sessionScopes, expected, lookupOptions);
        } else {
          source = await api.getSession(providerId, sessionScopes, lookupOptions);
        }
        if (!source && rejectedSession && options.signal?.aborted) return;
        session = snapshot(source);
        if (session) verifiedSessions.set(session, source);
        unavailable = false; lastError = undefined;
      }
      catch (error) {
        if (rejectedSession && options.signal?.aborted) return;
        unavailable = true; lastError = error;
      }
      if (disposed) return;
      if (!same(current, session)) revision++;
      current = session; onChange();
      // Report this lookup's outcome before a queued provider event can refresh it.
      if (review && !session) throw reviewLookupError(lastError, review);
      return current;
    }).finally(() => {pendingRequests--;});
    queue = next.catch(() => {});
    return next;
  }
  const refresh = () => request({silent: true});
  function assertCurrentNow(ticket) {
    if (disposed || ticket.revision !== revision || !current || !same(ticket.session, current)) throw new Error(changedMessage);
    return current;
  }
  const subscription = api.onDidChangeSessions(event => {
    if (event.provider.id !== providerId || disposed) return;
    // Invalidate a pending review immediately, before asynchronous refresh.
    revision++; current = undefined; onChange();
    void refresh();
  });
  return {
    refresh,
    get busy() {return pendingRequests > 0;},
    async signIn(changeAccount = false) {
      if (binding && !await binding.ensureBinding()) throw new Error('Zero sign-in was cancelled or unavailable. Try again.');
      const session = await request({createIfNone: true, ...(changeAccount ? {clearSessionPreference: true} : {})});
      if (!session && ['workos-identity-binding', 'workos-grant-missing'].includes(lastError?.code)) throw lastError;
      if (!session) throw new Error(unavailable ? 'Zero sign-in was cancelled or unavailable. Use Sign in to Zero to try again. Local running still works.' : 'Sign in to Zero to upload. Local running still works.');
    },
    get status() {
      if (current) return `Signed in as ${current.label}`;
      if (lastError?.code === 'github-unavailable') return 'GitHub verification unavailable. Check your connection and try again.';
      return unavailable ? 'GitHub sign-in unavailable. Try Sign in to Zero; local running still works.' : 'Not signed in';
    },
    get verificationUnavailable() { return lastError?.code === 'github-unavailable'; },
    get signedIn() { return Boolean(current); },
    get sessionId() { return current?.id; },
    get revision() { return revision; },
    get accountId() { return current?.accountId; },
    get accountLabel() { return current?.label; },
    async capture() {
      await request({silent:true}, undefined, 'capture');
      if (!current) throw new Error(changedMessage);
      return Object.freeze({session: current, revision});
    },
    async renewRejected(ticket, signal) {
      if (!api.renewRejectedSession || !verifiedSessions.has(ticket.session)) throw new Error(changedMessage);
      signal?.throwIfAborted();
      const session = await request({silent:true, rejectedSession:ticket.session, signal}, undefined, 'capture');
      if (!session || !same(current, session)) throw new Error(changedMessage);
      return Object.freeze({session, revision});
    },
    async assertCurrent(ticket) {
      assertCurrentNow(ticket);
      await request({silent:true}, verifiedSessions.get(ticket.session), 'revalidate');
      return assertCurrentNow(ticket);
    },
    assertCurrentNow,
    invalidate() { revision++; current = undefined; onChange(); },
    dispose() { disposed = true; current = undefined; revision++; subscription.dispose(); }
  };
}
module.exports = {createAuthentication, ownedProviderApi, scopes};
