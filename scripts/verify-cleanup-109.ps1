param([string]$Active)
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $Active -ne 'C:\ZeroQA\extracted\Zero Portable\.zero-updates\versions\0.5.109') { throw 'Unexpected isolated test root' }
$versions = [IO.Path]::GetDirectoryName($Active)
foreach ($v in @('0.5.107','0.5.108')) {
    $target = Join-Path $versions $v
    Expand-Archive -LiteralPath "prior-$v/Zero-$v-app.zip" -DestinationPath $target
    Copy-Item "prior-$v/stable.json" (Join-Path $target '.update-envelope.json')
    [IO.File]::WriteAllText((Join-Path $target '.launch-healthy'), '')
    & robocopy (Join-Path $Active 'tools') (Join-Path $target 'tools') /E /NFL /NDL /NP /R:0 /W:0 /XJ
    if ($LASTEXITCODE -ge 8) { throw 'Tools copy failed' }
}
$null = [Reflection.Assembly]::LoadFrom((Join-Path $Active 'Newtonsoft.Json.dll'))
$t = [Reflection.Assembly]::LoadFrom((Join-Path $Active 'Zero.exe')).GetType('ZeroSetup.PortableUpdates',$true)
$f = [Reflection.BindingFlags]'Static, NonPublic'
$key = $t.GetMethod('PublicKey',$f).Invoke($null,$null)
$prune = $t.GetMethod('Prune',$f)
$prune.Invoke($null, [object[]]@($versions.ToString(), [Version]::Parse('0.5.109'), $key.ToString(), [Threading.CancellationToken]::None))
if (Test-Path (Join-Path $versions '0.5.107')) { throw 'Obsolete signed version was retained' }
foreach ($v in @('0.5.108','0.5.109')) {
    $folder = [IO.Path]::Combine($versions,$v)
    $t.GetMethod('VerifySnapshot',$f).Invoke($null, [object[]]@($folder.ToString(),$key.ToString(),[Threading.CancellationToken]::None))
    if (!(Test-Path (Join-Path $folder '.launch-healthy'))) { throw 'Missing health marker' }
}
# Simulate termination after the broker owner starts a real launch attempt.
$null = $t.GetMethod('BeginLaunch',$f,$null,[type[]]@([string]),$null).Invoke($null,[string[]]@($Active))
if (!(Test-Path (Join-Path $Active '.launch-pending')) -or (Test-Path (Join-Path $Active '.launch-healthy'))) { throw 'Trial state incorrect' }
exit 0
