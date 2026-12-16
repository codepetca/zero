'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const core = require('./core');
const {assertFileRestoreClear,lockName} = require('./commit-provenance');
const execute = promisify(execFile);

// Older Zero builds leave no owner information in this empty file. Check the
// Windows boot boundary, then hold a file handle that denies readers and
// writers through the move. The kernel mutex serializes recovery across Zero
// windows and releases even when the recovery process is interrupted.
const recoveryScript = String.raw`
$ErrorActionPreference = 'Stop'
$dot = $env:ZERO_RECOVERY_GIT_DIR
$name = $env:ZERO_RECOVERY_LOCK_NAME
$guard = [Threading.Mutex]::new($false, 'Global\Codepet.Zero.ProjectLockRecovery.v1')
$owned = $false
try {
  try { $owned = $guard.WaitOne(5000) }
  catch [Threading.AbandonedMutexException] { $owned = $true }
  if (!$owned) { 'busy'; return }

  $drive = [IO.DriveInfo]::new([IO.Path]::GetPathRoot($dot))
  if ($drive.DriveType -ne [IO.DriveType]::Fixed) { 'unsupported'; return }
  foreach ($directory in @($dot, [IO.Path]::GetDirectoryName($dot))) {
    $attributes = [IO.File]::GetAttributes($directory)
    if ($attributes -band [IO.FileAttributes]::ReparsePoint) { 'unsupported'; return }
  }

  $source = [IO.Path]::Combine($dot, $name)
  $item = [IO.FileInfo]::new($source)
  if (!$item.Exists) { 'absent'; return }
  if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { 'unsupported'; return }
  $boot = (Get-CimInstance Win32_OperatingSystem).LastBootUpTime
  if ($boot -isnot [DateTime] -or $boot -ge [DateTime]::Now) { 'unsupported'; return }

  try {
    $handle = [IO.File]::Open($source, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Delete)
  }
  catch [IO.FileNotFoundException] { 'absent'; return }
  catch [IO.IOException] { 'busy'; return }

  try {
    $item.Refresh()
    if (!$item.Exists) { 'absent'; return }
    if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $handle.Length -ne 0) { 'unsupported'; return }
    if ($item.LastWriteTimeUtc -ge $boot.ToUniversalTime() -or $item.CreationTimeUtc -ge $boot.ToUniversalTime()) {
      'restart'; return
    }

    $interrupted = Get-ChildItem -LiteralPath $dot -Force | Where-Object {
      ($_.Name -ne $name -and $_.Name.EndsWith('.lock', [StringComparison]::OrdinalIgnoreCase)) -or
      $_.Name -match '^(MERGE_HEAD|CHERRY_PICK_HEAD|REVERT_HEAD|REBASE_HEAD|BISECT_START|rebase-apply|rebase-merge|sequencer|zero-update-recovery\.json)$'
    } | Select-Object -First 1
    if ($interrupted) { 'interrupted'; return }

    $target = [IO.Path]::Combine($dot, ('zero-retired-project-lock-' + [Guid]::NewGuid().ToString('N') + '.bak'))
    [IO.File]::Move($source, $target)
    'recovered'
  } finally { $handle.Dispose() }
} finally {
  if ($owned) { $guard.ReleaseMutex() }
  $guard.Dispose()
}
`;
const statuses = new Set(['absent','busy','unsupported','restart','interrupted','recovered']);

async function recoverWindowsProjectLock(root, assertCurrent) {
  if (process.platform !== 'win32') return 'unsupported';
  const env = Object.fromEntries(Object.entries(process.env).filter(([name])=>!/^GIT_/i.test(name)));
  const run = (project,args) => core.git(project,args,{env});
  const layout = await core.inspectGitLayout(root,run);
  if (layout.linked || !/^[a-z]:\\/i.test(layout.gitDir)) return 'unsupported';
  const lock = path.join(layout.gitDir,lockName);
  try {
    const stat = await fs.lstat(lock);
    if (!stat.isFile() || stat.isSymbolicLink() || stat.nlink!==1 || stat.size!==0) return 'unsupported';
  } catch(error) {
    if (error.code==='ENOENT') return 'absent';
    throw error;
  }
  await assertFileRestoreClear(root);
  if (await run(root,['-c','core.fsmonitor=false','ls-files','--unmerged','-z'])) return 'interrupted';
  const system = Object.entries(env).find(([name])=>/^systemroot$/i.test(name))?.[1];
  if (!system || !path.win32.isAbsolute(system)) return 'unsupported';
  if ((await core.inspectGitLayout(root,run)).identity !== layout.identity) return 'unsupported';
  await assertCurrent();
  const powershell = path.win32.join(system,'System32','WindowsPowerShell','v1.0','powershell.exe');
  let status;
  try {
    const {stdout} = await execute(powershell,[
      '-NoLogo','-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(recoveryScript,'utf16le').toString('base64')
    ],{
      windowsHide:true,timeout:15000,maxBuffer:32*1024,
      env:{...env,ZERO_RECOVERY_GIT_DIR:layout.gitDir,ZERO_RECOVERY_LOCK_NAME:lockName}
    });
    status = stdout.trim();
  } catch(error) {
    const failure = new Error('Windows could not check the project lock. Ask your teacher for help.');
    failure.projectLockDiagnostic = error.stderr?.trim() || String(error.code || 'Windows recovery failed');
    throw failure;
  }
  if (!statuses.has(status)) throw new Error('Windows could not verify the project lock.');
  if (status==='absent'||status==='recovered') {
    // Another operation can acquire a fresh lock as soon as recovery finishes.
    // Avoid displaying an unlocked state if the canonical marker is present.
    try {await fs.lstat(lock);return 'busy';}
    catch(error) {if (error.code!=='ENOENT') throw error;}
  }
  return status;
}

module.exports = {recoverWindowsProjectLock};
