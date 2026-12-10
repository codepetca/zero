'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const core=require('../src/core');
const {createGitHubPagesPublisher,pagesPublishWorkflow,publishingFiles}=require('../src/web-publish-github');
async function fixture(t,{installed=true,publisherOptions={},sourceFiles,memoizeGit=false,onFetch=()=>{},runReply}={}) {
  const root=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'zero-pages-test-')));t.after(()=>fs.rm(root,{recursive:true,force:true}));
  const git=args=>core.git(root,args);
  await git(['init','-b','main']);await git(['config','user.name','Test']);await git(['config','user.email','test@example.invalid']);await git(['remote','add','origin','https://github.com/student/game.git']);
  await fs.writeFile(path.join(root,'zero.json'),'{}');
  const files=publisherOptions.files || new Map([['.zero-web/owner.json',Buffer.from('owned')],['.github/workflows/zero-web.yml',Buffer.from('workflow')]]);
  if(installed)for(const [name,data] of sourceFiles || files){await fs.mkdir(path.dirname(path.join(root,name)),{recursive:true});await fs.writeFile(path.join(root,name),data);}
  await git(['add','.']);await git(['commit','-m','initial']);
  const head=await git(['rev-parse','HEAD']);
  let current=true,simulation=false,remoteHead=head,pages=installed?{build_type:'workflow',public:true,html_url:'https://student.github.io/game/'}:null;
  let run={id:42,head_sha:head,path:'.github/workflows/zero-web.yml',event:'workflow_dispatch',head_branch:'main',repository:{id:12,full_name:'student/game'},status:'completed',conclusion:'success'};
  let marker=head+'\n42\n',publicStatus=200,dispatchStatus=200,createStatus=201,losePagesResponse=false,createdPages;
  let repo={id:12,full_name:'student/game',owner:{id:1,type:'User'},default_branch:'main',permissions:{push:true},private:false};
  let release,asset,afterUpload=async()=>{},assetPatch={},loseCreationResponse=false,listError=false,dispatchReply,runListing;const calls=[];const session={accountId:'1',label:'student',accessToken:'TEST_SECRET',scopes:[]};
  const ticket={session};
  const authentication={capture:async()=>ticket,assertCurrent:async value=>{if(!current || value!==ticket)throw Error('Account changed');return session;},assertCurrentNow:value=>{if(!current || value!==ticket)throw Error('Account changed');return session;}};
  let allowed=true,installationId=99,deniedPermission,afterAccess=async()=>{};
  const accessCalls=[];
  const repositories={access:async(url,{ticket:observed,permissions})=>{
    await authentication.assertCurrent(observed);accessCalls.push({url,permissions});
    if(!allowed || (deniedPermission && permissions[deniedPermission]))throw Object.assign(Error('Zero GitHub App repository access was removed'),{code:deniedPermission?'permission-required':'installation-required',actionUrl:'https://github.com/apps/codepet-zero/installations/new'});
    await afterAccess();return {ticket:observed,repository:repo,installation:{id:installationId}};
  }};
  const response=(value,status=200)=>new Response(status===204?null:JSON.stringify(value),{status,headers:{'content-type':'application/json'}});
  const fetch=async(url,options)=>{
    if(options.signal?.aborted)throw options.signal.reason;
    onFetch(url,options);calls.push({url,options});assert.equal(options.redirect,'error');
    if(url.startsWith('https://student.github.io/') || url.startsWith('https://play.example.org/')){assert.equal(options.headers,undefined);return new Response(marker,{status:publicStatus});}
    assert.equal(options.headers.Authorization,'Bearer TEST_SECRET');assert.equal(options.headers['X-GitHub-Api-Version'],'2026-03-10');
    if(url.startsWith('https://uploads.github.com/')) {asset={id:8,digest:'sha256:'+require('../src/web-publish-bundle').hash(options.body),size:options.body.length,state:'uploaded',name:'zero-web-bundle.json.gz',...assetPatch};return (await afterUpload()) || response(asset,201);}
    const suffix=url.slice('https://api.github.com/repos/student/game'.length);
    if(suffix==='')return response(repo);
    if(suffix==='/git/ref/heads/main')return remoteHead?response({object:{sha:remoteHead}}):response({},404);
    if(suffix==='/pages'){
      if(options.method==='POST'){assert.deepEqual(JSON.parse(options.body),{build_type:'workflow'});if(createStatus===201)pages=createdPages || {build_type:'workflow',public:true,html_url:'https://student.github.io/game/'};if(losePagesResponse)throw Error('Pages creation response lost');return response(pages,createStatus);}
      return response(pages,pages?200:404);
    }
    if(suffix.endsWith('/dispatches')) {
      const {inputs}=JSON.parse(options.body);
      if(dispatchStatus>=200&&dispatchStatus<300)run.display_title='Zero web '+inputs.source_sha+' '+inputs.stage_tag;
      const body={workflow_run_id:42,run_url:'https://api.github.com/repos/student/game/actions/runs/42',html_url:'https://github.com/student/game/actions/runs/42'};
      if(dispatchReply)return dispatchReply(body,options);
      return response(body,dispatchStatus);
    }
    if(suffix.startsWith('/actions/workflows/zero-web.yml/runs?')) {
      assert.equal(suffix,'/actions/workflows/zero-web.yml/runs?branch=main&event=workflow_dispatch&head_sha='+run.head_sha+'&per_page=100');
      return response(runListing??{total_count:1,workflow_runs:[run]});
    }
    if(suffix==='/actions/runs/42')return runReply?.(run)||response(run);
    if(suffix==='/releases?per_page=100'){if(listError)throw Error('network failed');return response(release?[release]:[]);}
    if(suffix==='/releases'){release={...JSON.parse(options.body),id:7,author:{id:1},upload_url:'https://uploads.github.com/repos/student/game/releases/7/assets{?name,label}'};if(loseCreationResponse){loseCreationResponse=false;throw Error('creation response lost');}return response(release,201);}
    if(suffix==='/releases/7'){if(options.method==='DELETE'){release=undefined;return response(null,204);}return response(release||{},release?200:404);}
    assert.fail('Unexpected API '+url);
  };
  const site=path.join(root,'.zero/web-export/site');await fs.mkdir(site,{recursive:true});await fs.writeFile(path.join(root,'.git/info/exclude'),'.zero/\n');
  const data=[['index.html','<html></html>'],['app.js','window.app=true;'],['licenses/source-artifacts.json','{}']];
  const outputFiles=[];for(const [name,value] of data){await fs.mkdir(path.dirname(path.join(site,name)),{recursive:true});await fs.writeFile(path.join(site,name),value);outputFiles.push({path:name,bytes:Buffer.byteLength(value),sha256:require('../src/web-publish-bundle').hash(Buffer.from(value))});}
  const result={manifestPath:path.join(root,'.zero/web-export/manifest.json'),sitePath:site,sourceHash:'b'.repeat(64),profileHash:'c'.repeat(64)};await fs.writeFile(result.manifestPath,JSON.stringify({files:outputFiles}));
  const localBuild=async()=>result;let validationError;const validateExport=async()=>{if(validationError)throw validationError;const siteFiles=[];for(const file of outputFiles)siteFiles.push({path:file.path,bytes:await fs.readFile(path.join(site,file.path))});if(siteFiles.some(file=>require('../src/web-publish-bundle').hash(file.bytes)!==outputFiles.find(output=>output.path===file.path).sha256))throw Error('browser output changed');return {...result,manifest:{files:outputFiles},siteFiles};};
  const gitReads=new Map();const guardedGit=memoizeGit?((cwd,args)=>{const key=JSON.stringify([cwd,args]);if(!gitReads.has(key))gitReads.set(key,core.git(cwd,args));return gitReads.get(key);}):core.git;
  const newPublisher=()=>createGitHubPagesPublisher({git:guardedGit,authentication,repositories,fetch,files,isSimulation:()=>simulation,localBuild,validateExport,assertBuildInputsAtCommit:validateExport,...publisherOptions});
  const publisher=newPublisher(),publish=publisher.publish;
  const storage=new Map();
  publisher.publish=(review,options)=>publish(review,{
    onStaging:async value=>storage.set('staging',structuredClone(value)),
    onPending:async value=>storage.set('run',structuredClone(value)),
    ...options
  });
  return {root,git,head,files,publisher,newPublisher,calls,authentication,repositories,result,accessCalls,set afterAccess(v){afterAccess=v;},set allowed(v){allowed=v;},set installationId(v){installationId=v;},set deniedPermission(v){deniedPermission=v;},set validationError(value){validationError=value;},set afterUpload(value){afterUpload=value;},set loseCreationResponse(value){loseCreationResponse=value;},set listError(value){listError=value;},set assetPatch(value){assetPatch=value;},set losePagesResponse(v){losePagesResponse=v;},set createdPages(v){createdPages=v;},get pages(){return pages;},get release(){return release;},set release(v){release=v;},set pages(v){pages=v;},get repo(){return repo;},set repo(v){repo=v;},get run(){return run;},set marker(v){marker=v;},set current(v){current=v;},set simulation(v){simulation=v;},set remoteHead(v){remoteHead=v;},set dispatchStatus(v){dispatchStatus=v;},set dispatchReply(v){dispatchReply=v;},set runListing(v){runListing=v;},set createStatus(v){createStatus=v;},set publicStatus(v){publicStatus=v;}};
}
test('simulation never looks up auth, reads repository, creates files or requests network',async()=>{
  const no=()=>assert.fail('Unexpected side effect');const p=createGitHubPagesPublisher({authentication:{capture:no},fetch:no,git:no});
  assert.equal(p.prepare,undefined);assert.equal((await p.review('/missing')).status,'simulated');assert.equal((await p.setup({})).status,'simulated');assert.equal((await p.update({})).status,'simulated');assert.equal((await p.publish({})).status,'simulated');assert.equal((await p.check({})).status,'simulated');
});
test('clean uploaded main dispatches exact reviewed source and confirms actual public run marker without token',async t=>{
  const h=await fixture(t);const review=await h.publisher.review(h.root);assert.equal(review.setup,false);
  const pending=await h.publisher.publish(review);assert.equal(pending.status,'pending');assert.equal(pending.resume.runId,42);
  const dispatch=h.calls.find(c=>c.url.endsWith('/dispatches'));const body=JSON.parse(dispatch.options.body);assert.equal(body.ref,'main');assert.equal(body.inputs.source_sha,h.head);assert.equal(body.inputs.release_id,'7');assert.equal(body.inputs.asset_id,'8');assert.match(body.inputs.bundle_sha256,/^[a-f0-9]{64}$/);
  assert.equal((await h.publisher.check(pending.resume)).status,'live');assert.equal((await h.publisher.check(pending.resume)).url,h.pages.html_url);
  assert.equal((await h.publisher.publish(await h.publisher.review(h.root))).status,'pending','Later updates reuse the configured destination');
});
test('tracking a dispatched publication permits later edits while retaining repository and account guards',async t=>{
  const h=await fixture(t);const pending=await h.publisher.publish(await h.publisher.review(h.root));
  await fs.writeFile(path.join(h.root,'Working.java'),'class Working {}');
  assert.equal((await h.publisher.check(pending.resume)).status,'live');
  let edited=false;
  h.afterAccess=async()=>{if(!edited){edited=true;await fs.writeFile(path.join(h.root,'Working.java'),'class Working { int next; }');}};
  assert.equal((await h.publisher.check(pending.resume)).status,'live','Editing during a permission check must not interrupt deployment tracking');
  assert.equal(h.calls.filter(call=>call.url.endsWith('/dispatches')).length,1,'Tracking must never dispatch again');
  h.current=false;await assert.rejects(h.publisher.check(pending.resume),/Account changed/);h.current=true;
  h.installationId=100;await assert.rejects(h.publisher.check(pending.resume),/installation changed/);h.installationId=99;
  await h.git(['remote','set-url','origin','https://github.com/student/another.git']);
  await assert.rejects(h.publisher.check(pending.resume),/repository.*changed|project.*changed/i);
});
test('setup creates source-only files then requires normal Commit & push, never remote commits',async t=>{
  const h=await fixture(t,{installed:false});const review=await h.publisher.review(h.root);assert.equal(review.setup,true);
  const setup=await h.publisher.setup(review);
  assert.equal(setup.status,'upload-required');
  assert.deepEqual(setup.files,[...h.files.keys()]);
  assert.deepEqual(setup.uploadPlan.changes.map(change=>change.path).sort(),[...h.files.keys()].sort());
  assert.equal(setup.uploadPlan.head,review.sha);
  assert.equal(await fs.readFile(path.join(h.root,'.zero-web/owner.json'),'utf8'),'owned');
  assert.equal(await h.git(['rev-parse','HEAD']),h.head);assert.ok(h.calls.every(c=>c.options.method==='GET'));
  assert.equal((await h.publisher.review(h.root)).setup,true,'A retry reviews the generated files as first setup');
});
test('Publish & open app commits and syncs a fresh or previously generated kit in one action',async t=>{
  const {createWebPublishCommands}=require('../src/web-publish-ui');
  const {uploadPrepared}=require('../src/github');
  const {withLocalMutation}=require('../src/commit-provenance');
  for(const retry of [false,true])await t.test(retry?'previously generated':'fresh',async t=>{
    const h=await fixture(t,{installed:false,publisherOptions:{files:await publishingFiles()}});
    const bare=await fs.mkdtemp(path.join(os.tmpdir(),'zero-pages-remote-'));
    t.after(()=>fs.rm(bare,{recursive:true,force:true}));
    await h.git(['init','--bare',bare]);
    await h.git(['push',bare,'HEAD:refs/heads/main']);
    if(retry)await h.publisher.setup(await h.publisher.review(h.root));
    const stored=new Map(),opened=[],prompts=[];
    const vscode={workspace:{isTrusted:true,textDocuments:[]},window:{showInformationMessage:async message=>{
      prompts.push(message);return 'Publish app';
    }},env:{openExternal:async url=>{opened.push(url);return true;}},Uri:{parse:url=>url}};
    let uploads=0;
    const api=createWebPublishCommands(vscode,{project:async()=>h.root,authentication:h.authentication,
      repositories:h.repositories,isSimulation:()=>false,publisherFactory:()=>h.publisher,pollIntervalMs:0,
      workspaceState:{get:key=>stored.get(key),update:async(key,value)=>stored.set(key,value)},
      uploadChanges:async(_auth,{expectedPlan,commitMessage,assertCommitTree,assertPublishCurrent})=>{
        uploads++;
        const result=await uploadPrepared(expectedPlan,commitMessage,{withLocalMutation,assertCommitTree,
          beforeUpload:assertPublishCurrent,networkRun:async(root,args)=>{
            assert.equal(root,h.root);
            const endpoint=args[0]==='push'?1:2;
            assert.equal(args[endpoint],'https://github.com/student/game.git');
            const command=[...args];
            command[endpoint]=bare;
            return h.git(command);
          }});
        h.remoteHead=h.run.head_sha=result.head;
        h.marker=result.head+'\n42\n';
        return result;
      }});
    t.after(()=>api.disposables.forEach(handle=>handle.dispose()));
    const live=await api.commands['zero.publishAndOpenWeb'](h.root);
    const head=await h.git(['rev-parse','HEAD']);
    assert.equal(live?.status,'live');
    assert.equal(live.sha,head);
    assert.notEqual(head,h.head);
    assert.equal(await h.git(['--git-dir',bare,'rev-parse','refs/heads/main']),head);
    assert.equal(await h.git(['log','-1','--format=%s']),'Set up Zero web publishing');
    assert.equal(await h.git(['rev-parse','HEAD^']),h.head);
    assert.deepEqual((await h.git(['diff','--name-only','HEAD^','HEAD'])).split('\n').sort(),[...h.files.keys()].sort());
    assert.equal(await h.git(['status','--porcelain']),'');
    assert.deepEqual(prompts,['Publish app?']);
    assert.equal(uploads,1);
    assert.deepEqual(opened,['https://student.github.io/game/']);
    const dispatch=h.calls.find(c=>c.url.endsWith('/dispatches'));
    assert.equal(JSON.parse(dispatch.options.body).inputs.source_sha,head);
    assert.equal(stored.get('zero.webPublish.lastLive').sha,head);
  });
});
test('pending first setup refuses incomplete, edited, staged or unrelated files and an existing Pages site',async t=>{
  for(const change of ['partial','edited','staged','ignored','unrelated','existing Pages','remote drift'])await t.test(change,async t=>{
    const h=await fixture(t,{installed:false});
    await h.publisher.setup(await h.publisher.review(h.root));
    const name='.github/workflows/zero-web.yml';
    if(change==='partial')await fs.unlink(path.join(h.root,name));
    if(change==='edited')await fs.appendFile(path.join(h.root,name),'different');
    if(change==='staged')await h.git(['add',name]);
    if(change==='ignored')await fs.appendFile(path.join(h.root,'.git/info/exclude'),[...h.files.keys()].map(name=>'/'+name).join('\n')+'\n');
    if(change==='unrelated')await fs.writeFile(path.join(h.root,'Main.java'),'class Main {}');
    if(change==='existing Pages'){
      h.pages={build_type:'workflow',public:true,html_url:'https://student.github.io/game/'};
      assert.equal((await h.publisher.review(h.root)).status,'action-required');
    }else{
      if(change==='remote drift')h.remoteHead='f'.repeat(40);
      await assert.rejects(h.publisher.review(h.root),/Commit & push|Commit and sync|different content/);
    }
    assert.equal(await h.git(['rev-parse','HEAD']),h.head);
    assert.ok(h.calls.every(call=>call.options.method==='GET'));
  });
});
test('the first-setup tree check rejects changed bytes and extra staged files',async t=>{
  const h=await fixture(t,{installed:false});
  const setup=await h.publisher.setup(await h.publisher.review(h.root));
  await h.git(['add','--',...setup.files]);
  const staged=await h.git(['write-tree']);
  await setup.assertCommitTree(staged);
  h.remoteHead='f'.repeat(40);
  await assert.rejects(setup.assertCommitTree(staged),/GitHub main changed/);
  h.remoteHead=h.head;
  h.pages={build_type:'workflow',public:true,html_url:'https://student.github.io/game/'};
  await assert.rejects(setup.assertCommitTree(staged),/Pages settings changed/);
  h.pages=null;
  const name='.github/workflows/zero-web.yml';
  await fs.appendFile(path.join(h.root,name),'different');
  await h.git(['add',name]);
  await assert.rejects(setup.assertCommitTree(await h.git(['write-tree'])),/did not stage the reviewed/);
  await fs.writeFile(path.join(h.root,'Main.java'),'class Main {}');
  await h.git(['add','Main.java']);
  await assert.rejects(setup.assertCommitTree(await h.git(['write-tree'])),/outside the publishing setup/);
});
test('Git attribute transformations cannot commit or upload a modified workflow during setup',async t=>{
  const {uploadPrepared}=require('../src/github');
  const {withLocalMutation}=require('../src/commit-provenance');
  const workflow='.github/workflows/zero-web.yml';
  const files=new Map([['.zero-web/owner.json',Buffer.from('owned')],[workflow,Buffer.from('# \$Id: reviewed bytes \$\n')]]);
  const h=await fixture(t,{installed:false,publisherOptions:{files}});
  await fs.writeFile(path.join(h.root,'.gitattributes'),workflow+' ident\n');
  await h.git(['add','.gitattributes']);
  await h.git(['commit','-m','Track Git attributes']);
  const parent=await h.git(['rev-parse','HEAD']);
  h.remoteHead=parent;
  const setup=await h.publisher.setup(await h.publisher.review(h.root));
  await assert.rejects(uploadPrepared(setup.uploadPlan,'Set up Zero web publishing',{
    withLocalMutation,assertCommitTree:setup.assertCommitTree,networkRun:()=>assert.fail('Unexpected upload')
  }),/No commit was made/);
  assert.equal(await h.git(['rev-parse','HEAD']),parent);
  assert.equal(await h.git(['show',':'+workflow]),'# \$Id\$');
  assert.ok(h.calls.every(call=>call.options.method==='GET'));
});
test('publishing setup refuses an auto-upload plan for unrelated changes or edited kit bytes',async t=>{
  for(const filename of ['Working.java','.github/workflows/zero-web.yml'])await t.test(filename,async t=>{
    let inserted=false;
    const git=async(root,args)=>{
      if(!inserted&&args[0]==='status') {
        const workflow=await fs.stat(path.join(root,'.github/workflows/zero-web.yml')).catch(()=>null);
        if(workflow) {
          inserted=true;
          await fs.writeFile(path.join(root,filename),'Changed during setup');
        }
      }
      return core.git(root,args);
    };
    const h=await fixture(t,{installed:false,publisherOptions:{git}});
    const review=await h.publisher.review(h.root);
    await assert.rejects(h.publisher.setup(review),/changed while preparing|different content/);
    assert.equal(await fs.readFile(path.join(h.root,filename),'utf8'),'Changed during setup');
    assert.equal(await h.git(['rev-parse','HEAD']),h.head);
    assert.ok(h.calls.every(call=>call.options.method==='GET'));
  });
});
test('dirty, unuploaded, unfinished and changed reviews fail before publication',async t=>{
  const h=await fixture(t);h.remoteHead='f'.repeat(40);await assert.rejects(h.publisher.review(h.root),/Commit & push your main/);h.remoteHead=h.head;
  const review=await h.publisher.review(h.root);await fs.writeFile(path.join(h.root,'New.java'),'class New {}');
  await assert.rejects(h.publisher.publish(review),/files changed/);assert.ok(h.calls.every(c=>c.options.method==='GET'));
  await fs.rm(path.join(h.root,'New.java'));await fs.writeFile(path.join(h.root,'.git/MERGE_HEAD'),h.head);await assert.rejects(h.publisher.review(h.root),/Finish or cancel/);
});
test('session, remote and simulation drift invalidate reviewed mutation',async t=>{
  const h=await fixture(t);const review=await h.publisher.review(h.root);h.current=false;await assert.rejects(h.publisher.publish(review),/Account changed/);h.current=true;
  h.remoteHead='b'.repeat(40);await assert.rejects(h.publisher.publish(review),/main changed/);h.simulation=true;assert.equal((await h.publisher.publish(review)).status,'simulated');
  assert.ok(h.calls.every(c=>c.options.method==='GET'));
});
test('private eligibility, different existing Pages and custom domains preserve all settings',async t=>{
  const h=await fixture(t,{installed:false});h.repo.private=true;assert.equal((await h.publisher.review(h.root)).status,'review');assert.equal(h.repo.private,true);
  h.repo.private=false;h.pages={build_type:'legacy',public:true,html_url:'https://student.github.io/game/'};assert.equal((await h.publisher.review(h.root)).status,'action-required');
  h.pages={build_type:'workflow',cname:'example.com',public:true,html_url:'https://example.com/'};assert.equal((await h.publisher.review(h.root)).status,'action-required');assert.ok(h.calls.every(c=>c.options.method==='GET'));
});
test('conflicting workflow or symlink is never overwritten',async t=>{
  const h=await fixture(t);await fs.writeFile(path.join(h.root,'.github/workflows/zero-web.yml'),'existing workflow');await h.git(['add','.']);await h.git(['commit','-m','edited']);h.remoteHead=await h.git(['rev-parse','HEAD']);
  await assert.rejects(h.publisher.review(h.root),/different content/);assert.equal(await fs.readFile(path.join(h.root,'.github/workflows/zero-web.yml'),'utf8'),'existing workflow');
});
test('unrelated runs, old public version and failed deployment never claim Live',async t=>{
  const h=await fixture(t),review=await h.publisher.review(h.root);
  const pending=await h.publisher.publish(review);h.run.head_sha='a'.repeat(40);await assert.rejects(h.publisher.check(pending.resume),/different publishing run/);h.run.head_sha=h.head;
  h.run.status='in_progress';
  const running=await h.publisher.check(pending.resume);assert.equal(running.status,'pending');assert.equal(running.pendingReason,undefined);
  h.run.status='completed';h.run.conclusion=null;
  const unknown=await h.publisher.check(pending.resume);assert.equal(unknown.status,'pending');assert.equal(unknown.pendingReason,undefined);
  h.run.conclusion='success';h.marker=h.head+'\n41\n';
  const wrongMarker=await h.publisher.check(pending.resume);assert.equal(wrongMarker.status,'pending');assert.equal(wrongMarker.pendingReason,'public-marker');
  h.marker=h.head+'\n42\n';h.publicStatus=404;
  const missingMarker=await h.publisher.check(pending.resume);assert.equal(missingMarker.status,'pending');assert.equal(missingMarker.pendingReason,'public-marker');
  for(const conclusion of ['failure','timed_out','startup_failure']) {
    h.run.conclusion=conclusion;const result=await h.publisher.check(pending.resume);
    assert.equal(result.status,'failed');assert.equal(result.reportCode,'WEB_PUBLISH_DEPLOYMENT_FAILED');
  }
  for(const conclusion of ['cancelled','action_required','skipped']) {
    h.run.conclusion=conclusion;const result=await h.publisher.check(pending.resume);
    assert.equal(result.status,'failed');assert.equal(result.reportCode,undefined);
  }
});
test('an accepted dispatch waits for the exact Actions run without resending the POST',async t=>{
  for(const kind of ['not yet visible','title delayed','temporary server error','never visible'])await t.test(kind,async t=>{
    let reads=0,pending;
    const h=await fixture(t,{memoizeGit:true,publisherOptions:{dispatchReviewDelayMs:0},runReply:run=>{
      if(++reads>1&&kind!=='never visible')return;
      if(kind==='title delayed')return Response.json({...run,display_title:'Publish Zero game'});
      return Response.json({},{status:kind==='temporary server error'?503:404});
    }});
    const reviewed=await h.publisher.review(h.root);
    const result=await h.publisher.publish(reviewed,{onPending:async value=>{pending=value;}});
    assert.equal(h.calls.filter(call=>call.url.endsWith('/dispatches')).length,1);
    assert.ok(h.release);
    assert.ok(!h.calls.some(call=>call.options.method==='DELETE'));
    if(kind==='never visible') {
      assert.equal(reads,3);
      assert.equal(result.status,'dispatch-uncertain');
      assert.equal(pending,undefined);
    } else {
      assert.equal(reads,2);
      assert.equal(result.status,'pending');
      assert.equal(pending.runId,42);
    }
  });
});
test('a lost dispatch response recovers the exact run on restart before terminal cleanup',async t=>{
  const persisted=[];
  const h=await fixture(t,{memoizeGit:true,onFetch:(url,options)=>{
    if(!url.endsWith('/dispatches'))return;
    const saved=persisted.at(-1),{inputs}=JSON.parse(options.body);
    assert.equal(saved.phase,'dispatch-uncertain');
    assert.deepEqual([saved.repositoryId,saved.installationId,saved.account],[12,99,'1']);
    assert.equal(saved.destination.url,'https://student.github.io/game/');
    assert.deepEqual(saved.staging,{tag:inputs.stage_tag,sourceSha:inputs.source_sha,releaseId:7,assetId:8,digest:inputs.bundle_sha256});
  }});
  const reviewed=await h.publisher.review(h.root);
  h.dispatchReply=()=>{throw Error('accepted but response lost');};
  assert.equal((await h.publisher.publish(reviewed,{onStaging:async value=>persisted.push(structuredClone(value))})).status,'dispatch-uncertain');
  assert.ok(h.release);
  assert.equal((await h.publisher.publish(reviewed)).status,'dispatch-uncertain');
  assert.equal(h.calls.filter(call=>call.url.endsWith('/dispatches')).length,1);
  // VS Code may restore an earlier receipt than the update it acknowledged.
  const stale=persisted.findLast(receipt=>receipt?.phase==='staging');
  const interrupted=h.newPublisher();
  assert.equal((await interrupted.restoreDispatch(h.root,stale,{onPending:async()=>assert.fail('Incomplete recovery receipt')})).status,'dispatch-uncertain');
  assert.equal((await interrupted.cleanup(h.root,stale)).status,'dispatch-uncertain');
  assert.equal(interrupted.forgetDispatch(h.root,stale).status,'dispatch-forgotten');
  assert.ok(h.release);
  assert.ok(!h.calls.some(call=>call.options.method==='DELETE'));
  const saved=persisted.at(-1);
  h.run.path+='@main';
  const restarted=h.newPublisher();
  await fs.writeFile(path.join(h.root,'Working.java'),'class Working {}');
  const restored=await restarted.restoreDispatch(h.root,saved,{onPending:async resume=>{
    assert.equal(resume.runId,42);
    assert.equal(resume.dispatchTag,saved.staging.tag);
    assert.ok(h.release,'Pending write must precede cleanup');
    assert.ok(!h.calls.some(call=>call.options.method==='DELETE'));
  }});
  assert.equal(restored.status,'live');
  assert.equal(h.release,undefined);
  assert.equal(h.calls.filter(call=>call.url.endsWith('/dispatches')).length,1);
});
test('empty, malformed, unrelated, aborted and unauthenticated dispatch results preserve staging',async t=>{
  for(const kind of ['empty','bad JSON','wrong ID','wrong URL','wrong run','server error','abort','sign out'])await t.test(kind,async t=>{
    const h=await fixture(t,{memoizeGit:true}),controller=new AbortController();
    if(kind==='empty')h.dispatchStatus=204;
    else h.dispatchReply=body=>{
      if(kind==='bad JSON')return new Response('{',{status:200});
      if(kind==='wrong ID')return Response.json({...body,workflow_run_id:-1});
      if(kind==='wrong URL')return Response.json({...body,html_url:'https://github.com/other/game/actions/runs/42'});
      if(kind==='wrong run')h.run.head_branch='other';
      if(kind==='server error')return Response.json({}, {status:503});
      if(kind==='abort')controller.abort();
      if(kind==='sign out')h.current=false;
      return Response.json(body);
    };
    let saved,pendingWrites=0;
    const result=await h.publisher.publish(await h.publisher.review(h.root),{
      signal:controller.signal,onStaging:async value=>{saved=structuredClone(value);},onPending:async()=>{pendingWrites++;}
    });
    assert.equal(result.status,'dispatch-uncertain');
    assert.equal(result.action.url,'https://github.com/student/game/actions');
    assert.equal(saved.phase,'dispatch-uncertain');
    assert.equal(pendingWrites,0);
    assert.ok(h.release);
    assert.ok(!h.calls.some(call=>call.options.method==='DELETE'));
  });
});
test('dispatch recovery preserves missing, inexact, duplicated, incomplete and legacy matches',async t=>{
  const h=await fixture(t,{memoizeGit:true});
  h.dispatchStatus=204;
  let saved;
  const result=await h.publisher.publish(await h.publisher.review(h.root),{onStaging:async value=>{saved=structuredClone(value);}});
  assert.equal(result.status,'dispatch-uncertain');
  let pendingWrites=0;
  const restarted=h.newPublisher(),onPending=async()=>{pendingWrites++;};
  const run=h.run;
  for(const [total,rows] of [
    [0,[]],[1,[{...run,display_title:'Zero web '+h.head}]],
    [1,[{...run,head_sha:'a'.repeat(40)}]],[1,[{...run,head_branch:'other'}]],
    [1,[{...run,path:'.github/workflows/other.yml'}]],[1,[{...run,event:'push'}]],
    [1,[{...run,repository:{...run.repository,id:13}}]],
    [2,[run,{...run,id:43}]],[2,[run]],[1,null]
  ]) {
    h.runListing={total_count:total,workflow_runs:rows};
    assert.equal((await restarted.restoreDispatch(h.root,saved,{onPending})).status,'dispatch-uncertain');
    assert.ok(h.release);
  }
  const calls=h.calls.length;
  const legacy={sha:saved.sha,repository:saved.repository,staging:{tag:saved.staging.tag,releaseId:7}};
  assert.equal((await restarted.restoreDispatch(h.root,legacy,{onPending})).status,'dispatch-uncertain');
  assert.equal((await restarted.cleanup(h.root,legacy)).status,'dispatch-uncertain');
  assert.equal(h.calls.length,calls,'Legacy recovery must not guess from a same-SHA run');
  assert.throws(()=>restarted.forgetDispatch(h.root,{...saved,staging:{...saved.staging,tag:'zero-web-stage-'+'a'.repeat(32)}}),/attempt changed/);
  assert.equal(restarted.forgetDispatch(h.root,saved).status,'dispatch-forgotten');
  assert.equal(h.calls.length,calls,'Explicit forget is local');
  assert.equal(pendingWrites,0);
});
test('a failed pending write preserves the draft during dispatch and subsequent recovery',async t=>{
  const h=await fixture(t,{memoizeGit:true});let saved;
  const fail=async()=>{throw Error('workspace storage offline');};
  const result=await h.publisher.publish(await h.publisher.review(h.root),{onStaging:async value=>{saved=structuredClone(value);},onPending:fail});
  assert.equal(result.status,'dispatch-uncertain');
  assert.equal(saved.phase,'dispatch-uncertain');
  const restarted=h.newPublisher();
  assert.equal((await restarted.restoreDispatch(h.root,saved,{onPending:fail})).status,'dispatch-uncertain');
  assert.ok(h.release);
  assert.ok(!h.calls.some(call=>call.options.method==='DELETE'));
  assert.equal((await restarted.restoreDispatch(h.root,saved,{onPending:async()=>{}})).status,'live');
  assert.equal(h.release,undefined);
  assert.equal(h.calls.filter(call=>call.url.endsWith('/dispatches')).length,1);
});
test('a durable pending run settles the same ambiguous stage after clearing staging failed',async t=>{
  const h=await fixture(t,{memoizeGit:true});
  const reviewed=await h.publisher.review(h.root);
  let pending;
  assert.equal((await h.publisher.publish(reviewed,{onPending:async resume=>{
    pending=structuredClone(resume);
    throw Error('Clearing the separate staging receipt failed');
  }})).status,'dispatch-uncertain');
  h.run.conclusion=null;
  assert.equal((await h.publisher.restore(h.root,pending)).status,'pending');
  assert.ok(h.release);
  h.run.conclusion='success';
  assert.equal((await h.publisher.restore(h.root,pending)).status,'live');
  assert.equal(h.release,undefined);
  assert.equal((await h.publisher.publish(reviewed)).status,'pending');
});
test('dispatch receipt failure or definitive validation rejection permits pre-dispatch cleanup',async t=>{
  for(const kind of ['unsaved','rejected'])await t.test(kind,async t=>{
    const h=await fixture(t,{memoizeGit:true});
    if(kind==='rejected')h.dispatchStatus=422;
    const stages=[];
    await assert.rejects(h.publisher.publish(await h.publisher.review(h.root),{
      onStaging:async value=>{
        if(value?.phase==='dispatch-uncertain'&&kind==='unsaved')throw Error('workspace storage offline');
        stages.push(value);
      }
    }),kind==='unsaved'?/workspace storage offline/:/422/);
    assert.equal(h.calls.filter(call=>call.url.endsWith('/dispatches')).length,kind==='unsaved'?0:1);
    assert.equal(stages.at(-1),undefined);
    assert.equal(h.release,undefined);
  });
});
test('a publisher cannot stage a draft without receipt callbacks',async t=>{
  const h=await fixture(t,{memoizeGit:true}),publisher=h.newPublisher();
  await assert.rejects(publisher.publish(await publisher.review(h.root)),/local storage/);
  assert.ok(h.calls.every(call=>call.options.method==='GET'));
});
test('a changed repository can show and dismiss the original uncertain attempt without remote requests',async t=>{
  const h=await fixture(t);
  h.dispatchStatus=204;
  let saved;
  await h.publisher.publish(await h.publisher.review(h.root),{onStaging:async value=>{saved=structuredClone(value);}});
  await h.git(['remote','set-url','origin','https://github.com/student/other.git']);
  const before=h.calls.length;
  const result=await h.publisher.restoreDispatch(h.root,saved);
  assert.equal(result.status,'dispatch-uncertain');
  assert.equal(result.action.url,'https://github.com/student/game/actions');
  assert.equal(h.publisher.forgetDispatch(h.root,saved).status,'dispatch-forgotten');
  assert.equal(before,h.calls.length);
  assert.ok(h.release);
});
test('Pages creation denial provides one guided action and never changes repository visibility',async t=>{
  const h=await fixture(t);h.pages=null;h.createStatus=403;const result=await h.publisher.publish(await h.publisher.review(h.root));assert.equal(result.status,'action-required');
  assert.match(result.action.url,/apps\/codepet-zero\/installations/);assert.equal(h.calls.filter(c=>c.url.endsWith('/pages') && c.options.method==='POST').length,1);assert.equal(h.repo.private,false);
});
test('generated workflow pins source, separates build and deployment privileges and leaves generated site out of Git',async()=>{
  assert.match(pagesPublishWorkflow,/ref: \$\{\{ inputs.source_sha \}\}/);assert.match(pagesPublishWorkflow,/inputs.source_sha == github.sha/);assert.match(pagesPublishWorkflow,/ZERO_BUNDLE_SHA256/);assert.doesNotMatch(pagesPublishWorkflow,/setup-java|mvn|exportForWeb|Build the browser/);assert.match(pagesPublishWorkflow,/if: always\(\)/);
  assert.match(pagesPublishWorkflow,/run-name: Zero web .*inputs.stage_tag/);
  const files=await publishingFiles(path.join(__dirname,'../src/web-export'));
  assert.ok(files.has('.github/workflows/zero-web.yml'));assert.ok(files.has('.zero-web/owner.json'));assert.ok([...files.keys()].every(name=>! /\.(jar|zip|class)$/.test(name)));
});

test('owned custom-domain Pages keeps its actual URL and verifies exact public run',async t=>{
  const h=await fixture(t);h.pages={build_type:'workflow',public:true,cname:'play.example.org',html_url:'https://play.example.org/'};
  // Reuse fixture API replies while recording unauthenticated custom readiness.
  const review=await h.publisher.review(h.root);assert.equal(review.publicUrl,'https://play.example.org/');
  const pending=await h.publisher.publish(review);assert.equal(pending.status,'pending');assert.equal(h.pages.cname,'play.example.org');assert.equal((await h.publisher.check(pending.resume)).url,'https://play.example.org/');
  assert.ok(h.calls.filter(c=>c.url.endsWith('/pages')).every(c=>c.options.method==='GET'));
});
test('saved pending runs can be restored with a fresh review after restarting',async t=>{
  const h=await fixture(t);const pending=await h.publisher.publish(await h.publisher.review(h.root));
  const restored=await h.publisher.restore(h.root,JSON.parse(JSON.stringify(pending.resume)));assert.equal(restored.status,'live');assert.equal((await h.publisher.check(restored.resume)).status,'live');
  await assert.rejects(h.publisher.restore(h.root,{...pending.resume,sha:'c'.repeat(40)}),/different publishing run/);
});
test('verified prior link remains usable while local source has changed',async t=>{
  const h=await fixture(t);const pending=await h.publisher.publish(await h.publisher.review(h.root));const live=await h.publisher.check(pending.resume);
  await fs.writeFile(path.join(h.root,'Working.java'),'class Working {}');
  const verified=await h.publisher.verifyLink(h.root,{root:h.root,url:live.url,sha:live.sha,resume:JSON.parse(JSON.stringify(live.resume))});assert.equal(verified.status,'live');assert.equal(verified.url,live.url);
});
test('public readiness address policy rejects private, mapped and local networks',()=>{
  const {publicAddress}=require('../src/web-publish-github');
  for(const address of ['127.0.0.1','10.0.0.1','172.16.1.1','192.168.1.1','169.254.169.254','100.64.0.1','::1','fe80::1','fc00::1','::ffff:127.0.0.1','2001:db8::1'])assert.equal(publicAddress(address),false,address);
  assert.equal(publicAddress('185.199.108.153'),true);assert.equal(publicAddress('2606:50c0:8000::153'),true);
});

test('a Pages destination appearing after no-site consent cannot be overwritten',async t=>{
  const h=await fixture(t);h.pages=null;
  const review=await h.publisher.review(h.root);
  h.pages={build_type:'workflow',public:true,cname:'existing.example.org',html_url:'https://existing.example.org/'};
  await assert.rejects(h.publisher.publish(review),/Pages settings changed/);
  assert.ok(h.calls.every(call=>call.options.method==='GET'));
});
test('simulation enabled during the final asynchronous guard blocks dispatch and setup writes',async t=>{
  const h=await fixture(t);const review=await h.publisher.review(h.root);
  const original=h.authentication.assertCurrent;let armed=false;
  h.authentication.assertCurrent=async ticket=>{const value=await original(ticket);if(armed)h.simulation=true;return value;};
  await assert.rejects(h.publisher.publish(review,{onProgress:()=>{armed=true;}}),/Live publishing is disabled/);
  assert.ok(h.calls.every(call=>call.options.method==='GET'));
  const setup=await fixture(t,{installed:false}),setupReview=await setup.publisher.review(setup.root);
  const check=setup.authentication.assertCurrent;let checks=0;
  setup.authentication.assertCurrent=async ticket=>{const value=await check(ticket);if(++checks===2)setup.simulation=true;return value;};
  await assert.rejects(setup.publisher.setup(setupReview),/Live publishing (?:was|is) disabled/);
  for(const name of setup.files.keys())await assert.rejects(fs.stat(path.join(setup.root,name)),{code:'ENOENT'});
});
test('repository changes return a typed stale-run error without requesting the old destination',async t=>{
  const h=await fixture(t);const pending=await h.publisher.publish(await h.publisher.review(h.root));
  await h.git(['remote','set-url','origin','https://github.com/student/new-game.git']);
  const before=h.calls.length;
  await assert.rejects(h.publisher.restore(h.root,pending.resume),error=>error.code==='WEB_PUBLISH_REPOSITORY_CHANGED');
  assert.equal(h.calls.length,before);
});
test('asynchronous unexpected readiness responses reject safely and bounded empty bodies are harmless',async()=>{
  const {EventEmitter}=require('node:events');
  const {publicReadiness,boundedText}=require('../src/web-publish-github')._test;
  for(const status of [204,205,304,999]) {
    const get=(url,options,respond)=>{
      const request=new EventEmitter();
      queueMicrotask(()=>{const response=new EventEmitter();response.statusCode=status;response.headers={};respond(response);response.emit('end');});
      return request;
    };
    await assert.rejects(publicReadiness('https://student.github.io/game/zero-source-sha.txt',{get}),/not available/);
  }
  assert.equal(await boundedText(new Response(null,{status:204})), '');
  const get=(url,options,respond)=>{
    const request=new EventEmitter();queueMicrotask(()=>{const response=new EventEmitter();response.statusCode=200;response.headers={};respond(response);response.emit('data',Buffer.from('version'));response.emit('end');});return request;
  };
  assert.equal(await boundedText(await publicReadiness('https://student.github.io/game/zero-source-sha.txt',{get})),'version');
});

test('simulation enabled during Pages response validation blocks public readiness traffic',async t=>{
  const h=await fixture(t);const pending=await h.publisher.publish(await h.publisher.review(h.root));
  const original=h.authentication.assertCurrent;
  h.authentication.assertCurrent=async ticket=>{
    const value=await original(ticket);
    if(h.calls.at(-1)?.url.endsWith('/pages'))h.simulation=true;
    return value;
  };
  await assert.rejects(h.publisher.check(pending.resume),/Live publishing is disabled/);
  assert.ok(h.calls.every(call=>!call.url.startsWith('https://student.github.io/')));
});


test('local validation failure never creates Pages, stages bytes or dispatches a workflow',async t=>{
  const h=await fixture(t);const reviewed=await h.publisher.review(h.root);h.validationError=Error('local source no longer matches uploaded HEAD');
  await assert.rejects(h.publisher.publish(reviewed),/uploaded HEAD/);assert.ok(h.calls.every(call=>call.options.method==='GET'));
});
test('ignored output and source drift after upload remove temporary draft without dispatching',async t=>{
  for(const output of [true,false]) {
    const h=await fixture(t),reviewed=await h.publisher.review(h.root),stages=[];
    h.afterUpload=()=>fs.writeFile(path.join(h.root,output?'.zero/web-export/site/app.js':'Changed.java'),'changed');
    await assert.rejects(h.publisher.publish(reviewed,{onStaging:async value=>stages.push(value)}),/output changed|files changed/);
    assert.ok(h.calls.some(call=>call.options.method==='DELETE'&&call.url.endsWith('/releases/7')));
    assert.ok(!h.calls.some(call=>call.url.endsWith('/dispatches')));assert.equal(stages.at(-1),undefined);
  }
});
test('cancellation after staging cleans the draft with bounded authorized cleanup and retains no new run',async t=>{
  const h=await fixture(t),reviewed=await h.publisher.review(h.root),controller=new AbortController(),stages=[];
  await assert.rejects(h.publisher.publish(reviewed,{signal:controller.signal,onProgress:message=>{if(message.startsWith('Deploying'))controller.abort();},onStaging:async value=>stages.push(value)}),/cancelled/);
  assert.ok(h.calls.some(call=>call.options.method==='DELETE'));assert.ok(!h.calls.some(call=>call.url.endsWith('/dispatches')));assert.equal(stages.at(-1),undefined);
});
test('wrong staged asset digest is cleaned and a persisted predispatch receipt can retry cleanup',async t=>{
  const h=await fixture(t),reviewed=await h.publisher.review(h.root);h.assetPatch={digest:'sha256:'+'0'.repeat(64)};let saved;
  await assert.rejects(h.publisher.publish(reviewed,{onStaging:async value=>{if(value)saved=JSON.parse(JSON.stringify(value));}}),/exact app bundle/);
  assert.ok(h.calls.some(call=>call.options.method==='DELETE'));await h.publisher.cleanup(h.root,saved);
  assert.ok(!h.calls.some(call=>call.url.endsWith('/dispatches')));
});


test('lost creation response recovers only the pre-persisted exact draft before permitting another stage',async t=>{
  const h=await fixture(t),reviewed=await h.publisher.review(h.root);let saved;h.loseCreationResponse=true;h.listError=true;
  await assert.rejects(h.publisher.publish(reviewed,{onStaging:async value=>{if(value)saved=JSON.parse(JSON.stringify(value));}}),/cleanup is incomplete/);
  assert.ok(saved.staging.tag.startsWith('zero-web-stage-'));assert.equal(saved.staging.releaseId,undefined);
  const before=h.calls.filter(call=>call.options.method==='POST'&&call.url.endsWith('/releases')).length;
  await assert.rejects(h.publisher.publish(reviewed),/could not be reached/);
  assert.equal(h.calls.filter(call=>call.options.method==='POST'&&call.url.endsWith('/releases')).length,before,'An unresolved stage cannot accumulate new bundles');
  h.listError=false;await h.publisher.cleanup(h.root,saved);
  assert.ok(h.calls.some(call=>call.options.method==='DELETE'&&call.url.endsWith('/releases/7')));
  assert.equal((await h.publisher.publish(await h.publisher.review(h.root))).status,'pending');
});


test('binary app upload has its own bounded slower-network timeout while API reads keep their short budget',async t=>{
  const h=await fixture(t,{publisherOptions:{timeoutMs:10,uploadTimeoutMs:200}}),reviewed=await h.publisher.review(h.root);
  h.afterUpload=async()=>{await new Promise(resolve=>setTimeout(resolve,30));const upload=h.calls.find(call=>call.url.startsWith('https://uploads.github.com/'));assert.equal(upload.options.signal.aborted,false);assert.equal(h.calls[0].options.signal.aborted,true);};
  assert.equal((await h.publisher.publish(reviewed)).status,'pending');
});

test('a lost bundle response is retryable only after cleanup and without dispatching a run',async t=>{
  for(const mode of ['lost response','interrupted response body','failed cleanup'])await t.test(mode,async t=>{
    const cleanupFails=mode==='failed cleanup';
    const h=await fixture(t,{onFetch:(url,options)=>{
      if(cleanupFails && options.method==='DELETE')throw Error('Cleanup connection lost');
    }});
    h.afterUpload=async()=>{
      if(mode==='interrupted response body')return {ok:true,status:201,json:async()=>{throw new TypeError('terminated');}};
      throw Error('Upload response lost');
    };
    const review=await h.publisher.review(h.root);
    let staged;
    const attempt=h.publisher.publish(review,{onStaging:async value=>{staged=value;}});
    if(cleanupFails) {
      await assert.rejects(attempt,/cleanup is incomplete/);
      assert.equal(staged.phase,'staging');
      assert.ok(h.release);
    } else {
      assert.equal((await attempt).status,'retry-upload');
      assert.equal(staged,undefined);assert.equal(h.release,undefined);
    }
    assert.ok(!h.calls.some(call=>call.url.endsWith('/dispatches')));
  });
});


test('Pages destination drift during upload blocks dispatch for URL, CNAME, visibility and build mode',async t=>{
  const h=await fixture(t,{memoizeGit:true}),original={...h.pages};
  for(const changed of [{html_url:'https://play.example.org/',cname:'play.example.org'},{cname:'play.example.org'},{public:false},{build_type:'legacy'}]) {
    h.pages={...original};const reviewed=await h.publisher.review(h.root);
    h.afterUpload=async()=>{h.pages={...original,...changed};};
    await assert.rejects(h.publisher.publish(reviewed),/Pages settings changed/);
  }
  assert.ok(!h.calls.some(call=>call.url.endsWith('/dispatches')));
  assert.equal(h.calls.filter(call=>call.options.method==='DELETE').length,4,'Each rejected upload removes its exact temporary draft');
});
test('approved Pages destination persists through restart and rejects changed destinations after dispatch',async t=>{
  const h=await fixture(t,{memoizeGit:true}),pending=await h.publisher.publish(await h.publisher.review(h.root));
  const saved=JSON.parse(JSON.stringify(pending.resume));assert.deepEqual(saved.destination,{url:'https://student.github.io/game/',cname:null,buildType:'workflow',public:true});
  assert.equal((await h.publisher.restore(h.root,saved)).status,'live');
  h.pages={build_type:'workflow',public:true,html_url:'https://play.example.org/',cname:'play.example.org'};
  const before=h.calls.filter(call=>!call.url.startsWith('https://api.github.com/')).length;
  await assert.rejects(h.publisher.check(pending.resume),/Pages settings changed/);
  await assert.rejects(h.publisher.restore(h.root,saved),/Pages settings changed/);
  assert.equal(h.calls.filter(call=>!call.url.startsWith('https://api.github.com/')).length,before,'An unapproved domain is never queried or returned live');
  delete saved.destination;await assert.rejects(h.publisher.restore(h.root,saved),/public destination/);
});
test('initial Pages setup creates only the approved workflow site, then continues deployment',async t=>{
  const h=await fixture(t,{memoizeGit:true});h.pages=null;const reviewed=await h.publisher.review(h.root);assert.equal(reviewed.needsPages,true);assert.equal(reviewed.publicUrl,'https://student.github.io/game/');
  const result=await h.publisher.publish(reviewed);assert.equal(result.status,'pending');
  assert.deepEqual(h.accessCalls.filter(call=>call.permissions.administration).map(call=>call.permissions),[{pages:'write',administration:'write'},{pages:'write',administration:'write'}]);
  assert.equal(h.calls.filter(call=>call.url.endsWith('/pages') && call.options.method==='POST').length,1);
  assert.ok(!h.calls.some(call=>['PUT','PATCH'].includes(call.options.method)));
  assert.equal((await h.publisher.check(result.resume)).status,'live');
});
test('existing Pages never requests Administration and denied setup preserves repository settings',async t=>{
  const existing=await fixture(t,{memoizeGit:true});existing.deniedPermission='administration';
  assert.equal((await existing.publisher.publish(await existing.publisher.review(existing.root))).status,'pending');
  assert.ok(existing.accessCalls.every(call=>!call.permissions.administration));
  const h=await fixture(t,{memoizeGit:true});h.pages=null;h.deniedPermission='administration';h.validationError=Error('must not build');
  const result=await h.publisher.publish(await h.publisher.review(h.root));assert.equal(result.status,'action-required');assert.match(result.action.message,/updated GitHub permissions/);
  assert.ok(h.calls.every(call=>call.options.method==='GET'));assert.equal(h.pages,null);assert.equal(h.repo.private,false);
});
test('uncertain Pages creation reconciles once and never repeats or adopts an unapproved site',async t=>{
  const h=await fixture(t,{memoizeGit:true});h.pages=null;h.losePagesResponse=true;
  assert.equal((await h.publisher.publish(await h.publisher.review(h.root))).status,'pending');
  assert.equal(h.calls.filter(call=>call.url.endsWith('/pages') && call.options.method==='POST').length,1);
  for(const actual of [{build_type:'legacy',public:true,html_url:'https://student.github.io/game/'},{build_type:'workflow',public:false,html_url:'https://student.github.io/game/'},{build_type:'workflow',public:true,cname:'other.example.org',html_url:'https://other.example.org/'}]){
    const f=await fixture(t,{memoizeGit:true});f.pages=null;f.createdPages=actual;
    await assert.rejects(f.publisher.publish(await f.publisher.review(f.root)),/Pages settings changed/);
    assert.ok(!f.calls.some(call=>call.url.endsWith('/dispatches')));
    assert.ok(!f.calls.some(call=>['PUT','PATCH','DELETE'].includes(call.options.method)));
  }
});
test('abort during the release guard sends no create request and clears its preflight stage receipt',async t=>{
  const h=await fixture(t,{memoizeGit:true}),controller=new AbortController(),stages=[];
  const reviewed=await h.publisher.review(h.root),original=h.authentication.assertCurrent;let armed=false;
  h.authentication.assertCurrent=async ticket=>{const value=await original(ticket);if(armed){armed=false;await Promise.resolve();controller.abort();}return value;};
  await assert.rejects(h.publisher.publish(reviewed,{signal:controller.signal,onStaging:async value=>{stages.push(value);if(value&&!value.staging.releaseId)armed=true;}}),/cancelled/);
  assert.equal(h.calls.filter(call=>call.url.endsWith('/releases')&&call.options.method==='POST').length,0);
  assert.equal(stages.at(-1),undefined);assert.ok(!h.calls.some(call=>call.url.includes('/releases?')),'No uncertain-request recovery is recorded for a request never sent');
  assert.equal((await h.publisher.publish(await h.publisher.review(h.root))).status,'pending','Cancellation does not leave a nonexistent draft blocking retry');
});

test('App repository access, capability removal and installation replacement invalidate reviewed mutations',async t=>{
  for(const change of ['allowed','installationId','deniedPermission']) {
    const h=await fixture(t,{memoizeGit:true}),reviewed=await h.publisher.review(h.root);
    h[change]=change==='allowed'?false:change==='installationId'?100:'contents';
    const before=h.calls.length;await assert.rejects(h.publisher.publish(reviewed),/access was removed|installation changed/);
    assert.ok(h.calls.slice(before).every(call=>call.options.method==='GET'));
  }
});
test('App workflow capability is checked before writing local setup',async t=>{
  const h=await fixture(t,{installed:false}),reviewed=await h.publisher.review(h.root);h.deniedPermission='workflows';
  await assert.rejects(h.publisher.setup(reviewed),/access was removed/);
  for(const name of h.files.keys())await assert.rejects(fs.stat(path.join(h.root,name)),{code:'ENOENT'});
});
test('saved run cannot move to a replacement App installation',async t=>{
  const h=await fixture(t,{memoizeGit:true}),pending=await h.publisher.publish(await h.publisher.review(h.root));
  h.installationId=100;await assert.rejects(h.publisher.restore(h.root,JSON.parse(JSON.stringify(pending.resume))),/installation changed/);
});

test('local source changing while App access awaits blocks staging before any write request',async t=>{
  const h=await fixture(t),reviewed=await h.publisher.review(h.root);let armed=false;
  h.afterAccess=async()=>{if(armed){armed=false;await fs.writeFile(path.join(h.root,'Changed.java'),'changed');}};
  await assert.rejects(h.publisher.publish(reviewed,{onStaging:async value=>{if(value)armed=true;}}),/files changed/);
  assert.ok(h.calls.every(call=>call.options.method==='GET'));
});

test('verified historical kit can update an existing Pages site without changing source, history or destination',async t=>{
  const baselines=await require('./web-publish-legacy-fixture')();
  for(const kit of ['legacy','previous'])await t.test(kit,async t=>{
  const current=baselines.current,legacy=baselines[kit];
  const h=await fixture(t,{publisherOptions:{files:current},sourceFiles:legacy});
  const {isManagedPublishingSetup}=require('../src/web-publish-upload-auth');
  assert.equal(await isManagedPublishingSetup(h.root),false);
  const reviewed=await h.publisher.review(h.root);
  assert.equal(reviewed.setup,false);assert.deepEqual([...reviewed.upgrade.files].sort(),['.github/workflows/zero-web.yml','.zero-web/README.md','.zero-web/owner.json']);
  assert.equal(reviewed.upgrade.previousSha,h.head);assert.equal(reviewed.publicUrl,h.pages.html_url);
  assert.equal((await h.publisher.publish(reviewed)).status,'action-required');
  const updated=await h.publisher.update(reviewed);
  assert.equal(updated.status,'upload-required');
  assert.deepEqual(updated.files,reviewed.upgrade.files);
  assert.deepEqual(updated.uploadPlan.changes.map(change=>change.path).sort(),[...updated.files].sort());
  assert.equal(await isManagedPublishingSetup(h.root),true,'The normal uploader now sees the exact current workflow-capable kit');
  assert.equal(await h.git(['rev-parse','HEAD']),h.head);
  for(const [name,bytes]of current)assert.deepEqual(await fs.readFile(path.join(h.root,name)),bytes);
  assert.equal(await fs.readFile(path.join(h.root,'zero.json'),'utf8'),'{}');
  assert.ok(h.calls.every(call=>call.options.method==='GET'));
  assert.ok(h.accessCalls.some(call=>call.permissions.workflows==='write'));
  await assert.rejects(h.publisher.update(reviewed),/Review the older/);
  await assert.rejects(h.publisher.review(h.root),/Commit & push/);
  await h.git(['add','.']);await h.git(['commit','-m','Update publishing files']);h.remoteHead=await h.git(['rev-parse','HEAD']);
  const ready=await h.publisher.review(h.root);assert.equal(ready.upgrade,undefined);assert.equal(ready.sha,await h.git(['rev-parse','HEAD']));
  });
});

test('older kit update refuses source, session, repository, remote and Pages drift without writes',async t=>{
  const {current,legacy}=await require('./web-publish-legacy-fixture')();
  for(const kind of ['source','session','remote','pages','repository','permission','simulation','cancel'])await t.test(kind,async t=>{
    const h=await fixture(t,{publisherOptions:{files:current},sourceFiles:legacy}),review=await h.publisher.review(h.root);
    const controller=new AbortController();
    if(kind==='source')await fs.writeFile(path.join(h.root,'New.java'),'class New {}');
    if(kind==='session')h.current=false;
    if(kind==='remote')h.remoteHead='f'.repeat(40);
    if(kind==='pages')h.pages={...h.pages,html_url:'https://student.github.io/other/'};
    if(kind==='repository')h.repo={...h.repo,id:13};
    if(kind==='permission')h.deniedPermission='workflows';
    if(kind==='simulation')h.simulation=true;
    if(kind==='cancel')controller.abort();
    if(kind==='simulation')assert.equal((await h.publisher.update(review)).status,'simulated');
    else await assert.rejects(h.publisher.update(review,{signal:controller.signal}));
    for(const [name,bytes]of legacy)assert.deepEqual(await fs.readFile(path.join(h.root,name)),bytes);
    assert.ok(h.calls.every(call=>call.options.method==='GET'));
  });
});

test('upgrade review refuses legacy bytes that are not recoverable tracked regular files',async t=>{
  const baselines=await require('./web-publish-legacy-fixture')();
  for(const kit of ['legacy','previous'])await t.test(kit,async t=>{
  const current=baselines.current,legacy=baselines[kit];
  const h=await fixture(t,{publisherOptions:{files:current},sourceFiles:legacy});
  await h.git(['rm','--cached','.zero-web/README.md']);await fs.appendFile(path.join(h.root,'.git/info/exclude'),'.zero-web/README.md\n');
  await h.git(['commit','-m','Untrack guide']);h.remoteHead=await h.git(['rev-parse','HEAD']);
  await assert.rejects(h.publisher.review(h.root),/saved unchanged in Git history/);
  });
});


test('source upload requests carry a guarded main snapshot, including a new remote without main',async t=>{
  const h=await fixture(t);
  for(const remote of [null,'f'.repeat(40)]) {
    h.remoteHead=remote;
    await assert.rejects(h.publisher.review(h.root),error=>error.code==='WEB_PUBLISH_UPLOAD_REQUIRED' && error.plan.root===h.root && error.plan.branch==='main' && error.plan.head===h.head);
  }
  h.remoteHead=h.head;await fs.writeFile(path.join(h.root,'Main.java'),'class Main {}');
  await assert.rejects(h.publisher.review(h.root),error=>error.code==='WEB_PUBLISH_UPLOAD_REQUIRED' && Boolean(error.plan.status));
  await h.git(['switch','-c','add-score']);
  await assert.rejects(h.publisher.review(h.root),error=>!error.code && /Merge to main/.test(error.message));
  assert.ok(h.calls.every(call=>call.options.method==='GET'));
});

test('invalid local browser source never creates a first Pages site',async t=>{
 const h=await fixture(t,{memoizeGit:true});h.pages=null;h.validationError=Error('browser source invalid');
 await assert.rejects(h.publisher.publish(await h.publisher.review(h.root)),/browser source invalid/);
 assert.equal(h.pages,null);assert.ok(h.calls.every(call=>call.options.method==='GET'));
});
test('publisher exposes no automatic helper migration entrypoint',()=>{
 const publisher=createGitHubPagesPublisher();assert.equal(publisher.prepare,undefined);
});


async function savedPublication(h) {
  const reviewed=await h.publisher.review(h.root),pending=await h.publisher.publish(reviewed),live=await h.publisher.check(pending.resume);
  return {root:h.root,account:reviewed.account,url:live.url,sha:live.sha,resume:live.resume};
}
test('current publication verification reuses a live version with read-only requests and exact local commit proof',async t=>{
  let proofs=0;const h=await fixture(t,{publisherOptions:{assertBuildInputsAtCommit:async()=>{proofs++;return {sourceHash:'b'.repeat(64)};}}});
  const saved=await savedPublication(h),reviewed=await h.publisher.review(h.root),before=h.calls.length,proofsBefore=proofs;
  const result=await h.publisher.verifyCurrent(reviewed,saved);assert.equal(result.status,'live');assert.equal(result.sha,h.head);assert.equal(proofs-proofsBefore,2);assert.ok(h.calls.slice(before).every(call=>call.options.method==='GET')); // no dispatch, upload or compiler
});
test('current verification rejects stale receipt, missing local proof and drift after remote verification',async t=>{
  const h=await fixture(t),saved=await savedPublication(h),reviewed=await h.publisher.review(h.root);
  for(const changed of [{sha:'f'.repeat(40)},{account:'other'},{root:'/other'},{url:'https://other.invalid/'}])assert.equal((await h.publisher.verifyCurrent(reviewed,{...saved,...changed})).status,'stale');
  h.validationError=Error('Retained build missing');assert.equal((await h.publisher.verifyCurrent(reviewed,saved)).status,'stale');h.validationError=undefined;
  h.remoteHead='f'.repeat(40);await assert.rejects(h.publisher.verifyCurrent(reviewed,saved),/GitHub main changed/);
});
test('current verification never treats authentication or public availability failures as permission to publish',async t=>{
  const h=await fixture(t),saved=await savedPublication(h),reviewed=await h.publisher.review(h.root);
  h.current=false;await assert.rejects(h.publisher.verifyCurrent(reviewed,saved));h.current=true;h.publicStatus=503;
  const start=h.calls.length;assert.equal((await h.publisher.verifyCurrent(reviewed,saved)).status,'pending');assert.ok(h.calls.slice(start).every(call=>call.options.method==='GET'));
});

test('current publication detects ignored-source drift after the public check and requires an input proof',async t=>{
  for(const mode of ['missing','drift']) {
    let calls=0;const h=await fixture(t,{publisherOptions:{assertBuildInputsAtCommit:async({result}={})=>{if(result)return {sourceHash:'b'.repeat(64)};calls++;return mode==='missing'?undefined:{sourceHash:(calls===1?'b':'d').repeat(64)};}}});
    const saved=await savedPublication(h),reviewed=await h.publisher.review(h.root);
    if(mode==='missing')assert.equal((await h.publisher.verifyCurrent(reviewed,saved)).status,'stale');else await assert.rejects(h.publisher.verifyCurrent(reviewed,saved),/app changed/);
  }
});

test('current-page reuse never deletes a staging draft, while pending recovery can clean its owned draft',async t=>{
  const h=await fixture(t),saved=await savedPublication(h),stage=saved.resume.staging;
  h.release={id:stage.releaseId,draft:true,tag_name:stage.tag,author:{id:1},target_commitish:saved.sha};
  const reviewed=await h.publisher.review(h.root),before=h.calls.length;
  assert.equal((await h.publisher.verifyCurrent(reviewed,saved)).status,'live');assert.ok(h.release);assert.ok(h.calls.slice(before).every(call=>call.options.method==='GET'));
  await h.publisher.restore(h.root,saved.resume);assert.equal(h.release,undefined,'Explicit pending-run recovery retains its owned cleanup');
});

test('a failed remembered deployment needs a new publication instead of opening its old page',async t=>{
 const h=await fixture(t),saved=await savedPublication(h),reviewed=await h.publisher.review(h.root);h.run.conclusion='failure';
 const before=h.calls.length;assert.equal((await h.publisher.verifyCurrent(reviewed,saved)).status,'stale');assert.ok(h.calls.slice(before).every(call=>call.options.method==='GET'));
});

test('saved edits during the final UI project check invalidate opening before the final source proof',async t=>{
  const h=await fixture(t),saved=await savedPublication(h),reviewed=await h.publisher.review(h.root);let opened=false;
  await assert.rejects(h.publisher.verifyCurrent(reviewed,saved,{beforeFinalCheck:()=>fs.writeFile(path.join(h.root,'zero.json'),'{}\n'),onCurrent:()=>{opened=true;}}),/files changed/);
  assert.equal(opened,false);
});
test('the final input proof follows project checks and dispatch checks session and mode synchronously',async t=>{
  for(const mode of ['account','simulation','cancel','source']) {
    let final=false,h;const controller=new AbortController();
    h=await fixture(t,{publisherOptions:{assertBuildInputsAtCommit:async()=>{if(final){if(mode==='account')h.current=false;if(mode==='simulation')h.simulation=true;if(mode==='cancel')controller.abort();}return {sourceHash:(final&&mode==='source'?'d':'b').repeat(64)};}}});
    const saved=await savedPublication(h),reviewed=await h.publisher.review(h.root);let opened=false;
    await assert.rejects(h.publisher.verifyCurrent(reviewed,saved,{signal:controller.signal,beforeFinalCheck:async()=>{final=true;},onCurrent:()=>{opened=true;}}),/Account changed|disabled|cancelled|app changed/);
    assert.equal(opened,false,mode);
  }
});

test('publisher emits measured build/upload/deploy/check boundaries, including missing Pages and build failure',async t=>{
  for(const missing of [false,true]){
    const h=await fixture(t);if(missing)h.pages=null;
    const stages=[];const review=await h.publisher.review(h.root);
    const result=await h.publisher.publish(review,{onStage:name=>stages.push(name)});
    assert.deepEqual(stages,['building','uploading','deploying']);
    assert.equal((await h.publisher.check(result.resume,{onStage:name=>stages.push(name)})).status,'live');
    assert.deepEqual(stages,['building','uploading','deploying','verifying']);
  }
  const h=await fixture(t,{publisherOptions:{localBuild:async()=>{throw Error('Compile failed');}}}),stages=[];
  await assert.rejects(h.publisher.publish(await h.publisher.review(h.root),{onStage:name=>stages.push(name)}),/Compile failed/);
  assert.deepEqual(stages,['building']);
});

function currentReceipt(h) {
  return {root:h.root,account:'1',url:h.pages.html_url,sha:h.head,resume:{runId:42,sha:h.head,repository:'https://github.com/student/game',repositoryId:12,installationId:99,destination:{url:h.pages.html_url,cname:h.pages.cname||null,buildType:'workflow',public:true}}};
}
test('fast reuse checks access once per command and opens only the exact public commit/run with GETs',async t=>{
  const h=await fixture(t),saved=currentReceipt(h);let opened=0;
  for(let i=0;i<2;i++) {
    const before=h.accessCalls.length,requests=h.calls.length;
    assert.equal((await h.publisher.verifyUnchanged(h.root,saved,{onCurrent:()=>opened++})).status,'live');
    assert.equal(h.accessCalls.length-before,1);
    assert.deepEqual(h.accessCalls.at(-1).permissions,{contents:'read',actions:'read',pages:'read'});
    assert.equal(h.calls.length-requests,4);assert.ok(h.calls.slice(requests).every(c=>c.options.method==='GET'));
    assert.equal(h.calls.at(-2).options.headers,undefined,'Public marker never receives credentials');
  }
  assert.equal(opened,2);
  h.allowed=false;await assert.rejects(h.publisher.verifyUnchanged(h.root,saved),/access was removed/);assert.equal(opened,2);
});
test('the exact previously published version opens read-only with the shipping legacy kit',async t=>{
  const {current,shipping}=await require('./web-publish-legacy-fixture')();
  const h=await fixture(t,{publisherOptions:{files:current},sourceFiles:shipping});
  const saved=currentReceipt(h);
  assert.equal((await h.publisher.verifyUnchanged(h.root,saved)).status,'live');
  assert.ok(h.calls.every(call=>call.options.method==='GET'));
  const reviewed=await h.publisher.review(h.root);
  assert.ok(reviewed.upgrade);
  assert.equal((await h.publisher.publish(reviewed)).status,'action-required');
  assert.ok(!h.calls.some(call=>call.url.endsWith('/dispatches')));
});
test('fast reuse falls back for missing/older receipts, branch, edits, new commits and remote main drift',async t=>{
  const h=await fixture(t),saved=currentReceipt(h);
  for(const value of [undefined,{...saved,account:'2'},{...saved,root:'/other'},{...saved,resume:{...saved.resume,installationId:undefined}}])assert.equal((await h.publisher.verifyUnchanged(h.root,value)).status,'stale');
  await fs.writeFile(path.join(h.root,'Main.java'),'class Main {}');assert.equal((await h.publisher.verifyUnchanged(h.root,saved)).status,'stale');
  await h.git(['add','.']);await h.git(['commit','-m','Edit']);assert.equal((await h.publisher.verifyUnchanged(h.root,saved)).status,'stale');
  const clean=await fixture(t),cleanSaved=currentReceipt(clean);await clean.git(['switch','-c','work']);assert.equal((await clean.publisher.verifyUnchanged(clean.root,cleanSaved)).status,'stale');
  await clean.git(['switch','main']);clean.remoteHead='f'.repeat(40);assert.equal((await clean.publisher.verifyUnchanged(clean.root,cleanSaved)).status,'stale');
  assert.ok([...h.calls,...clean.calls].every(c=>c.options.method==='GET'));
});
test('fast reuse keeps account, installation, destination, run and public availability checks',async t=>{
  for(const kind of ['account','installation','destination','run','public','failed'])await t.test(kind,async t=>{
    const h=await fixture(t),saved=currentReceipt(h);let opened=false;
    if(kind==='account')h.current=false;
    if(kind==='installation')h.installationId=100;
    if(kind==='destination')h.pages={...h.pages,html_url:'https://other.invalid/',cname:'other.invalid'};
    if(kind==='run')h.run.head_sha='f'.repeat(40);
    if(kind==='public')h.publicStatus=503;
    if(kind==='failed')h.run.conclusion='failure';
    if(['public','failed'].includes(kind))assert.equal((await h.publisher.verifyUnchanged(h.root,saved,{onCurrent:()=>opened=true})).status,kind==='public'?'pending':'stale');
    else await assert.rejects(h.publisher.verifyUnchanged(h.root,saved,{onCurrent:()=>opened=true}));
    assert.equal(opened,false);assert.ok(h.calls.every(c=>c.options.method==='GET'));
  });
});
test('Jam fast reuse sends a changed valid Pages address to a fresh review without opening the old site',async t=>{
  const h=await fixture(t),saved=currentReceipt(h);
  h.pages={...h.pages,html_url:'https://games.example.org/',cname:'games.example.org'};
  const reviewChangedDestination=true,onCurrent=()=>assert.fail('Do not open an unapproved Pages address');
  assert.equal((await h.publisher.verifyUnchanged(h.root,saved,{reviewChangedDestination,onCurrent})).status,'stale');
  const reviewed=await h.publisher.review(h.root);
  assert.equal(reviewed.publicUrl,'https://games.example.org/');
  assert.equal(reviewed.repositoryId,12);
  h.pages={...h.pages,html_url:'http://games.example.org/'};
  await assert.rejects(h.publisher.verifyUnchanged(h.root,saved,{reviewChangedDestination,onCurrent}),/Pages settings changed/);
  assert.ok(h.calls.every(call=>call.options.method==='GET'));
});
test('fast reuse final guards reject source, origin, mode, account and cancellation drift',async t=>{
  for(const kind of ['source','origin','mode','account','cancel'])await t.test(kind,async t=>{
    const h=await fixture(t),saved=currentReceipt(h),controller=new AbortController();let opened=false;
    await assert.rejects(h.publisher.verifyUnchanged(h.root,saved,{signal:controller.signal,onCurrent:()=>opened=true,beforeFinalCheck:async()=>{
      if(kind==='source')await fs.writeFile(path.join(h.root,'Main.java'),'class Main {}');
      if(kind==='origin')await h.git(['remote','set-url','origin','https://github.com/student/other.git']);
      if(kind==='mode')h.simulation=true;
      if(kind==='account')h.current=false;
      if(kind==='cancel')controller.abort();
    }}));
    assert.equal(opened,false);assert.ok(h.calls.every(c=>c.options.method==='GET'));
  });
});
test('fast reuse executes real commit/input checks without any retained browser build',async t=>{
  const h=await fixture(t,{publisherOptions:{assertBuildInputsAtCommit:undefined}});
  for(const [name,data] of [['src/main/java/Main.java','class Main {}'],['src/main/resources/sprite.png','PNG bytes'],['.mvn/wrapper/maven-wrapper.properties','pinned'],['pom.xml','<project/>']]){
    await fs.mkdir(path.dirname(path.join(h.root,name)),{recursive:true});await fs.writeFile(path.join(h.root,name),data);
  }
  await (await import('../../scripts/prepare-project-builder.mjs')).prepareProjectBuilder({destination:path.join(h.root,'.zero-build')});
  await h.git(['add','.']);await h.git(['commit','-m','Real browser inputs']);
  const head=await h.git(['rev-parse','HEAD']),saved=currentReceipt(h);saved.sha=head;saved.resume.sha=head;h.remoteHead=head;h.run.head_sha=head;h.marker=head+'\n42\n';
  let opened=0;assert.equal((await h.publisher.verifyUnchanged(h.root,saved,{onCurrent:()=>opened++})).status,'live');assert.equal(opened,1);
  await fs.appendFile(path.join(h.root,'.git/info/exclude'),'src/main/resources/ignored.png\n');
  await fs.writeFile(path.join(h.root,'src/main/resources/ignored.png'),'unpublished image');
  assert.equal((await h.publisher.verifyUnchanged(h.root,saved,{onCurrent:()=>opened++})).status,'stale');assert.equal(opened,1);
  await fs.rm(path.join(h.root,'src/main/resources/ignored.png'));
  await assert.rejects(h.publisher.verifyUnchanged(h.root,saved,{onCurrent:()=>opened++,beforeFinalCheck:()=>fs.writeFile(path.join(h.root,'src/main/resources/ignored.png'),'late ignored image')}),/Upload all exact/);
  assert.equal(opened,1);
});

test('real command/publisher integration reuses unchanged source and publishes edits only after explicit Commit and Sync',async t=>{
  const snapshot=require('../src/web-export/snapshot'),adapter=require('../src/project-builder').createProjectBuilder();let h,builds=0,uploads=0;
  h=await fixture(t,{publisherOptions:{assertBuildInputsAtCommit:options=>options.result?snapshot.assertBuildInputsAtCommit(options):adapter.assertBuildInputsAtCommit(options),localBuild:async()=>{builds++;h.result.sourceHash=(await snapshot.captureBuildInputs(h.root)).sourceHash;return h.result;}}});
  for(const [name,data] of [['src/main/java/Main.java','class Main {}'],['src/main/resources/sprite.png','PNG bytes'],['.mvn/wrapper/maven-wrapper.properties','pinned'],['pom.xml','<project/>']]){
    await fs.mkdir(path.dirname(path.join(h.root,name)),{recursive:true});await fs.writeFile(path.join(h.root,name),data);
  }
  await (await import('../../scripts/prepare-project-builder.mjs')).prepareProjectBuilder({destination:path.join(h.root,'.zero-build')});
  await h.git(['add','.']);await h.git(['commit','-m','Browser inputs']);
  async function remoteAtHead(){const head=await h.git(['rev-parse','HEAD']);h.remoteHead=head;h.run.head_sha=head;h.marker=head+'\n42\n';return head;}
  await remoteAtHead();
  const stored=new Map(),opened=[];let busy=false;
  const vscode={workspace:{isTrusted:true,textDocuments:[]},window:{showInformationMessage:async()=> 'Publish app'},env:{openExternal:async uri=>{opened.push(uri);return true;}},Uri:{parse:url=>url}};
  const api=require('../src/web-publish-ui').createWebPublishCommands(vscode,{project:async()=>h.root,assertProjectNow:root=>assert.equal(root,h.root),authentication:h.authentication,isSimulation:()=>false,isBusy:()=>busy,setBusy:value=>busy=value,workspaceState:{get:key=>stored.get(key),update:async(key,value)=>{if(value===undefined)stored.delete(key);else stored.set(key,JSON.parse(JSON.stringify(value)));}},publisherFactory:()=>h.publisher,pollIntervalMs:0,maxChecks:1,uploadChanges:async()=>{uploads++;await h.git(['add','.']);await h.git(['commit','-m','Student edit']);return {uploaded:true,head:await remoteAtHead()};}});
  t.after(()=>api.disposables.forEach(d=>d.dispose()));
  const first=await api.publishAndOpen();assert.equal(first.status,'live');assert.equal(builds,1);assert.equal(uploads,0);const previous=first.sha;
  const unchanged=await api.publishAndOpen();assert.equal(unchanged.alreadyCurrent,true);assert.equal(builds,1);assert.equal(uploads,0);
  await fs.writeFile(path.join(h.root,'src/main/java/Main.java'),'class Main { int score=10; }');
  const dirty=await api.publishAndOpen();assert.equal(dirty.status,'upload-required');assert.match(dirty.message,/Sync/);assert.equal(uploads,0);assert.equal(builds,1);
  await h.git(['add','.']);await h.git(['commit','-m','Student edit']);
  assert.equal((await api.publishAndOpen()).status,'upload-required');
  await remoteAtHead();
  const changed=await api.publishAndOpen();assert.equal(changed.status,'live');assert.notEqual(changed.sha,previous);assert.equal(builds,2);assert.equal(uploads,0);assert.equal(opened.length,3);assert.equal(stored.get('zero.webPublish.lastLive').sha,changed.sha);assert.equal(busy,false);
  const dispatches=h.calls.filter(c=>c.url.endsWith('/dispatches')).map(c=>JSON.parse(c.options.body).inputs.source_sha);
  assert.deepEqual(dispatches,[previous,changed.sha]);
});


test('mutation requests follow the final Git proof without another awaited authentication callback',async t=>{
 const events=[];const h=await fixture(t,{onFetch:(_url,options)=>{if(options.method==='POST')assert.equal(events.at(-1),'git','No awaited callback may interpose between the final Git proof and mutation dispatch');},publisherOptions:{git:async(...args)=>{const result=await core.git(...args);events.push('git');return result;}}});
 const original=h.authentication.assertCurrent;h.authentication.assertCurrent=async ticket=>{await original(ticket);events.push('authentication');};
 assert.equal((await h.publisher.publish(await h.publisher.review(h.root))).status,'pending');
 assert.equal(h.calls.filter(c=>c.url.endsWith('/dispatches')).length,1);
});
test('production saved-project callback reuses a published app with a local library after deleting all retained output',async t=>{
 const adapter=require('../src/project-builder').createProjectBuilder({spawn:()=>assert.fail('Fast check must not execute project code')});
 const h=await fixture(t,{publisherOptions:{assertBuildInputsAtCommit:adapter.assertBuildInputsAtCommit}});
 await fs.cp(path.resolve(__dirname,'../../student-template/.mvn'),path.join(h.root,'.mvn'),{recursive:true});
 for(const name of ['pom.xml','mvnw','mvnw.cmd'])await fs.copyFile(path.resolve(__dirname,'../../student-template',name),path.join(h.root,name));
 await fs.mkdir(path.join(h.root,'src/main/java'),{recursive:true});await fs.mkdir(path.join(h.root,'src/main/resources'),{recursive:true});
 await fs.writeFile(path.join(h.root,'src/main/java/Main.java'),'class Main {}');await fs.writeFile(path.join(h.root,'src/main/java/Health.java'),'public class Health { public int value() { return 7; } }');
 const authoring=require('../src/sharing/authoring'),repository={id:'12345',ownerId:'1',owner:'student',name:'game',url:'https://github.com/student/game'};
 await authoring.applyPlan(await authoring.previewExtraction(h.root,{repository,descriptor:{schema:1,kind:'library',slug:'health-bar',version:'0.1.0',title:'Health bar',description:'Browser helper',license:'MIT',libraryKind:'helper'},sources:['src/main/java/Health.java']}));
 await (await import('../../scripts/prepare-project-builder.mjs')).prepareProjectBuilder({destination:path.join(h.root,'.zero-build')});
 await h.git(['add','.']);await h.git(['commit','-m','Saved tooling and library']);
 const head=await h.git(['rev-parse','HEAD']),saved=currentReceipt(h);saved.sha=head;saved.resume.sha=head;h.remoteHead=head;h.run.head_sha=head;h.marker=head+'\n42\n';
 await fs.rm(path.join(h.root,'.zero/web-export'),{recursive:true});
 let opened=0;assert.equal((await h.publisher.verifyUnchanged(h.root,saved,{onCurrent:()=>opened++})).status,'live');assert.equal(opened,1);
 const resource='libraries/health-bar/src/main/resources/zero/contrib/r12345/health_bar/data.txt';await fs.mkdir(path.dirname(path.join(h.root,resource)),{recursive:true});await fs.writeFile(path.join(h.root,resource),'unpublished library asset');
 assert.equal((await h.publisher.verifyUnchanged(h.root,saved,{onCurrent:()=>opened++})).status,'stale');assert.equal(opened,1);assert.ok(h.calls.every(c=>c.options.method==='GET'));
});


test('source or origin edits during delayed mutation authentication prevent workflow dispatch',async t=>{
 for(const kind of ['source','origin'])await t.test(kind,async t=>{
  const h=await fixture(t),reviewed=await h.publisher.review(h.root);let remaining=0;
  h.afterAccess=async()=>{if(h.accessCalls.at(-1).permissions.actions==='write')remaining=2;};
  const original=h.authentication.assertCurrent;h.authentication.assertCurrent=async ticket=>{
   const session=await original(ticket);
   if(remaining && --remaining===0){await new Promise(resolve=>setTimeout(resolve,5));if(kind==='source')await fs.writeFile(path.join(h.root,'Main.java'),'class Main { int changed; }');else await h.git(['remote','set-url','origin','https://github.com/student/other.git']);}
   return session;
  };
  await assert.rejects(h.publisher.publish(reviewed),/project.*changed|files changed/i);
  assert.ok(!h.calls.some(call=>call.url.endsWith('/dispatches')));
 });
});
