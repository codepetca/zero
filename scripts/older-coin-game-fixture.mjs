import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {promisify} from 'node:util';
import {isBrowserConsoleFailure} from './project-new-playthrough.mjs';

// This is a historical fixture, independent of the moving published-kit manifest.
export const fixtureVersion = '0.5.91';
const starterUrl = 'https://github.com/codepetca/zero/releases/download/v0.5.91/zero-starter.zip';
const starterSize = 2779460;
const starterSha256 = '4938a9fb79a0123cfa79d1c0e708d3a1da8f42d97e7b88be7bf30e516c0ef9c3';
const execFileAsync = promisify(execFile);
const require = createRequire(import.meta.url);
const {createWebPreview} = require('../extension/src/web-preview.js');

export async function prepareCoinGame(projectRoot) {
  const localZip = process.env.ZERO_OLDER_STARTER_ZIP;
  let bytes;
  if (localZip) bytes = await readFile(localZip);
  else {
    const response = await fetch(starterUrl, {signal: AbortSignal.timeout(120000)});
    if (!response.ok) throw new Error(`Downloading historical starter failed: HTTP ${response.status}`);
    bytes = Buffer.from(await response.arrayBuffer());
  }
  assert.equal(bytes.length, starterSize, 'Historical starter ZIP size mismatch');
  assert.equal(createHash('sha256').update(bytes).digest('hex'), starterSha256, 'Historical starter ZIP SHA-256 mismatch');

  await mkdir(projectRoot, {recursive: true});
  assert.deepEqual(await readdir(projectRoot), [], 'Historical fixture destination must be empty');
  const scratch = await mkdtemp(path.join(tmpdir(), 'zero-older-starter-'));
  try {
    const archive = path.join(scratch, 'starter.zip');
    await writeFile(archive, bytes);
    await execFileAsync('unzip', ['-q', archive, '-d', scratch], {timeout: 30000});
    const starter = path.join(scratch, 'zero-starter');
    assert.deepEqual((await readdir(scratch)).sort(), ['starter.zip', 'zero-starter']);
    // The host must produce a fresh export even if retained-output reuse changes.
    assert.ok(!(await readdir(starter)).includes('.zero'), 'Historical starter includes retained Zero state');
    await cp(starter, projectRoot, {recursive: true});
    for (const file of ['Main.java', 'Player.java', 'Coin.java']) {
      await cp(path.join(starter, 'examples/coin-game', file), path.join(projectRoot, 'src/main/java', file));
    }
    return projectRoot;
  } finally {
    await rm(scratch, {recursive: true, force: true});
  }
}

export async function playCoinGame(sitePath) {
  const cliRequire = createRequire(require.resolve('@playwright/cli/package.json'));
  const {chromium} = cliRequire('playwright');
  const preview = await createWebPreview(sitePath);
  const failures = new Set();
  let browser;
  try {
    browser = await chromium.launch({channel: 'chrome', headless: true, timeout: 30000});
    const page = await browser.newPage();
    page.setDefaultTimeout(15000);
    const browserDefaultIcon = new URL('/favicon.ico', preview.url).href;
    page.on('pageerror', error => failures.add(error.message));
    page.on('crash', () => failures.add('Browser page crashed.'));
    page.on('console', message => { if (isBrowserConsoleFailure(message, browserDefaultIcon)) failures.add(message.text()); });
    page.on('requestfailed', request => failures.add(`${request.resourceType()} request failed: ${request.failure()?.errorText}`));
    page.on('response', response => { if (response.status() >= 400 && response.url() !== browserDefaultIcon) failures.add(`${response.request().resourceType()} request returned ${response.status()}`); });
    await page.addInitScript(() => window.addEventListener('unhandledrejection', event => console.error('Unhandled rejection', event.reason)));
    const response = await page.goto(preview.url);
    assert.ok(response?.ok(), 'The exported Coin Game page did not load');
    const visibleText = text => page.getByText(text, {exact: true}).filter({visible: true});
    await visibleText('Score: 0 / 3').waitFor();
    await page.locator('canvas').first().click();
    await page.keyboard.down('ArrowRight');
    try { await visibleText('Score: 1 / 3').waitFor({timeout: 10000}); }
    finally { await page.keyboard.up('ArrowRight'); }
    await page.getByRole('button', {name: 'Restart', exact: true}).click();
    await visibleText('Score: 0 / 3').waitFor();
    assert.deepEqual([...failures], [], 'Coin Game reported browser runtime or resource errors');
    return {browser: browser.version(), scores: [0, 1, 0]};
  } catch (error) {
    throw new Error(`Historical Coin Game browser check failed: ${error.message}${failures.size ? '\n' + [...failures].join('\n') : ''}`, {cause: error});
  } finally {
    try { await browser?.close(); } finally { preview.dispose(); }
  }
}
