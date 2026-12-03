'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const {git} = require('../src/core');
const {prepareUpload,uploadPrepared} = require('../src/github');
const {readLegacyHubTitle} = require('../src/hub-publish-listing');
const {DETAILS_PATH,THUMBNAIL_PATH,suggestedTitle,parsePublishDetails} = require('../src/project-publish-details');
const {readPublishDetails,publishDetailsChanges,writePublishDetails,assertPublishDetailsTree} = require('../src/publish-details-files');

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

test('an owned legacy Hub title is bounded to the requested repository',async ()=>{
  const signal = new AbortController().signal;
  const args = {authentication:{assertCurrentNow:()=>({accessToken:'test'})},ticket:{},repositoryId:'24',signal};
  assert.equal(await readLegacyHubTitle({...args,request:async (url,options)=>{
    assert.equal(url,'https://zero.codepet.ca/api/hub/listings?repositoryId=24');
    assert.equal(options.redirect,'error');
    return Response.json({repositoryId:'24',title:'A personal name'});
  }}),'A personal name');
  assert.equal(await readLegacyHubTitle({...args,request:async()=>Response.json({repositoryId:'25',title:'Another account'})}),undefined);
});
