[CmdletBinding()]
param([Parameter(Mandatory)][ValidateSet('Prepare','Unattended','Interactive')][string]$Phase)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or
    $env:RUNNER_OS -ne 'Windows' -or $env:GITHUB_REPOSITORY -ne 'codepetca/zero' -or
    $env:GITHUB_ACTOR -ne 'armorup' -or $env:GITHUB_TRIGGERING_ACTOR -ne 'armorup' -or
    $env:GITHUB_REF -ne 'refs/heads/codex/portable-0104-live-sign-in') {
    throw 'This test requires the authorized disposable Windows QA runner.'
}

$root = Join-Path $env:RUNNER_TEMP 'zero-portable-sign-in'
$manifest = Get-Content -LiteralPath (Join-Path $PSScriptRoot '../release/windows-portable-bundle.json') -Raw | ConvertFrom-Json
$zipName = 'Zero-0.5.104-windows-portable-bundled-x64.zip'
$zipHash = 'bec3d646f8a6100846d11715091d2371a4070ede65848f602faea22b4d34a50f'
$sourceRevision = '598661520a5f5c92fd8d90b729dd598c69cc3f31'
$url = "https://github.com/codepetca/zero/releases/download/windows-portable-bundled-v0.5.104/$zipName"
if ($manifest.kitVersion -ne '0.5.104' -or $manifest.kitSourceRevision -ne $sourceRevision -or
    $manifest.publication.status -ne 'published' -or $manifest.asset.filename -ne $zipName -or
    $manifest.asset.sha256 -ne $zipHash -or $manifest.asset.url -cne $url) {
    throw 'The published Portable manifest changed.'
}
$data = Join-Path $env:LOCALAPPDATA 'ZeroPortableData'
$marker = Join-Path $data 'editor-opened'
$portable = Join-Path $root 'Zero Portable'
$launcher = Join-Path $portable 'Zero.exe'
$editor = Join-Path $portable 'tools\vscodium\VSCodium.exe'

if ($Phase -eq 'Prepare') {
    if ((Test-Path -LiteralPath $data) -or (Test-Path -LiteralPath $root)) {
        throw 'Use a fresh runner and a clean Portable profile.'
    }
    $null = New-Item -ItemType Directory -Path $root
    $bundle = Join-Path $root $zipName
    curl.exe --fail --silent --show-error --location --max-time 300 --retry 2 --output $bundle $url
    if ($LASTEXITCODE -ne 0 -or (Get-Item -LiteralPath $bundle).Length -ne $manifest.asset.size -or
        (Get-FileHash -LiteralPath $bundle -Algorithm SHA256).Hash -ne $zipHash) {
        throw 'The public download did not match the sealed Complete ZIP.'
    }
    Expand-Archive -LiteralPath $bundle -DestinationPath $root
    $build = Get-Content -LiteralPath (Join-Path $portable 'BUILD.json') -Raw | ConvertFrom-Json
    if ($build.kitVersion -ne '0.5.104' -or $build.sourceRevision -ne $sourceRevision -or
        $build.toolDistribution -ne 'bundled' -or $build.kitSha256 -ne $manifest.kitSha256 -or
        (Get-FileHash -LiteralPath $launcher -Algorithm SHA256).Hash -ne $build.launcherSha256 -or
        -not (Test-Path -LiteralPath $editor -PathType Leaf)) {
        throw 'The extracted Portable application did not match the release.'
    }
    Write-Host 'Verified the public 0.5.104 Complete ZIP and its launcher.'
    return
}

Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$reportPath = Join-Path $root 'report.json'
$elapsed = [Diagnostics.Stopwatch]::StartNew()
$events = [Collections.Generic.List[object]]::new()
$report = [ordered]@{
    version = '0.5.104'; sourceRevision = $sourceRevision; bundleSha256 = $zipHash
    coldSignIn = 'pending'; githubAccess = 'unknown'; savedSession = 'pending'; events = $events
}
$sessionId = (Get-Process -Id $PID).SessionId
$uia = [System.Windows.Automation.AutomationElement]
$tree = [System.Windows.Automation.TreeScope]

function Save-Receipt {
    $report | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $reportPath -Encoding utf8
}

function Add-Stage([string]$Stage) {
    if ($events.Count -gt 0 -and $events[$events.Count - 1].stage -eq $Stage) { return }
    $seconds = [int]$elapsed.Elapsed.TotalSeconds
    $events.Add(@{stage = $Stage; seconds = $seconds})
    Save-Receipt
    Write-Host "$seconds s - $Stage"
}

function Get-PortableEditor {
    Get-Process -Name VSCodium -ErrorAction SilentlyContinue | Where-Object {
        $_.Path -eq $editor -and $_.SessionId -eq $sessionId -and $_.MainWindowHandle -ne 0
    }
}

# Match fixed accessible labels only. Never record window titles, URLs, output
# channels, page contents, account names, or browser screenshots.
$labels = [ordered]@{
    'Checking your saved GitHub connection…' = 'checking-saved-connection'
    'Opening browser sign-in…' = 'opening-browser'
    'Finish signing in in your browser.' = 'waiting-for-browser'
    'Verifying your GitHub account…' = 'verifying-account'
    'Connecting GitHub access…' = 'connecting-github'
    'Checking GitHub access…' = 'checking-repository-access'
    'Install Zero for GitHub' = 'installation-required'
    'GitHub could not be reached. Check again when your connection is available.' = 'verification-unavailable'
    'GitHub access could not be checked. Try again, or open a local project.' = 'verification-unavailable'
    'Zero sign-in did not complete. Check the connection and try again.' = 'sign-in-did-not-complete'
    'Zero sign-in cancelled or unavailable. Try again.' = 'sign-in-did-not-complete'
    'Zero saved your account for local work. Sign in to Zero again to connect GitHub.' = 'local-account-only'
    'Signed-in GitHub profile' = 'signed-in-profile'
    'Connect to GitHub' = 'connect-action'
    'Sign in to Zero' = 'sign-in-action'
    'Start building' = 'first-time-setup'
}
$conditions = [System.Windows.Automation.Condition[]]@(
    foreach ($label in $labels.Keys) {
        [System.Windows.Automation.PropertyCondition]::new($uia::NameProperty, $label)
    }
)
$condition = [System.Windows.Automation.OrCondition]::new($conditions)

function Get-VisibleStages {
    $stages = [Collections.Generic.HashSet[string]]::new()
    foreach ($process in @(Get-PortableEditor)) {
        try {
            $window = $uia::FromHandle($process.MainWindowHandle)
            foreach ($control in $window.FindAll($tree::Descendants, $condition)) {
                if (-not $control.Current.IsOffscreen) {
                    $state = $labels[$control.Current.Name]
                    if ($state) { $null = $stages.Add($state) }
                }
            }
        } catch [System.Windows.Automation.ElementNotAvailableException] {
            # Renderer or window replaced between polling and accessibility read.
        }
    }
    return ,$stages
}

function Wait-ForSignIn([int]$LimitSeconds) {
    $start = $elapsed.Elapsed.TotalSeconds
    $signedInSince = $null
    while (($elapsed.Elapsed.TotalSeconds - $start) -lt $LimitSeconds) {
        $states = Get-VisibleStages
        foreach ($stage in $labels.Values) {
            if ($states.Contains($stage) -and $stage -ne 'signed-in-profile') { Add-Stage $stage; break }
        }
        if ($states.Contains('signed-in-profile')) {
            if ($null -eq $signedInSince) {
                $signedInSince = $elapsed.Elapsed.TotalSeconds
                Add-Stage 'desktop-profile-visible'
            }
            if ($states.Contains('installation-required')) { return 'installation-required' }
            if ($states.Contains('verification-unavailable')) { return 'verification-unavailable' }
            if (-not $states.Contains('checking-repository-access') -and
                $elapsed.Elapsed.TotalSeconds - $signedInSince -ge 8) { return 'no-setup-prompt-visible' }
        } else {
            $signedInSince = $null
        }
        Start-Sleep -Milliseconds 750
    }
    if ($null -ne $signedInSince) { return 'access-check-timed-out' }
    return 'timed-out'
}

function Assert-PortableInstalled {
    $installed = Join-Path $data 'editor\extensions\zero.zero-0.5.104\package.json'
    if (-not (Test-Path -LiteralPath $marker) -or -not (Test-Path -LiteralPath $installed -PathType Leaf) -or
        (Get-Content -LiteralPath $installed -Raw | ConvertFrom-Json).version -ne '0.5.104') {
        throw 'The expected Portable launcher and packaged editor extension were not verified.'
    }
}

try {
    Save-Receipt
    Add-Stage 'starting-cold-launch'
    Start-Process -FilePath $launcher
    if ($Phase -eq 'Unattended') {
        $report.coldSignIn = 'awaiting-user'
        $report.savedSession = 'not-attempted'
        $deadline = $elapsed.Elapsed.TotalSeconds + 125
        while ($elapsed.Elapsed.TotalSeconds -lt $deadline) {
            $visible = Get-VisibleStages
            if ($visible.Contains('first-time-setup') -or $visible.Contains('sign-in-action')) {
                Assert-PortableInstalled
                Add-Stage 'first-use-controls-visible'
                return
            }
            Start-Sleep -Milliseconds 750
        }
        throw 'The unattended runner could not observe first-use controls through Windows UI Automation.'
    }
    $report.githubAccess = Wait-ForSignIn 1020
    if ($report.githubAccess -eq 'timed-out') {
        $report.coldSignIn = 'timed-out'
        throw 'The published editor did not show a verified GitHub profile before the deadline.'
    }
    Assert-PortableInstalled
    $report.coldSignIn = 'verified'
    Add-Stage 'desktop-account-verified'

    $markerTime = (Get-Item -LiteralPath $marker).LastWriteTimeUtc
    $openWindows = @(Get-PortableEditor)
    foreach ($process in $openWindows) { $null = $process.CloseMainWindow() }
    foreach ($process in $openWindows) {
        if (-not $process.WaitForExit(12000)) { throw 'The signed-in Portable editor did not close cleanly.' }
    }
    Add-Stage 'starting-warm-launch'
    Start-Process -FilePath $launcher
    $report.savedSession = Wait-ForSignIn 150
    if ($report.savedSession -eq 'timed-out' -or (Get-Item -LiteralPath $marker).LastWriteTimeUtc -le $markerTime) {
        throw 'Warm launcher did not establish a restored signed-in profile.'
    }
    Add-Stage 'saved-session-verified'
    if ($report.githubAccess -eq 'access-check-timed-out' -or $report.savedSession -eq 'access-check-timed-out') {
        throw 'The GitHub access check remained pending after the editor displayed a verified GitHub profile.'
    }
} finally {
    Save-Receipt
}
