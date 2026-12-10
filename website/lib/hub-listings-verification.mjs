import {boundedJson, githubApiHeaders} from './hub-github-auth.mjs';
export {checkGitHubAppUserToken as checkListingToken} from './hub-github-auth.mjs';
import {canonicalPagesUrl, repositoryParts} from './hub-project-status.mjs';
import detailsRules from '../../extension/src/project-publish-details.js';
import {readVerifiedProjectPublishDetails} from './verified-project-publish-details.mjs';
import pagesChecks from '../../extension/src/web-pages-verification.js';

const {safePagesUrl, publicReadiness, boundedText} = pagesChecks;
const apiOrigin = 'https://api.github.com';
const workflow = '.github/workflows/zero-web.yml';
export const listingId = value => typeof value === 'string' && /^[1-9][0-9]{0,19}$/.test(value);
const safeNumber = value => Number.isSafeInteger(value) && value > 0;

export function listingReceipt(input) {
  if (!input || !listingId(input.repositoryId) || !repositoryParts(input.repositoryUrl) ||
      !safeNumber(Number(input.runId)) || typeof input.runId !== 'string' || !listingId(input.runId) ||
      typeof input.commit !== 'string' || !/^[a-f0-9]{40}$/.test(input.commit) ||
      typeof input.pagesUrl !== 'string' || input.pagesUrl.length > 2048) return null;
  return {repositoryId:input.repositoryId, repositoryUrl:input.repositoryUrl, runId:input.runId, commit:input.commit, pagesUrl:input.pagesUrl};
}

async function liveMarker(pagesUrl, readPublic, signal) {
  const proofUrl = new URL('zero-source-sha.txt', pagesUrl.endsWith('/') ? pagesUrl : pagesUrl + '/');
  const proof = await readPublic(proofUrl.href, {signal});
  return proof.ok ? boundedText(proof) : null;
}
const receiptMarker = ({commit,runId}) => commit + '\n' + runId;

function projectGitHubReader(repositoryUrl,{token,signal,fetchImpl}) {
  const root = apiOrigin + '/repos/' + repositoryUrl.slice('https://github.com/'.length);
  const headers = githubApiHeaders(token);
  if (!token) delete headers.Authorization;
  return async function read(suffix = '') {
    const response = await fetchImpl(root + suffix, {headers, redirect:'error', cache:'no-store', signal});
    if (response.status !== 200) {
      await response.body?.cancel();
      if ([401, 403, 404, 410].includes(response.status)) return null;
      throw new Error('GitHub repository unavailable');
    }
    return boundedJson(response, 65_536);
  };
}

function workflowRunDate(run, receipt) {
  if (!run || !safeNumber(run.id) || String(run.id) !== receipt.runId || !safeNumber(run.repository?.id) || String(run.repository.id) !== receipt.repositoryId ||
      run.head_sha !== receipt.commit || run.head_branch !== 'main' || ![workflow,workflow+'@main'].includes(run.path) || run.event !== 'workflow_dispatch' ||
      run.status !== 'completed' || run.conclusion !== 'success' ||
      typeof run.created_at !== 'string' || !Number.isFinite(Date.parse(run.created_at))) return null;
  return new Date(run.created_at);
}

async function verifyPagesWorkflow(receipt, read, readPublic, signal, {detectSuperseded=false}={}) {
  const [pages, run] = await Promise.all([read('/pages'), read('/actions/runs/' + receipt.runId)]);
  const runCreatedAt = workflowRunDate(run,receipt);
  const pagesUrl = safePagesUrl(pages?.html_url, pages?.cname);
  if (!runCreatedAt || !pagesUrl || pagesUrl !== receipt.pagesUrl || pages.public !== true || pages.build_type !== 'workflow' ||
      (!pages.cname && pagesUrl !== canonicalPagesUrl(receipt.repositoryUrl))) return null;
  // No GitHub credentials travel to the Pages host.
  const marker = await liveMarker(pagesUrl,readPublic,signal);
  signal.throwIfAborted();
  if (marker === receiptMarker(receipt)) return {pagesUrl,runCreatedAt};
  if (!detectSuperseded) return null;
  const current = /^([a-f0-9]{40})\n([1-9][0-9]{0,19})$/.exec(marker ?? '');
  if (!current || current[0] !== marker || current[2] === receipt.runId || !safeNumber(Number(current[2]))) return null;
  const [,commit,runId] = current;
  const newer = await read('/actions/runs/' + runId);
  const newerRunDate = workflowRunDate(newer,{...receipt,commit,runId});
  if (!newerRunDate || newerRunDate <= runCreatedAt || await liveMarker(pagesUrl,readPublic,signal) !== marker) return null;
  signal.throwIfAborted();
  return {superseded:true};
}

export async function verifyListingPublication(receipt, {account, token, signal, fetchImpl = fetch, readPublic = publicReadiness}) {
  const read = projectGitHubReader(receipt.repositoryUrl,{token,signal,fetchImpl});
  const repo = await read();
  const parts = repo && repositoryParts('https://github.com/' + repo.full_name);
  if (!parts || repo.full_name.toLowerCase() !== receipt.repositoryUrl.slice('https://github.com/'.length).toLowerCase() ||
      !safeNumber(repo.id) || String(repo.id) !== receipt.repositoryId || repo.private !== false ||
      !safeNumber(repo.owner?.id) || String(repo.owner.id) !== account || repo.owner.type !== 'User' ||
      typeof repo.owner.login !== 'string' || repo.owner.login.toLowerCase() !== parts.owner.toLowerCase() ||
      typeof repo.name !== 'string' || repo.name !== parts.repo) return null;
  const repositoryUrl = 'https://github.com/' + repo.full_name;
  const publication = await verifyPagesWorkflow({...receipt,repositoryUrl},read,readPublic,signal);
  if (!publication) return null;
  const details = await readVerifiedProjectPublishDetails({repositoryFullName:repo.full_name,commitSha:receipt.commit,includeThumbnail:false,token,signal,fetchImpl});
  signal.throwIfAborted();
  return {...receipt,repositoryUrl,title:details.title ?? detailsRules.suggestedTitle(repo.name),
    repositoryTitle:Object.hasOwn(details,'title'),author:repo.owner.login,...publication,...(details.thumbnail ? {thumbnail:details.thumbnail} : {})};
}

// The jam authority has already verified current public ownership by numeric ID.
export async function verifyLinkedProjectPublication(input, repository, {token,signal,fetchImpl=fetch,readPublic=publicReadiness}) {
  const receipt=listingReceipt({...input,repositoryUrl:'https://github.com/'+repository.fullName});
  if(!receipt || repository.id!==receipt.repositoryId)return null;
  const verified=await verifyPagesWorkflow(receipt,projectGitHubReader(receipt.repositoryUrl,{token,signal,fetchImpl}),readPublic,signal,{detectSuperseded:true});
  if (!verified || verified.superseded) return verified;
  const details = await readVerifiedProjectPublishDetails({repositoryFullName:repository.fullName,commitSha:receipt.commit,token,signal,fetchImpl});
  signal.throwIfAborted();
  return {...verified,commit:receipt.commit,runId:receipt.runId,...details};
}

// The Jam Pages reader must use requireWorkflow so it binds numeric ownership,
// public workflow mode and the configured Pages URL before these public probes.
export async function verifyJamListingPublication(candidate, {signal, readPages, fetchImpl=fetch, readPublic=publicReadiness}) {
  const receipt = listingReceipt(candidate);
  if (!receipt || !listingId(candidate.accountId) || typeof candidate.title !== 'string' ||
      typeof candidate.author !== 'string' || !URL.canParse(receipt.pagesUrl)) return null;
  const title = Array.from(candidate.title.trim()).slice(0, 100).join('');
  const {repositoryId, repositoryUrl, pagesUrl, runId} = receipt;
  const {owner} = repositoryParts(repositoryUrl);
  if (!title || title.includes('\u0000') || candidate.author.toLowerCase() !== owner.toLowerCase() ||
      safePagesUrl(pagesUrl,new URL(pagesUrl).hostname) !== pagesUrl) return null;
  const binding = await readPages({id:repositoryId,url:repositoryUrl,ownerId:candidate.accountId},pagesUrl,{signal});
  signal.throwIfAborted();
  if (binding?.status !== 'verified' || binding.repositoryId !== repositoryId || binding.ownerId !== candidate.accountId ||
      binding.pagesUrl !== pagesUrl) return null;
  // The known run is on a public repository. This request and the Pages
  // marker probe need no installation credentials.
  const read = projectGitHubReader(repositoryUrl,{signal,fetchImpl});
  const runCreatedAt = workflowRunDate(await read('/actions/runs/' + runId), receipt);
  signal.throwIfAborted();
  if (!runCreatedAt || await liveMarker(pagesUrl,readPublic,signal) !== receiptMarker(receipt)) return null;
  signal.throwIfAborted();
  return {...receipt,title,author:candidate.author,repositoryTitle:candidate.repositoryTitle === true,runCreatedAt};
}

// Keep public Play links on GitHub-controlled addresses. The owner still
// sees their verified custom address in My Projects.
export async function publicListingPlayUrl(entry, {signal, readPublic = publicReadiness}) {
  const canonical = canonicalPagesUrl(entry.repositoryUrl);
  if (!canonical || canonical !== entry.pagesUrl) return;
  try {
    // A canonical Pages address can start redirecting after publication.
    // publicReadiness accepts only a direct 200 and never follows redirects.
    const probeSignal = AbortSignal.any([signal, AbortSignal.timeout(2500)]);
    if (await liveMarker(canonical,readPublic,probeSignal) === receiptMarker(entry)) return canonical;
  } catch { /* Keep the repository card if Play cannot be confirmed. */ }
}

// A failed marker is not proof that the page is broken: it can also be a
// different publication or an unavailable provider. Only a direct 404/410
// from the canonical page is definitive. Never grant Play on page status alone.
export async function observeListingPlay(entry, {signal, readPublic=publicReadiness, pageReader}) {
  const canonical = canonicalPagesUrl(entry.repositoryUrl);
  if (!canonical || canonical !== entry.pagesUrl || typeof pageReader !== 'function') return {siteStatus:'unknown'};
  let markerMatches = false;
  try {
    const probeSignal = AbortSignal.any([signal, AbortSignal.timeout(2500)]);
    markerMatches = await liveMarker(canonical,readPublic,probeSignal) === receiptMarker(entry);
  } catch { /* A missing marker or provider failure does not establish health. */ }
  if (signal.aborted) return {siteStatus:'unknown'};
  let pageStatus = 'unknown';
  try { pageStatus = await pageReader(canonical,{signal}); } catch { /* Advisory only. */ }
  if (pageStatus === 'unreachable') return {siteStatus:'unreachable'};
  return {siteStatus:markerMatches && pageStatus === 'reachable' ? 'reachable' : 'unknown'};
}
