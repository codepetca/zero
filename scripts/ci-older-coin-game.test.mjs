import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import format from '../extension/src/project-builder-format.js';
import host from '../extension/src/project-builder.js';
import upgrade from '../extension/src/project-builder-upgrade.js';
import {projectBuilderFilesSync} from './prepare-project-builder.mjs';
import {verifyCopies} from './verify-older-coin-game.mjs';

// The CI routing tests use the real hash gate and updater. The browser lane
// separately compiles and plays the pinned release in Chrome.
async function fixture(t, change) {
  const work = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'zero-coin-routing-'));
  t.after(() => fs.rm(work, {recursive: true, force: true}));
  const files = projectBuilderFilesSync();
  for (const file of files) {
    const dest = path.join(work, 'fixture/.zero-build', file.path);
    await fs.mkdir(path.dirname(dest), {recursive: true});
    await fs.writeFile(dest, file.bytes);
  }
  if (change) {
    files.find(file => file.path === 'README.md').bytes = Buffer.from('Different candidate fixture');
    const manifest = format.createBuilderManifest(files.filter(file => file.path !== 'builder.json'));
    files.find(file => file.path === 'builder.json').bytes = Buffer.from(JSON.stringify(manifest));
  }
  const extensionPath = path.join(work, 'extension');
  const asset = path.join(extensionPath, upgrade.BUNDLED_BUILDER_PATH);
  await fs.mkdir(path.dirname(asset), {recursive: true});
  await fs.writeFile(asset, JSON.stringify(files.map(file => ({path: file.path, content: file.bytes.toString('base64')}))));
  return {work, extensionPath, report: {original: {}, updated: {}}};
}

test('the real update requirement applies the candidate to a separate pristine copy', async t => {
  const options = await fixture(t, true);
  const builder = host.createProjectBuilder({isTrusted: () => true, extensionPath: options.extensionPath});
  const builds = [], played = [];
  await verifyCopies({...options, build: async root => {
    builds.push(path.basename(root));
    if (path.basename(root) === 'original') return builder.ensureValidatedExport({projectRoot: root, explicitAction: true});
    const saved = await host.readSavedBuilder(root);
    return {profileHash: saved.profileHash, sitePath: root};
  }, play: async site => { played.push(path.basename(site)); }});
  assert.deepEqual(builds, ['original', 'updated']);
  assert.deepEqual(played, ['updated']);
  assert.deepEqual(options.report, {original: {build: 'Update required'}, updated: {action: 'Applied', build: 'Passed', play: 'Passed'}});
});

test('compiler and gameplay failures stay visible on the original copy', async t => {
  for (const stage of ['build', 'play']) {
    const options = await fixture(t, false);
    const build = async root => {
      if (stage === 'build') throw Error('compiler failed');
      return {profileHash: (await host.readSavedBuilder(root)).profileHash, sitePath: root};
    };
    await assert.rejects(verifyCopies({...options, build, play: async () => {throw Error('game failed');}}), /failed/);
    assert.equal(options.report.original[stage], 'Failed');
    assert.equal(options.report.updated.action, undefined);
    await assert.rejects(fs.stat(path.join(options.work, 'updated')), {code: 'ENOENT'});
  }
});
