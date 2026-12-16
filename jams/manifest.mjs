// Browser-safe manifest contract shared by preparation and official intake.
export class JamError extends Error {
  constructor(status, message) { super(message); this.name = 'JamError'; this.status = status; }
}
export const fail = (status, message) => { throw new JamError(status, message); };

export function object(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
export function keys(value, allowed, required = allowed) {
  if (!object(value) || Object.keys(value).some(key => !allowed.includes(key)) || required.some(key => !Object.hasOwn(value,key))) fail(400,'Invalid fields.');
}
export function text(value, max, optional = false) {
  if (typeof value !== 'string' || value.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value) || !optional && !value.trim()) fail(400,'Invalid text.');
  return value.trim();
}
export function httpsUrl(value) {
  if (typeof value !== 'string' || value.length > 2048 || /[\s\\\u0000-\u001f\u007f]/.test(value)) fail(400,'Use a public HTTPS URL.');
  let url; try { url = new URL(value); } catch { fail(400,'Use a public HTTPS URL.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !url.hostname.includes('.') || url.hostname.endsWith('.') || url.hostname === 'localhost' || url.hostname.endsWith('.localhost') || url.hostname.endsWith('.local') || /^\d+(?:\.\d+){3}$/.test(url.hostname) || url.hostname.includes(':')) fail(400,'Use a public HTTPS URL.');
  return url.href;
}

// Built-in look presets. Only these IDs are stored; Zero ships every image, so
// jam pages never load creator-supplied or third-party image URLs.
export const JAM_THEME_IDS = Object.freeze(['violet','ocean','sunset','forest','candy','midnight']);
export const JAM_BACKDROP_IDS = Object.freeze(['stars','pixels','grid','waves','confetti','plain']);
const scheduleFields = ['registrationOpensAt','registrationClosesAt','startsAt','submissionsOpenAt','submissionsCloseAt'];
const optionalDeadlines = ['testPublishDueAt','lateSubmissionsCloseAt'];
export const JAM_SCHEDULE_FIELDS = Object.freeze([...scheduleFields,'galleryRevealAt',...optionalDeadlines]);

function scheduleInstant(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(date) || !Number.isFinite(Date.parse(date))) {
    fail(400,'Use valid ISO UTC schedule dates.');
  }
  const normalized = new Date(date).toISOString();
  if (normalized.replace('.000Z','Z') !== date.replace('.000Z','Z')) fail(400,'Use valid ISO UTC schedule dates.');
  return normalized;
}

export function scheduleChangesData(input) {
  keys(input,JAM_SCHEDULE_FIELDS,[]);
  const fields = Object.keys(input);
  if (!fields.length) fail(400,'Change at least one schedule date.');
  return Object.fromEntries(fields.map(field => [field,optionalDeadlines.includes(field)&&input[field]===null?null:scheduleInstant(input[field])]));
}

function styleData(value) {
  keys(value,['theme','backdrop']);
  if (!JAM_THEME_IDS.includes(value.theme) || !JAM_BACKDROP_IDS.includes(value.backdrop)) fail(400,'Choose a listed jam theme and background.');
  return {theme:value.theme,backdrop:value.backdrop};
}

export function manifestData(input) { return normalizedManifest(input,false); }
export function hostedManifestData(input) { return normalizedManifest(input,true); }
function normalizedManifest(input,hosted) {
  const fields=['schema','templateVersion','type','title','summary','theme','rules','eligibility',...(hosted?[]:['websiteUrl']),'timezone','schedule'];
  keys(input,hosted?[...fields,'style']:fields,fields);
  if (input.schema !== 1 || input.templateVersion !== '1.0.0' || !['game','app'].includes(input.type)) fail(400,'Unsupported jam manifest.');
  const timezone = text(input.timezone,100);
  try { new Intl.DateTimeFormat('en',{timeZone:timezone}).format(); } catch { fail(400,'Use an IANA timezone.'); }
  const hasReveal=Object.hasOwn(input.schedule||{},'galleryRevealAt');
  keys(input.schedule,JAM_SCHEDULE_FIELDS,hosted?[...scheduleFields,'galleryRevealAt']:scheduleFields);
  const schedule = {}, times = {};
  for (const key of JAM_SCHEDULE_FIELDS.filter(field=>Object.hasOwn(input.schedule,field))) {
    schedule[key] = scheduleInstant(input.schedule[key]);
    times[key] = Date.parse(schedule[key]);
  }
  if (!(times.registrationOpensAt < times.registrationClosesAt && times.registrationOpensAt <= times.startsAt && times.startsAt <= times.submissionsOpenAt && times.submissionsOpenAt < times.submissionsCloseAt && times.registrationClosesAt <= times.submissionsCloseAt)) fail(400,'Jam schedule boundaries are inconsistent.');
  if (times.testPublishDueAt!==undefined) {
    if(input.type!=='game'||!(times.submissionsOpenAt<times.testPublishDueAt&&times.testPublishDueAt<times.submissionsCloseAt)) fail(400,'The test publish deadline must be between submissions opening and closing.');
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en',{timeZone:timezone,hourCycle:'h23',minute:'2-digit',second:'2-digit'}).formatToParts(times.testPublishDueAt).map(part=>[part.type,part.value]));
    if(parts.minute!=='00'||parts.second!=='00'||times.testPublishDueAt%1000!==0) fail(400,'Choose a whole hour for the test publish deadline.');
  }
  if (times.lateSubmissionsCloseAt!==undefined &&
      (!hosted || input.type!=='game' || times.lateSubmissionsCloseAt<=times.submissionsCloseAt))
    fail(400,'Choose a late submission deadline after the regular Game Jam deadline.');
  if(hasReveal&&times.galleryRevealAt<=times.submissionsCloseAt)fail(400,'The gallery reveal must be after the submission deadline.');
  return {schema:1,templateVersion:'1.0.0',type:input.type,title:text(input.title,120),summary:text(input.summary,1000),theme:text(input.theme,1000),rules:text(input.rules,8000),eligibility:text(input.eligibility,2000),...(hosted?{}:{websiteUrl:httpsUrl(input.websiteUrl)}),timezone,schedule,...(hosted&&Object.hasOwn(input,"style")?{style:styleData(input.style)}:{})};
}
