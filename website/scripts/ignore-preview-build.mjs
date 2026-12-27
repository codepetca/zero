import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

// Exact paths only. Never infer independence from a directory or filename pattern.
const previewOnlyInputs = new Set([
  '.github/workflows/library-checker-review.yml',
  '.github/workflows/release-review.yml',
  '.github/workflows/windows-native.yml',
  'scripts/test-msix-first-run.ps1',
  'scripts/test-portable-incremental.ps1',
  'scripts/test-portable-upgrade.ps1',
  'scripts/test-windows-msix-upgrade.ps1',
  'scripts/test-windows-msix.ps1',
  'scripts/test-windows-portable.ps1',
]);
const fullSha = /^[a-f0-9]{40}$/;

function isZeroRemote(remote) {
  if (remote === 'git@github.com:codepetca/zero.git') return true;
  const url = new URL(remote);
  return ['https:', 'ssh:'].includes(url.protocol) && url.host === 'github.com' &&
    ['/codepetca/zero', '/codepetca/zero.git'].includes(url.pathname);
}

// The Vercel checkout can lack Git metadata. Never upload .git or supply a token.
// In that case only a single, fully enumerated commit on Zero's public branch
// can skip. Any ambiguity, redirect, pagination, timeout or rate limit builds.
async function verifyPublicChange(branch, head, previous) {
  const signal = AbortSignal.timeout(2500);
  async function read(path) {
    const response = await fetch('https://api.github.com/repos/codepetca/zero/' + path, {
      signal, redirect: 'error', credentials: 'omit',
    });
    if (response.status !== 200 || response.headers.has('link')) throw Error('unavailable');
    let body = '';
    const decoder = new TextDecoder('utf-8', { fatal: true });
    for await (const chunk of response.body) {
      body += decoder.decode(chunk, { stream: true });
      if (body.length > 256 * 1024) throw Error('large response');
    }
    return JSON.parse(body + decoder.decode());
  }
  const commit = await read('commits/' + head);
  if (commit.sha !== head || !Array.isArray(commit.parents) || commit.parents.length !== 1 ||
      commit.parents[0].sha !== previous || typeof commit.commit?.message !== 'string' ||
      commit.commit.message.includes('[zero-preview]') || !Array.isArray(commit.files) ||
      !commit.files.length || commit.files.length > previewOnlyInputs.size ||
      !commit.files.every(file => file.status === 'modified' && !file.previous_filename &&
        previewOnlyInputs.has(file.filename))) return false;
  const ref = await read('git/ref/heads/' + branch.split('/').map(encodeURIComponent).join('/'));
  return ref.ref === 'refs/heads/' + branch && ref.object?.type === 'commit' && ref.object.sha === head;
}

// Vercel runs this in website/ before installing packages. Output reason codes
// only. In particular, a private clone URL or a Git error may contain credentials.
async function previewDecision(env = process.env, cwd = process.cwd()) {
  const build = reason => ({ skip: false, reason });
  if (env.VERCEL_ENV !== 'preview' || env.VERCEL_TARGET_ENV !== 'preview') return build('environment');
  if (env.VERCEL_GIT_PROVIDER !== 'github' || env.VERCEL_GIT_REPO_OWNER !== 'codepetca' ||
      env.VERCEL_GIT_REPO_SLUG !== 'zero') return build('repository');
  const branch = env.VERCEL_GIT_COMMIT_REF;
  if (env.VERCEL_GIT_COMMIT_MESSAGE?.includes('[zero-preview]')) return build('requested-preview');
  if (!branch || branch === 'main') return build('branch');
  const head = env.VERCEL_GIT_COMMIT_SHA;
  const previous = env.VERCEL_GIT_PREVIOUS_SHA;
  if (!fullSha.test(head ?? '') || !fullSha.test(previous ?? '') || head === previous) return build('no-distinct-baseline');

  const git = (...args) => execFileSync('git', args, {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 5000, maxBuffer: 1024 * 1024,
  });
  try {
    git('check-ref-format', 'refs/heads/' + branch);
    if (env.VERCEL === '1' && env.VERCEL_GIT_REPO_ID === '1409613370' &&
        !existsSync('../.git/HEAD') && !existsSync('../.git/config')) {
      return await verifyPublicChange(branch, head, previous)
        ? { skip: true, reason: 'verified-checks-only' } : build('unverified-public-change');
    }
    cwd = git('rev-parse', '--show-toplevel').trimEnd();
    if (!isZeroRemote(git('config', '--get', 'remote.origin.url').trimEnd())) return build('origin');
    if (git('rev-parse', '--verify', 'HEAD').trimEnd() !== head ||
        git('rev-parse', '--verify', 'refs/remotes/origin/' + branch).trimEnd() !== head) return build('unverified-head');
    if (git('log', '-1', '--format=%B', head).includes('[zero-preview]')) return build('requested-preview');

    git('merge-base', '--is-ancestor', previous, head);
    // Enforce the same short history in offline replays as on a depth-10 clone.
    // Inspect each intervening commit so a reverted site edit cannot be hidden.
    const history = git('rev-list', '--parents', '--max-count=10', previous + '..' + head).trimEnd().split('\n');
    if (history.length >= 10) return build('history-depth');
    let child = head;
    for (const line of history) {
      const [commit, parent, ...otherParents] = line.split(' ');
      if (commit !== child || !parent || otherParents.length) return build('nonlinear-history');
      const changed = git('diff', '--name-only', '--no-renames', '-z', parent, commit, '--');
      const paths = changed.split('\0');
      if (paths.pop() !== '' || !paths.length || !paths.every(file => previewOnlyInputs.has(file))) return build('changed-inputs');
      child = parent;
    }
    if (child !== previous) return build('incomplete-history');
    if (!git('diff', '--name-only', '--no-renames', '-z', previous, head, '--')) return build('empty-diff');
    return { skip: true, reason: 'verified-checks-only' };
  } catch {
    return build('unverified-git-history');
  }
}

const decision = await previewDecision();
console.log('Zero preview ' + (decision.skip ? 'skip' : 'build') + ' (' + decision.reason + ')');
process.exitCode = decision.skip ? 0 : 1;
