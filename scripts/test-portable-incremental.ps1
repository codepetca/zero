#requires -Version 5.1
# Run only on a disposable hosted Windows runner, after extracting the sealed
# candidate and downloading its signed descriptor/component release artifacts.
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$Bundle,
    [Parameter(Mandatory = $true)][string]$UpdateDirectory,
    [Parameter(Mandatory = $true)][string]$OutputDirectory
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if ($env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or [Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT -or
    -not [Environment]::Is64BitOperatingSystem -or $env:PROCESSOR_ARCHITECTURE -ne 'AMD64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'ARM64') {
    throw 'This trial requires a disposable GitHub-hosted Windows x64 runner.'
}
$Bundle = [IO.Path]::GetFullPath($Bundle)
$UpdateDirectory = [IO.Path]::GetFullPath($UpdateDirectory)
$OutputDirectory = [IO.Path]::GetFullPath($OutputDirectory)
$data = Join-Path $env:LOCALAPPDATA 'ZeroPortableData'
$project = Join-Path $env:USERPROFILE 'Zero Portable'
foreach ($path in @($data, $project, $OutputDirectory)) {
    if (Test-Path -LiteralPath $path) { throw 'Trial requires new output and no existing Portable profile/project. Use a fresh runner.' }
}
$null = New-Item -ItemType Directory -Path $OutputDirectory
$started = [DateTime]::UtcNow
$stage = 'validate-artifacts'
$report = [ordered]@{schema = 1; status = 'failed'; stage = $stage; startedUtc = $started.ToString('o');
    bundleSha256 = $null; signedFeedSha256 = $null; version = $null; update = 'not-run'; cold = 'not-run'; reopen = 'not-run'; offlineTransportFixture = 'not-run';
    interactiveJavaFxTested = $false}
$root = Join-Path $OutputDirectory 'extracted\Zero Portable'
$activeRoot = $root
$owned = @{}
$profile = Join-Path $data 'editor\user-data'
$extensions = Join-Path $data 'editor\extensions'
$profilePattern = '(?i)(?:^|\s)"?--user-data-dir"?(?:=|\s+)(?:"' + [regex]::Escape($profile) + '"|' + [regex]::Escape($profile) + ')(?:\s|$)'
function Quote-Argument([string]$Value) {
    if ($Value -match '["\r\n\x00]') { throw 'Unsupported process argument.' }
    return '"' + ($Value -replace '(\\+)$', '$1$1') + '"'
}
function Snapshot-Processes {
    $all = @(Get-CimInstance Win32_Process)
    foreach ($item in $all) {
        $path = $item.ExecutablePath
        if ($path -and $path.StartsWith($OutputDirectory + '\', [StringComparison]::OrdinalIgnoreCase) -and
            $item.CreationDate.ToUniversalTime() -ge $started) { $owned[[int]$item.ProcessId] = $item.CreationDate }
    }
    do {
        $added = $false
        foreach ($item in $all) {
            $id = [int]$item.ProcessId; $parent = [int]$item.ParentProcessId
            if (-not $owned.ContainsKey($id) -and $owned.ContainsKey($parent) -and $item.CreationDate -ge $owned[$parent] -and
                @($all | Where-Object { [int]$_.ProcessId -eq $parent -and $_.CreationDate -eq $owned[$parent] }).Count) {
                $owned[$id] = $item.CreationDate; $added = $true
            }
        }
    } while ($added)
    return $all
}
function Editor-Roots {
    $editor = Join-Path $activeRoot 'tools\vscodium\VSCodium.exe'
    return @(Get-CimInstance Win32_Process -Filter "Name='VSCodium.exe'" | Where-Object {
        $_.ExecutablePath -and [string]::Equals($_.ExecutablePath, $editor, [StringComparison]::OrdinalIgnoreCase) -and
        $_.CommandLine -and $_.CommandLine -match $profilePattern -and $_.CreationDate.ToUniversalTime() -ge $started
    })
}
function Wait-For([scriptblock]$Condition, [int]$Seconds, [string]$Description) {
    $watch = [Diagnostics.Stopwatch]::StartNew()
    do {
        $null = Snapshot-Processes
        if (& $Condition) { return }
        Start-Sleep -Seconds 1
    } while ($watch.Elapsed.TotalSeconds -lt $Seconds)
    throw "Timed out waiting for $Description."
}
function Stop-Owned {
    foreach ($item in @(Snapshot-Processes)) {
        $id = [int]$item.ProcessId
        if ($owned.ContainsKey($id) -and $owned[$id] -eq $item.CreationDate) {
            $process = $null
            try {
                $process = [Diagnostics.Process]::GetProcessById($id)
                $null = $process.Handle
                if ([math]::Abs(($process.StartTime.ToUniversalTime() - $item.CreationDate.ToUniversalTime()).TotalMilliseconds) -lt 1) { $process.Kill() }
            } catch { } finally { if ($process) { $process.Dispose() } }
        }
    }
}
function Assert-InstalledVersion([string]$Version) {
    $actual = @(Get-ChildItem -LiteralPath $extensions -Directory | ForEach-Object {
        $manifest = Join-Path $_.FullName 'package.json'
        if (Test-Path -LiteralPath $manifest -PathType Leaf) {
            $item = Get-Content -LiteralPath $manifest -Raw -Encoding UTF8 | ConvertFrom-Json
            if ($item.publisher -eq 'zero' -and $item.name -eq 'zero') { $item.version }
        }
    })
    if ($actual -notcontains $Version) { throw "Installed Zero extension is not $Version." }
    $selected = Get-Content -LiteralPath (Join-Path $extensions 'extensions.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    if (@($selected | Where-Object { $_.identifier.id -eq 'zero.zero' -and $_.version -eq $Version }).Count -ne 1) {
        throw 'The editor did not select the target Zero extension version.'
    }
}
try {
    $bundleItem = Get-Item -LiteralPath $Bundle
    if ($bundleItem.PSIsContainer -or $bundleItem.Extension -ne '.zip') { throw 'Expected sealed Portable ZIP.' }
    $report.bundleSha256 = (Get-FileHash -LiteralPath $Bundle -Algorithm SHA256).Hash.ToLowerInvariant()
    $sumFile = Join-Path $bundleItem.DirectoryName 'SHA256SUMS.txt'
    $sum = @((Get-Content -LiteralPath $sumFile) | Where-Object { $_ -match '^([a-fA-F0-9]{64})\s+(.+)$' -and $Matches[2] -eq $bundleItem.Name })
    if ($sum.Count -ne 1 -or $sum[0].Substring(0, 64).ToLowerInvariant() -ne $report.bundleSha256) { throw 'Bundle does not match sealed SHA256SUMS.txt.' }
    $report.signedFeedSha256 = (Get-FileHash -LiteralPath (Join-Path $UpdateDirectory 'stable.json') -Algorithm SHA256).Hash.ToLowerInvariant()
    Expand-Archive -LiteralPath $Bundle -DestinationPath (Join-Path $OutputDirectory 'extracted')
    $build = Get-Content -LiteralPath (Join-Path $root 'BUILD.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($build.toolDistribution -ne 'bundled' -or $build.kitVersion -notmatch '^\d+\.\d+\.\d+$') { throw 'Expected complete bundled Portable build.' }
    if ((Get-FileHash -LiteralPath (Join-Path $root 'Zero.exe') -Algorithm SHA256).Hash -ne $build.launcherSha256) { throw 'Sealed launcher metadata mismatch.' }
    $report.version = $build.kitVersion
    # Reconstruct prior 107 from its exact public app archive and the identical sealed tools.
    Expand-Archive -LiteralPath previous/Zero-0.5.108-app.zip -DestinationPath $root -Force
    $original = Get-Content -LiteralPath (Join-Path $root 'BUILD.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($original.kitVersion -ne '0.5.108' -or $original.sourceRevision -ne '016ca45edb0c7090fa887aef2129b7fd18e0a3ab' -or (Get-FileHash (Join-Path $root 'Zero.exe')).Hash -ne $original.launcherSha256) { throw 'Original launcher mismatch.' }
    $report['originalVersion'] = $original.kitVersion
    $report['originalLauncher'] = $original.launcherSha256
    # Harness links the production update classes with an injected byte transport.
    # It validates the actual signed descriptor with the production public key;
    # no alternate key, environment override or unsigned manifest is accepted.
    $stage = 'compile-test-only-older-host'
    $sourcePath = Join-Path $PSScriptRoot '../native-installer/windows/PortableUpdates.cs'
    $source = Get-Content -LiteralPath $sourcePath -Raw -Encoding UTF8
    $signature = 'private static bool Eligible(string root)'
    $methodStart = $source.IndexOf($signature, [StringComparison]::Ordinal)
    if ($methodStart -lt 0) { throw 'Cannot locate production eligibility policy.' }
    $bodyStart = $source.IndexOf('{', $methodStart)
    $depth = 1; $bodyEnd = $bodyStart + 1
    while ($depth -gt 0 -and $bodyEnd -lt $source.Length) {
        if ($source[$bodyEnd] -eq '{') { $depth++ }
        if ($source[$bodyEnd] -eq '}') { $depth-- }
        $bodyEnd++
    }
    if ($depth -ne 0) { throw 'Cannot isolate production eligibility policy.' }
    # Explicit test build only: hosted Windows runs as administrator, which
    # production correctly rejects. Keep transport URLs/key/signature checking,
    # cached verification/handoff and the new production launcher unchanged.
    $stub = '{ return Directory.Exists(root) && !File.Exists(Path.Combine(root, "DisableUpdates")) && !Directory.Exists(Path.Combine(root, "DisableUpdates")); }'
    $fixtureSource = Join-Path $OutputDirectory 'PortableUpdates.private-user-fixture.cs'
    [IO.File]::WriteAllText($fixtureSource, $source.Substring(0, $bodyStart) + $stub + $source.Substring($bodyEnd))
    $testProject = Join-Path $PSScriptRoot '../native-installer/windows/tests/PortableTrialHarness.csproj'
    & dotnet publish $testProject '-c' 'Release' '-o' $root "-p:PortableUpdaterSource=$fixtureSource" '-p:NuGetAudit=false'
    if ($LASTEXITCODE -ne 0) { throw 'Could not compile test-only older host.' }
    $Harness = Join-Path $root 'PortableTrialHarness.exe'
    $stage = 'automatic-update'
    $harnessResult = Join-Path $OutputDirectory 'update-result.json'
    & $Harness '--trial' $root $UpdateDirectory $harnessResult
    if ($LASTEXITCODE -ne 0) { throw 'Incremental updater harness failed.' }
    $result = Get-Content -LiteralPath $harnessResult -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($result.status -ne 'passed' -or $result.toVersion -ne $build.kitVersion) { throw 'Harness did not verify the target update.' }
    $activeRoot = [IO.Path]::GetFullPath($result.updatedRoot)
    if (-not $activeRoot.StartsWith($OutputDirectory + '\', [StringComparison]::OrdinalIgnoreCase)) { throw 'Updated path escaped trial output.' }
    if ($result.fromVersion -eq $result.toVersion) { throw 'Trial did not start from an older host.' }
    $requests = @($result.requestedAssets)
    if ($requests.Count -ne 1 -or $requests[0] -ne "Zero-$($build.kitVersion)-app.zip") { throw 'Unchanged runtimes caused unexpected downloads.' }
    if (-not $result.disableUpdatesPassed -or -not $result.rollbackPassed -or -not $result.recursionGuardPassed) { throw 'Updater safety checks failed.' }
    if ((Get-FileHash -LiteralPath (Join-Path $activeRoot 'Zero.exe') -Algorithm SHA256).Hash -ne $build.launcherSha256) { throw 'Updated launcher is not the exact sealed production launcher.' }
    $report.update = 'passed'; $report.offlineTransportFixture = 'passed'
    $report.eligibility = $result.eligibility
    $marker = Join-Path $data 'editor-opened'
    $stage = 'production-handoff'
    if (-not $result.handoffStarted) { throw 'Test-only older host did not start production cached launcher.' }
    Wait-For { (Test-Path -LiteralPath $marker) -and @(Editor-Roots).Count -gt 0 } 180 'updated production editor'
    Assert-InstalledVersion $build.kitVersion
    # Allow late extension-host startup before repeating the original handoff.
    Start-Sleep -Seconds 40
    $firstMarker = (Get-Item -LiteralPath $marker).LastWriteTimeUtc
    $report.cold = 'passed'
    Stop-Owned
    Wait-For { @(Editor-Roots).Count -eq 0 } 60 'production editor close'
    # Real reopen on a network-capable runner. Offline failure is proved only
    # by the failed-transport fixture recorded above, without host network edits.
    $stage = 'production-reopen'
    & $Harness '--reopen'
    if ($LASTEXITCODE -ne 0) { throw 'Reopen from original failed.' }
    Wait-For { (Get-Item -LiteralPath $marker).LastWriteTimeUtc -gt $firstMarker -and @(Editor-Roots).Count -gt 0 } 180 'production editor reopen'
    Assert-InstalledVersion $build.kitVersion
    $stage = 'production-retention'
    Stop-Owned
    Wait-For { @(Editor-Roots).Count -eq 0 } 60 'updated editor exit before retention'
    & powershell.exe -NoProfile -File (Join-Path $PSScriptRoot 'verify-cleanup-109.ps1') -Active $activeRoot
    if ($LASTEXITCODE -ne 0) { throw 'Production retention failed.' }
    $report['retention'] = 'passed'
    $stage = 'original-recovery'
    & $Harness '--fallback'
    if ($LASTEXITCODE -ne 0) { throw 'Previous host selected the failed version.' }
    $activeRoot = $root
    $beforeRollback = (Get-Item -LiteralPath $marker).LastWriteTimeUtc
    Start-Process -FilePath (Join-Path $root 'Zero.exe') -WorkingDirectory $root
    Wait-For { (Get-Item -LiteralPath $marker).LastWriteTimeUtc -gt $beforeRollback -and @(Editor-Roots).Count -gt 0 } 180 'original editor recovery'
    Assert-InstalledVersion '0.5.108'
    $report['recovery'] = 'passed'
    $report.reopen = 'passed'; $report.status = 'passed'; $stage = 'passed'
} catch {
    $report.error = $_.Exception.Message
    Write-Warning $_.Exception.Message
} finally {
    try { Stop-Owned } catch { Write-Warning 'Scoped cleanup failed; discard runner.' }
    $report.stage = $stage; $report.finishedUtc = [DateTime]::UtcNow.ToString('o')
    $report | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $OutputDirectory 'report.json') -Encoding UTF8
}
if ($report.status -ne 'passed') { throw "Portable incremental trial failed during $stage; see report.json." }
