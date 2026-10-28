$ErrorActionPreference = 'Stop'
$task = Get-ScheduledTask -TaskName 'DevSpaceOfficeRemote' -ErrorAction Stop
if ($task.State -eq 'Running') { Write-Output 'Remote gateway and tunnel task is already running.'; exit 0 }
Start-ScheduledTask -TaskName 'DevSpaceOfficeRemote' -ErrorAction Stop
Write-Output 'Remote task started. Check ngrok.log and gateway.log for connection status.'
