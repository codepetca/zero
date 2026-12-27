import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';

const canary = 'codex/vercel-preview-canary';
const canonical = 'https://github.com/codepetca/zero.git';
const windows = '.github/workflows/windows-native.yml';
const release = '.github/workflows/release-review.yml';
const checker = '.github/workflows/library-checker-review.yml';
const script = 'scripts/ignore-preview-build.mjs';
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const command = readme.match(/<!-- preview-canary-command -->\s*```sh\n([\s\S]*?)\n```/)[1];

function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), 'zero-preview-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const repo = join(temp, 'repo');
  mkdirSync(join(repo, 'website/scripts'), { recursive: true });
  copyFileSync(new URL('../scripts/ignore-preview-build.mjs', import.meta.url), join(repo, 'website', script));
  // Ignore inherited Git worktree settings and avoid user hooks or signing.
  const env = { PATH: process.env.PATH, HOME: temp, GIT_CONFIG_NOSYSTEM: '1' };
  function git(...args) {
    return execFileSync('git', args, { cwd: repo, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd();
  }
  git('init', '-b', canary);
  git('config', 'user.name', 'Preview test');
  git('config', 'user.email', 'preview@example.invalid');
  git('remote', 'add', 'origin', canonical);
  function commit(files, message = 'Fixture update') {
    for (const [file, contents] of Object.entries(files)) {
      const path = join(repo, file);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, contents);
    }
    git('add', '--all');
    git('commit', '--allow-empty', '-m', message);
    const sha = git('rev-parse', 'HEAD');
    git('update-ref', 'refs/remotes/origin/' + canary, sha);
    return sha;
  }
  const base = commit({ [windows]: 'base', 'website/app/page.tsx': 'original' });
  function run(overrides = {}, { wrapper = false, checkout = repo } = {}) {
    const result = spawnSync(wrapper ? 'sh' : process.execPath, wrapper ? ['-c', wrapper === true ? command : wrapper] : [script], {
      cwd: join(checkout, 'website'), encoding: 'utf8', env: {
        ...env, VERCEL_ENV: 'preview', VERCEL_TARGET_ENV: 'preview', VERCEL_GIT_PROVIDER: 'github',
        VERCEL_GIT_REPO_OWNER: 'codepetca', VERCEL_GIT_REPO_SLUG: 'zero', VERCEL_GIT_COMMIT_REF: canary,
        VERCEL_GIT_COMMIT_SHA: git('rev-parse', 'HEAD'), VERCEL_GIT_PREVIOUS_SHA: base, ...overrides,
      },
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    return result.status;
  }
  return { temp, repo, base, git, commit, run };
}

test('repeat workflow-only commits skip from the last Ready revision', t => {
  const { commit, run } = fixture(t);
  commit({ [windows]: 'updated' });
  commit({ [release]: 'release checks', [checker]: 'checker checks' });
  assert.equal(run(), 0);
  assert.equal(run({}, { wrapper: true }), 0);
});

test('environment, repo, first build, duplicate, uncertain checkout and explicit intent all build', t => {
  const { git, commit, run, base } = fixture(t);
  const head = commit({ [windows]: 'updated' });
  for (const input of [
    { VERCEL_ENV: 'production' }, { VERCEL_TARGET_ENV: 'staging' }, { VERCEL_TARGET_ENV: '' },
    { VERCEL_GIT_COMMIT_REF: 'main' }, { VERCEL_GIT_COMMIT_REF: '' }, { VERCEL_GIT_COMMIT_REF: 'missing' },
    { VERCEL_GIT_PROVIDER: '' }, { VERCEL_GIT_REPO_OWNER: 'fork' }, { VERCEL_GIT_REPO_SLUG: 'fork' },
    { VERCEL_GIT_PREVIOUS_SHA: '' }, { VERCEL_GIT_PREVIOUS_SHA: head }, { VERCEL_GIT_PREVIOUS_SHA: 'bad' },
    { VERCEL_GIT_PREVIOUS_SHA: 'f'.repeat(40) }, { VERCEL_GIT_COMMIT_SHA: base },
  ]) assert.equal(run(input), 1, JSON.stringify(input));
  git('remote', 'set-url', 'origin', 'https://github.com/fork/zero.git');
  assert.equal(run(), 1);
  git('remote', 'set-url', 'origin', canonical);
  git('update-ref', 'refs/remotes/origin/' + canary, base);
  assert.equal(run(), 1);
  commit({ [windows]: 'owner requests a preview' }, 'QA\n\n[zero-preview]');
  assert.equal(run(), 1);
});

test('dashboard command verifies the canary environment, branch, and repository before running its script', t => {
  const { repo, run } = fixture(t);
  writeFileSync(join(repo, 'website', script), 'process.exit(0)');
  for (const overrides of [
    { VERCEL_ENV: 'production' }, { VERCEL_TARGET_ENV: 'production' }, { VERCEL_TARGET_ENV: 'staging' },
    { VERCEL_GIT_COMMIT_REF: 'main' }, { VERCEL_GIT_COMMIT_REF: 'other' },
    { VERCEL_GIT_PROVIDER: 'gitlab' }, { VERCEL_GIT_PROVIDER: '' },
    { VERCEL_GIT_REPO_OWNER: 'fork' }, { VERCEL_GIT_REPO_OWNER: '' },
    { VERCEL_GIT_REPO_SLUG: 'other' }, { VERCEL_GIT_REPO_SLUG: '' },
  ]) assert.equal(run(overrides, { wrapper: true }), 1);
});

test('a symlinked CLI entrypoint runs the decision and builds on changes outside the allowlist', t => {
  const { repo, commit, run } = fixture(t);
  const entrypoint = join(repo, 'website', script);
  renameSync(entrypoint, join(dirname(entrypoint), 'preview-target.mjs'));
  try {
    symlinkSync('preview-target.mjs', entrypoint, 'file');
  } catch (error) {
    if (process.platform === 'win32' && error.code === 'EPERM') {
      t.skip('File symlinks require privileges on this Windows host');
      return;
    }
    throw error;
  }
  commit({});
  assert.equal(run(), 1);
});

test('mixed, renamed, reverted, empty and unknown inputs build', t => {
  const { git, commit, run, base } = fixture(t);
  const mixed = commit({ [windows]: 'updated', 'website/app/page.tsx': 'new' });
  assert.equal(run(), 1);
  commit({ 'website/app/page.tsx': 'original' }); // Net diff is now workflow-only.
  assert.equal(run(), 1);
  git('reset', '--hard', base);
  const single = commit({ [windows]: 'updated' });
  commit({ [windows]: 'base' });
  assert.equal(run(), 1); // Fully reverted workflow diff.
  git('mv', windows, '.github/workflows/unrecognized.yml');
  commit({});
  assert.equal(run({ VERCEL_GIT_PREVIOUS_SHA: single }), 1);
  assert.equal(run({ VERCEL_GIT_PREVIOUS_SHA: mixed }), 1); // Divergent history after reset.
});

test('shallow/missing ancestry and merge histories build', t => {
  const { git, repo, temp, commit, run } = fixture(t);
  commit({ [windows]: 'update' });
  const clone = join(temp, 'shallow');
  git('clone', '--depth=1', '--branch', canary, 'file://' + repo, clone);
  git('-C', clone, 'remote', 'set-url', 'origin', canonical);
  assert.equal(run({}, { checkout: clone }), 1);
  git('switch', '-c', 'side');
  commit({ [checker]: 'update' });
  git('switch', canary);
  commit({ [windows]: 'another' });
  git('merge', '--no-ff', 'side', '-m', 'Merge side');
  git('update-ref', 'refs/remotes/origin/' + canary, 'HEAD');
  assert.equal(run(), 1);
});

test('outside-root publication and teaching inputs, empty pushes, and the depth boundary build', t => {
  const { commit, run } = fixture(t);
  let previous = commit({ [windows]: 'new' });
  for (const file of [
    'release/installer.json', 'student-template/lessons/visuals/00.svg', 'docs/GETTING-STARTED.md',
    'jam-template/.github/workflows/pages.yml', 'design/brand/zero-purple.svg',
  ]) {
    const current = commit({ [windows]: file, [file]: 'fixture' });
    assert.equal(run({ VERCEL_GIT_PREVIOUS_SHA: previous }), 1, file);
    previous = current;
  }
  const empty = commit({});
  assert.equal(run({ VERCEL_GIT_PREVIOUS_SHA: previous }), 1);
  for (let index = 1; index <= 9; index++) commit({ [windows]: String(index) });
  assert.equal(run({ VERCEL_GIT_PREVIOUS_SHA: empty }), 0);
  commit({ [windows]: '10' });
  assert.equal(run({ VERCEL_GIT_PREVIOUS_SHA: empty }), 1);
});

const projectCommand = readme.match(/<!-- preview-project-command -->\s*```sh\n([\s\S]*?)\n```/)[1];

test('project and canary commands fit Vercel and keep unexpected deployments building', t => {
  const { repo, run } = fixture(t);
  writeFileSync(join(repo, 'website', script), 'process.exit(0)');
  for (const wrapper of [command, projectCommand]) {
    assert.ok(wrapper.length <= 256);
    assert.equal(run({}, { wrapper }), 0);
    for (const key of ['VERCEL_ENV', 'VERCEL_TARGET_ENV', 'VERCEL_GIT_PROVIDER',
      'VERCEL_GIT_REPO_OWNER', 'VERCEL_GIT_REPO_SLUG']) {
      assert.equal(run({ [key]: 'other' }, { wrapper }), 1);
      assert.equal(run({ [key]: '' }, { wrapper }), 1);
    }
  }
  assert.equal(run({ VERCEL_GIT_COMMIT_REF: 'feature' }, { wrapper: command }), 1);
  assert.equal(run({ VERCEL_GIT_COMMIT_REF: 'feature' }, { wrapper: projectCommand }), 0);
});

test('only named desktop tests qualify, never adjacent scripts or mixed inputs', t => {
  const { commit, run } = fixture(t);
  for (const name of ['msix-first-run', 'portable-incremental', 'portable-upgrade',
    'windows-msix-upgrade', 'windows-msix', 'windows-portable']) {
    commit({ ['scripts/test-' + name + '.ps1']: 'updated' });
    assert.equal(run(), 0, name);
  }
  commit({ 'scripts/test-unknown.ps1': 'new', [windows]: 'update' });
  assert.equal(run(), 1);
});

test('stripped Vercel preview requires a complete public commit and matching branch proof', t => {
  const { temp, repo, commit, run, base } = fixture(t);
  const head = commit({ [windows]: 'update' });
  const checkout = join(temp, 'stripped');
  mkdirSync(join(checkout, 'website/scripts'), { recursive: true });
  copyFileSync(join(repo, 'website', script), join(checkout, 'website', script));
  // No real network. A positive case requires both requests with bounded, anonymous options.
  const stub = join(temp, 'stub.mjs');
  writeFileSync(stub, `
    const { VERCEL_GIT_COMMIT_SHA: head, VERCEL_GIT_PREVIOUS_SHA: base } = process.env;
    const fixture = JSON.parse(process.env.RESPONSES);
    const origin = 'https://api.github.com/repos/codepetca/zero/';
    globalThis.fetch = async (url, options) => {
      if (options.redirect !== 'error' || options.credentials !== 'omit' ||
          options.headers || !options.signal) throw Error('unsafe options');
      if (fixture.offline) throw Error('offline');
      if (url === origin + 'commits/' + head) {
        return Response.json(fixture.commit, fixture.options);
      }
      if (url === origin + 'git/ref/heads/codex/vercel-preview-canary') return Response.json(fixture.ref);
      throw Error('unexpected endpoint');
    };
  `);
  const proof = { sha: head, parents: [{ sha: base }], commit: { message: 'update' },
    files: [{ status: 'modified', filename: 'scripts/test-windows-portable.ps1' }] };
  const ref = { ref: 'refs/heads/' + canary, object: { type: 'commit', sha: head } };
  const check = (changes = {}, env = {}) => run({
    VERCEL: '1', VERCEL_GIT_REPO_ID: '1409613370', NODE_OPTIONS: '--import=' + stub,
    RESPONSES: JSON.stringify({ commit: proof, ref, ...changes }), ...env,
  }, { checkout, wrapper: projectCommand });
  assert.equal(check(), 0);
  for (const change of [
    { offline: true }, { options: { status: 403 } }, { options: { headers: { Link: 'next' } } },
    { ref: { ...ref, ref: 'refs/heads/main' } }, { ref: { ...ref, object: { type: 'commit', sha: base } } },
    ...[{ sha: base }, { parents: [] }, { parents: [{ sha: head }] },
      { parents: [{ sha: base }, { sha: head }] }, { commit: { message: '[zero-preview]' } },
      { files: [] }, { files: [...proof.files, { status: 'modified', filename: 'website/app/page.tsx' }] },
      { files: [{ status: 'renamed', filename: windows, previous_filename: 'website/app/page.tsx' }] },
    ].map(update => ({ commit: { ...proof, ...update } })),
  ]) assert.equal(check(change), 1, JSON.stringify(change));
  for (const env of [{ VERCEL_GIT_REPO_ID: 'other' }, { VERCEL_GIT_COMMIT_MESSAGE: '[zero-preview]' },
    { VERCEL_GIT_COMMIT_REF: 'main' }, { VERCEL: '' }]) assert.equal(check({}, env), 1);
});
