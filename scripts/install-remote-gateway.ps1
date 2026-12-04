param([string]$InstallDir = (Join-Path $env:USERPROFILE '.devspace-office-remote'))
$ErrorActionPreference = 'Stop'
$InstallDir = [IO.Path]::GetFullPath($InstallDir)
foreach ($name in @('ngrok.json','traffic-policy.json')) {
    if (-not (Test-Path -LiteralPath (Join-Path $InstallDir $name))) { throw ('Configure protected ngrok first; missing ' + $name) }
}
$userSid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
& icacls.exe (Join-Path $InstallDir 'ngrok.json') /inheritance:r /grant:r "*${userSid}:(F)" '*S-1-5-18:(F)' '*S-1-5-32-544:(F)' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Could not restrict access to the ngrok token file.' }
$policyPath = Join-Path $InstallDir 'traffic-policy.json'
$policy = Get-Content -LiteralPath $policyPath -Raw | ConvertFrom-Json
$owner = @($policy.on_http_request | Where-Object { $_.name -eq 'owner-only' })
$login = @($policy.on_http_request | Where-Object { $_.name -eq 'google-login' })
$readonly = @($policy.on_http_request | Where-Object { $_.name -eq 'read-only' })
if ($owner.Count -ne 1 -or $login.Count -ne 1 -or $readonly.Count -ne 1 -or $owner[0].actions[0].type -ne 'deny' -or $owner[0].expressions[0] -notmatch "^actions.ngrok.oauth.identity.email != '[^']+@[^']+'$" -or $login[0].actions[0].type -ne 'oauth' -or $login[0].actions[0].config.provider -ne 'google' -or $readonly[0].expressions[0] -ne "!(req.method in ['GET', 'HEAD'])" -or $readonly[0].actions[0].type -ne 'deny') { throw 'Expected Google owner-only, read-only policy; refusing to install.' }
$existingTask = Get-ScheduledTask -TaskName 'DevSpaceOfficeRemote' -ErrorAction SilentlyContinue
if ($existingTask -and $existingTask.State -eq 'Running') { throw 'Stop the remote task before upgrading it.' }
# Keep the module closure inside InstallDir; ../shared must never resolve into
# the user's parent directory. This list is exercised by the package test.
$gatewayFiles = @(
    'scripts/remote-gateway.mjs',
    'shared/observation-boundary.mjs',
    'shared/session-context.mjs',
    'shared/declared-surface.mjs',
    'shared/input-adapters.mjs',
    'shared/observer-health.mjs',
    'shared/static-request-boundary.mjs',
    'shared/memory-read.ts',
    'shared/memory-record.ts',
    'shared/memory-policy.ts'
)
$sourceRoot = Split-Path -Parent $PSScriptRoot
foreach ($relative in $gatewayFiles) {
    $target = Join-Path $InstallDir $relative
    # Refuse existing directory/file aliases before copying trusted modules.
    $cursor = $target
    while ($cursor) {
        $item = Get-Item -LiteralPath $cursor -Force -ErrorAction SilentlyContinue
        if ($item -and ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Gateway package path must not contain aliases.' }
        $parent = Split-Path -Parent $cursor
        if ($parent -eq $cursor) { break }
        $cursor = $parent
    }
    New-Item -ItemType Directory -Path (Split-Path -Parent $target) -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $sourceRoot $relative) -Destination $target -Force
}
foreach ($pair in @(@('remote-run.ps1','run.ps1'),@('remote-start.ps1','start.ps1'),@('remote-stop.ps1','stop.ps1'))) { Copy-Item -LiteralPath (Join-Path $PSScriptRoot $pair[0]) -Destination (Join-Path $InstallDir $pair[1]) -Force }
$policy.on_http_request | Where-Object { $_.name -eq 'local-upstream' } | ForEach-Object { $_.actions | Where-Object { $_.type -eq 'add-headers' } | ForEach-Object { $_.config.headers.host = '127.0.0.1:4311' } }
[IO.File]::WriteAllText($policyPath,($policy | ConvertTo-Json -Depth 12),[Text.UTF8Encoding]::new($false))
@{nodeExe=(Get-Command node -ErrorAction Stop).Source;ngrokExe=(Get-Command ngrok -ErrorAction Stop).Source} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $InstallDir 'runtime-settings.json') -Encoding UTF8
$taskUser = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument ('-NoProfile -WindowStyle Hidden -File "' + (Join-Path $InstallDir 'run.ps1') + '"')
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $taskUser
$principal = New-ScheduledTaskPrincipal -UserId $taskUser -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName 'DevSpaceOfficeRemote' -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Description 'Google-protected read-only office gateway and ngrok; independent of source updates.' -Force | Out-Null
Write-Output ('Installed remote gateway at ' + $InstallDir + '. Run start.cmd to connect.')
