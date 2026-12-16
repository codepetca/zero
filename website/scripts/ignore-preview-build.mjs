import { execFileSync } from 'node:child_process';

const workflowInputs = new Set([
  '.github/workflows/library-checker-review.yml',
  '.github/workflows/release-review.yml',
  '.github/workflows/windows-native.yml',
]);
const fullSha = /^[a-f0-9]{40}$/;

function isZeroRemote(remote) {
  if (remote === 'git@github.com:codepetca/zero.git') return true;
  const url = new URL(remote);
  return ['https:', 'ssh:'].includes(url.protocol) && url.host === 'github.com' &&
    ['/codepetca/zero', '/codepetca/zero.git'].includes(url.pathname);
}

// Vercel runs this in website/ before installing packages. Output reason codes
// only. In particular, a private clone URL or a Git error may contain credentials.
function previewDecision(env = process.env, cwd = process.cwd()) {
  const build = reason => ({ skip: false, reason });
  if (env.VERCEL_ENV !== 'preview' || env.VERCEL_TARGET_ENV !== 'preview') return build('environment');
  if (env.VERCEL_GIT_PROVIDER !== 'github' || env.VERCEL_GIT_REPO_OWNER !== 'codepetca' ||
      env.VERCEL_GIT_REPO_SLUG !== 'zero') return build('repository');
  const branch = env.VERCEL_GIT_COMMIT_REF;
  if (!branch || branch === 'main') return build('branch');
  const head = env.VERCEL_GIT_COMMIT_SHA;
  const previous = env.VERCEL_GIT_PREVIOUS_SHA;
  if (!fullSha.test(head ?? '') || !fullSha.test(previous ?? '') || head === previous) return build('no-distinct-baseline');

  const git = (...args) => execFileSync('git', args, {
    cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 5000, maxBuffer: 1024 * 1024,
  });
  try {
    cwd = git('rev-parse', '--show-toplevel').trimEnd();
    if (!isZeroRemote(git('config', '--get', 'remote.origin.url').trimEnd())) return build('origin');
    git('check-ref-format', 'refs/heads/' + branch);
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
      if (paths.pop() !== '' || !paths.length || !paths.every(file => workflowInputs.has(file))) return build('changed-inputs');
      child = parent;
    }
    if (child !== previous) return build('incomplete-history');
    if (!git('diff', '--name-only', '--no-renames', '-z', previous, head, '--')) return build('empty-diff');
    return { skip: true, reason: 'workflow-only' };
  } catch {
    return build('unverified-git-history');
  }
}

const decision = previewDecision();
console.log('Zero preview ' + (decision.skip ? 'skip' : 'build') + ' (' + decision.reason + ')');
process.exitCode = decision.skip ? 0 : 1;
