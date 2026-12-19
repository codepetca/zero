// CI only. The published Drawing Pad includes the original source JARs under
// licenses/. Trust only the candidate builder's checked-in filenames and hashes.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import builder from '../extension/src/project-builder.js';
import {projectBuilderFilesSync} from './prepare-project-builder.mjs';

const source = 'https://codepetca.github.io/zero-drawing-pad/licenses/sources/';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const limit = 16 * 1024 * 1024;

async function download(file) {
  const response = await fetch(source + file, {redirect:'error', signal:AbortSignal.timeout(30000)});
  if (!response.ok) throw new Error(file + ' HTTP ' + response.status);
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    assert.ok(size <= limit, 'WebFX download exceeds limit');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function seedSources(root, folders, entries, get = download) {
  const directories = [];
  for (const folder of folders) {
    let current = root;
    for (const part of folder.split(path.sep)) {
      assert.match(part, /^[a-zA-Z0-9_.-]+$/);
      assert.ok(part !== '..' && part !== '.');
      current = path.join(current, part);
      await fs.mkdir(current).catch(error => { if (error.code !== 'EEXIST') throw error; });
      assert.ok((await fs.lstat(current)).isDirectory(), 'Unsafe compiler cache directory');
    }
    directories.push(current);
  }
  for (const {file, sha256} of entries) {
    assert.match(file, /^webfx-[a-zA-Z0-9_.-]+-sources\.jar$/);
    const missing = [];
    let bytes;
    for (const directory of directories) {
      const target = path.join(directory, file);
      const stat = await fs.lstat(target).catch(error => { if (error.code !== 'ENOENT') throw error; });
      if (!stat) { missing.push(target); continue; }
      assert.ok(stat.isFile() && stat.size <= limit, 'Unsafe compiler cache file');
      bytes = await fs.readFile(target);
      assert.equal(digest(bytes), sha256, 'Cached WebFX checksum mismatch: ' + file);
    }
    if (!missing.length) continue;
    bytes ??= await get(file);
    assert.equal(digest(bytes), sha256, 'WebFX checksum mismatch: ' + file);
    for (const target of missing) await fs.writeFile(target, bytes, {flag:'wx'});
  }
}

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const files = projectBuilderFilesSync();
  const json = name => JSON.parse(files.find(file => file.path === name).bytes);
  const manifest = json('builder.json');
  const cache = builder._test.builderCacheRoot('.verification/older-coin-game/cache', {files, manifest}, process.platform);
  const {webfx} = json('src/web-export/toolchain-lock.json');
  await seedSources(process.cwd(), [
    path.join(cache, manifest.closureSha256, 'artifacts'),
    '.verification/web-export-checks/cache/artifacts'
  ], webfx);
  console.log('Verified ' + webfx.length + ' WebFX sources for both browser builds.');
}
