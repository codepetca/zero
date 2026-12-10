import { fileURLToPath } from 'node:url';
import { execute, publishZero } from '../../scripts/release-publish.mjs';

const evidencePath = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const stopAfterVerification = new Error('Public kit verification finished.');
let released = false;

try {
  await publishZero({
    version: '0.5.104',
    runId: '48607280960',
    portableManifest: evidencePath('portable-small/portable-candidate.json'),
    bundleManifest: evidencePath('portable-complete/portable-bundle-candidate.json'),
  }, {
    runner: (command, args, options) => {
      // The canonical publisher anonymously verifies every kit asset before this
      // fetch. The authenticated desktop session handles the metadata PR later.
      if (released && command === 'git' && args[0] === 'fetch') {
        throw stopAfterVerification;
      }
      return execute(command, args, options);
    },
    log: (message) => {
      console.log(message);
      if (message === 'Published release verified: https://github.com/codepetca/zero/releases/tag/v0.5.104') {
        released = true;
      }
    },
  });
  throw new Error('Expected to stop before site metadata operations.');
} catch (error) {
  if (error !== stopAfterVerification) {
    console.error(error.message);
    process.exitCode = 1;
  } else {
    console.log('Verified the publicly downloaded kit assets against the exact prepared bytes.');
  }
}
