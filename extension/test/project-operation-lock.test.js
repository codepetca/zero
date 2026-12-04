'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {execFileSync,spawn} = require('node:child_process');
const {once} = require('node:events');
const {withReadOnly,lockName} = require('../src/commit-provenance');
const {recoverWindowsProjectLock} = require('../src/windows-project-lock-recovery');
const windows = process.platform==='win32';

async function repository(t) {
  const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'zero project lock-')));
  t.after(()=>fs.rm(root,{recursive:true,force:true}));
  execFileSync('git',['init','-q',root]);
  return {root,lock:path.join(root,'.git',lockName)};
}

function fail(code) {
  return Object.assign(new Error(`Injected ${code}`),{code});
}

test('a failed initial identity read closes and removes its own lock',async t=>{
  const {root,lock} = await repository(t);
  const open = fs.open;
  let closed = false;
  t.mock.method(fs,'open',async (file,...args)=>{
    const handle = await open(file,...args);
    if(file!==lock) return handle;
    t.mock.method(handle,'stat',async()=>{throw fail('EIO');},{times:1});
    const close = handle.close.bind(handle);
    t.mock.method(handle,'close',async()=>{await close();closed=true;});
    return handle;
  });
  await assert.rejects(withReadOnly(root,()=>assert.fail('No operation after failed setup')),{code:'EIO'});
  assert.equal(closed,true);
  await assert.rejects(fs.lstat(lock),{code:'ENOENT'});
});

test('cleanup failure keeps the original operation error and records both failures',async t=>{
  const {root,lock} = await repository(t);
  const unlink = fs.unlink;
  t.mock.method(fs,'unlink',async file=>{
    if(file===lock) throw fail('EIO');
    return unlink(file);
  });
  const primary = fail('OPERATION_FAILED');
  await assert.rejects(withReadOnly(root,()=>{throw primary;}),error=>{
    assert.equal(error,primary);
    assert.equal(error.projectLockCleanupError.code,'EIO');
    assert.equal(error.projectLockCleanupError.recoveryPath,lock);
    return true;
  });
  assert.equal((await fs.stat(lock)).size,0);
});

test('Windows retries transient sharing failures while it still owns the lock',{skip:!windows},async t=>{
  const {root,lock} = await repository(t);
  const unlink = fs.unlink;
  let attempts = 0;
  t.mock.method(fs,'unlink',async file=>{
    if(file===lock && ++attempts===1) throw fail('EPERM');
    return unlink(file);
  });
  assert.equal(await withReadOnly(root,()=>42),42);
  assert.equal(attempts,2);
  await assert.rejects(fs.lstat(lock),{code:'ENOENT'});
});

test('Windows cleanup leaves a replacement lock alone on retry',{skip:!windows},async t=>{
  const {root,lock} = await repository(t);
  const unlink = fs.unlink;
  let attempts = 0;
  t.mock.method(fs,'unlink',async file=>{
    if(file!==lock) return unlink(file);
    attempts++;
    await fs.rename(lock,lock+'.original');
    await fs.writeFile(lock,'another operation',{flag:'wx'});
    throw fail('EPERM');
  });
  await assert.rejects(withReadOnly(root,()=>42),error=>{
    return error.code==='ZERO_PROJECT_LOCK_CLEANUP' && /lock changed/.test(error.cause?.message);
  });
  assert.equal(attempts,1);
  assert.equal(await fs.readFile(lock,'utf8'),'another operation');
});

function dateBeforeBoot(lock) {
  const script = [
    "$age = (Get-CimInstance Win32_OperatingSystem).LastBootUpTime.ToUniversalTime().AddDays(-1)",
    "[IO.File]::SetCreationTimeUtc($env:ZERO_TEST_LOCK, $age)",
    "[IO.File]::SetLastWriteTimeUtc($env:ZERO_TEST_LOCK, $age)"
  ].join('\n');
  const powershell = path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
  execFileSync(powershell,['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')],{
    env:{...process.env,ZERO_TEST_LOCK:lock},timeout:15000,stdio:['ignore','pipe','pipe']
  });
}
const allow = async()=>{};
const retained = async root=>(await fs.readdir(path.join(root,'.git'))).filter(name=>/^zero-retired-project-lock-/.test(name));

test('Windows keeps the original marker after an abrupt editor process exit',{skip:!windows,timeout:10000},async t=>{
  const {root,lock} = await repository(t);
  const child = spawn(process.execPath,[
    '-e',
    "require(process.argv[1]).withReadOnly(process.argv[2],()=>{process.send('locked');return new Promise(()=>setInterval(()=>{},1000));}).catch(()=>{process.exitCode=1;});",
    require.resolve('../src/commit-provenance'),root
  ],{stdio:['ignore','ignore','inherit','ipc']});
  const exited = once(child,'exit');
  t.after(()=>child.kill());
  const ready = await Promise.race([once(child,'message').then(([message])=>message),exited.then(()=>null)]);
  assert.equal(ready,'locked');
  child.kill('SIGKILL');
  await exited;
  assert.equal((await fs.stat(lock)).size,0);
  assert.equal(await recoverWindowsProjectLock(root,allow),'restart');
  assert.equal((await fs.stat(lock)).size,0);
});
test('Windows recovery preserves an old marker once and leaves student files and Git metadata intact',{skip:!windows},async t=>{
  const {root,lock} = await repository(t);
  const source=path.join(root,'game.txt');
  const head=path.join(root,'.git','HEAD');
  await fs.writeFile(source,'unsaved-to-Git student work');
  await fs.writeFile(lock,'');
  dateBeforeBoot(lock);
  const priorHead=await fs.readFile(head);
  await assert.rejects(withReadOnly(root,()=>assert.fail('Stale lock blocks operations')),{code:'ZERO_PROJECT_LOCKED'});
  await assert.rejects(recoverWindowsProjectLock(root,async()=>{throw new Error('Project changed');}),/Project changed/);
  assert.equal((await fs.stat(lock)).size,0);
  const results=await Promise.all([recoverWindowsProjectLock(root,allow),recoverWindowsProjectLock(root,allow)]);
  assert.deepEqual(results.sort(),['absent','recovered']);
  const copies=await retained(root);
  assert.equal(copies.length,1);
  assert.equal((await fs.stat(path.join(root,'.git',copies[0]))).size,0);
  assert.equal(await fs.readFile(source,'utf8'),'unsaved-to-Git student work');
  assert.deepEqual(await fs.readFile(head),priorHead);
  assert.equal(await withReadOnly(root,()=>42),42);
  await assert.rejects(fs.lstat(lock),{code:'ENOENT'});
});

test('Windows recovery keeps a current or live lock and blocks interrupted Git work',{skip:!windows},async t=>{
  const {root,lock} = await repository(t);
  await withReadOnly(root,async()=>{
    assert.equal(await recoverWindowsProjectLock(root,allow),'busy');
    await assert.rejects(withReadOnly(root,()=>assert.fail('Live lock blocks a second operation')),{code:'ZERO_PROJECT_LOCKED'});
  });
  await fs.writeFile(lock,'');
  assert.equal(await recoverWindowsProjectLock(root,allow),'restart');
  dateBeforeBoot(lock);
  const mergeHead=path.join(root,'.git','MERGE_HEAD');
  await fs.writeFile(mergeHead,'interrupted merge');
  assert.equal(await recoverWindowsProjectLock(root,allow),'interrupted');
  assert.equal(await fs.readFile(mergeHead,'utf8'),'interrupted merge');
  assert.equal((await fs.stat(lock)).size,0);
  assert.deepEqual(await retained(root),[]);
});
