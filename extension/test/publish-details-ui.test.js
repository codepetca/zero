'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {showPublishDetails}=require('../src/publish-details-ui');
function fixture() {
  let receive,disposed,closed=0;
  const messages=[];
  const panel={webview:{postMessage:message=>messages.push(message),onDidReceiveMessage(fn){receive=fn;return {dispose(){}};}},onDidDispose(fn){disposed=fn;return {dispose(){}};},dispose(){closed++;disposed?.();}};
  const vscode={ViewColumn:{Active:1},window:{createWebviewPanel:()=>panel}};
  return {vscode,panel,messages,send:message=>receive(message),close:()=>disposed(),get closed(){return closed;}};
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
