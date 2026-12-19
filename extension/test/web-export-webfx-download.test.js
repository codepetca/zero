'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {webfxSource, prepareArtifacts} = require('../src/web-export')._test;
const {webfx} = require('../src/web-export/toolchain-lock.json');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');

const bytes = Buffer.from('verified source');
const sha256 = createHash('sha256').update(bytes).digest('hex');
const artifact = {...webfx[0], sha256};
const mirror = 'https://codepetca.github.io/zero-drawing-pad/licenses/sources/';

const backup = 'https://zero.codepet.ca/webfx/20260917/licenses/sources/';

test('a primary outage switches all 37 downloads to verified static files for one export', async () => {
  const mirrors = [mirror, backup];
  const urls = [];
  const download = async (url, signal, redirects) => {
    urls.push(url);
    assert.equal(redirects, 0);
    if (url.startsWith(mirror)) throw Error('offline');
    assert.ok(url.startsWith(backup));
    return fs.readFile(path.join(__dirname, '../../website/public', new URL(url).pathname));
  };
  for (const entry of webfx) await webfxSource(entry, undefined, download, mirrors);
  assert.deepEqual(urls, [mirror + webfx[0].file, ...webfx.map(entry => backup + entry.file)]);
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(__dirname,
    '../../website/public/webfx/20260917/licenses/source-artifacts.json'))),
    require('../src/web-export/toolchain-lock.json'));
});

test('every expired source uses its exact published filename with redirects disabled', async () => {
  for (const entry of webfx) {
    const calls = [];
    const signal = new AbortController().signal;
    const result = await webfxSource({...entry, sha256}, signal, async (...args) => {
      calls.push(args);
      return bytes;
    });
    assert.deepEqual(calls, [[mirror + entry.file, signal, 0]]);
    assert.deepEqual(result, bytes);
  }
});

test('both mirrors must fail before pinned upstream', async () => {
  const calls = [];
  const download = async url => {
    calls.push(url);
    if (url !== artifact.url) throw Error('HTTP 404');
    return bytes;
  };
  assert.equal(await webfxSource(artifact, undefined, download), bytes);
  assert.deepEqual(calls, [mirror + artifact.file, backup + artifact.file, artifact.url]);
  calls.length = 0;
  await webfxSource({...artifact, version:'1.0.0'}, undefined, download);
  assert.deepEqual(calls, [artifact.url]);
  await assert.rejects(webfxSource(artifact, undefined, async () => {throw Error('offline');}),
    /Could not download .* from either Codepet mirror or Sonatype/);
});

test('checksum failure at any source and cancellation stop retrieval', async () => {
  for (const failFirst of [0, 1, 2]) {
    let calls = 0;
    await assert.rejects(webfxSource(artifact, undefined, async () => {
      if (++calls <= failFirst) throw Error('offline');
      return Buffer.from('different');
    }), /checksum mismatch/);
    assert.equal(calls, failFirst + 1);
  }
  const controller = new AbortController();
  let calls = 0;
  await assert.rejects(webfxSource(artifact, controller.signal, async () => {
    calls++;
    controller.abort();
    throw Error('stopped');
  }), {name:'AbortError'});
  assert.equal(calls, 1);
});

test('the exporter rejects a redirected mirror and never caches corrupt backup bytes', async t => {
  const {EventEmitter} = require('node:events');
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'zero-webfx-')));
  t.after(() => fs.rm(root, {recursive:true, force:true}));
  const urls = [];
  t.mock.method(require('node:https'), 'get', (url, options, respond) => {
    urls.push(url);
    const req = new EventEmitter();
    queueMicrotask(() => {
      const res = Object.assign(new EventEmitter(), {resume(){}, headers:{location:'https://other.invalid/'}});
      res.statusCode = urls.length === 1 ? 302 : 200;
      respond(res);
      res.emit('data', Buffer.from('wrong'));
      res.emit('end');
    });
    return req;
  });
  await assert.rejects(prepareArtifacts(root, undefined, () => {}), /checksum mismatch/);
  assert.deepEqual(urls, [mirror + artifact.file, backup + artifact.file]);
  assert.deepEqual(await fs.readdir(root), []);
});

test('temporary mirror errors retry twice before switching, and cancellation interrupts the wait', async () => {
  const busy = Object.assign(Error('busy'), {statusCode:503});
  const urls = [];
  const result = await webfxSource(artifact, undefined, async url => {
    urls.push(url);
    if (url.startsWith(mirror)) throw busy;
    return bytes;
  });
  assert.equal(result, bytes);
  assert.deepEqual(urls, [...Array(3).fill(mirror + artifact.file), backup + artifact.file]);

  const controller = new AbortController();
  let calls = 0;
  const pending = webfxSource(artifact, controller.signal, async () => {calls++; throw busy;});
  setImmediate(() => controller.abort());
  await assert.rejects(pending, {name:'AbortError'});
  assert.equal(calls, 1);
});
