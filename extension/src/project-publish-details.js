'use strict';

const DETAILS_PATH = 'zerohub/project.json';
const THUMBNAIL_PATH = 'zerohub/thumbnail.png';
const MAX_TITLE_LENGTH = 100;
const MAX_DETAILS_BYTES = 2048;

function suggestedTitle(repository) {
  const slug = String(repository ?? '').split('/').at(-1);
  return slug.split(/[-_]+/).filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ') || slug;
}

function validPublishTitle(title) {
  return typeof title === 'string' && Boolean(title.trim()) &&
    Array.from(title.trim()).length <= MAX_TITLE_LENGTH && !/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(title);
}

function parsePublishDetails(bytes) {
  const invalid = () => new Error(`Use a valid public project name in ${DETAILS_PATH}.`);
  if (bytes.byteLength > MAX_DETAILS_BYTES) throw invalid();
  let details;
  try {
    details = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes));
  } catch {
    throw invalid();
  }
  if (!details || details.schema !== 1 || !Object.hasOwn(details, 'title') ||
      Object.keys(details).length !== 2 || (details.title !== null && !validPublishTitle(details.title))) throw invalid();
  return {title:details.title === null ? null : details.title.trim()};
}

function encodePublishDetails(title) {
  const bytes = Buffer.from(JSON.stringify({schema:1,title}, null, 2) + '\n');
  parsePublishDetails(bytes);
  return bytes;
}

module.exports = {DETAILS_PATH,THUMBNAIL_PATH,MAX_TITLE_LENGTH,MAX_DETAILS_BYTES,suggestedTitle,
  validPublishTitle,parsePublishDetails,encodePublishDetails};
