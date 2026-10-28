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
Write-Output 'Remote gateway and tunnel stopped. The local office server is unchanged.'
