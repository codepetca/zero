import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import projectBuilder from '../extension/src/project-builder.js';
import upgrade from '../extension/src/project-builder-upgrade.js';
import {readBuilderTreeSync} from './prepare-project-builder.mjs';
import {projectBuilderAssetBytes} from './prepare-extension-assets.mjs';
import {fixtureVersion, playCoinGame, prepareCoinGame} from './older-coin-game-fixture.mjs';
import {seedMavenRangeMetadata} from './ci-browser-maven-metadata.mjs';

const repo = fileURLToPath(new URL('../', import.meta.url));
const cacheRoot = path.join(repo, '.verification/older-coin-game/cache');
const savedHash = root => projectBuilder._test.digest(readBuilderTreeSync(path.join(root, '.zero-build')));

// Only the editor's explicit update-required result permits trying the second copy.
export async function verifyCopies({work, extensionPath, report, build, play = playCoinGame}) {
  const fixture = path.join(work, 'fixture');
  const original = path.join(work, 'original');
  const releasedHash = savedHash(fixture);
  const candidate = await upgrade.loadBundledBuilder(extensionPath);
  const host = projectBuilder.createProjectBuilder({isTrusted: () => true, extensionPath});
  const exportProject = build ?? (async projectRoot => {
    // Only an editor that still accepts the original 0.5.91 builder may seed its historical ranges.
    if (candidate.profileHash === releasedHash && process.env.ZERO_CI_PIN_BROWSER_MAVEN_RANGES === '1') {
      const saved = await projectBuilder.readSavedBuilder(projectRoot);
      const builderCache = projectBuilder._test.builderCacheRoot(cacheRoot, saved, process.platform);
      const catalogue = saved.files.find(file => file.path === 'src/web-export/compatibility/maven-artifacts.json');
      await seedMavenRangeMetadata(path.join(builderCache, saved.manifest.closureSha256, 'repository'), JSON.parse(catalogue.bytes));
    }
    return host.ensureValidatedExport({
      projectRoot, cacheRoot, explicitAction: true, onProgress: message => console.log(message),
    });
  });
  async function buildAndPlay(root, expectedHash, row, allowUpdate) {
    row.build = 'Failed';
    let result;
    try {
      result = await exportProject(root);
      assert.equal(result.profileHash, expectedHash, 'Export receipt identifies different tools');
    } catch (error) {
      if (!allowUpdate || error.code !== 'ZERO_BUILDER_UPDATE_REQUIRED') throw error;
    } finally {
      assert.equal(savedHash(root), expectedHash, 'Build changed the saved browser tools');
    }
    if (!result) {
      row.build = 'Update required';
      return false;
    }
    row.build = 'Passed';
    row.play = 'Failed';
    await play(result.sitePath);
    row.play = 'Passed';
    return true;
  }
  await fs.cp(fixture, original, {recursive: true});
  if (await buildAndPlay(original, releasedHash, report.original, true)) {
    report.updated.action = 'Unnecessary';
    return;
  }
  assert.notEqual(releasedHash, candidate.profileHash, 'Zero requested an update for identical tools');
  const updated = path.join(work, 'updated');
  await fs.cp(fixture, updated, {recursive: true});
  report.updated.action = 'Failed';
  const plan = await upgrade.planUpgrade({projectRoot: updated, extensionPath});
  assert.equal(plan.oldProfileHash, releasedHash);
  assert.equal(plan.newProfileHash, candidate.profileHash);
  await upgrade.applyUpgrade(plan);
  assert.equal(savedHash(updated), candidate.profileHash);
  report.updated.action = 'Applied';
  await buildAndPlay(updated, candidate.profileHash, report.updated, false);
  assert.equal(savedHash(original), releasedHash);
}

function summary(report) {
  return [
    '### Older Coin Game · Zero ' + fixtureVersion,
    '',
    '| Project copy | Tool update | Browser build | Chrome play |',
    '| --- | --- | --- | --- |',
    '| Original tools | None | ' + report.original.build + ' | ' + report.original.play + ' |',
    '| Second copy | ' + report.updated.action + ' | ' + report.updated.build + ' | ' + report.updated.play + ' |',
    '',
  ].join('\n');
}

async function main() {
  const work = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'zero-older-coin-'));
  const extensionPath = path.join(work, 'extension');
  const asset = path.join(extensionPath, upgrade.BUNDLED_BUILDER_PATH);
  const report = {original: {build: 'Not run', play: 'Not run'}, updated: {action: 'Not attempted', build: 'Not run', play: 'Not run'}};
  try {
    await fs.mkdir(path.dirname(asset), {recursive: true});
    await fs.writeFile(asset, projectBuilderAssetBytes(repo));
    await prepareCoinGame(path.join(work, 'fixture'));
    await verifyCopies({work, extensionPath, report});
  } finally {
    const text = summary(report);
    console.log(text);
    if (process.env.GITHUB_STEP_SUMMARY) await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, text + '\n');
    await fs.rm(work, {recursive: true, force: true});
  }
}

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) await main();
