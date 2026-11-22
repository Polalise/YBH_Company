$ErrorActionPreference = 'Stop'
$runtimeDir = $PSScriptRoot
$children = @()
$records = @()
try {
    $settings = Get-Content -LiteralPath (Join-Path $runtimeDir 'runtime-settings.json') -Raw | ConvertFrom-Json
    $gateway = Start-Process -FilePath $settings.nodeExe -ArgumentList ('"' + (Join-Path $runtimeDir 'scripts/remote-gateway.mjs') + '"') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $runtimeDir 'gateway.log') -RedirectStandardError (Join-Path $runtimeDir 'gateway-error.log')
    $children += $gateway
    $records += @{pid=$gateway.Id;path=$gateway.Path;startedAtTicks=$gateway.StartTime.ToUniversalTime().Ticks}
    $ngrokExe = $settings.ngrokExe
    # Store execution aliases can return a short-lived launcher PID. Start the
    # installed package binary itself so lifecycle tracking owns the real agent.
    $storePackage = Get-AppxPackage -Name 'ngrok.ngrok' -ErrorAction SilentlyContinue
    if ($storePackage) { $ngrokExe = Join-Path $storePackage.InstallLocation 'ngrok.exe' }
    $arguments = @('http','http://127.0.0.1:4311','--config',('"' + (Join-Path $runtimeDir 'ngrok.json') + '"'),'--traffic-policy-file',('"' + (Join-Path $runtimeDir 'traffic-policy.json') + '"'),'--inspect=false','--log',('"' + (Join-Path $runtimeDir 'ngrok.log') + '"'),'--log-format','json')
    $tunnel = Start-Process -FilePath $ngrokExe -ArgumentList $arguments -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $runtimeDir 'ngrok-console.log') -RedirectStandardError (Join-Path $runtimeDir 'ngrok-error.log')
    while ($true) {
        Start-Sleep -Seconds 3
        foreach ($child in $children) { if ($child.HasExited) { throw ('Remote process exited: ' + $child.Id + '; code ' + $child.ExitCode) } }
        # Store activation may hand off to another PID even when starting the
        # package executable directly. Track the agent by our exact config path.
        $agents = @(Get-CimInstance Win32_Process -Filter "Name='ngrok.exe'" | Where-Object { $_.ExecutablePath -eq $ngrokExe -and $_.CommandLine.Contains((Join-Path $runtimeDir 'ngrok.json')) -and $_.CommandLine.Contains((Join-Path $runtimeDir 'traffic-policy.json')) })
        if (-not $agents.Count) { throw 'The protected ngrok agent exited; check ngrok-error.log.' }
        $records = @(@{pid=$gateway.Id;path=$gateway.Path;startedAtTicks=$gateway.StartTime.ToUniversalTime().Ticks})
        foreach ($agent in $agents) { $actual=Get-Process -Id $agent.ProcessId -ErrorAction Stop; $records += @{pid=$actual.Id;path=$actual.Path;startedAtTicks=$actual.StartTime.ToUniversalTime().Ticks} }
        @{processes=$records} | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $runtimeDir 'runtime.json') -Encoding UTF8
    }
} catch {
    $_.Exception.Message | Set-Content -LiteralPath (Join-Path $runtimeDir 'runtime-error.log') -Encoding UTF8
    exit 1
} finally {
    foreach ($record in $records) {
        $child = Get-Process -Id $record.pid -ErrorAction SilentlyContinue
        if ($child -and $child.Path -eq $record.path -and $child.StartTime.ToUniversalTime().Ticks -eq [long]$record.startedAtTicks) { Stop-Process -Id $child.Id -ErrorAction SilentlyContinue }
    }
}
