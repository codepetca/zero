'use strict';

const crypto = require('node:crypto');
const {constants} = require('node:fs');
const fs = require('node:fs/promises');
const path = require('node:path');
const {DETAILS_PATH, THUMBNAIL_PATH, MAX_DETAILS_BYTES, parsePublishDetails, encodePublishDetails} = require('./project-publish-details');
const {MAX_BYTES, checkThumbnail} = require('./web-publish-thumbnail');

const limits = {[DETAILS_PATH]:MAX_DETAILS_BYTES, [THUMBNAIL_PATH]:MAX_BYTES};
const sameBytes = (left, right) => left === right || Boolean(left && right && left.equals(right));
const changed = () => new Error('The publishing files changed after review. Review the project and choose Publish again.');

async function detailsDirectory(root) {
  const directory = path.join(root, 'zerohub');
  let stat;
  try { stat = await fs.lstat(directory); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (stat && (!stat.isDirectory() || stat.isSymbolicLink() || await fs.realpath(directory) !== directory))
    throw new Error('Use a normal zerohub folder inside your project before publishing.');
  return {directory, stat};
}

async function readLeaf(root, relative, optionalCover = false) {
  if (!(await detailsDirectory(root)).stat) return;
  const filename = path.join(root, relative);
  let expected;
  try { expected = await fs.lstat(filename); }
  catch (error) { if (error.code === 'ENOENT') return; throw error; }
  if (!expected.isFile()) {
    if (optionalCover) return null;
    throw new Error(`Use a regular file for ${relative} before publishing.`);
  }
  const handle = await fs.open(filename, constants.O_RDONLY | (constants.O_NOFOLLOW || 0) | (constants.O_NONBLOCK || 0));
  try {
    const actual = await handle.stat();
    if (!actual.isFile() || actual.dev !== expected.dev || actual.ino !== expected.ino) throw changed();
    const bytes = Buffer.alloc(Math.min(actual.size, limits[relative]) + 1);
    let length = 0;
    while (length < bytes.length) {
      const {bytesRead} = await handle.read(bytes, length, bytes.length - length, length);
      if (!bytesRead) break;
      length += bytesRead;
    }
    return bytes.subarray(0, length);
  } finally {
    await handle.close();
  }
}

async function readPublishDetails(root) {
  const [metadata, image] = await Promise.all([readLeaf(root, DETAILS_PATH),readLeaf(root, THUMBNAIL_PATH,true)]);
  return {
    metadata, image,
    title:metadata ? parsePublishDetails(metadata).title : undefined,
    thumbnail:image && checkThumbnail(image).valid ? image : undefined
  };
}

function publishDetailsChanges(before, selected, {title, generatedTitle}) {
  const changes = [];
  const choice = selected.title.trim();
  if (choice !== title) changes.push({path:DETAILS_PATH, before:before.metadata,
    bytes:encodePublishDetails(choice === generatedTitle ? null : choice)});
  if (selected.thumbnail && (!Buffer.isBuffer(selected.thumbnail) || !checkThumbnail(selected.thumbnail).valid))
    throw new Error('Choose a valid square PNG to publish as your cover.');
  if (!sameBytes(before.thumbnail, selected.thumbnail)) {
    if (before.image === null) throw new Error(`Move the existing ${THUMBNAIL_PATH} out of the way before choosing a new cover.`);
    changes.push({path:THUMBNAIL_PATH, before:before.image, bytes:selected.thumbnail});
  }
  return changes;
}

async function writePublishDetails(root, changes, assertCurrent, assertCurrentNow = () => {}) {
  await assertCurrent();
  const {directory, stat} = await detailsDirectory(root);
  if (!stat) {
    await assertCurrent();
    assertCurrentNow();
    await fs.mkdir(directory);
  }
  const reviewedDirectory = (await detailsDirectory(root)).stat;
  const verify = async change => {
    await assertCurrent();
    const current = (await detailsDirectory(root)).stat;
    if (!current || current.dev !== reviewedDirectory.dev || current.ino !== reviewedDirectory.ino ||
        !sameBytes(await readLeaf(root, change.path), change.before)) throw changed();
    assertCurrentNow();
  };
  for (const change of changes) await verify(change);
  let written = 0;
  try {
    for (const change of changes) {
      const target = path.join(root,change.path);
      if (!change.bytes) {
        await verify(change);
        await fs.unlink(target);
        written++;
        continue;
      }
      const scratch = path.join(directory,`.zero-details-${crypto.randomUUID()}.tmp`);
      try {
        await verify(change);
        await fs.writeFile(scratch,change.bytes,{flag:'wx'});
        await verify(change);
        if (change.before) await fs.rename(scratch,target);
        else await fs.link(scratch,target);
        written++;
      } finally {
        await fs.unlink(scratch).catch(error => { if (error.code !== 'ENOENT') throw error; });
      }
    }
  } catch (cause) {
    if (written) throw new Error('Some publish details were saved locally. Review them in Source Control before publishing again.',{cause});
    throw cause;
  }
}

async function matchesPublishBlob(root, tree, filename, bytes, git, {retainedManifest = false} = {}) {
  if (!tree) return false;
  const row = String(await git(root, ['ls-tree', '-z', tree, '--', filename])).replace(/\0$/, '');
  if (!bytes) return row === '';
  const matches = contents => {
    const oid = crypto.createHash(tree.length === 64 ? 'sha256' : 'sha1')
      .update(`blob ${contents.length}\0`).update(contents).digest('hex');
    const entry = `blob ${oid}\t${filename}`;
    return row === `100644 ${entry}` || (retainedManifest && row === `100755 ${entry}`);
  };
  // Git can check out the JSON with CRLF while keeping LF in the committed blob.
  return matches(bytes) || (retainedManifest && matches(Buffer.from(bytes.toString('utf8').replace(/\r\n/g,'\n'))));
}

async function assertRetainedPublishDetails(root, head, details, changes, git) {
  const reviewed = [[DETAILS_PATH, details.metadata], [THUMBNAIL_PATH, details.thumbnail]];
  for (const [filename, bytes] of reviewed) {
    if (!bytes || changes.some(change => change.path === filename)) continue;
    if (!await matchesPublishBlob(root,head,filename,bytes,git,{retainedManifest:filename === DETAILS_PATH}))
      throw new Error(`Commit and sync ${filename} on main before publishing. Check that Git is allowed to track it.`);
  }
}

async function assertPublishDetailsTree(root, tree, parent, changes, git) {
  const paths = String(await git(root,['diff-tree','-r','-z','--name-only','--no-renames',parent,tree,'--']))
    .split('\0').filter(Boolean);
  if (paths.length !== changes.length || paths.some(filename => !changes.some(change => change.path === filename)))
    throw new Error('Git staged files outside the publish details. Review the staged changes in Source Control.');
  for (const change of changes) {
    if (!await matchesPublishBlob(root,tree,change.path,change.bytes,git))
      throw new Error(`Git did not stage the reviewed ${change.path}. Check your Git attributes before publishing.`);
  }
}

module.exports = {readPublishDetails, publishDetailsChanges, writePublishDetails, assertRetainedPublishDetails, assertPublishDetailsTree};
