'use strict';

const {validPublishTitle} = require('./project-publish-details');
const {boundedText} = require('./web-pages-verification');

async function readLegacyHubTitle({authentication, ticket, repositoryId, signal, request=globalThis.fetch}) {
  if (!/^[1-9][0-9]{0,19}$/.test(repositoryId ?? '')) return;
  const {accessToken} = authentication.assertCurrentNow(ticket);
  const url = new URL('https://zero.codepet.ca/api/hub/listings');
  url.searchParams.set('repositoryId',repositoryId);
  try {
    const response = await request(url.href, {redirect:'error',cache:'no-store',
      signal:AbortSignal.any([signal,AbortSignal.timeout(3500)]),headers:{Authorization:'Bearer '+accessToken}});
    if (!response.ok) {
      await response.body?.cancel();
      return;
    }
    const value = JSON.parse(await boundedText(response, 2048));
    if (value?.repositoryId === repositoryId && validPublishTitle(value.title)) return value.title;
  } catch {
    // Existing Hub titles stay in effect until a student explicitly changes the name.
  }
}

function createHubPublishListing(authentication, request = globalThis.fetch) {
  return async function listPublication(saved, {signal, beforeSend}) {
    const {resume, sha, account, url} = saved;
    if (!Number.isSafeInteger(resume?.repositoryId) || !Number.isSafeInteger(resume.runId)) return {status:'pending'};
    try {
      const capability = await request('https://zero.codepet.ca/api/hub/listings/capability', {
        redirect:'error', signal:AbortSignal.any([signal, AbortSignal.timeout(5000)])
      });
      if (!capability.ok || (await capability.json()).enabled !== true) return {status:'unavailable'};
      const body = JSON.stringify({action:'publish', repositoryId:String(resume.repositoryId),
        repositoryUrl:resume.repository, runId:String(resume.runId), commit:sha, pagesUrl:url});
      const send = (ticket, rejectedToken) => {
        signal.throwIfAborted();
        beforeSend();
        const {accountId, accessToken} = authentication.assertCurrentNow(ticket);
        if (String(accountId) !== String(account) || accessToken === rejectedToken) return;
        const pending = request('https://zero.codepet.ca/api/hub/listings', {
          method:'POST', redirect:'error', signal:AbortSignal.any([signal, AbortSignal.timeout(14_000)]),
          headers:{'Content-Type':'application/json', Authorization:'Bearer ' + accessToken}, body
        });
        return {accessToken, pending};
      };
      const ticket = await authentication.capture();
      const first = send(ticket);
      if (!first) return {status:'pending'};
      let response = await first.pending;
      const signInRequired = {status:'sign-in-required'};
      if (response.status === 401) {
        const rejection = await response.json().catch(() => null);
        signal.throwIfAborted();
        beforeSend();
        // Renew a token rejected by GitHub, or use a replacement from a concurrent
        // reconnect. A generic 401 alone does not authorize forced renewal.
        const replacement = await (rejection?.code === 'github-user-token-rejected' && authentication.renewRejected
          ? authentication.renewRejected(ticket, signal) : authentication.capture()).catch(() => null);
        const retry = replacement && send(replacement, first.accessToken);
        if (!retry) return signInRequired;
        response = await retry.pending;
        if (response.status === 401) return signInRequired;
      }
      if (response.status === 404) return {status:'unavailable'};
      if (!response.ok) return {status:'pending'};
      const result = await response.json();
      if (result.status === 'listed' || result.status === 'unlisted') return result;
    } catch { /* Pages publication already succeeded. Retry listing on the next Publish action. */ }
    return {status:'pending'};
  };
}

module.exports = {createHubPublishListing,readLegacyHubTitle};
