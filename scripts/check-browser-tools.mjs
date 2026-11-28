import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {unzipSync} from 'fflate';
import upgrade from '../extension/src/project-builder-upgrade.js';
import {projectBuilderFilesSync} from './prepare-project-builder.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const baselinePath = 'scripts/browser-tools-baseline.json';
const baselineFile = new URL('./browser-tools-baseline.json', import.meta.url);
const {values} = parseArgs({options: {
  base: {type: 'string'},
  vsix: {type: 'string'},
  record: {type: 'string'},
}});

function inventory(files) {
  return Object.fromEntries(files.map(({path, bytes}) => [
    path, createHash('sha256').update(bytes).digest('hex'),
  ]));
}

function changes(previous, current) {
  const result = [];
  const paths = new Set([...Object.keys(previous), ...Object.keys(current)]);
  for (const path of [...paths].sort()) {
    if (previous[path] === current[path]) continue;
    const action = !Object.hasOwn(previous, path) ? 'added' : !Object.hasOwn(current, path) ? 'removed' : 'changed';
    result.push(action + ' ' + path);
  }
  return result;
}

function report(label, differences) {
  console.log('Browser tools ' + (differences.length ? 'changed' : 'unchanged') + ' against ' + label + '.');
  for (const line of differences) console.log('  ' + line);
}

const candidate = inventory(projectBuilderFilesSync());
if (values.record !== undefined) {
  if (values.base || values.vsix || !values.record.trim()) throw new Error('--record requires a reason and must run on its own.');
  writeFileSync(baselineFile, JSON.stringify({reason: values.record.trim(), files: candidate}, null, 2) + '\n');
} else {
  const baseline = JSON.parse(readFileSync(baselineFile));
  const unexpected = changes(baseline.files, candidate);
  report('the reviewed baseline', unexpected);
  if (unexpected.length || !baseline.reason?.trim()) {
    console.error('Review the differences. For an intentional tool change, run npm run check:browser-tools -- --record "why existing tools are insufficient".');
    process.exitCode = 1;
  }
  if (values.base) {
    const git = args => execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
    const revision = git(['rev-parse', '--verify', '--end-of-options', values.base + '^{commit}']);
    if (git(['ls-tree', '--name-only', revision, '--', baselinePath])) {
      const older = JSON.parse(git(['show', revision + ':' + baselinePath]));
      const delta = changes(older.files, candidate);
      report('the base revision', delta);
      if (delta.length) {
        if (baseline.reason === older.reason || !baseline.reason?.trim()) {
          console.error('Record why this change needs new browser tools.');
          process.exitCode = 1;
        } else {
          console.log('Reason: ' + baseline.reason);
        }
      }
    } else {
      console.log('The base revision predates the baseline. Use --vsix to compare an older release directly.');
    }
  }
  if (values.vsix) {
    const asset = 'extension/' + upgrade.BUNDLED_BUILDER_PATH;
    const bundle = unzipSync(readFileSync(values.vsix), {filter: file => file.name === asset})[asset];
    if (!bundle) throw new Error('The VSIX has no bundled project browser tools.');
    const files = JSON.parse(Buffer.from(bundle).toString('utf8')).map(({path, content}) => ({
      path, bytes: Buffer.from(content, 'base64'),
    }));
    const delta = changes(inventory(files), candidate);
    report(values.vsix, delta);
    if (delta.length) process.exitCode = 1;
  }
}
