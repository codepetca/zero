import {hubPlayResponse} from './hub-play.mjs';
import {parseHubPlayQuery} from './hub-play-selector.mjs';

function redirect(location) {
  return new Response(null, {status:302,headers:{
    Location:location,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'
  }});
}

function openCountRequest(request, selection, projectId) {
  const headers = request.headers;
  // Count same-origin browser navigations from the Hub and retry page.
  if (request.method !== 'GET' || headers.get('sec-fetch-site') !== 'same-origin' ||
      headers.get('sec-fetch-mode') !== 'navigate' || headers.get('sec-fetch-dest') !== 'document' ||
      headers.has('sec-purpose') || headers.has('purpose')) return;
  if (selection.action || selection.lane === 'jam') return;
  const body = selection.lane === 'listing' ? {ref:selection.ref} : projectId && {id:projectId};
  if (!body) return;
  const endpoint = new URL('/api/hub/opens',request.url);
  return new Request(endpoint,{method:'POST',body:JSON.stringify(body),headers:{
    'Content-Type':'application/json',Origin:endpoint.origin,'Sec-Fetch-Site':'same-origin'
  }});
}

/**
 * @param {Request} request
 * @param {{resolve?: (request: Request) => Response | Promise<Response>, onOpen?: (request: Request) => void}} [options]
 */
export async function hubPlayNavigationResponse(request, {resolve=hubPlayResponse, onOpen}={}) {
  const selection = parseHubPlayQuery(new URL(request.url).searchParams);
  if (!selection) return redirect('/hub/play/unavailable');

  // Use the foreground resolver with the same fresh checks as the old launcher.
  const response = await resolve(new Request(request.url,{signal:request.signal}));
  const result = response.ok ? await response.json() : null;
  const destination = typeof result?.url === 'string' && URL.canParse(result.url) ? new URL(result.url) : null;
  if (destination?.protocol === 'https:' && !destination.username && !destination.password) {
    try {
      const countRequest = onOpen && openCountRequest(request,selection,result.projectId);
      if (countRequest) onOpen(countRequest);
    } catch { /* Metrics are best-effort and must preserve the redirect. */ }
    return redirect(destination.href);
  }

  const retry = new URLSearchParams({ref:selection.ref});
  if (selection.action) retry.set('action',selection.action);
  if (result?.siteStatus === 'unreachable') retry.set('offline','1');
  return redirect('/hub/play/unavailable?' + retry);
}
