# DevSpace Office 운영 서버 시작/종료 스크립트 (Windows 전용, Windows PowerShell 5.1 문법)
#
# 사용법
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\office-server.ps1 <start|stop|restart|status> [-NoBuild]
#   더블클릭: scripts\server-start.cmd, scripts\server-stop.cmd
#
# 설계 요약
#   - 저장소 루트는 이 스크립트의 상위 폴더입니다. 자기 저장소(또는 자기 워크트리)의 서버만 다룹니다.
#   - 서버 프로세스: CommandLine에 "<루트>\node_modules\"와 server/index.ts가 함께 있는 node.exe.
#     루트 바로 뒤에 \node_modules\ 가 오는 경우만 인정하므로 ...\YBH_Company-foo\node_modules 는
#     ...\YBH_Company 의 서버가 아닙니다.
#   - 포트 소유 프로세스는 포트에 직접 연결한 뒤 netstat에서 그 연결의 서버쪽 PID를 찾아 확인합니다.
#     Get-NetTCPConnection과 netstat의 LISTENING 행이 서비스 중인 서버를 보여 주지 않는 PC가 있어서입니다.
#   - 실행 중 판정: 포트가 HTTP 200으로 응답하고, 소유 프로세스가 이 저장소의 서버 트리에 속함
#     (소유 PID를 못 읽어도 이 포트용 런처 기록이 살아 있으면 그 기록으로 확인).
#   - 런처 기록: start가 직접 띄운 런처의 PID와 생성 시각을 output\office-server.launcher.json에 남깁니다.
#     stop은 PID·생성 시각·포트·루트가 모두 일치하고 그 프로세스의 명령줄이 이 스크립트가 만드는 런처 모양
#     (wmi-launcher, window-powershell)인 경우에만 "우리가 띄운 런처"로 보고, 그 트리(/T)를 종료합니다.
#     모양이 다르면 오래됐거나 위조된 기록이므로 경고하고 기록만 지웁니다(아무것도 종료하지 않음).
#     아직 listen하지 않는 서버도 이 기록으로 종료할 수 있습니다. start가 실패하면 이번 호출이 메모리에 들고 있는
#     런처(PID와 생성 시각 일치)만 정리하고, 기록은 이번 런처를 가리킬 때만 지웁니다.
#   - 판정 함수(프로세스·포트·런처 기록·상태 계산)는 office-server-lib.ps1에 있고 이 파일은 명령 처리와 흐름만 가집니다.
#   - 기록이 없는 서버(예: 이전 방식으로 띄운 서버)는 서버 트리(tsx CLI 이하)만 /T로 종료합니다.
#     남은 상위 런처는 이 저장소가 만드는 모양과 명령줄이 정확히 일치하는 것만(Get-LauncherKind) PID 하나씩만 종료합니다.
#     명령줄에 yarn이라는 단어가 있다는 이유만으로 어떤 프로세스도 종료하지 않습니다.
#   - 서버는 job 밖에서 띄워야 에이전트 세션 종료에 함께 죽지 않습니다. 이 프로세스가 job 안이면
#     Win32_Process.Create(WMI)로 분리 실행하고(창 없음), 아니면 최소화된 PowerShell 창에서 실행합니다.
#     WMI로 만든 프로세스는 호출자의 환경 변수를 물려받지 않으므로 OFFICE_PORT와 OFFICE_STATE_FILE만
#     명령줄에 명시해 전달합니다(이 방식에서는 루트·로그·OFFICE_STATE_FILE 경로의 % ! " 를 거부). 창 방식은
#     현재 환경 변수를 그대로 물려받습니다.
#   - stop은 taskkill /F 로 강제 종료합니다. SQLite WAL 덕분에 이미 커밋된 데이터는 보존되며,
#     마지막 몇 초의 커밋되지 않은 변경만 잃을 수 있습니다.
#   - 종료 코드: 0 성공(이미 실행 중/대상 없음 포함, status는 항상 0), 1 오류, 2 사용법 오류,
#     3 stop이 외부 프로그램 또는 PID 미확인 때문에 종료를 거부함(아무것도 종료하지 않음).

param(
    [Parameter(Position = 0)]
    [string]$Action = '',
    [switch]$NoBuild
)

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }

$DefaultPort = 4310
$StartTimeoutSec = 60
$StopTimeoutSec = 15
$LauncherLeftoverWaitSec = 5

# 판정 함수(프로세스·포트·런처 기록·상태 계산)는 라이브러리에 있습니다.
. (Join-Path $PSScriptRoot 'office-server-lib.ps1')

# ---------------------------------------------------------------------------
# 공통 도우미
# ---------------------------------------------------------------------------

function Get-RepoRoot {
    $resolved = Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')
    return $resolved.ProviderPath.TrimEnd('\')
}

function Get-OfficePort {
    $raw = $env:OFFICE_PORT
    if ([string]::IsNullOrWhiteSpace($raw)) { return $DefaultPort }
    $number = 0
    if (-not [int]::TryParse($raw.Trim(), [ref]$number) -or $number -lt 1024 -or $number -gt 65535) {
        throw ('OFFICE_PORT 값이 올바르지 않습니다: {0} (1024-65535 정수여야 합니다)' -f $raw)
    }
    return $number
}

function Read-LogLines([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path)) { return @() }
    try {
        $stream = New-Object System.IO.FileStream($Path, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
        try {
            $reader = New-Object System.IO.StreamReader($stream, (New-Object System.Text.UTF8Encoding($false)))
            $text = $reader.ReadToEnd()
        } finally {
            $stream.Dispose()
        }
        return @($text -split "\r?\n" | Where-Object { $_ -ne '' })
    } catch {
        return @()
    }
}

# 프로세스 트리째 강제 종료. 서버 트리(tsx CLI 이하)와, 런처 기록으로 확인한 런처 트리에만 씁니다.
function Stop-ProcessTree([int]$ProcessId) {
    & cmd.exe /d /c ('taskkill /T /F /PID {0} >nul 2>&1' -f $ProcessId)
    return $LASTEXITCODE
}

# 프로세스 하나만 강제 종료(자식은 건드리지 않음). 이름 기반으로 찾은 상위 런처 정리에 씁니다.
function Stop-ProcessOnly([int]$ProcessId) {
    & cmd.exe /d /c ('taskkill /F /PID {0} >nul 2>&1' -f $ProcessId)
    return $LASTEXITCODE
}

function Resolve-Yarn {
    $found = Get-Command -Name 'yarn.cmd', 'yarn.exe' -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $found) { throw 'yarn을 찾을 수 없습니다. Yarn 1을 설치하고 PATH를 확인해 주세요.' }
    return $found.Source
}

# cmd /c 명령줄에 그대로 들어가는 값에서 확장될 수 있는 문자를 거부합니다.
function Assert-CmdSafe([string]$Label, [string]$Value) {
    if ($Value -match '[%!"]') {
        throw ('{0}에 % ! " 문자가 있어 안전하게 전달할 수 없습니다: {1}' -f $Label, $Value)
    }
}

# 빌드·stop보다 먼저 실행하는 입력 검증. 문제가 있으면 오류 문구를, 없으면 $null을 돌려줍니다.
function Test-StartInputs([string]$Root, [bool]$InJob) {
    $logPath = Get-LogPath $Root
    $values = @(@('저장소 경로', $Root), @('로그 경로', $logPath))
    if ($InJob) {
        $values += , @('OFFICE_STATE_FILE', [string]$env:OFFICE_STATE_FILE)
        $pattern = '[%!"]'
        $chars = '% ! "'
    } else {
        $pattern = '"'
        $chars = '"'
    }
    foreach ($item in $values) {
        if ($item[1] -match $pattern) {
            return ('{0}에 {1} 문자가 있어 서버를 안전하게 시작할 수 없습니다: {2}' -f $item[0], $chars, $item[1])
        }
    }
    return $null
}

# ---------------------------------------------------------------------------
# start
# ---------------------------------------------------------------------------

function Invoke-Prepare([string]$Root, [string]$Yarn, [bool]$SkipBuild) {
    Push-Location -LiteralPath $Root
    try {
        if (-not (Test-Path -LiteralPath (Join-Path $Root 'node_modules'))) {
            Write-Host '[준비] node_modules가 없어 yarn install --frozen-lockfile을 실행합니다.'
            & $Yarn install --frozen-lockfile | Out-Host
            if ($LASTEXITCODE -ne 0) {
                Write-Host ('[오류] yarn install이 실패했습니다(종료 코드 {0}). 서버를 시작하지 않습니다.' -f $LASTEXITCODE)
                return $false
            }
        }
        if (-not $SkipBuild) {
            Write-Host '[준비] yarn build를 실행합니다. (생략: -NoBuild)'
            & $Yarn build | Out-Host
            if ($LASTEXITCODE -ne 0) {
                Write-Host ('[오류] yarn build가 실패했습니다(종료 코드 {0}). 서버를 시작하지 않습니다.' -f $LASTEXITCODE)
                return $false
            }
        }
    } finally {
        Pop-Location
    }
    return $true
}

# job 안: Win32_Process.Create(WMI)로 job 밖에서 창 없이 분리 실행합니다.
function Start-WmiLauncher([string]$Root, [int]$Port, [string]$LogPath) {
    $stateFile = $env:OFFICE_STATE_FILE
    Assert-CmdSafe 'Root' $Root
    Assert-CmdSafe 'LogPath' $LogPath
    $parts = @(
        ('cd /d "{0}"' -f $Root),
        ('set "OFFICE_PORT={0}"' -f $Port)
    )
    if (-not [string]::IsNullOrEmpty($stateFile)) {
        Assert-CmdSafe 'OFFICE_STATE_FILE' $stateFile
        $parts += ('set "OFFICE_STATE_FILE={0}"' -f $stateFile)
    }
    $parts += ('yarn start > "{0}" 2>&1' -f $LogPath)
    $commandLine = 'cmd.exe /d /s /c "' + ($parts -join ' && ') + '"'

    $created = $null
    try {
        $startup = New-CimInstance -ClassName Win32_ProcessStartup -Property @{ ShowWindow = [uint16]0 } -ClientOnly
        $created = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{
            CommandLine = $commandLine; CurrentDirectory = $Root; ProcessStartupInformation = $startup
        }
    } catch {
        $created = $null
    }
    if (-not $created) {
        $created = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{
            CommandLine = $commandLine; CurrentDirectory = $Root
        }
    }
    if ([int]$created.ReturnValue -ne 0) {
        throw ('Win32_Process.Create가 실패했습니다(ReturnValue {0}).' -f $created.ReturnValue)
    }
    return [pscustomobject]@{
        LauncherPid = [int]$created.ProcessId
        MethodKey = 'wmi'
        Method = 'job 밖 분리 실행(Win32_Process.Create, 창 없음)'
    }
}

# job 밖: 최소화된 PowerShell 창에서 실행합니다(현재 환경 변수를 그대로 물려받음).
function Start-WindowLauncher([string]$Root, [int]$Port, [string]$LogPath) {
    $title = 'DevSpace Office ({0})' -f $Port
    $statements = @(
        ('$Host.UI.RawUI.WindowTitle = ''{0}''' -f (Escape-SingleQuoted $title)),
        'try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }',
        ('Set-Location -LiteralPath ''{0}''' -f (Escape-SingleQuoted $Root)),
        ('$w = New-Object IO.StreamWriter(''{0}'', $false, (New-Object Text.UTF8Encoding $false))' -f (Escape-SingleQuoted $LogPath)),
        '$w.AutoFlush = $true',
        'try { cmd.exe /d /c ''yarn start 2>&1'' | ForEach-Object { $_; $w.WriteLine($_) } } finally { $w.Dispose() }'
    )
    $argumentList = '-NoProfile -ExecutionPolicy Bypass -Command "{0}"' -f ($statements -join '; ')
    $process = Start-Process -FilePath 'powershell.exe' -ArgumentList $argumentList -WorkingDirectory $Root -WindowStyle Minimized -PassThru
    return [pscustomobject]@{
        LauncherPid = [int]$process.Id
        MethodKey = 'window'
        Method = ('최소화된 별도 창 "{0}"' -f $title)
    }
}

# 서버 프로세스를 띄우고 런처 PID와 방식 설명을 돌려줍니다.
function Start-ServerProcess([string]$Root, [int]$Port, [string]$LogPath, [bool]$InJob) {
    if ($InJob) { return (Start-WmiLauncher $Root $Port $LogPath) }
    return (Start-WindowLauncher $Root $Port $LogPath)
}

function Show-RunningInfo($State, [string]$LogPath) {
    $serverPid = Get-ServerPid $State
    $pidText = if ($serverPid) { [string]$serverPid } else { '확인 불가' }
    if ($State.Ours -and $State.Ours.Top -ne $serverPid) {
        $pidText = '{0} (tsx 런처 PID {1})' -f $pidText, $State.Ours.Top
    } elseif (-not $serverPid -and $State.Launcher) {
        $pidText = '확인 불가 (런처 PID {0})' -f $State.Launcher.ProcessId
    }
    Write-Host ('  URL   : {0}' -f $State.Url)
    Write-Host ('  PID   : {0}' -f $pidText)
    Write-Host ('  로그  : {0}' -f $LogPath)
}

# 이번 start 호출이 띄운 런처만 정리합니다(타임아웃·조기 종료). 메모리에 든 PID와 생성 시각이 모두 일치하는 프로세스만
# 트리째(/T) 종료하고, 런처 기록은 이번 런처를 가리킬 때만 지웁니다(동시에 시작한 다른 호출의 런처는 건드리지 않음).
# 정리한 런처 정보를, 정리할 것이 없으면 $null을 돌려줍니다.
function Stop-StartedLauncher([string]$Root, $Launch) {
    $cleaned = $null
    if ($Launch.LauncherTicks) {
        $current = Get-CimInstance -ClassName Win32_Process -Filter ('ProcessId={0}' -f $Launch.LauncherPid)
        if ($current -and $current.CreationDate -and ([datetime]$current.CreationDate).ToUniversalTime().Ticks -eq [long]$Launch.LauncherTicks) {
            [void](Stop-ProcessTree $Launch.LauncherPid)
            $cleaned = [pscustomobject]@{ ProcessId = [int]$Launch.LauncherPid }
        }
    }
    $record = Read-LauncherRecord $Root
    if ($record -and $Launch.LauncherTicks -and [int]$record.pid -eq [int]$Launch.LauncherPid -and [long]$record.creationTicks -eq [long]$Launch.LauncherTicks) {
        Remove-LauncherRecord $Root
    }
    return $cleaned
}

# start를 진행하면 안 되는 상태면 종료 코드를, 진행해도 되면 $null을 돌려줍니다(메시지 출력 포함).
function Get-StartBlock($State, [int]$Port, [string]$LogPath) {
    if ($State.Running) {
        Write-Host '이미 실행 중입니다.'
        Show-RunningInfo $State $LogPath
        return 0
    }
    if ($State.Foreign) {
        Write-Host ('[오류] 포트 {0}을 이 저장소 서버로 확인되지 않는 프로그램이 사용 중입니다 ({1}).' -f $Port, (Format-OwnerText $State))
        Write-Host '       OFFICE_PORT를 바꾸거나 해당 프로그램을 종료한 뒤 다시 시도해 주세요.'
        return 1
    }
    if ($State.Unverified) {
        Write-Host ('[오류] 포트 {0}이 사용 중이지만 소유 프로세스를 확인하지 못해(미확인) 이 저장소 서버인지 판정할 수 없습니다. 시작하지 않습니다.' -f $Port)
        Write-Host ('       확인: netstat -ano -p TCP | findstr :{0}' -f $Port)
        return 1
    }
    if ($State.Launcher -and -not $State.Ours) {
        Write-Host ('[오류] 이 포트용으로 시작한 서버(런처 PID {0})가 아직 응답하지 않습니다. stop으로 정리한 뒤 다시 시작해 주세요.' -f $State.Launcher.ProcessId)
        return 1
    }
    if ($State.Ours -and -not $State.Http) {
        Write-Host ('[오류] 이 저장소 서버(PID {0})가 포트 {1}을 점유하지만 HTTP 응답이 없습니다. stop 후 다시 시작해 주세요.' -f (Get-ServerPid $State), $Port)
        return 1
    }
    return $null
}

# 로그 폴더를 만들고 직전 로그를 office-server.prev.log로 옮깁니다.
function Initialize-LogFiles([string]$Root) {
    $logDir = Join-Path $Root 'output'
    $logPath = Get-LogPath $Root
    $prevLogPath = Join-Path $logDir 'office-server.prev.log'
    if (-not (Test-Path -LiteralPath $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
    if (Test-Path -LiteralPath $logPath) {
        try { Move-Item -LiteralPath $logPath -Destination $prevLogPath -Force }
        catch { Write-Host ('[경고] 이전 로그를 office-server.prev.log로 옮기지 못했습니다: {0}' -f $_.Exception.Message) }
    }
}

# 서버를 띄우고 런처 기록을 남긴 뒤 시작 안내를 출력합니다.
function Launch-Server([string]$Root, [int]$Port, [bool]$InJob) {
    $launch = Start-ServerProcess $Root $Port (Get-LogPath $Root) $InJob
    $launcherProcess = Get-CimInstance -ClassName Win32_Process -Filter ('ProcessId={0}' -f $launch.LauncherPid)
    $launch | Add-Member -NotePropertyName LauncherTicks -NotePropertyValue $null
    $launch.LauncherTicks = Get-LauncherTicks $launcherProcess $Root
    if ($launch.LauncherTicks) {
        Write-LauncherRecord $Root $Port $launcherProcess $launch.MethodKey
    } else {
        Remove-LauncherRecord $Root
    }
    $jobText = if ($InJob) { '예' } else { '아니오' }
    Write-Host ('서버를 시작합니다 (포트 {0}, 현재 프로세스 job 소속: {1}, 방식: {2}). 최대 {3}초 대기합니다...' -f $Port, $jobText, $launch.Method, $StartTimeoutSec)
    return $launch
}

# 응답을 기다립니다. 'ready' | 'launcher-gone' | 'timeout'
function Wait-ServerReady($Launch, [int]$Port) {
    $deadline = (Get-Date).AddSeconds($StartTimeoutSec)
    while ((Get-Date) -lt $deadline) {
        if (Test-OfficeHttp $Port) { return 'ready' }
        if (-not (Test-ProcessAlive $Launch.LauncherPid)) {
            # 런처가 끝났으면 마지막으로 한 번 더 확인하고 빠르게 실패 처리합니다.
            Start-Sleep -Milliseconds 500
            if (Test-OfficeHttp $Port) { return 'ready' }
            return 'launcher-gone'
        }
        Start-Sleep -Seconds 1
    }
    return 'timeout'
}

# 응답이 온 뒤 이 저장소 서버로 확인되면 성공 안내를 출력합니다. 종료 코드를 돌려줍니다.
function Complete-Start([string]$Root, [int]$Port, $Launch) {
    $logPath = Get-LogPath $Root
    $after = Get-OfficeState $Root $Port
    if (-not $after.Running) {
        [void](Stop-StartedLauncher $Root $Launch)
        Write-Host ('[오류] 포트 {0}이 응답하지만 이 저장소의 서버 프로세스로 확인되지 않아, 이 시작으로 띄운 프로세스를 정리했습니다.' -f $Port)
        return 1
    }
    Write-Host '서버가 시작되었습니다.'
    Show-RunningInfo $after $logPath
    Write-Host ('  실행 방식: {0}' -f $Launch.Method)
    $officeLines = @(Read-LogLines $logPath | Where-Object { $_ -match '^\[office\]' })
    if ($officeLines.Count -gt 0) {
        Write-Host '  [office] 로그:'
        foreach ($line in $officeLines) { Write-Host ('    {0}' -f $line) }
    }
    return 0
}

# 실패: 이 시작으로 띄운 런처 트리를 정리하고 사유와 로그 끝 20줄을 보여 줍니다.
function Fail-Start([string]$Root, [int]$Port, $Launch, [string]$Result) {
    $logPath = Get-LogPath $Root
    $cleaned = Stop-StartedLauncher $Root $Launch
    if ($Result -eq 'launcher-gone') {
        Write-Host '[오류] 서버 프로세스가 응답하기 전에 종료되었습니다.'
    } elseif ($cleaned) {
        Write-Host ('[오류] {0}초 안에 http://127.0.0.1:{1}/api/snapshot 응답이 없어, 이 시작으로 띄운 프로세스(런처 PID {2})를 정리했습니다.' -f $StartTimeoutSec, $Port, $cleaned.ProcessId)
    } else {
        Write-Host ('[오류] {0}초 안에 http://127.0.0.1:{1}/api/snapshot 응답이 없습니다.' -f $StartTimeoutSec, $Port)
    }
    $tail = @(Read-LogLines $logPath)
    if ($tail.Count -gt 20) { $tail = $tail[($tail.Count - 20)..($tail.Count - 1)] }
    if ($tail.Count -gt 0) {
        Write-Host ('--- 로그 끝 {0}줄 ({1}) ---' -f $tail.Count, $logPath)
        foreach ($line in $tail) { Write-Host $line }
    } else {
        Write-Host ('(로그가 비어 있습니다: {0})' -f $logPath)
    }
    return 1
}

function Start-OfficeServer([string]$Root, [int]$Port, [bool]$SkipBuild, [bool]$SkipPrepare) {
    $state = Get-OfficeState $Root $Port
    $blocked = Get-StartBlock $state $Port (Get-LogPath $Root)
    if ($null -ne $blocked) { return $blocked }

    $inJob = Test-InJob
    $inputError = Test-StartInputs $Root $inJob
    if ($inputError) {
        Write-Host ('[오류] {0}' -f $inputError)
        return 1
    }
    if (-not $SkipPrepare) {
        $yarn = Resolve-Yarn
        if (-not (Invoke-Prepare $Root $yarn $SkipBuild)) { return 1 }
    }

    Initialize-LogFiles $Root
    $launch = Launch-Server $Root $Port $inJob
    $result = Wait-ServerReady $launch $Port
    if ($result -eq 'ready') { return (Complete-Start $Root $Port $launch) }
    return (Fail-Start $Root $Port $launch $result)
}

# ---------------------------------------------------------------------------
# stop
# ---------------------------------------------------------------------------

function Remove-StoppedOrcaCopies([string]$Root) {
    try {
        if (-not (Test-Path -LiteralPath (Join-Path $Root '.office\orca-reader-copies'))) { return }
        & node --no-warnings (Join-Path $Root 'server\orca-session-copies.ts') 2>$null | Out-Host
        if ($LASTEXITCODE -ne 0) { throw 'Orca reader cleanup failed' }
    } catch {
        Write-Warning 'Orca reader cleanup failed.' -WarningAction Continue
    }
}

# 종료할 대상이 없을 때의 응답. 외부 프로그램·미확인이면 거부(3), 아니면 정리 후 0.
function Stop-WithoutTarget($State, [string]$Root, [int]$Port) {
    if ($State.Foreign) {
        Write-Host ('[거부] 포트 {0}은 이 저장소 서버가 아닌 외부 프로그램이 사용 중이라 아무것도 종료하지 않았습니다 ({1}).' -f $Port, (Format-OwnerText $State))
        Write-Host '       해당 프로그램은 직접 확인하고 종료해 주세요.'
        return 3
    }
    if ($State.Unverified) {
        Write-Host ('[거부] 포트 {0}이 사용 중이지만 소유 프로세스 PID를 확인하지 못해 아무것도 종료하지 않았습니다.' -f $Port)
        Write-Host ('       PID 확인: netstat -ano -p TCP | findstr :{0}  (서버쪽 행의 마지막 열)' -f $Port)
        Write-Host ('       이 저장소 서버(node.exe, 명령줄에 {0}\node_modules\ 와 server/index.ts)가 맞으면' -f $Root)
        Write-Host '       taskkill /T /F /PID <PID> 로 직접 종료하거나, PID가 읽히는 상태에서 stop을 다시 실행해 주세요.'
        return 3
    }
    $record = Read-LauncherRecord $Root
    if ($record -and [int]$record.port -eq $Port) { Remove-LauncherRecord $Root }
    Remove-StoppedOrcaCopies $Root
    Write-Host ('실행 중인 서버 없음 (저장소: {0}, 포트: {1})' -f $Root, $Port)
    return 0
}

# 종료 뒤 확인할 PID 목록(런처 트리 + 서버 트리).
function Get-TrackedPids($ServerTarget, $LauncherTarget) {
    $tracked = New-Object System.Collections.ArrayList
    if ($LauncherTarget) {
        foreach ($id in (Get-ProcessTreePids $LauncherTarget.ProcessId)) { if ($tracked -notcontains $id) { [void]$tracked.Add($id) } }
    }
    if ($ServerTarget) {
        foreach ($id in $ServerTarget.Pids) { if ($tracked -notcontains $id) { [void]$tracked.Add([int]$id) } }
    }
    return @($tracked)
}

# 모든 대상 프로세스가 사라지고(서버 대상이 있으면) 포트 응답도 끊길 때까지 기다립니다.
function Wait-StopComplete($Tracked, $ServerTarget, [int]$Port) {
    $deadline = (Get-Date).AddSeconds($StopTimeoutSec)
    while ((Get-Date) -lt $deadline) {
        $alive = @($Tracked | Where-Object { Test-ProcessAlive $_ })
        $portFree = (-not $ServerTarget) -or (-not (Test-OfficeHttp $Port))
        if ($alive.Count -eq 0 -and $portFree) { return $true }
        Start-Sleep -Milliseconds 500
    }
    return $false
}

# 이름 기반으로 찾은 상위 런처는 자식이 끝나면 스스로 끝나는 것이 정상입니다. 시간 안에 끝나지 않은 것만 PID 하나씩 종료합니다.
function Stop-LeftoverLaunchers($Chain) {
    $leftoverDeadline = (Get-Date).AddSeconds($LauncherLeftoverWaitSec)
    $leftovers = @()
    while ($true) {
        $leftovers = @()
        foreach ($launcher in $Chain) {
            $current = Get-CimInstance -ClassName Win32_Process -Filter ('ProcessId={0}' -f $launcher.ProcessId)
            if ($current -and $current.CreationDate -eq $launcher.CreationDate) { $leftovers += $launcher }
        }
        if ($leftovers.Count -eq 0 -or (Get-Date) -ge $leftoverDeadline) { break }
        Start-Sleep -Milliseconds 500
    }
    foreach ($launcher in $leftovers) {
        [void](Stop-ProcessOnly $launcher.ProcessId)
        Write-Host ('  남은 런처 정리: {0} (PID {1}, {2})' -f $launcher.Name, $launcher.ProcessId, $launcher.Kind)
    }
}

function Stop-OfficeServer([string]$Root, [int]$Port) {
    $state = Get-OfficeState $Root $Port
    $serverTarget = $state.Ours
    $launcherTarget = $state.Launcher
    if (-not $serverTarget -and -not $launcherTarget) { return (Stop-WithoutTarget $state $Root $Port) }

    $tracked = Get-TrackedPids $serverTarget $launcherTarget
    $chain = @()
    if ($serverTarget) { $chain = @(Get-LauncherChain $serverTarget.Top $Root) }

    $parts = @()
    if ($launcherTarget) { $parts += ('런처 PID {0}' -f $launcherTarget.ProcessId) }
    if ($serverTarget) { $parts += ('서버 PID {0}' -f ($serverTarget.Pids -join ', ')) }
    Write-Host ('서버를 종료합니다 ({0}; 프로세스 트리 강제 종료). SQLite WAL 덕분에 커밋된 데이터는 보존됩니다.' -f ($parts -join ', '))

    # 런처 기록으로 확인한 런처는 우리가 띄운 것이므로 트리째 종료합니다. 서버 트리는 tsx CLI 이하를 트리째 종료합니다.
    if ($launcherTarget) { [void](Stop-ProcessTree $launcherTarget.ProcessId) }
    if ($serverTarget -and (Test-ProcessAlive $serverTarget.Top)) { [void](Stop-ProcessTree $serverTarget.Top) }

    if (-not (Wait-StopComplete $tracked $serverTarget $Port)) {
        Write-Host ('[오류] 종료 후에도 서버 프로세스 또는 포트 {0} 응답이 남아 있습니다.' -f $Port)
        return 1
    }
    Stop-LeftoverLaunchers $chain
    Remove-StoppedOrcaCopies $Root

    $record = Read-LauncherRecord $Root
    if ($record -and [int]$record.port -eq $Port) { Remove-LauncherRecord $Root }
    if ($state.Foreign -and (Test-OfficeHttp $Port)) {
        Write-Host ('[경고] 이 저장소의 프로세스는 종료했지만, 포트 {0}은 외부 프로그램({1})이 계속 사용 중입니다.' -f $Port, (Format-OwnerText $state))
    }
    Write-Host ('서버를 종료했습니다 (포트 {0}).' -f $Port)
    return 0
}

# ---------------------------------------------------------------------------
# status
# ---------------------------------------------------------------------------

# 상태 한 줄(사유 포함)을 출력합니다.
function Show-StatusLines($State, [string]$LogPath) {
    if ($State.Running) {
        Write-Host '  상태  : 실행 중'
        if (-not $State.OwnerPid) { Write-Host '          (포트 소유 PID는 확인하지 못했고, 런처 기록으로 이 저장소 서버임을 확인)' }
        Show-RunningInfo $State $LogPath
        return
    }
    if ($State.Ours) {
        Write-Host ('  상태  : 응답 없음 (서버 프로세스 PID {0}가 포트를 점유)' -f (Get-ServerPid $State))
    } elseif ($State.Launcher) {
        Write-Host ('  상태  : 시작 중이거나 응답 없음 (이 포트용 런처 PID {0}, 아직 서버 응답 없음)' -f $State.Launcher.ProcessId)
    } elseif ($State.Foreign) {
        Write-Host ('  상태  : 중지됨 - 포트는 이 저장소 서버로 확인되지 않는 프로그램이 사용 중 ({0})' -f (Format-OwnerText $State))
    } elseif ($State.Unverified) {
        Write-Host '  상태  : 미확인 - 포트가 사용 중이지만 소유 프로세스를 확인하지 못해 이 저장소 서버인지 판정할 수 없음'
    } else {
        Write-Host '  상태  : 실행 중 아님'
    }
    Write-Host ('  로그  : {0}' -f $LogPath)
}

# 런처 기록, 다른 포트의 서버 프로세스, job 소속 안내를 출력합니다.
function Show-StatusExtras($State, [string]$Root, [bool]$InJob) {
    $record = Read-LauncherRecord $Root
    if ($record) {
        $live = Get-LiveLauncher $Root ([int]$record.port)
        $liveText = if ($live) { '살아 있음' } else { '종료됨(기록만 남음)' }
        Write-Host ('  런처  : PID {0}, 포트 {1}, 방식 {2}, {3}' -f $record.pid, $record.port, $record.method, $liveText)
    }
    $otherTrees = @($State.Trees | Where-Object { -not $State.Ours -or $_.Top -ne $State.Ours.Top })
    if ($otherTrees.Count -gt 0) {
        $otherPids = ($otherTrees | ForEach-Object { $_.Leaf }) -join ', '
        if ($State.Unverified) {
            Write-Host ('  참고  : 이 저장소의 서버 프로세스가 있습니다 (PID {0}). 이 포트의 서버인지는 확인되지 않았습니다.' -f $otherPids)
        } else {
            Write-Host ('  참고  : 이 저장소의 서버 프로세스가 다른 포트에서도 실행 중입니다 (PID {0})' -f $otherPids)
        }
    }
    if ($InJob) {
        Write-Host '  job   : 현재 프로세스가 Windows job에 속함 (또는 판정 불가) - start는 job 밖 분리 실행(WMI, 창 없음)을 사용'
    } else {
        Write-Host '  job   : 현재 프로세스가 job에 속하지 않음 - start는 최소화된 별도 창에서 실행'
    }
}

function Show-OfficeStatus([string]$Root, [int]$Port) {
    $state = Get-OfficeState $Root $Port
    Write-Host 'DevSpace Office 서버 상태'
    Write-Host ('  저장소: {0}' -f $Root)
    Write-Host ('  포트  : {0}' -f $Port)
    Show-StatusLines $state (Get-LogPath $Root)
    Show-StatusExtras $state $Root (Test-InJob)
    return 0
}

# ---------------------------------------------------------------------------
# 진입점
# ---------------------------------------------------------------------------

function Invoke-Restart([string]$Root) {
    $port = Get-OfficePort
    # 입력 검증을 가장 먼저 합니다. 실패하면 기존 서버를 그대로 둡니다.
    $inputError = Test-StartInputs $Root (Test-InJob)
    if ($inputError) {
        Write-Host ('[오류] {0}' -f $inputError)
        return 1
    }
    # 빌드를 먼저 끝내 두면 빌드가 실패해도 기존 서버가 그대로 남고, 중단 시간도 줄어듭니다.
    $yarn = Resolve-Yarn
    if (-not (Invoke-Prepare $Root $yarn $NoBuild.IsPresent)) { return 1 }
    $stopped = Stop-OfficeServer $Root $port
    if ($stopped -ne 0) { return $stopped }
    return (Start-OfficeServer $Root $port $true $true)
}

function Invoke-Main {
    $root = Get-RepoRoot
    switch ($Action.ToLowerInvariant()) {
        'status' { return (Show-OfficeStatus $root (Get-OfficePort)) }
        'stop' { return (Stop-OfficeServer $root (Get-OfficePort)) }
        'start' { return (Start-OfficeServer $root (Get-OfficePort) $NoBuild.IsPresent $false) }
        'restart' { return (Invoke-Restart $root) }
        default {
            Write-Host '사용법: powershell -NoProfile -ExecutionPolicy Bypass -File scripts\office-server.ps1 <start|stop|restart|status> [-NoBuild]'
            return 2
        }
    }
}

if ($MyInvocation.InvocationName -eq '.') { return }

try {
    $exitCode = @(Invoke-Main)[-1]
} catch {
    Write-Host ('[오류] {0}' -f $_.Exception.Message)
    $exitCode = 1
}
exit ([int]$exitCode)
