'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {showPublishDetails}=require('../src/publish-details-ui');
function fixture() {
  let receive,disposed,options,closed=0;
  const messages=[];
  const panel={webview:{postMessage:message=>messages.push(message),onDidReceiveMessage(fn){receive=fn;return {dispose(){}};}},onDidDispose(fn){disposed=fn;return {dispose(){}};},dispose(){closed++;disposed?.();}};
  const vscode={ViewColumn:{Active:1},window:{createWebviewPanel(_type,_title,_column,panelOptions){options=panelOptions;return panel;}}};
  return {vscode,panel,messages,send:message=>receive(message),close:()=>disposed(),get closed(){return closed;},get options(){return options;}};
}
test('publish details escapes repository and preserves an unchanged legacy title',async()=>{
  const f=fixture(),title='x'.repeat(110);
  const result=showPublishDetails(f.vscode,{repository:'student/<game>',title});
  assert.match(f.panel.webview.html,/student\/&lt;game&gt;/);
  assert.match(f.panel.webview.html,/Use default image/);
  f.send({type:'publish',title,thumbnail:''});
  assert.deepEqual(await result,{title,thumbnail:undefined});assert.equal(f.closed,1);
});
test('invalid changed names and images cannot be submitted; abort closes the panel',async()=>{
  const f=fixture(),controller=new AbortController();
  const result=showPublishDetails(f.vscode,{repository:'student/game',title:'Game',signal:controller.signal});
  f.send({type:'publish',title:'bad\u0000name',thumbnail:''});
  f.send({type:'publish',title:'Game',thumbnail:Buffer.from('not a png').toString('base64')});
  assert.deepEqual(f.messages,[{type:'invalid-screenshot'}]);
  assert.equal(f.closed,0);controller.abort();assert.equal(await result,undefined);assert.equal(f.closed,1);
});
test('closing or cancelling resolves without publishing',async()=>{
  const f=fixture();const result=showPublishDetails(f.vscode,{repository:'student/game',title:'Game'});
  f.send({type:'cancel'});assert.equal(await result,undefined);
});
test('switching editor tabs retains the publish form and selected image',async()=>{
  const f=fixture();const result=showPublishDetails(f.vscode,{repository:'student/game',title:'Game'});
  assert.equal(f.options.retainContextWhenHidden,true);
  f.send({type:'cancel'});await result;
});
test('combined Pages review shows the destination and publication consequences',async()=>{
  const f=fixture();
  const result=showPublishDetails(f.vscode,{repository:'student/game',title:'Game',webOnly:true,
    publication:{url:'https://student.github.io/game/',setup:true,mayReplaceHub:true}});
  const html=f.panel.webview.html;
  assert.match(html,/GitHub Pages: https:\/\/student\.github\.io\/game\//);
  assert.match(html,/>student\/game · main</);
  assert.match(html,/Your app and assets will be public on GitHub Pages/);
  assert.match(html,/commit and sync generated publishing files/);
  assert.match(html,/may replace your currently published app on ZeroHub/);
  assert.match(html,/>Publish publicly<\/button>/);
  f.send({type:'publish',title:' Renamed ',thumbnail:''});
  assert.deepEqual(await result,{title:'Renamed',thumbnail:undefined});
});
test('combined Jam review escapes every supplied value and shows submission terms',async()=>{
  const f=fixture();
  const result=showPublishDetails(f.vscode,{repository:'student/<game>',title:'<Game>',
    publication:{url:'https://example.test/?a=1&b=<script>',setup:false,mayReplaceHub:false},
    jam:{title:'Jam <one>',rules:'Play <fair> & share',eligibility:'Students <18>',replacesProject:'owner/<old>',listsEntriesInProjects:true}});
  const html=f.panel.webview.html;
  for (const value of ['student/&lt;game&gt;','https://example.test/?a=1&amp;b=&lt;script&gt;',
    'Jam &lt;one&gt;','Play &lt;fair&gt; &amp; share','Students &lt;18&gt;','owner/&lt;old&gt;']) assert.ok(html.includes(value),value);
  assert.match(html,/submit the verified build to Jam &lt;one&gt;/);
  assert.match(html,/replaces your current Jam entry/);
  assert.match(html,/ZeroHub Projects when the jam finishes/);
  assert.match(html,/>Publish to Jam &lt;one&gt;<\/button>/);
  assert.doesNotMatch(html,/commit and sync generated publishing files|existing ZeroHub listing/);
  f.send({type:'cancel'});assert.equal(await result,undefined);
});
test('legacy callers keep their original action labels',async()=>{
  for (const [jam,label] of [[undefined,'Publish &amp; open app'],[{title:'Jam'},'Publish to Jam']]) {
    const f=fixture();const result=showPublishDetails(f.vscode,{repository:'student/game',title:'Game',jam});
    assert.ok(f.panel.webview.html.includes(`>${label}</button>`));
    assert.doesNotMatch(f.panel.webview.html,/Publication review/);
    f.send({type:'cancel'});await result;
  }
});
