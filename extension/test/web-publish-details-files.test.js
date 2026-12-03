'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const {git} = require('../src/core');
const {prepareUpload,uploadPrepared} = require('../src/github');
const {readSavedHubTitle} = require('../src/hub-publish-listing');
const {DETAILS_PATH,THUMBNAIL_PATH,suggestedTitle,parsePublishDetails} = require('../src/project-publish-details');
const {readPublishDetails,publishDetailsChanges,writePublishDetails,assertRetainedPublishDetails,assertPublishDetailsTree} = require('../src/publish-details-files');

const generatedTitle = suggestedTitle('maya/sky-hop');
const cover = path.join(__dirname,'../../website/public/project-previews/sky-hop.png');
const guard = async () => {};

async function repository(t) {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'zero-publish-details-')));
  t.after(() => fs.rm(root,{recursive:true,force:true}));
  const run = (...args) => git(root,args);
  await run('init','-q','-b','main');
  await run('config','user.name','Zero Test');
  await run('config','user.email','test@example.invalid');
  await run('config','commit.gpgsign','false');
  await run('remote','add','origin','https://github.com/maya/sky-hop.git');
  await fs.writeFile(path.join(root,'zero.json'),'{}');
  await run('add','zero.json');
  await run('commit','-qm','Initial project');
  return {root,run};
}

test('repository names get readable defaults and editing a title uses the shared bounded manifest', () => {
  assert.equal(generatedTitle,'Sky Hop');
  assert.equal(suggestedTitle('student/Coin_Game--2'),'Coin Game 2');
  assert.throws(() => parsePublishDetails(Buffer.from('{"schema":1,"title":"bad\\nname"}')), /valid public project name/);
  assert.throws(() => parsePublishDetails(Buffer.from('{"schema":1,"title":"Title","extra":true}')), /valid public project name/);
});

test('the exact cover and title can be committed through the guarded Git upload, then reset',async t=>{
  const {root,run} = await repository(t);
  const thumbnail = await fs.readFile(cover);
  const initial = await readPublishDetails(root);
  assert.deepEqual(publishDetailsChanges(initial,{title:generatedTitle},{title:generatedTitle,generatedTitle}),[]);
  assert.equal((await fs.readdir(root)).includes('zerohub'),false);

  let remoteHead;
  const networkRun = async (_root,args) => {
    if(args[0]==='push') {
      assert.equal(args[1],'https://github.com/maya/sky-hop.git');
      remoteHead = args[2].split(':')[0];
      return '';
    }
    assert.deepEqual(args.slice(0,2),['ls-remote','--heads']);
    return remoteHead+'\trefs/heads/main';
  };
  const commit = async changes => {
    await writePublishDetails(root,changes,guard);
    const plan = await prepareUpload(root);
    const result = await uploadPrepared(plan,'Update publish details',{networkRun,
      withLocalMutation:(_root,mutate)=>mutate(),
      assertCommitTree:tree=>assertPublishDetailsTree(root,tree,plan.head,changes,git)});
    assert.equal(result.head,remoteHead);
    assert.equal(result.committed,true);
    return (await run('diff-tree','--no-commit-id','--name-only','-r','HEAD')).split('\n');
  };

  assert.deepEqual(await commit(publishDetailsChanges(initial,{title:'Sky Rider',thumbnail},
    {title:generatedTitle,generatedTitle})),[DETAILS_PATH,THUMBNAIL_PATH]);
  const saved = await readPublishDetails(root);
  assert.equal(saved.title,'Sky Rider');
  assert.deepEqual(saved.thumbnail,thumbnail);
  assert.deepEqual(await commit(publishDetailsChanges(saved,{title:generatedTitle},
    {title:saved.title,generatedTitle})),[DETAILS_PATH,THUMBNAIL_PATH]);
  const reset = await readPublishDetails(root);
  assert.equal(reset.title,null);
  assert.equal(reset.thumbnail,undefined);
  assert.equal(await run('status','--porcelain'),'');
});

test('publishing details refuse changed targets and incorrect Git tree bytes',async t=>{
  const {root,run} = await repository(t);
  const original = await readPublishDetails(root);
  const changes = publishDetailsChanges(original,{title:'Updated'},{title:generatedTitle,generatedTitle});
  const metadata = path.join(root,DETAILS_PATH);
  await fs.mkdir(path.dirname(metadata));
  await fs.writeFile(metadata,'{"schema":1,"title":"Another writer"}');
  await assert.rejects(writePublishDetails(root,changes,guard),/changed after review/);
  assert.equal((await readPublishDetails(root)).title,'Another writer');
  await run('add',DETAILS_PATH);
  const parent = await run('rev-parse','HEAD');
  await assert.rejects(assertPublishDetailsTree(root,await run('write-tree'),parent,changes,git),/did not stage the reviewed/);
  await fs.writeFile(path.join(root,'unrelated.txt'),'Keep out of the publish commit');
  await run('add','unrelated.txt');
  await assert.rejects(assertPublishDetailsTree(root,await run('write-tree'),parent,changes,git),/outside the publish details/);
});

test('retained names and covers must match the reviewed commit even when Git ignores them',async t=>{
  const {root,run} = await repository(t);
  await fs.writeFile(path.join(root,'.gitignore'),'zerohub/\n');
  await run('add','.gitignore');
  await run('commit','-qm','Ignore publishing files');
  await fs.mkdir(path.join(root,'zerohub'));
  await fs.writeFile(path.join(root,DETAILS_PATH),'{"schema":1,"title":"Disk-only name"}');
  await fs.copyFile(cover,path.join(root,THUMBNAIL_PATH));

  const plan = await prepareUpload(root);
  assert.equal(plan.status,'');
  const details = await readPublishDetails(root);
  assert.equal(details.title,'Disk-only name');
  assert.ok(details.thumbnail);
  const selection = {title:details.title,thumbnail:details.thumbnail};
  const check = (selected,head=plan.head) => assertRetainedPublishDetails(root,head,details,
    publishDetailsChanges(details,selected,{title:details.title,generatedTitle}),git);
  await assert.rejects(check(selection), /Git is allowed to track it/);
  await assert.rejects(check({...selection,title:'New name'}), /zerohub\/thumbnail\.png/);
  await assert.rejects(check({...selection,thumbnail:undefined}), /zerohub\/project\.json/);

  await fs.writeFile(path.join(root,'.gitignore'),'');
  await run('add','.gitignore',DETAILS_PATH,THUMBNAIL_PATH);
  await run('commit','-qm','Track reviewed details');
  await check(selection,await run('rev-parse','HEAD'));
});

test('retained names accept the CRLF checkout of an LF commit with Git autocrlf',async t=>{
  const {root,run} = await repository(t);
  await run('config','core.autocrlf','true');
  await fs.writeFile(path.join(root,'.gitattributes'),'* text=auto\n');
  const manifest = path.join(root,DETAILS_PATH);
  await fs.mkdir(path.dirname(manifest));
  await fs.writeFile(manifest,'{\n  "schema": 1,\n  "title": "Sky Rider"\n}\n');
  await run('add','.gitattributes',DETAILS_PATH);
  await run('commit','-qm','Track title with Git line ending conversion');
  await fs.unlink(manifest);
  await run('checkout','HEAD','--',DETAILS_PATH);

  assert.match(await run('ls-files','--eol','--',DETAILS_PATH),/i\/lf\s+w\/crlf/);
  const plan = await prepareUpload(root);
  assert.equal(plan.status,'');
  const details = await readPublishDetails(root);
  assert.equal(details.title,'Sky Rider');
  await assertRetainedPublishDetails(root,plan.head,details,[],git);
  await fs.writeFile(manifest,details.metadata.toString('utf8').replace('Sky Rider','Different name'));
  await assert.rejects(assertRetainedPublishDetails(root,plan.head,await readPublishDetails(root),[],git),/zerohub\/project\.json/);
});

test('a legacy non-file cover uses the default and can only be replaced after the obstruction is moved',async t=>{
  const {root} = await repository(t);
  await fs.mkdir(path.join(root,THUMBNAIL_PATH),{recursive:true});
  const before = await readPublishDetails(root);
  assert.equal(before.thumbnail,undefined);
  assert.deepEqual(publishDetailsChanges(before,{title:generatedTitle},{title:generatedTitle,generatedTitle}),[]);
  const thumbnail = await fs.readFile(cover);
  assert.throws(()=>publishDetailsChanges(before,{title:generatedTitle,thumbnail},{title:generatedTitle,generatedTitle}),
    /out of the way before choosing a new cover/);
});

test('a second write that loses its authorization leaves an explicit local recovery',async t=>{
  const {root,run} = await repository(t);
  const before = await readPublishDetails(root);
  const changes = publishDetailsChanges(before,{title:'Sky Rider',thumbnail:await fs.readFile(cover)},
    {title:generatedTitle,generatedTitle});
  const metadata = path.join(root,DETAILS_PATH);
  await assert.rejects(writePublishDetails(root,changes,async()=>{
    const saved = await fs.stat(metadata).catch(error=>{if(error.code!=='ENOENT')throw error;});
    if (saved) throw new Error('The reviewed branch changed');
  }),/Some publish details were saved locally/);
  assert.equal((await readPublishDetails(root)).title,'Sky Rider');
  assert.equal((await readPublishDetails(root)).thumbnail,undefined);
  assert.equal(await run('status','--porcelain','--untracked-files=all'),'?? '+DETAILS_PATH);
});

test('a concurrent edit during the final asynchronous Git check is preserved',async t=>{
  const {root} = await repository(t);
  const metadata = path.join(root,DETAILS_PATH);
  await fs.mkdir(path.dirname(metadata));
  await fs.writeFile(metadata,'{"schema":1,"title":"Saved name"}');
  const before = await readPublishDetails(root);
  const changes = publishDetailsChanges(before,{title:'Reviewed name'},{title:before.title,generatedTitle});
  let checks = 0;
  await assert.rejects(writePublishDetails(root,changes,async()=>{
    if (++checks === 4) await fs.writeFile(metadata,'{"schema":1,"title":"Concurrent editor change"}');
  }),/changed after review/);
  assert.equal((await readPublishDetails(root)).title,'Concurrent editor change');
  assert.deepEqual(await fs.readdir(path.dirname(metadata)),['project.json']);
});

test('a saved Hub title is scoped to the repository and can be reset after the manifest is removed',async ()=>{
  const signal = new AbortController().signal;
  const args = {authentication:{assertCurrentNow:()=>({accessToken:'test'})},ticket:{},repositoryId:'24',signal};
  const title = await readSavedHubTitle({...args,request:async (url,options)=>{
    assert.equal(url,'https://zero.codepet.ca/api/hub/listings?repositoryId=24');
    assert.equal(options.redirect,'error');
    return Response.json({repositoryId:'24',title:'A personal name'});
  }});
  assert.equal(title,'A personal name');
  const options = {title,generatedTitle};
  assert.deepEqual(publishDetailsChanges({},{title},options),[]);
  const [reset] = publishDetailsChanges({},{title:generatedTitle},options);
  assert.equal(reset.path,DETAILS_PATH);
  assert.equal(parsePublishDetails(reset.bytes).title,null);
  assert.equal(await readSavedHubTitle({...args,request:async()=>Response.json({repositoryId:'25',title:'Another account'})}),undefined);
});
