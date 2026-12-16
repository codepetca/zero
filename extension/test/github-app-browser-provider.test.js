'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {createGitHubAppProvider}=require('../src/github-app/provider');
const {githubAppConfiguration}=require('../src/github-app/config');
const {SECRET_KEY}=require('../src/github-app/credential-store');
const {createAuthentication,ownedProviderApi}=require('../src/authentication');
const {createHubPublishListing}=require('../src/hub-publish-listing');
const {createDesktopAccounts,STORAGE_KEY}=require('../src/desktop.cjs');
const {createWorkOS}=require('../src/workos.cjs');
const {createWorkOSFirstUse}=require('../src/workos-first-use');
const {followWorkOSLaunch}=require('./fixtures/workos-browser.cjs');
const configuration=githubAppConfiguration();
const pair={access_token:'ghu_browseraccessabcdefgh',refresh_token:'ghr_browserrefreshabcdefgh',expires_in:28800,refresh_token_expires_in:15897600,token_type:'bearer',scope:''};
class Emitter{constructor(){this.listeners=new Set();this.event=fn=>{this.listeners.add(fn);return{dispose:()=>this.listeners.delete(fn)}};}fire(value){for(const fn of this.listeners)fn(value);}dispose(){this.listeners.clear();}}
async function fixture(t,{enabled=true,hooks={}}={}){
 const server=await import('../../website/lib/desktop-github-auth.mjs');
 const env={NODE_ENV:'test',ZERO_DESKTOP_GITHUB_ENABLED:enabled?'1':'0',ZERO_HUB_GITHUB_CLIENT_ID:configuration.clientId,ZERO_HUB_GITHUB_CLIENT_SECRET:'test_server_secret_not_shipped_in_kit',ZERO_HUB_GITHUB_SESSION_SECRET:'a'.repeat(64)};
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'zero-browser-provider-'));t.after(()=>fs.rm(directory,{recursive:true,force:true}));
 const events=new Emitter(),data=new Map(),calls=[],messages=[],opens=[],progress=[],user={id:42,login:'learner',type:'User'};let time=1000000,exchanges=0,refreshes=0,failRefresh=false,cancelListener;
 const context={globalStorageUri:{scheme:'file',fsPath:directory},secrets:{onDidChange:events.event,get:async key=>data.get(key),store:async(key,value)=>{data.set(key,value);events.fire({key});},delete:async key=>{data.delete(key);events.fire({key});}}};
 const metadata={id:configuration.appId,client_id:configuration.clientId,slug:configuration.slug,owner:{login:configuration.owner},permissions:configuration.permissions};
 const githubFetch=async(url,options)=>{
  const fields=new URLSearchParams(options.body);assert.equal(url,'https://github.com/login/oauth/access_token');assert.equal(fields.get('client_secret'),env.ZERO_HUB_GITHUB_CLIENT_SECRET);
  if(fields.get('grant_type')==='refresh_token'){refreshes++;if(failRefresh)throw Error('ghr_do_not_leak');return Response.json({...pair,access_token:'ghu_rotatedabcdefgh',refresh_token:'ghr_rotatedabcdefgh'});}
  exchanges++;assert.ok(fields.get('code_verifier'));assert.equal(fields.get('redirect_uri'),'https://zero.codepet.ca/api/desktop/github/callback');return Response.json(pair);
 };
 const fetchImpl=async(url,options={})=>{
  calls.push(url);assert.ok(!options.body?.includes('client_secret'));assert.ok(!options.body?.includes(env.ZERO_HUB_GITHUB_CLIENT_SECRET));
  if(url.startsWith(configuration.websiteOrigin+'/api/desktop/github/')){
   const operation=url.split('/').at(-1),handler={start:server.startResponse,exchange:server.exchangeResponse,refresh:server.refreshResponse}[operation];
   assert.ok(handler);return handler(new Request(url,options),env,githubFetch,time);
  }
  if(url.includes('/apps/')){await hooks.beforeApp?.();return Response.json(metadata);}
  if(url.endsWith('/user')){await hooks.beforeUser?.();return Response.json(user);}
  assert.fail('Unexpected network destination '+url);
 };
 const vscode={EventEmitter:Emitter,ProgressLocation:{Notification:15},Uri:{parse:value=>value},env:{clipboard:{writeText:async()=>assert.fail('Browser sign-in must not copy a code')},openExternal:async url=>{
  opens.push(url);
  const login=server.loginResponse(new Request(url),env,githubFetch,time);assert.equal(login.status,303);
  const authorize=new URL(login.headers.get('location'));assert.equal(authorize.origin,'https://github.com');assert.equal(authorize.pathname,'/login/oauth/authorize');assert.equal(authorize.searchParams.get('prompt'),'select_account');
  const cookie=login.headers.get('set-cookie').split(';')[0];
  const callback=server.callbackResponse(new Request('https://zero.codepet.ca/api/desktop/github/callback?code=oauth_code_123456&state='+encodeURIComponent(authorize.searchParams.get('state')),{headers:{Cookie:cookie}}),env,githubFetch,time);
  assert.equal(callback.status,303);assert.doesNotMatch(callback.headers.get('location'),/ghu_|ghr_/);
  assert.equal((await fetch(callback.headers.get('location'))).status,200);return true;
 }},window:{showInformationMessage:async message=>{messages.push(message);assert.fail('Browser sign-in must not offer a code fallback');},withProgress:async(_options,run)=>run({report:value=>progress.push(value)},{isCancellationRequested:false,onCancellationRequested:listener=>{cancelListener=listener;return{dispose(){}};}})}};
 const create=(assertBinding,requestWorkOSGrant,disconnectWorkOS)=>{const provider=createGitHubAppProvider({vscode,context,configuration,fetchImpl,now:()=>time,...(assertBinding?{assertBinding}:{}),requestWorkOSGrant,disconnectWorkOS});t.after(()=>provider.dispose());return provider;};
 const provider=create();
 return{provider,create,vscode,context,user,data,calls,messages,opens,progress,cancel:()=>cancelListener?.(),advance:()=>{time+=28800000;},failRefresh:()=>{failRefresh=true;},get exchanges(){return exchanges;},get refreshes(){return refreshes;}};
}
test('real browser client/server modules complete PKCE, store a separate browser family and renew through the server',async t=>{
 const f=await fixture(t);const session=await f.provider.createSession([]);
 assert.equal(session.account.id,'42');assert.equal(f.messages.length,0);assert.equal(f.exchanges,1);assert.equal(f.opens.length,1);
 let saved=JSON.parse(f.data.get(SECRET_KEY));assert.equal(saved.flow,'browser');assert.equal(saved.state,'active');
 f.advance();const [renewed]=await f.provider.getSessions([]);assert.equal(renewed.accessToken,'ghu_rotatedabcdefgh');assert.equal(f.refreshes,1);
 saved=JSON.parse(f.data.get(SECRET_KEY));assert.equal(saved.flow,'browser');assert.equal(saved.refreshToken,'ghr_rotatedabcdefgh');
 assert.equal(f.calls.some(url=>url==='https://github.com/login/oauth/access_token'),false);
});

test('a rejected ZeroHub listing renews its still-unexpired GitHub token and resends the same Pages run',async t=>{
 const f=await fixture(t);
 const auth=createAuthentication(ownedProviderApi(f.provider));
 t.after(()=>auth.dispose());
 await auth.signIn();
 const attempts=[];
 const list=createHubPublishListing(auth,async(url,options)=>{
  if(url.endsWith('/capability'))return Response.json({enabled:true});
  attempts.push(options);
  return attempts.length===1
   ? Response.json({code:'github-user-token-rejected'},{status:401})
   : Response.json({status:'listed'});
 });
 const saved={account:'42',sha:'a'.repeat(40),url:'https://learner.github.io/app/',
  resume:{repository:'https://github.com/learner/app',repositoryId:3,runId:7}};
 const result=await list(saved,{signal:new AbortController().signal,beforeSend:()=>{}});
 assert.equal(result.status,'listed');
 assert.equal(attempts.length,2);
 assert.equal(attempts[0].headers.Authorization,'Bearer '+pair.access_token);
 assert.equal(attempts[1].headers.Authorization,'Bearer ghu_rotatedabcdefgh');
 assert.equal(attempts[0].body,attempts[1].body);
 assert.equal(JSON.parse(f.data.get(SECRET_KEY)).accessToken,'ghu_rotatedabcdefgh');
 assert.equal(f.refreshes,1);
 assert.equal(f.opens.length,1);
});

test('one WorkOS callback connects Zero and GitHub, and saved access renews without a browser',async t=>{
 const f=await fixture(t);
 const workosRefresh='ghr_workosrefreshabcdefgh';
 let workosUser='user_test';
 const workos=createWorkOS('client_test',async url=>{
  if(url==='https://api.github.com/user') return Response.json(f.user);
  assert.equal(url,'https://api.workos.com/user_management/authenticate');
  return Response.json({
   authentication_method:'GitHubOAuth', user:{id:workosUser},
   oauth_tokens:{access_token:'ghu_workosaccessabcdefgh',refresh_token:workosRefresh},
  });
 });
 let workosOpens=0, provider;
 const accounts=createDesktopAccounts({
  clientId:'client_test', workos, secrets:f.context.secrets, withLock:async callback=>callback(),
  openBrowser:async url=>{
   workosOpens++;
   const authorize=await followWorkOSLaunch(url), callback=new URL(authorize.searchParams.get('redirect_uri'));
   callback.searchParams.set('state',authorize.searchParams.get('state'));
   callback.searchParams.set('code','fixture_code');
   assert.equal((await fetch(callback)).status,200);
   return true;
  },
 });
 f.vscode.window.showInformationMessage=async()=> 'Sign in to Zero';
 const gate=createWorkOSFirstUse({vscode:f.vscode, context:f.context, required:true,
  clientId:'client_test', accounts, connectGitHub:(open,signal,reportProgress)=>provider.connectWithWorkOS(open,signal,reportProgress)});
 t.after(()=>gate.dispose());
 provider=f.create(gate.assertBinding,gate.requestGitHubGrant,gate.disconnectUnderLock);
 const auth=createAuthentication(ownedProviderApi(provider,gate),undefined,undefined,undefined,undefined,gate);
 t.after(()=>auth.dispose());

 assert.equal(await gate.ensure(),true);
 await auth.signIn();
 assert.equal(auth.accountId,'42');
 assert.equal(workosOpens,1);
 assert.equal(f.opens.length,0);
 assert.equal(f.exchanges,0);
 assert.equal(f.refreshes,1);
 assert.deepEqual(f.progress.map(step=>step.message),[
  'Finish signing in in your browser.',
  'Verifying your GitHub account…',
  'Connecting GitHub access…',
 ]);
 assert.equal(JSON.parse(f.data.get(SECRET_KEY)).refreshToken,'ghr_rotatedabcdefgh');
 const {connectionNonce,...receipt}=JSON.parse(f.data.get(STORAGE_KEY));
 assert.match(connectionNonce,/^[A-Za-z0-9_-]{43}$/);
 assert.deepEqual(receipt,{version:1,clientId:'client_test',id:'user_test',githubId:'42'});
 assert.equal([...f.data.values()].some(value=>value.includes(workosRefresh)),false);

 f.advance();
 await auth.refresh();
 assert.equal(auth.accountId,'42');
 assert.equal(f.refreshes,2);
 assert.equal(workosOpens,1);

 await provider.disconnectAccount(await gate.localConnection());
 await auth.refresh();
 assert.equal(auth.signedIn,false);
 assert.equal(f.data.has(SECRET_KEY),false);
 const {disconnectNonce,...localAccess}=JSON.parse(f.data.get(STORAGE_KEY));
 assert.match(disconnectNonce,/^[A-Za-z0-9_-]{43}$/);
 assert.deepEqual(localAccess,{version:1,clientId:'client_test',signedOut:true});
 assert.equal(await gate.ensure(),true);
 assert.equal(workosOpens,1);
 await assert.rejects(gate.assertBinding('42'),error=>error.code==='workos-identity-binding');
 workosUser='user_other';
 f.user.id=99;
 await auth.signIn();
 assert.equal(auth.accountId,'99');
 assert.equal(workosOpens,2);
 assert.equal(f.opens.length,0);
});

test('cancelling a WorkOS grant during credential storage rolls back the active pair',async t=>{
 const f=await fixture(t);
 const controller=new AbortController(), store=f.context.secrets.store;
 f.context.secrets.store=async (key,value)=>{
  await store(key,value);
  if(key===SECRET_KEY) controller.abort();
 };
 const provider=f.create(async id=>{if(id) assert.equal(id,'42');});
 await assert.rejects(provider.connectWithWorkOS(async()=>({
  githubId:'42', githubRefreshToken:'ghr_workosrefreshabcdefgh',
 }),controller.signal),error=>error.code==='cancelled');
 assert.equal(f.data.has(SECRET_KEY),false);
 assert.deepEqual(await provider.getSessions([]),[]);
 assert.equal(f.opens.length,0);
});

test('a local-only Zero account can sign out and a stale host session cannot disconnect it',async t=>{
 const f=await fixture(t);
 const current={version:1,clientId:'client_test',id:'user_current',githubId:'42',connectionNonce:'a'.repeat(43)};
 await f.context.secrets.store(STORAGE_KEY,JSON.stringify(current));
 const accounts=createDesktopAccounts({clientId:'client_test',secrets:f.context.secrets});
 const gate=createWorkOSFirstUse({vscode:f.vscode,context:f.context,required:true,clientId:'client_test',accounts});
 t.after(()=>gate.dispose());
 const provider=f.create(gate.assertBinding,undefined,gate.disconnectUnderLock);
 const expected=await gate.localConnection();
 await provider.removeSession('12345678-1234-1234-1234-123456789012');
 assert.deepEqual(await gate.localConnection(),expected);
 await assert.rejects(provider.disconnectAccount({...expected,connectionNonce:'b'.repeat(43)}),
  error=>error.code==='connection-changed');
 assert.deepEqual(await gate.localConnection(),expected);
 await provider.disconnectAccount(expected);
 assert.equal(await gate.localConnection(),undefined);
 assert.equal(await gate.ensure(),true);
 assert.deepEqual(await provider.getSessions([]),[]);
});

test('managed sign-in rejects a missing or mismatched grant without launching a second sign-in',async t=>{
 const f=await fixture(t);
 const binding=async id=>{if(id) assert.equal(id,'42');};
 let grant={githubId:'42'};
 const provider=f.create(binding,async()=>grant);
 await assert.rejects(provider.createSession([]),error=>error.code==='workos-grant-missing');
 assert.equal(f.refreshes,0);
 grant={githubId:'42',githubRefreshToken:'ghr_workosrefreshabcdefgh'};
 f.user.id=99;
 await assert.rejects(provider.createSession([]),error=>error.code==='workos-identity-binding');
 assert.equal(f.refreshes,1);
 assert.equal(f.opens.length,0);
 assert.equal(f.data.has(SECRET_KEY),false);
});
test('an unavailable server fails without a device request, fallback dialog or stored credentials',async t=>{
 const f=await fixture(t,{enabled:false});
 await assert.rejects(f.provider.createSession([]),error=>error.code==='browser-unavailable'&&/connection.*default browser/.test(error.message)&&/Local running still works/.test(error.message)&&!/using a code/.test(error.message));
 assert.equal(f.data.has(SECRET_KEY),false);assert.deepEqual(f.opens,[]);assert.deepEqual(f.messages,[]);
 assert.equal(f.calls.some(url=>url.includes('/device/')||url==='https://github.com/login/oauth/access_token'),false);
});
test('explicit device and unknown sign-in methods reject before making any requests',async t=>{
 const f=await fixture(t);
 for(const method of ['device','unknown'])await assert.rejects(f.provider.createSession([],{method}),error=>error.code==='unsupported-method'&&/browser/.test(error.message));
 assert.deepEqual(f.calls,[]);assert.equal(f.data.has(SECRET_KEY),false);
 const session=await f.provider.createSession([],{method:'browser'});assert.equal(session.account.id,'42');assert.equal(JSON.parse(f.data.get(SECRET_KEY)).flow,'browser');
});
test('uncertain browser rotation cannot become device refresh',async t=>{
 const f=await fixture(t);await f.provider.createSession([]);f.advance();f.failRefresh();
 await assert.rejects(f.provider.getSessions([]),error=>error.code==='reconnect-required'&&!error.message.includes('do_not_leak'));
 assert.equal(JSON.parse(f.data.get(SECRET_KEY)).state,'reconnect');assert.deepEqual(await f.provider.getSessions([]),[]);
 assert.equal(f.refreshes,1);assert.equal(f.calls.some(url=>url==='https://github.com/login/oauth/access_token'),false);
});

test('removing the local session and signing in again keeps browser account selection available',async t=>{
 const f=await fixture(t);const first=await f.provider.createSession([]);
 const mkdir=fs.mkdir;let started,release,gate=true;
 const waiting=new Promise(resolve=>{started=resolve;});
 fs.mkdir=async(directory,options)=>{
  if(gate&&directory===f.context.globalStorageUri.fsPath){gate=false;started();await new Promise(resolve=>{release=resolve;});}
  return mkdir(directory,options);
 };
 t.after(()=>{fs.mkdir=mkdir;release?.();});
 const removing=f.provider.removeSession(first.id);await waiting;
 await assert.rejects(f.provider.createSession([]),error=>error.code==='connection-removing');
 assert.equal(f.exchanges,1);assert.equal(f.opens.length,1);
 release();await removing;fs.mkdir=mkdir;assert.equal(f.data.has(SECRET_KEY),false);
 const second=await f.provider.createSession([]);assert.notEqual(second.id,first.id);
 assert.equal(f.exchanges,2);assert.equal(f.opens.length,2);assert.equal(JSON.parse(f.data.get(SECRET_KEY)).flow,'browser');
});

test('native progress cancellation never exchanges a token or saves a session',async t=>{
 const f=await fixture(t);let opened=0;
 f.vscode.env.openExternal=async()=>{opened++;f.cancel();return true;};
 await assert.rejects(f.provider.createSession([]),error=>error.code==='cancelled');
 assert.equal(opened,1);assert.equal(f.exchanges,0);assert.equal(f.data.has(SECRET_KEY),false);assert.equal(f.provider.busy,false);
 assert.deepEqual(f.messages,[]);assert.match(f.progress.at(-1).message,/browser/);
});

test('failed browser opening does not exchange credentials or offer code sign-in',async t=>{
 const f=await fixture(t);f.vscode.env.openExternal=async()=>false;
 await assert.rejects(f.provider.createSession([]),error=>error.code==='browser-unavailable'&&/default browser/.test(error.message)&&!/using a code/.test(error.message));
 assert.equal(f.exchanges,0);assert.equal(f.data.has(SECRET_KEY),false);assert.deepEqual(f.messages,[]);
});

test('browser sign-in verifies personal numeric identity before saving credentials',async t=>{
 for(const user of [{id:0,login:'learner',type:'User'},{id:42,login:'learner',type:'Organization'},{id:42,login:'invalid name',type:'User'}]){
  const f=await fixture(t);Object.assign(f.user,user);
  await assert.rejects(f.provider.createSession([]),error=>error.code==='invalid-account');
  assert.equal(f.exchanges,1);assert.equal(f.data.has(SECRET_KEY),false);
 }
});

test('owned facade completes browser sign-in and retains capture and sign-out invalidation',async t=>{
 const f=await fixture(t),auth=createAuthentication(ownedProviderApi(f.provider));t.after(()=>auth.dispose());
 await auth.refresh();assert.equal(f.calls.length,0);assert.equal(auth.signedIn,false);
 await auth.signIn();assert.equal(auth.accountId,'42');const ticket=await auth.capture();
 assert.equal(JSON.parse(f.data.get(SECRET_KEY)).flow,'browser');assert.deepEqual(f.messages,[]);
 await f.provider.removeSession(auth.sessionId);assert.throws(()=>auth.assertCurrentNow(ticket),/account or sign-in changed/);
 await auth.refresh();assert.equal(auth.signedIn,false);assert.equal(f.data.has(SECRET_KEY),false);
});

test('owned facade cancellation leaves the browser connection signed out',async t=>{
 const f=await fixture(t),auth=createAuthentication(ownedProviderApi(f.provider));t.after(()=>auth.dispose());
 f.vscode.env.openExternal=async()=>{f.cancel();return true;};
 await assert.rejects(auth.signIn(),/cancelled or unavailable/);
 assert.equal(auth.signedIn,false);assert.equal(f.exchanges,0);assert.equal(f.data.has(SECRET_KEY),false);assert.deepEqual(f.messages,[]);
});

test('same-window browser requests share one authorization and emit a saved session',async t=>{
 const f=await fixture(t),events=[];f.provider.onDidChangeSessions(value=>events.push(value));
 const [first,second]=await Promise.all([f.provider.createSession([]),f.provider.createSession([])]);
 assert.deepEqual(first,second);assert.deepEqual(first.scopes,[]);assert.equal(f.exchanges,1);assert.equal(f.opens.length,1);
 assert.ok(events.some(value=>value.added.some(session=>session.id===first.id)));
 const saved=JSON.parse(f.data.get(SECRET_KEY));assert.equal(saved.accessToken,pair.access_token);assert.equal(saved.refreshToken,pair.refresh_token);assert.equal(saved.state,'active');
 assert.ok(f.calls.every(url=>!url.includes('ghu_')&&!url.includes('ghr_')&&!url.includes('device_code')));
});

test('another window signing out during browser identity verification cannot resurrect the session',{timeout:5000},async t=>{
 const hooks={},f=await fixture(t,{hooks}),first=await f.provider.createSession([]),second=f.create();
 let started,release;const waiting=new Promise(resolve=>{started=resolve;});
 hooks.beforeUser=async()=>{started();await new Promise(resolve=>{release=resolve;});};
 const signingIn=f.provider.createSession([]);await waiting;
 await second.removeSession(first.id);assert.equal(f.data.has(SECRET_KEY),false);
 release();await assert.rejects(signingIn,error=>error.code==='connection-changed');assert.equal(f.data.has(SECRET_KEY),false);
});

test('signin already checking App metadata cannot continue into browser authorization during signout',async t=>{
 const hooks={},f=await fixture(t,{hooks}),first=await f.provider.createSession([]);
 let appStarted,releaseApp;const checking=new Promise(resolve=>{appStarted=resolve;});
 hooks.beforeApp=async()=>{appStarted();await new Promise(resolve=>{releaseApp=resolve;});};
 const signingIn=f.provider.createSession([]);await checking;
 const mkdir=fs.mkdir;let lockStarted,releaseLock,gate=true;
 const waiting=new Promise(resolve=>{lockStarted=resolve;});
 fs.mkdir=async(directory,options)=>{
  if(gate&&directory===f.context.globalStorageUri.fsPath){gate=false;lockStarted();await new Promise(resolve=>{releaseLock=resolve;});}
  return mkdir(directory,options);
 };
 t.after(()=>{fs.mkdir=mkdir;releaseApp?.();releaseLock?.();});
 const removing=f.provider.removeSession(first.id);await waiting;releaseApp();
 await assert.rejects(signingIn,error=>error.code==='cancelled');
 assert.equal(f.opens.length,1);assert.equal(f.exchanges,1,'Metadata completion must not start another browser authorization');
 assert.equal(f.data.has(SECRET_KEY),true,'Removal is still waiting before lock acquisition');
 releaseLock();await removing;fs.mkdir=mkdir;
});

test('explicit sign-in replaces a mismatched saved account only after verifying the bound account',async t=>{
 const f=await fixture(t);f.user.id=99;await f.provider.createSession([]);
 const original=f.data.get(SECRET_KEY);
 const binding={ensureBinding:async()=>true,assertBinding:async id=>{if(id&&id!=='42'){const error=Error('The GitHub account does not match the account connected to Zero.');error.code='workos-identity-binding';throw error;}}};
 const provider=f.create(binding.assertBinding),auth=createAuthentication(ownedProviderApi(provider,binding),()=>{},undefined,undefined,undefined,binding);t.after(()=>auth.dispose());
 await auth.refresh();assert.equal(auth.signedIn,false);
 await assert.rejects(auth.capture(),/does not match/);assert.equal(f.data.get(SECRET_KEY),original);
 f.vscode.env.openExternal=async()=>false;
 await assert.rejects(auth.signIn(),/unavailable/);assert.equal(f.data.get(SECRET_KEY),original);
 f.vscode.env.openExternal=async()=>{f.cancel();return true;};
 await assert.rejects(auth.signIn(),/unavailable/);assert.equal(f.data.get(SECRET_KEY),original);
 // Reuse the fixture's browser implementation from a fresh fixture, while keeping
 // the existing store: cancellation above must not have changed that store.
 const open=(await fixture(t)).vscode.env.openExternal;
 f.vscode.env.openExternal=open;f.user.id=42;
 await auth.signIn();assert.equal(auth.accountId,'42');
 assert.equal(JSON.parse(f.data.get(SECRET_KEY)).account.id,'42');
 assert.notEqual(f.data.get(SECRET_KEY),original);
});

test('a receipt change during credential storage prevents registered provider session return',async t=>{
 const f=await fixture(t);let bound='42',release,started;
 const entered=new Promise(resolve=>{started=resolve;}),wait=new Promise(resolve=>{release=resolve;});
 const store=f.context.secrets.store;
 f.context.secrets.store=async(key,value)=>{if(key===SECRET_KEY){started();await wait;}return store(key,value);};
 const assertBinding=async id=>{if(id&&id!==bound){const error=Error('The GitHub account does not match the account connected to Zero.');error.code='workos-identity-binding';throw error;}};
 const provider=f.create(assertBinding),events=[];provider.onDidChangeSessions(event=>events.push(event));
 const attempt=provider.createSession([]);await entered;bound='99';release();
 await assert.rejects(attempt,/does not match/);
 assert.ok(events.every(event=>!event.added.length));
 assert.deepEqual(await provider.getSessions([]),[]);
 assert.equal(f.data.has(SECRET_KEY),false);
});

test('a binding change during lock release prevents registered provider session return',async t=>{
 const f=await fixture(t);let bound='42',release,started;
 const entered=new Promise(resolve=>{started=resolve;}),wait=new Promise(resolve=>{release=resolve;});
 const unlink=fs.unlink;let blocked=false;
 fs.unlink=async filename=>{if(!blocked&&filename===path.join(f.context.globalStorageUri.fsPath,'github-app-refresh.lock')){blocked=true;started();await wait;}return unlink(filename);};
 t.after(()=>{fs.unlink=unlink;release?.();});
 const assertBinding=async id=>{if(id&&id!==bound){const error=Error('The GitHub account does not match the account connected to Zero.');error.code='workos-identity-binding';throw error;}};
 const provider=f.create(assertBinding),events=[];provider.onDidChangeSessions(event=>events.push(event));
 const attempt=provider.createSession([]);await entered;bound='99';release();
 await assert.rejects(attempt,/does not match/);assert.ok(events.every(event=>!event.added.length));
 assert.deepEqual(await provider.getSessions([]),[]);
 assert.equal(f.data.has(SECRET_KEY),false);
});

test('a newer credential written during lock release is not returned or overwritten',async t=>{
 const f=await fixture(t);let release,started;const entered=new Promise(resolve=>{started=resolve;}),wait=new Promise(resolve=>{release=resolve;});
 const unlink=fs.unlink;let blocked=false;
 fs.unlink=async filename=>{if(!blocked&&filename===path.join(f.context.globalStorageUri.fsPath,'github-app-refresh.lock')){blocked=true;started();await wait;}return unlink(filename);};
 t.after(()=>{fs.unlink=unlink;release?.();});
 const provider=f.create(async()=>{}),events=[];provider.onDidChangeSessions(event=>events.push(event));
 const attempt=provider.createSession([]);await entered;
 const newer=JSON.parse(f.data.get(SECRET_KEY));newer.sessionId='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
 await f.context.secrets.store(SECRET_KEY,JSON.stringify(newer));release();
 await assert.rejects(attempt,/changed the connection/);assert.equal(f.data.get(SECRET_KEY),JSON.stringify(newer));
 assert.ok(events.every(event=>!event.added.length));
});

test('WorkOS receipt commit waits for the GitHub credential write in the same lock domain',async t=>{
 const {createDesktopAccounts,STORAGE_KEY}=require('../src/desktop.cjs');
 const {createCredentialLock}=require('../src/github-app/credential-store');
 const f=await fixture(t);const old=JSON.stringify({version:1,clientId:'client_test',id:'user_same',githubId:'42'});
 await f.context.secrets.store(STORAGE_KEY,old);
 let releaseWrite,writing,finishedExchange;const started=new Promise(resolve=>{writing=resolve;}),released=new Promise(resolve=>{releaseWrite=resolve;}),exchanged=new Promise(resolve=>{finishedExchange=resolve;});
 const originalStore=f.context.secrets.store;
 f.context.secrets.store=async(key,value)=>{if(key===SECRET_KEY){writing();await released;}return originalStore(key,value);};
 const lock=createCredentialLock({globalStorageUri:f.context.globalStorageUri});
 const workos={clientId:'client_test',begin(redirect){const state='a'.repeat(43);const url=new URL('https://example.invalid/authorize');url.searchParams.set('redirect_uri',redirect);url.searchParams.set('state',state);return {url:url.href,state,verifier:'fixture'};},complete:async()=>{finishedExchange();return{id:'user_same',githubId:'99'};}};
 let reachedLock;const waitingForLock=new Promise(resolve=>{reachedLock=resolve;});
 const accounts=createDesktopAccounts({secrets:f.context.secrets,clientId:'client_test',workos,withLock:(fn,signal)=>{reachedLock();return lock(fn,signal);},openBrowser:async url=>{const authorize=await followWorkOSLaunch(url),callback=new URL(authorize.searchParams.get('redirect_uri'));callback.searchParams.set('state',authorize.searchParams.get('state'));callback.searchParams.set('code','fixture');assert.equal((await fetch(callback)).status,200);return true;}});
 const assertBinding=async id=>{const receipt=await accounts.read();if(id&&id!==receipt.githubId){const error=Error('The GitHub account does not match the account connected to Zero.');error.code='workos-identity-binding';throw error;}};
 const provider=f.create(assertBinding),githubResult=provider.createSession([]).then(()=>null,error=>error);
 await started;const receiptResult=accounts.signIn();await exchanged;await waitingForLock;
 await new Promise(resolve=>setTimeout(resolve,150));
 assert.equal(f.data.get(STORAGE_KEY),old,'receipt stays unchanged while the credential lock is held');
 releaseWrite();await receiptResult;const githubError=await githubResult;
 if(githubError)assert.match(githubError.message,/does not match|changed/);
 assert.equal((await accounts.read()).githubId,'99');
});
