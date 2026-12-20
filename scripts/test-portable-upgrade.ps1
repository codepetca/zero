#requires -Version 5.1
# Destructive fixture operations are confined to a disposable hosted Windows VM.
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$Bundle,
    [Parameter(Mandatory = $true)][string]$Candidate,
    [Parameter(Mandatory = $true)][string]$Upgrade,
    [Parameter(Mandatory = $true)][string]$Fixture,
    [Parameter(Mandatory = $true)][string]$OutputDirectory
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if ($env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or [Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT -or
    -not [Environment]::Is64BitOperatingSystem -or $env:PROCESSOR_ARCHITECTURE -ne 'AMD64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'ARM64') {
    throw 'This trial requires a disposable GitHub-hosted Windows x64 runner.'
}
$Bundle = [IO.Path]::GetFullPath($Bundle)
$Candidate = [IO.Path]::GetFullPath($Candidate)
$Upgrade = [IO.Path]::GetFullPath($Upgrade)
$Fixture = [IO.Path]::GetFullPath($Fixture)
$OutputDirectory = [IO.Path]::GetFullPath($OutputDirectory)
$data = Join-Path $env:LOCALAPPDATA 'ZeroPortableData'
$project = Join-Path $env:USERPROFILE 'Zero Portable'
foreach ($path in @($data, $project, $OutputDirectory)) {
    if (Test-Path -LiteralPath $path) { throw 'Trial requires new output and no existing Portable profile/project. Use a fresh runner.' }
}
foreach ($path in @($Bundle, $Candidate, $Upgrade, $Fixture)) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Missing trial input $path." }
}
$null = New-Item -ItemType Directory -Path $OutputDirectory
$started = [DateTime]::UtcNow
$stage = 'validate-artifacts'
$report = [ordered]@{schema = 1; status = 'failed'; stage = $stage; startedUtc = $started.ToString('o');
    bundleSha256 = $null; candidateSha256 = $null; upgradeSha256 = $null; fixtureSha256 = $null;
    version = '0.5.108'; cases = @(); cold = 'not-run'; reopen = 'not-run'; interactiveJavaFxTested = $false;
    limits = @('Hosted administrator account with test-only non-elevated eligibility.',
        'Interactive prompts and account eligibility are simulated. Production migration, launch and shortcut are exercised directly.', 'Physical school application policy is not exercised.')}
$root = Join-Path $OutputDirectory 'source\Zero Portable'
$activeRoot = $root
$owned = @{}
$profile = Join-Path $data 'editor\user-data'
$extensions = Join-Path $data 'editor\extensions'
$profilePattern = '(?i)(?:^|\s)"?--user-data-dir"?(?:=|\s+)(?:"' + [regex]::Escape($profile) + '"|' + [regex]::Escape($profile) + ')(?:\s|$)'
$settings = Join-Path $OutputDirectory 'last-used-settings.json'
$personal = Join-Path $OutputDirectory 'personal\Zero Portable'
$originalAcl = $null
Add-Type -AssemblyName System.IO.Compression.FileSystem
function Quote-Argument([string]$Value) {
    if ($Value -match '["\r\n\x00]') { throw 'Unsupported process argument.' }
    return '"' + ($Value -replace '(\\+)$', '$1$1') + '"'
}
function Require([bool]$Condition, [string]$Message) { if (-not $Condition) { throw $Message } }
function Hash-File([string]$Path) { return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant() }
function Record-Case([string]$Name) { $report.cases += $Name }
function Write-Settings([string]$InstallRoot) {
    @{ 'java.jdt.ls.java.home' = (Join-Path $InstallRoot 'tools\jdk'); 'editor.fontSize' = 19 } |
        ConvertTo-Json | Set-Content -LiteralPath $settings -Encoding UTF8
}
function Inventory([string]$Directory) {
    return @(Get-ChildItem -LiteralPath $Directory -Recurse -File -Force | Sort-Object FullName | ForEach-Object {
        $_.FullName.Substring($Directory.Length) + ':' + (Hash-File $_.FullName)
    })
}
function App-Inventory([string]$Directory) {
    return @(Get-ChildItem -LiteralPath $Directory -File -Force | Sort-Object Name | ForEach-Object {
        $_.Name + ':' + (Hash-File $_.FullName)
    })
}
function Restore-OriginalApp {
    $archive = [IO.Compression.ZipFile]::OpenRead($Bundle)
    try {
        foreach ($entry in $archive.Entries) {
            $relative = $entry.FullName.Substring('Zero Portable/'.Length)
            if ($entry.FullName.StartsWith('Zero Portable/') -and $relative -and $relative.IndexOf('/') -lt 0 -and -not $entry.FullName.EndsWith('/')) {
                [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, (Join-Path $root $relative), $true)
            }
        }
    } finally { $archive.Dispose() }
    $backup = Join-Path $root '.zero-backup-0.5.106'
    if (Test-Path -LiteralPath $backup) { Remove-Item -LiteralPath $backup -Recurse -Force }
}
function Invoke-Fixture([string]$Mode, [bool]$Success, [string]$ExpectedRoot = '') {
    $info = New-Object Diagnostics.ProcessStartInfo
    $info.FileName = $Fixture
    $info.Arguments = (@('--test', $settings, $personal, $Mode) | ForEach-Object { Quote-Argument $_ }) -join ' '
    $info.UseShellExecute = $false
    $info.RedirectStandardOutput = $true; $info.RedirectStandardError = $true
    $process = New-Object Diagnostics.Process
    $process.StartInfo = $info
    try {
        if (-not $process.Start()) { throw 'Could not start upgrade fixture.' }
        $owned[$process.Id] = $process.StartTime
        $stdout = $process.StandardOutput.ReadToEndAsync(); $stderr = $process.StandardError.ReadToEndAsync()
        if (-not $process.WaitForExit(240000)) { $process.Kill(); throw 'Upgrade fixture timed out.' }
        if (-not [Threading.Tasks.Task]::WaitAll([Threading.Tasks.Task[]]@($stdout, $stderr), 5000)) { throw 'Fixture output did not close.' }
        if ($Success) {
            Require ($process.ExitCode -eq 0) ("Upgrade failed. " + $stderr.Result)
            $selected = $stdout.Result.Trim()
            Require ([string]::Equals($selected, $ExpectedRoot, [StringComparison]::OrdinalIgnoreCase)) 'Upgrade selected an unexpected installation.'
        } else { Require ($process.ExitCode -ne 0) 'Unsafe upgrade was accepted.' }
    } finally { $process.Dispose() }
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
    $report.bundleSha256 = Hash-File $Bundle
    $report.candidateSha256 = Hash-File $Candidate
    Require ([string]::Equals($Upgrade, $Fixture, [StringComparison]::OrdinalIgnoreCase) -eq $false) 'Fixture path must differ from the production helper.'
    $report.upgradeSha256 = Hash-File $Upgrade
    $report.fixtureSha256 = Hash-File $Fixture
    Require ($report.upgradeSha256 -ne $report.fixtureSha256) 'Production and test helper must be separate binaries.'
    Expand-Archive -LiteralPath $Bundle -DestinationPath (Join-Path $OutputDirectory 'source')
    Expand-Archive -LiteralPath $Candidate -DestinationPath (Join-Path $OutputDirectory 'candidate')
    $target = Join-Path $OutputDirectory 'candidate\Zero Portable'
    $oldBuild = Get-Content -LiteralPath (Join-Path $root 'BUILD.json') -Raw | ConvertFrom-Json
    $newBuild = Get-Content -LiteralPath (Join-Path $target 'BUILD.json') -Raw | ConvertFrom-Json
    Require ($oldBuild.kitVersion -eq '0.5.106' -and $newBuild.kitVersion -eq '0.5.108') 'Expected exact original and candidate versions.'
    Require ((Hash-File (Join-Path $root 'Zero.exe')) -eq $oldBuild.launcherSha256) 'Original launcher checksum mismatch.'
    Require ((Hash-File (Join-Path $target 'Zero.exe')) -eq $newBuild.launcherSha256) 'Candidate launcher checksum mismatch.'
    # Give the fixture a genuine private ACL even though hosted Windows runs elevated.
    $privateAcl = Get-Acl -LiteralPath $root
    $owner = [Security.Principal.WindowsIdentity]::GetCurrent().User
    $privateAcl.SetOwner($owner)
    $privateAcl.SetAccessRuleProtection($true, $false)
    foreach ($sid in @($owner.Value, 'S-1-5-18', 'S-1-5-32-544')) {
        $account = New-Object Security.Principal.SecurityIdentifier $sid
        $access = New-Object Security.AccessControl.FileSystemAccessRule($account, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')
        $privateAcl.AddAccessRule($access)
    }
    Set-Acl -LiteralPath $root -AclObject $privateAcl
    $oldApp = @(App-Inventory $root)
    $oldTools = @(Inventory (Join-Path $root 'tools'))
    $newTools = @(Inventory (Join-Path $target 'tools'))
    Require (@(Compare-Object $oldTools $newTools).Count -eq 0) 'Candidate tools differ from the original.'
    # The upgrader must preserve arbitrary student files even inside the application folder.
    $saved = Join-Path $root 'student-project\Main.java'
    $null = New-Item -ItemType Directory -Path (Split-Path -Parent $saved)
    [IO.File]::WriteAllText($saved, 'class Main { /* saved student work */ }')
    $savedHash = Hash-File $saved
    Write-Settings $root
    $stage = 'local-upgrade'
    # Exercise the exact published entry assembly's migration functions. Only
    # the interactive shell is omitted on this elevated hosted test account.
    $product = [Reflection.Assembly]::LoadFile($Upgrade).GetType('ZeroSetup.PortableUpgrade', $true)
    $flags = [Reflection.BindingFlags]'NonPublic, Static'
    $null = $product.GetMethod('LoadInventory', $flags).Invoke($null, $null)
    $located = $product.GetMethod('FindRoot', $flags).Invoke($null, [object[]]@($settings))
    Require ($located -eq $root) 'The product did not locate the original.'
    $upgraded = $product.GetMethod('Upgrade', $flags).Invoke($null, [object[]]@($located, $personal, 'auto'))
    Require ($upgraded -eq $root) 'The product did not upgrade the original.'
    Record-Case 'production-assembly-migration'
    Require ((Hash-File (Join-Path $root 'Zero.exe')) -eq $newBuild.launcherSha256) 'Local upgrade did not install candidate launcher.'
    $backup = Join-Path $root '.zero-backup-0.5.106'
    Require (Test-Path -LiteralPath $backup -PathType Container) 'Original launcher backup is missing.'
    Require (@(Compare-Object $oldApp @(App-Inventory $backup)).Count -eq 0) 'Original app backup differs.'
    Require ((Hash-File $saved) -eq $savedHash) 'Student source was changed.'
    Require (@(Compare-Object $oldTools @(Inventory (Join-Path $root 'tools'))).Count -eq 0) 'Local upgrade changed tools.'
    Record-Case 'writable-folder-and-backup'
    $stage = 'idempotent-upgrade'
    Invoke-Fixture 'local' $true $root
    Require (@(Compare-Object $oldApp @(App-Inventory $backup)).Count -eq 0) 'Repeated upgrade changed the backup.'
    Record-Case 'idempotent'
    $stage = 'interrupted-upgrade'
    # Simulate loss of power after metadata replacement but before the EXE.
    Copy-Item -LiteralPath (Join-Path $backup 'Zero.exe') -Destination (Join-Path $root 'Zero.exe') -Force
    Invoke-Fixture 'auto' $true $root
    Require (@(Compare-Object $oldApp @(App-Inventory $backup)).Count -eq 0) 'Recovery changed original backup.'
    Require (@(Compare-Object @(App-Inventory $target) @(App-Inventory $root)).Count -eq 0) 'Recovery did not finish.'
    Record-Case 'interrupted-upgrade-recovered'
    Restore-OriginalApp
    $stage = 'disabled-updates'
    $disable = Join-Path $root 'DisableUpdates'
    [IO.File]::WriteAllText($disable, '')
    Invoke-Fixture 'local' $false
    Require ((Hash-File (Join-Path $root 'Zero.exe')) -eq $oldBuild.launcherSha256) 'Disabled upgrade changed launcher.'
    Remove-Item -LiteralPath $disable
    Record-Case 'disable-updates-preserved'
    $stage = 'changed-original'
    $launcher = Join-Path $root 'Zero.exe'
    $stream = [IO.File]::Open($launcher, [IO.FileMode]::Append)
    try { $stream.WriteByte(1) } finally { $stream.Dispose() }
    Invoke-Fixture 'local' $false
    Restore-OriginalApp
    $tool = Join-Path $root 'tools\node\node.exe'
    $toolSaved = Join-Path $OutputDirectory 'node-original.exe'
    Move-Item -LiteralPath $tool -Destination $toolSaved
    try {
        Invoke-Fixture 'private' $false
        [IO.File]::WriteAllText($tool, 'changed tool')
        Invoke-Fixture 'private' $false
    } finally {
        if (Test-Path -LiteralPath $tool) { Remove-Item -LiteralPath $tool }
        Move-Item -LiteralPath $toolSaved -Destination $tool
    }
    Record-Case 'modified-app-and-missing-or-changed-tool-rejected'
    $stage = 'moved-installation'
    $moved = Join-Path $OutputDirectory 'moved\Zero Portable'
    $null = New-Item -ItemType Directory -Path (Split-Path -Parent $moved)
    Move-Item -LiteralPath $root -Destination $moved
    Invoke-Fixture 'local' $false
    $root = $moved
    Write-Settings $root
    Invoke-Fixture 'local' $true $root
    Require ((Hash-File $saved.Replace('\source\', '\moved\')) -eq $savedHash) 'Moved project was changed.'
    Restore-OriginalApp
    Record-Case 'missing-location-rejected-and-moved-location-accepted'
    $stage = 'old-cache'
    $extra = Join-Path $root 'tools\vscodium\resources\app\node-compile-cache\old-cache'
    [IO.File]::WriteAllText($extra, 'old')
    Invoke-Fixture 'auto' $true $personal
    Require ((Test-Path -LiteralPath $extra) -and -not (Test-Path -LiteralPath $extra.Replace($root, $personal))) 'Cache copy was not isolated.'
    Require ((Hash-File (Join-Path $root 'Zero.exe')) -eq $oldBuild.launcherSha256) 'Changed cache source modified.'
    Remove-Item -LiteralPath $extra
    Remove-Item -LiteralPath $personal -Recurse -Force
    Record-Case 'old-cache-preserved-outside-clean-copy'
    $stage = 'shared-folder'
    $originalAcl = Get-Acl -LiteralPath $root
    $sharedAcl = Get-Acl -LiteralPath $root
    $everyone = New-Object Security.Principal.SecurityIdentifier 'S-1-1-0'
    $rule = New-Object Security.AccessControl.FileSystemAccessRule($everyone, 'Modify', 'ContainerInherit,ObjectInherit', 'None', 'Allow')
    $sharedAcl.AddAccessRule($rule)
    Set-Acl -LiteralPath $root -AclObject $sharedAcl
    $sourceBefore = @(Inventory $root)
    try { Invoke-Fixture 'auto' $true $personal } finally { Set-Acl -LiteralPath $root -AclObject $originalAcl }
    Require (@(Compare-Object $sourceBefore @(Inventory $root)).Count -eq 0) 'Shared source changed.'
    Require ((Hash-File (Join-Path $personal 'Zero.exe')) -eq $newBuild.launcherSha256) 'Private copy lacks candidate launcher.'
    Require (@(Compare-Object $oldTools @(Inventory (Join-Path $personal 'tools'))).Count -eq 0) 'Private copy tools differ.'
    Record-Case 'shared-source-private-copy'
    Remove-Item -LiteralPath $personal -Recurse -Force
    $stage = 'read-only-folder'
    $readOnlyAcl = Get-Acl -LiteralPath $root
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent().User
    $deny = New-Object Security.AccessControl.FileSystemAccessRule($identity, 'WriteData,AppendData,Delete,DeleteSubdirectoriesAndFiles', 'ContainerInherit,ObjectInherit', 'None', 'Deny')
    $readOnlyAcl.AddAccessRule($deny)
    Set-Acl -LiteralPath $root -AclObject $readOnlyAcl
    try { Invoke-Fixture 'auto' $true $personal } finally { Set-Acl -LiteralPath $root -AclObject $originalAcl }
    Require (@(Compare-Object $sourceBefore @(Inventory $root)).Count -eq 0) 'Read-only source changed.'
    Require ((Hash-File (Join-Path $personal 'Zero.exe')) -eq $newBuild.launcherSha256) 'Read-only fallback lacks candidate launcher.'
    Record-Case 'read-only-source-private-copy'
    $activeRoot = $personal
    $stage = 'production-editor'
    $marker = Join-Path $data 'editor-opened'
    for ($launch = 1; $launch -le 2; $launch++) {
        $prior = if (Test-Path -LiteralPath $marker) { (Get-Item -LiteralPath $marker).LastWriteTimeUtc } else { [DateTime]::MinValue }
        if ($launch -eq 1) {
            $task = $product.GetMethod('Launch', $flags).Invoke($null, [object[]]@($personal))
            Require ($task.GetAwaiter().GetResult()) 'The product failed to verify actual editor startup.'
            $shortcut = $product.GetMethod('Shortcut', $flags).Invoke($null, [object[]]@($personal))
            Require (-not [string]::IsNullOrEmpty($shortcut)) 'Shortcut was not created.'
            Record-Case 'production-launch-and-shortcut'
        } else {
            $shell = New-Object -ComObject WScript.Shell
            $found = $false
            foreach ($place in @('DesktopDirectory','Programs')) {
                $link = Join-Path ([Environment]::GetFolderPath($place)) 'Zero Portable.lnk'
                if ((Test-Path -LiteralPath $link) -and $shell.CreateShortcut($link).TargetPath -eq (Join-Path $personal 'Zero.exe')) {
                    $found = $true
                    Start-Process -FilePath $link
                    break
                }
            }
            Require $found 'Missing verified shortcut for reopen.'
        }
        Wait-For { (Test-Path -LiteralPath $marker) -and (Get-Item -LiteralPath $marker).LastWriteTimeUtc -gt $prior -and @(Editor-Roots).Count -gt 0 } 180 'upgraded production editor'
        Assert-InstalledVersion '0.5.108'
        if ($launch -eq 1) { $report.cold = 'passed' } else { $report.reopen = 'passed' }
        Stop-Owned
        Wait-For { @(Editor-Roots).Count -eq 0 } 60 'production editor exit'
    }
    Require ((Hash-File (Join-Path $root 'tools\git\cmd\git.exe')) -eq (Hash-File (Join-Path $personal 'tools\git\cmd\git.exe'))) 'Git changed during editor launch.'
    $report.status = 'passed'; $stage = 'passed'
} catch {
    $report.error = $_.Exception.Message
    Write-Warning $_.Exception.Message
} finally {
    if ($originalAcl -and (Test-Path -LiteralPath $root)) { try { Set-Acl -LiteralPath $root -AclObject $originalAcl } catch { Write-Warning 'Discard runner after ACL cleanup failure.' } }
    try { Stop-Owned } catch { Write-Warning 'Scoped process cleanup failed; discard runner.' }
    $report.stage = $stage; $report.finishedUtc = [DateTime]::UtcNow.ToString('o')
    $report | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $OutputDirectory 'report.json') -Encoding UTF8
}
if ($report.status -ne 'passed') { throw "Portable upgrade trial failed during $stage; see report.json." }
