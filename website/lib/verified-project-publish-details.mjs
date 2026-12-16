// Read only fixed project-owned paths from the already verified publication.
// Neither a mutable branch nor a download_url from repository content is used.
import {createHash} from 'node:crypto';
import {boundedJson, githubApiHeaders} from './hub-github-auth.mjs';
import {repositoryParts} from './hub-project-status.mjs';
import detailsRules from '../../extension/src/project-publish-details.js';
import thumbnailRules from '../../extension/src/web-publish-thumbnail.js';
const {DETAILS_PATH, THUMBNAIL_PATH, suggestedTitle, parsePublishDetails, MAX_DETAILS_BYTES} = detailsRules;
const {MAX_BYTES, checkThumbnail} = thumbnailRules;
const SHA = /^[a-f0-9]{40}$/;
const gitBlob = bytes => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
const invalidFile = () => Object.assign(new Error('Invalid project publishing file'),{code:'publishing-file-invalid'});
const validRepository = name => typeof name === 'string' && !!repositoryParts('https://github.com/' + name);

async function contents(repositoryFullName, commitSha, path, limit, {token,signal,fetchImpl=fetch}) {
  if (!validRepository(repositoryFullName) || !SHA.test(commitSha)) throw new Error('Invalid publication identity');
  const response = await fetchImpl(`https://api.github.com/repos/${repositoryFullName}/contents/${path}?ref=${commitSha}`,
    {headers:githubApiHeaders(token),redirect:'error',cache:'no-store',signal});
  if (response.status === 404) { await response.body?.cancel(); return null; }
  if (response.status !== 200) { await response.body?.cancel(); throw new Error('Project publishing details unavailable'); }
  let file;
  try { file = await boundedJson(response, Math.ceil(limit * 1.4) + 8192); }
  catch(error) { if (error instanceof SyntaxError || error.message === 'Oversized GitHub response') throw invalidFile(); throw error; }
  if (file?.type !== 'file' || file.path !== path || !SHA.test(file.sha) ||
      file.encoding !== 'base64' || !Number.isInteger(file.size) || file.size < 1 || file.size > limit ||
      typeof file.content !== 'string')
    throw invalidFile();
  // GitHub wraps Base64 and includes a final LF after padding.
  const encoded = file.content.replace(/[\r\n]/g,'');
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) throw invalidFile();
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.toString('base64') !== encoded) throw invalidFile();
  if (bytes.length !== file.size || bytes.length > limit || gitBlob(bytes) !== file.sha)
    throw invalidFile();
  return {bytes,sha:file.sha};
}

export async function readVerifiedProjectPublishDetails({repositoryFullName,commitSha,includeThumbnail=true,...options}) {
  const [details,thumbnail] = await Promise.all([
    contents(repositoryFullName,commitSha,DETAILS_PATH,MAX_DETAILS_BYTES,options),
    includeThumbnail ? contents(repositoryFullName,commitSha,THUMBNAIL_PATH,MAX_BYTES,options).catch(error=>{
      if (error.code === 'publishing-file-invalid') return null;
      throw error; // A provider failure is not proof that committed art is absent.
    }) : null
  ]);
  const result = {};
  if (details) result.title = parsePublishDetails(details.bytes).title ?? suggestedTitle(repositoryFullName);
  // Invalid optional artwork falls back to the generated card pattern.
  if (thumbnail && checkThumbnail(thumbnail.bytes).valid)
    result.thumbnail = {repositoryFullName,commitSha,path:THUMBNAIL_PATH,sha:thumbnail.sha};
  return result;
}

async function rawThumbnail(repositoryFullName,commitSha,{signal,fetchImpl=fetch}={}) {
  if (!validRepository(repositoryFullName) || !SHA.test(commitSha)) throw new Error('Invalid publication identity');
  // No GitHub credential travels to the raw content origin.
  const response=await fetchImpl(`https://raw.githubusercontent.com/${repositoryFullName}/${commitSha}/${THUMBNAIL_PATH}`,
    {redirect:'error',cache:'no-store',signal});
  if(response.status!==200){await response.body?.cancel();return null;}
  const declared=response.headers.get('content-length');
  if (declared!==null && (!/^[0-9]+$/.test(declared) || Number(declared)>MAX_BYTES)) {
    await response.body?.cancel(); return null;
  }
  const reader=response.body?.getReader();
  if(!reader)return null;
  let size=0;
  const chunks=[];
  try {
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.length;
      if(size>MAX_BYTES)return null;
      chunks.push(value);
    }
  } finally {await reader.cancel().catch(()=>{});}
  const bytes=Buffer.concat(chunks);
  return checkThumbnail(bytes).valid?bytes:null;
}

export async function readVerifiedProjectThumbnail(identity, options={}) {
  if (!identity || identity.path !== THUMBNAIL_PATH || !SHA.test(identity.sha)) throw new Error('Invalid thumbnail identity');
  const bytes=await rawThumbnail(identity.repositoryFullName,identity.commitSha,options).catch(()=>null);
  return bytes && gitBlob(bytes)===identity.sha ? bytes : null;
}

// A listed commit is already a verified publication. This lazy read keeps
// thumbnail work out of gallery enumeration and works for older publications.
export async function readProjectPublicationThumbnail(repositoryFullName,commitSha,options={}) {
  return rawThumbnail(repositoryFullName,commitSha,options).catch(()=>null);
}
