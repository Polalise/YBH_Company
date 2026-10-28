$ErrorActionPreference = 'Stop'
Stop-ScheduledTask -TaskName 'DevSpaceOfficeRemote' -ErrorAction Stop
$recordPath = Join-Path $PSScriptRoot 'runtime.json'
if (Test-Path -LiteralPath $recordPath) {
    $runtime = Get-Content -LiteralPath $recordPath -Raw | ConvertFrom-Json
    foreach ($record in $runtime.processes) {
        $child = Get-Process -Id $record.pid -ErrorAction SilentlyContinue
        if ($child -and $child.Path -eq $record.path -and $child.StartTime.ToUniversalTime().Ticks -eq [long]$record.startedAtTicks) { Stop-Process -Id $child.Id -ErrorAction Stop }
    }
}
# Also handle a Store activation handoff occurring before the next receipt.
Get-CimInstance Win32_Process -Filter "Name='ngrok.exe'" | Where-Object { $_.ExecutablePath -like '*\WindowsApps\ngrok.ngrok_*\ngrok.exe' -and $_.CommandLine.Contains((Join-Path $PSScriptRoot 'ngrok.json')) -and $_.CommandLine.Contains((Join-Path $PSScriptRoot 'traffic-policy.json')) } | ForEach-Object {
    $agent = Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue
    if ($agent -and $agent.Path -eq $_.ExecutablePath -and [Math]::Abs(($agent.StartTime.ToUniversalTime() - $_.CreationDate.ToUniversalTime()).TotalMilliseconds) -lt 10) { Stop-Process -Id $agent.Id -ErrorAction SilentlyContinue }
}
Write-Output 'Remote gateway and tunnel stopped. The local office server is unchanged.'
