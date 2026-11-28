import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {appendFileSync, cpSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {zipSync} from 'fflate';
import {projectBuilderFilesSync} from './prepare-project-builder.mjs';

test('browser tool CI reports released and PR-base differences after an intentional change', t => {
  const repo = fileURLToPath(new URL('../', import.meta.url));
  const cwd = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'zero-browser-impact-')));
  t.after(() => rmSync(cwd, {recursive: true, force: true}));
  const script = 'scripts/check-browser-tools.mjs';
  const baseline = 'scripts/browser-tools-baseline.json';
  for (const file of [script, baseline, 'scripts/prepare-project-builder.mjs', 'extension/src',
    'framework/project-builder', 'release/sharing.json', 'LICENSE', 'node_modules/fflate']) {
    cpSync(path.join(repo, file), path.join(cwd, file), {recursive: true});
  }
  const git = args => execFileSync('git', args, {cwd, stdio: 'pipe'});
  git(['init', '--quiet']);
  git(['add', baseline]);
  git(['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '--quiet', '-m', 'Previous reviewed tools']);
  const check = (args, status, messages = []) => {
    const result = spawnSync(process.execPath, [script, ...args], {cwd, encoding: 'utf8'});
    const output = result.stdout + result.stderr;
    assert.equal(result.status, status, output);
    for (const message of messages) assert.ok(output.includes(message), output);
  };
  const asset = projectBuilderFilesSync({sourceRoot: cwd}).map(({path, bytes}) => ({path, content: bytes.toString('base64')}));
  const vsix = path.join(cwd, 'previous.vsix');
  writeFileSync(vsix, zipSync({'extension/media/project-builder.json': Buffer.from(JSON.stringify(asset))}));
  check(['--base', 'HEAD', '--vsix', vsix], 0, ['unchanged against the base revision', 'unchanged against ' + vsix]);

  const builder = path.join(cwd, 'framework/project-builder');
  appendFileSync(path.join(builder, 'README.md'), '\nFixture change.\n');
  writeFileSync(path.join(builder, 'added.txt'), 'Added file.');
  const initial = JSON.parse(readFileSync(path.join(cwd, baseline)));
  initial.files['removed.txt'] = '0'.repeat(64);
  writeFileSync(path.join(cwd, baseline), JSON.stringify(initial));
  check([], 1, ['changed README.md', 'changed builder.json', 'added added.txt', 'removed removed.txt']);
  check(['--record', initial.reason], 0);
  check(['--base', 'HEAD'], 1, ['Record why']);
  check(['--record', 'The fixture requires a change.'], 0);
  check(['--base', 'HEAD'], 0, ['unchanged against the reviewed baseline', 'changed against the base revision', 'The fixture requires a change.']);
  check(['--vsix', vsix], 1, ['changed against ' + vsix, 'changed README.md']);
});
