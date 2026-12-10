'use strict';

const {randomBytes} = require('node:crypto');
const {projectPattern,projectPatternSeed} = require('./project-pattern');
const {checkThumbnail,MAX_BYTES,MIN_SIDE,MAX_SIDE} = require('./web-publish-thumbnail');
const {MAX_TITLE_LENGTH,validPublishTitle} = require('./project-publish-details');
const {controlsStyles} = require('./ui-controls');
const {JAM_LISTING_NOTICE} = require('./game-jam-publish');

const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

function defaultImage(repository) {
  const [owner, name] = String(repository ?? '').split('/');
  const {size,cells,background,foreground} = projectPattern(projectPatternSeed(owner,name));
  const side = size + 2;
  const blocks = cells.map(([x,y]) => `<rect x="${x}" y="${y}" width="1" height="1"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 ${side} ${side}" shape-rendering="crispEdges">
    <rect x="-1" y="-1" width="${side}" height="${side}" fill="${background}"/>
    <g fill="${foreground}">${blocks}</g>
  </svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

function render({nonce,repository,original,currentTitle,existing,jam,webOnly,publication}) {
  const config = JSON.stringify({original,existing,defaultImage:defaultImage(repository)}).replace(/</g,'\\u003c');
  const visibility = jam ? 'Your game and assets will be public.' :
    'Your app and assets will be public.' + (webOnly ? '' : ' Eligible apps can appear on ZeroHub.');
  const currentName = currentTitle && currentTitle !== original
    ? `<p class="muted">${jam?'The current jam entry':'ZeroHub'} shows <strong>${escape(currentTitle)}</strong>.</p>` : '';
  const review = publication ? [
    `<p>GitHub Pages: ${escape(publication.url)}</p>`,
    `<p>${jam ? 'Your game' : 'Your app'} and assets will be public on GitHub Pages.${jam ? ` Zero will submit the verified build to ${escape(jam.title)}.` : ''}</p>`,
    publication.setup && '<p>Zero will commit and sync generated publishing files to this repository.</p>',
    Boolean(publication.setupFiles?.length) && `<details><summary>Publishing files</summary><ul>${publication.setupFiles.map(filename=>`<li><code>${escape(filename)}</code></li>`).join('')}</ul></details>`,
    publication.mayReplaceHub && '<p>This may replace your currently published app on ZeroHub.</p>',
    jam?.listsEntriesInProjects===true && `<p>${JAM_LISTING_NOTICE}</p>`,
    jam?.replacesProject && `<p>This replaces your current Jam entry from ${escape(jam.replacesProject)}.</p>`,
    jam?.rules && `<p><strong>Current rules</strong><br>${escape(jam.rules)}</p>`,
    jam?.eligibility && `<p><strong>Who can take part</strong><br>${escape(jam.eligibility)}</p>`
  ].filter(Boolean).join('\n') : '';
  const publishLabel = publication ? (jam ? `Publish to ${escape(jam.title)}` : 'Publish publicly') :
    (jam ? 'Publish to Jam' : 'Publish &amp; open app');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'">
  <style nonce="${nonce}">
    ${controlsStyles()}
    * { box-sizing:border-box }
    body {
      margin:0; padding:clamp(10px, 4vw, 22px); font:var(--vscode-font-size,13px)/1.45 var(--vscode-font-family,system-ui);
      color:var(--vscode-editor-foreground); background:var(--vscode-editor-background);
    }
    .sheet {
      max-width:450px; margin:auto; padding:clamp(12px, 4vw, 22px);
      background:var(--vscode-editorWidget-background); border:1px solid var(--vscode-panel-border); border-radius:6px;
    }
    h1 { font-size:19px; margin:0 }
    p { margin:0 }
    .destination, .muted { color:var(--vscode-descriptionForeground); font-size:12px; overflow-wrap:anywhere }
    .destination { margin-top:8px; display:flex; gap:4px 16px; flex-wrap:wrap }
    form { display:grid; gap:16px; margin-top:20px }
    .field { display:grid; gap:6px; min-width:0 }
    label, .label { font-weight:600 }
    input[type=text] {
      width:100%; padding:7px 8px; color:var(--vscode-input-foreground); background:var(--vscode-input-background);
      border:1px solid var(--vscode-input-border,transparent); font:inherit;
    }
    input:focus-visible { outline:2px solid var(--vscode-focusBorder); outline-offset:2px }
    .media { display:flex; align-items:center; gap:12px }
    .thumb {
      width:clamp(64px,19vw,94px); aspect-ratio:1; flex:none; object-fit:contain;
      border:1px solid var(--vscode-panel-border); border-radius:4px;
    }
    .info { display:grid; gap:4px; min-width:0; overflow-wrap:anywhere }
    .actions { display:flex; gap:6px; flex-wrap:wrap }
    .actions button { width:auto }
    button.link { background:transparent; color:var(--vscode-textLink-foreground) }
    button.link:hover { background:transparent; text-decoration:underline }
    footer { display:grid; gap:13px; padding-top:13px; border-top:1px solid var(--vscode-panel-border) }
    .review { display:grid; gap:8px; overflow-wrap:anywhere; white-space:pre-wrap }
    footer .actions { justify-content:flex-end }
    .error { color:var(--vscode-errorForeground) }
    [hidden] { display:none!important }
  </style>
</head>
<body>
  <main class="sheet">
    <h1>Publish details</h1>
    <div class="destination">
      <span>${escape(jam?.title || 'GitHub Pages')}</span>
      <span>${escape(repository)} · main</span>
    </div>
    <form>
      <div class="field">
        <label for="title">${jam?'Game':'Project'} name</label>
        <input id="title" type="text" autocomplete="off" value="${escape(original)}" required>
        ${currentName}
      </div>
      <div class="field" role="group" aria-labelledby="cover">
        <span id="cover" class="label">Cover image</span>
        <div class="media">
          <img class="thumb" id="preview" alt="">
          <div class="info">
            <p id="filename" aria-live="polite"></p>
            <p class="muted">Square PNG, ${MIN_SIDE}–${MAX_SIDE} px, up to 1 MB</p>
            <div class="actions">
              <button class="secondary" type="button" id="choose">Choose screenshot…</button>
              <button class="link" type="button" id="restore">Use default image</button>
            </div>
            <input id="file" type="file" accept="image/png,.png" aria-label="Choose PNG screenshot" hidden>
          </div>
        </div>
        <p id="error" class="error" role="alert" hidden></p>
      </div>
      <footer>
        <p class="muted">Zero commits name and cover changes to your GitHub repo before publishing.${publication ? '' : ' '+visibility}</p>
        ${review ? `<div class="review" aria-label="Publication review">${review}</div>` : ''}
        <div class="actions">
          <button class="secondary" type="button" id="cancel">Cancel</button>
          <button type="submit" id="publish">${publishLabel}</button>
        </div>
      </footer>
    </form>
  </main>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const config = ${config};
    const form = document.querySelector('form');
    const title = document.getElementById('title');
    const file = document.getElementById('file');
    const preview = document.getElementById('preview');
    const filename = document.getElementById('filename');
    const choose = document.getElementById('choose');
    const restore = document.getElementById('restore');
    const error = document.getElementById('error');
    const publish = document.getElementById('publish');
    let selected = config.existing;
    let selection = 0;

    function update(label) {
      preview.src = selected ? 'data:image/png;base64,' + selected : config.defaultImage;
      preview.alt = selected ? 'Selected screenshot' : 'Generated pixel art for this repository';
      filename.textContent = selected ? (label || 'Saved screenshot') : 'Generated pixel art';
      choose.textContent = selected ? 'Replace screenshot…' : 'Choose screenshot…';
      restore.hidden = !selected;
      error.hidden = true;
    }

    function cancel() { vscode.postMessage({type:'cancel'}); }
    window.addEventListener('message', event => {
      if (event.data?.type !== 'invalid-screenshot') return;
      error.textContent = 'Choose another PNG or use the default image.';
      error.hidden = false;
      choose.focus();
    });
    update();
    choose.addEventListener('click', () => file.click());
    restore.addEventListener('click', () => {
      selection += 1;
      selected = '';
      file.value = '';
      publish.disabled = false;
      update();
      choose.focus();
    });
    document.getElementById('cancel').addEventListener('click', cancel);
    file.addEventListener('change', async () => {
      const item = file.files[0];
      if (!item) return;
      const serial = ++selection;
      publish.disabled = true;
      error.hidden = true;
      try {
        if (item.size > ${MAX_BYTES}) throw new Error();
        const header = new Uint8Array(await item.slice(0,8).arrayBuffer());
        if (String(header) !== '137,80,78,71,13,10,26,10') throw new Error();
        const url = await new Promise((resolve,reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(item);
        });
        const image = new Image();
        image.src = url;
        await image.decode();
        if (image.width !== image.height || image.width < ${MIN_SIDE} || image.width > ${MAX_SIDE}) throw new Error();
        if (serial === selection) {
          selected = url.split(',')[1];
          update(item.name);
        }
      } catch {
        if (serial !== selection) return;
        error.textContent = 'Choose a square PNG from ${MIN_SIDE} to ${MAX_SIDE} px, up to 1 MB.';
        error.hidden = false;
        file.value = '';
      } finally {
        if (serial === selection) publish.disabled = false;
      }
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (publish.disabled) return;
      const value = title.value.trim();
      const invalid = Array.from(value).length > ${MAX_TITLE_LENGTH} || /[\\x00-\\x1f\\x7f-\\x9f\\u2028\\u2029]/u.test(value);
      if (!value || (value !== config.original && invalid)) {
        title.setCustomValidity(!value ? 'Enter a name.' : 'Use a one-line name of up to ${MAX_TITLE_LENGTH} characters.');
        title.reportValidity();
        return;
      }
      vscode.postMessage({type:'publish',title:value,thumbnail:selected});
    });
    title.addEventListener('input', () => title.setCustomValidity(''));
    document.addEventListener('keydown', event => { if (event.key === 'Escape') cancel(); });
    title.focus();
  </script>
</body>
</html>`;
}

function showPublishDetails(vscode,{repository,title,generatedTitle,currentTitle,thumbnail,jam,webOnly,publication,signal}={}) {
  if (signal?.aborted) return Promise.resolve(undefined);
  const original = String(title || generatedTitle || '');
  const existing = Buffer.isBuffer(thumbnail) && checkThumbnail(thumbnail).valid ? thumbnail.toString('base64') : '';
  const nonce = randomBytes(18).toString('base64');
  const panel = vscode.window.createWebviewPanel('zero.publishDetails','Publish details',vscode.ViewColumn.Active,
    {enableScripts:true,localResourceRoots:[],retainContextWhenHidden:true});
  panel.webview.html = render({nonce,repository,original,currentTitle,existing,jam,webOnly,publication});
  return new Promise(resolve => {
    let done = false;
    let messageSubscription, disposeSubscription;
    function finish(value) {
      if (done) return;
      done = true;
      signal?.removeEventListener('abort',abort);
      messageSubscription?.dispose();
      disposeSubscription?.dispose();
      panel.dispose();
      resolve(value);
    }
    const abort = () => finish(undefined);
    disposeSubscription = panel.onDidDispose(abort);
    messageSubscription = panel.webview.onDidReceiveMessage(message => {
      if (message?.type === 'cancel') return abort();
      if (message?.type !== 'publish' || typeof message.title !== 'string') return;
      const value = message.title.trim();
      if (!value || (value !== original && !validPublishTitle(value))) return;
      let bytes;
      if (message.thumbnail) {
        if (typeof message.thumbnail !== 'string' || message.thumbnail.length > Math.ceil(MAX_BYTES/3)*4 ||
            !/^[A-Za-z0-9+/]+={0,2}$/.test(message.thumbnail)) return;
        bytes = Buffer.from(message.thumbnail,'base64');
        if (!checkThumbnail(bytes).valid) {
          void Promise.resolve(panel.webview.postMessage?.({type:'invalid-screenshot'})).catch(()=>{});
          return;
        }
      }
      finish({title:value,thumbnail:bytes});
    });
    signal?.addEventListener('abort',abort,{once:true});
    if (signal?.aborted) abort();
  });
}

module.exports = {showPublishDetails};
