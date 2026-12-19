// Run locally after the exact Windows ZIP has passed cold and warm launches.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readWindowsUpdaterConfig, signWindowsUpdatePayload} from './windows-updater.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const [zip, manifest, proof, output, key] = process.argv.slice(2);
assert.ok(key && process.argv.length === 7, 'Expected complete.zip manifest.json report.json new-directory private-key-path');
const json = path => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
const bundle = json(manifest);
const test = json(proof);
assert.equal(bundle.kitVersion, json(join(root, 'extension/package.json')).version);
assert.equal(bundle.kitSourceRevision, bundle.sourceRevision);
assert.match(bundle.sourceRevision, /^[0-9a-f]{40}$/);
assert.equal(test.sourceRevision, bundle.sourceRevision);
assert.equal(test.version, bundle.kitVersion);
assert.equal(test.bundleSha256, bundle.asset.sha256);
assert.equal(test.kitSha256, bundle.kitSha256);
assert.deepEqual([test.status, test.cold, test.warm], ['passed', 'passed', 'passed']);
const payload = JSON.parse(execFileSync('python3', [join(root, 'scripts/portable-components.py'), zip, manifest, output]));
const config = readWindowsUpdaterConfig(root, {production:true});
const envelope = signWindowsUpdatePayload(payload, readFileSync(key), config);
writeFileSync(join(output, 'stable.json'), JSON.stringify(envelope) + '\n', {flag:'wx'});
console.log(payload.version, payload.components.map(c => [c.name, c.size, c.tree]));
