# DevSpace Office 운영 서버 시작/종료 스크립트 (Windows PowerShell 5.1 전용 문법)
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
#   - 실행 중 판정: 포트가 HTTP 200으로 응답하고, 그 포트의 소유 프로세스가 이 저장소의 서버 트리에 속함.
#   - 서버는 job 밖에서 띄워야 에이전트 세션 종료에 함께 죽지 않습니다. 이 프로세스가 job 안이면
#     Win32_Process.Create(WMI)로 분리 실행하고(창 없음), 아니면 최소화된 PowerShell 창에서 실행합니다.
#     WMI로 만든 프로세스는 호출자의 환경 변수를 물려받지 않으므로 OFFICE_PORT와 OFFICE_STATE_FILE만
#     명령줄에 명시해 전달합니다. 창 방식은 현재 환경 변수를 그대로 물려받습니다.
#   - stop은 taskkill /T /F 로 프로세스 트리를 강제 종료합니다. SQLite WAL 덕분에 이미 커밋된 데이터는
#     보존되며, 마지막 몇 초의 커밋되지 않은 변경만 잃을 수 있습니다.
#   - 종료 코드: 0 성공(이미 실행 중/이미 중지 포함, status는 항상 0), 1 실패, 2 사용법 오류.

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

# 서버 프로세스 판정. 경로는 /와 \를 모두 \로 맞춘 뒤 비교합니다(file:///F:/... 형태 대응).
function Test-RepoServerCommandLine([string]$CommandLine, [string]$Root) {
    if ([string]::IsNullOrEmpty($CommandLine)) { return $false }
    $normalized = $CommandLine.Replace('/', '\')
    $rootPattern = [regex]::Escape($Root.TrimEnd('\'))
    $hasModules = $normalized -match ('(?i)(?<![A-Za-z0-9_])' + $rootPattern + '\\node_modules\\')
    if (-not $hasModules) { return $false }
    return ($normalized -match '(?i)server\\index\.ts')
}

# 이 저장소의 서버 프로세스를 부모-자식 트리 단위로 묶어 돌려줍니다.
function Get-ServerTrees([string]$Root) {
    $procs = @(Get-CimInstance -ClassName Win32_Process -Filter "Name='node.exe'" |
        Where-Object { Test-RepoServerCommandLine $_.CommandLine $Root })
    $byId = @{}
    foreach ($p in $procs) { $byId[[int]$p.ProcessId] = $p }

    $groups = @{}
    foreach ($p in $procs) {
        $top = $p
        for ($i = 0; $i -lt 16; $i++) {
            $parentId = [int]$top.ParentProcessId
            if ($parentId -eq [int]$top.ProcessId -or -not $byId.ContainsKey($parentId)) { break }
            $top = $byId[$parentId]
        }
        $key = [int]$top.ProcessId
        if (-not $groups.ContainsKey($key)) { $groups[$key] = New-Object System.Collections.ArrayList }
        [void]$groups[$key].Add([int]$p.ProcessId)
    }

    $trees = @()
    foreach ($key in @($groups.Keys)) {
        $members = @($groups[$key])
        $leaf = $key
        foreach ($id in $members) {
            $hasChild = $false
            foreach ($p in $procs) {
                if ([int]$p.ParentProcessId -eq $id -and [int]$p.ProcessId -ne $id) { $hasChild = $true }
            }
            if (-not $hasChild) { $leaf = $id }
        }
        $trees += [pscustomobject]@{ Top = $key; Leaf = $leaf; Pids = $members }
    }
    return $trees
}

function Test-OfficeHttp([int]$Port) {
    try {
        $request = [Net.HttpWebRequest]::Create(('http://127.0.0.1:{0}/api/snapshot' -f $Port))
        $request.Timeout = 5000
        $request.ReadWriteTimeout = 5000
        $request.Proxy = $null
        $response = $request.GetResponse()
        try { return ([int]$response.StatusCode -eq 200) } finally { $response.Close() }
    } catch {
        return $false
    }
}

# 포트에 직접 연결한 뒤 netstat에서 "서버쪽 로컬 포트=Port, 원격 포트=내 임시 포트" 행의 PID를 찾습니다.
# 이 PC에서는 연결의 몇 %가 서버쪽 행 없이 끝나므로(accept 전 reset 등), 행이 안 보이면 새 연결로 몇 번 더 시도합니다.
# Open: 연결 자체는 성립했는지, OwnerPid: 소유 프로세스를 알아냈는지.
function Get-PortProbe([int]$Port) {
    $open = $false
    for ($connection = 0; $connection -lt 4; $connection++) {
        $client = $null
        try {
            $client = New-Object System.Net.Sockets.TcpClient
            $pending = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
            if (-not $pending.AsyncWaitHandle.WaitOne(2000) -or -not $client.Connected) {
                if (-not $open) { return [pscustomobject]@{ Open = $false; OwnerPid = $null } }
                continue
            }
            $client.EndConnect($pending)
            $open = $true
            $localPort = ([Net.IPEndPoint]$client.Client.LocalEndPoint).Port
            for ($attempt = 0; $attempt -lt 3; $attempt++) {
                $rows = & netstat.exe -ano -p TCP
                foreach ($row in $rows) {
                    if ($row -match '^\s*TCP\s+127\.0\.0\.1:(\d+)\s+127\.0\.0\.1:(\d+)\s+\S+\s+(\d+)\s*$') {
                        if ([int]$Matches[1] -eq $Port -and [int]$Matches[2] -eq $localPort -and [int]$Matches[3] -gt 0) {
                            return [pscustomobject]@{ Open = $true; OwnerPid = [int]$Matches[3] }
                        }
                    }
                }
                Start-Sleep -Milliseconds 150
            }
        } catch {
            if (-not $open) { return [pscustomobject]@{ Open = $false; OwnerPid = $null } }
        } finally {
            if ($client) { $client.Close() }
        }
    }
    return [pscustomobject]@{ Open = $open; OwnerPid = $null }
}
function Get-OfficeState([string]$Root, [int]$Port) {
    $trees = @(Get-ServerTrees $Root)
    $http = Test-OfficeHttp $Port
    $probe = Get-PortProbe $Port
    $owner = $probe.OwnerPid
    $ours = $null
    $foreign = $false
    $ambiguous = $false
    $verified = $true
    if ($owner) {
        foreach ($tree in $trees) { if ($tree.Pids -contains $owner) { $ours = $tree } }
        if (-not $ours) { $foreign = $true }
    } elseif ($http) {
        # 소유 PID를 알 수 없는 예외 경로: 이 저장소 서버 트리가 정확히 하나일 때만 그 서버로 봅니다.
        $verified = $false
        if ($trees.Count -eq 1) { $ours = $trees[0] }
        elseif ($trees.Count -eq 0) { $foreign = $true }
        else { $ambiguous = $true }
    } elseif ($probe.Open) {
        # 연결은 되지만 HTTP 응답도, 소유 프로세스 정보도 없음: 바쁜 서버일 수 있어 건드리지 않습니다.
        $verified = $false
        $foreign = $true
    }
    $ownerName = $null
    if ($owner) {
        $found = Get-Process -Id $owner -ErrorAction SilentlyContinue
        if ($found) { $ownerName = $found.ProcessName }
    }
    return [pscustomobject]@{
        Root = $Root
        Port = $Port
        Url = ('http://127.0.0.1:{0}' -f $Port)
        Http = $http
        OwnerPid = $owner
        OwnerName = $ownerName
        Trees = $trees
        Ours = $ours
        Foreign = $foreign
        Ambiguous = $ambiguous
        Verified = $verified
        Running = [bool]($ours -and $http)
    }
}

function Get-ServerPid($State) {
    if ($State.OwnerPid -and $State.Ours) { return $State.OwnerPid }
    if ($State.Ours) { return $State.Ours.Leaf }
    return $null
}

# 이 프로세스가 Windows job에 속하는지 판정합니다. 알 수 없으면 $true(분리 실행이 안전)로 취급합니다.
function Test-InJob {
    try {
        if (-not ('OfficeServer.Native' -as [type])) {
            Add-Type -Namespace OfficeServer -Name Native -MemberDefinition '[System.Runtime.InteropServices.DllImport("kernel32.dll", SetLastError = true)] public static extern bool IsProcessInJob(System.IntPtr ProcessHandle, System.IntPtr JobHandle, out bool Result);'
        }
        $result = $false
        $handle = [Diagnostics.Process]::GetCurrentProcess().Handle
        if ([OfficeServer.Native]::IsProcessInJob($handle, [IntPtr]::Zero, [ref]$result)) { return $result }
        return $true
    } catch {
        return $true
    }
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

function Test-ProcessAlive([int]$ProcessId) {
    return [bool](Get-Process -Id $ProcessId -ErrorAction SilentlyContinue)
}

function Stop-ProcessTree([int]$ProcessId) {
    & cmd.exe /d /c ('taskkill /T /F /PID {0} >nul 2>&1' -f $ProcessId)
    return $LASTEXITCODE
}

function Resolve-Yarn {
    $found = Get-Command -Name 'yarn.cmd', 'yarn.exe' -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $found) { throw 'yarn을 찾을 수 없습니다. Yarn 1을 설치하고 PATH를 확인해 주세요.' }
    return $found.Source
}

function Escape-SingleQuoted([string]$Text) {
    return $Text.Replace("'", "''")
}

# cmd /c 명령줄에 그대로 들어가는 값에서 확장될 수 있는 문자를 거부합니다.
function Assert-CmdSafe([string]$Label, [string]$Value) {
    if ($Value -match '[%!"]') {
        throw ('{0}에 % ! " 문자가 있어 안전하게 전달할 수 없습니다: {1}' -f $Label, $Value)
    }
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

# 서버 프로세스를 띄우고 런처 PID와 방식 설명을 돌려줍니다.
function Start-ServerProcess([string]$Root, [int]$Port, [string]$LogPath, [bool]$InJob) {
    $stateFile = $env:OFFICE_STATE_FILE
    if ($InJob) {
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
            Method = 'job 밖 분리 실행(Win32_Process.Create, 창 없음)'
        }
    }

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
        Method = ('최소화된 별도 창 "{0}"' -f $title)
    }
}

function Show-RunningInfo($State, [string]$LogPath) {
    $serverPid = Get-ServerPid $State
    $pidText = if ($serverPid) { [string]$serverPid } else { '확인 불가' }
    if ($State.Ours -and $State.Ours.Top -ne $serverPid) {
        $pidText = '{0} (tsx 런처 PID {1})' -f $pidText, $State.Ours.Top
    }
    Write-Host ('  URL   : {0}' -f $State.Url)
    Write-Host ('  PID   : {0}' -f $pidText)
    Write-Host ('  로그  : {0}' -f $LogPath)
}

function Start-OfficeServer([string]$Root, [int]$Port, [bool]$SkipBuild, [bool]$SkipPrepare) {
    $logDir = Join-Path $Root 'output'
    $logPath = Join-Path $logDir 'office-server.log'
    $prevLogPath = Join-Path $logDir 'office-server.prev.log'

    $state = Get-OfficeState $Root $Port
    if ($state.Running) {
        Write-Host '이미 실행 중입니다.'
        Show-RunningInfo $state $logPath
        return 0
    }
    if ($state.Foreign) {
        $who = if ($state.OwnerPid) { '{0}, PID {1}' -f $state.OwnerName, $state.OwnerPid } else { '소유 프로세스 확인 불가' }
        Write-Host ('[오류] 포트 {0}을 이 저장소 서버로 확인되지 않는 프로그램이 사용 중입니다 ({1}).' -f $Port, $who)
        Write-Host '       OFFICE_PORT를 바꾸거나 해당 프로그램을 종료한 뒤 다시 시도해 주세요.'
        return 1
    }
    if ($state.Ambiguous) {
        Write-Host ('[오류] 포트 {0}이 응답하지만 소유 프로세스를 확인할 수 없고, 이 저장소의 서버 프로세스가 여러 개라 판정할 수 없습니다.' -f $Port)
        return 1
    }
    if ($state.Ours -and -not $state.Http) {
        Write-Host ('[오류] 이 저장소 서버(PID {0})가 포트 {1}을 점유하지만 HTTP 응답이 없습니다. stop 후 다시 시작해 주세요.' -f (Get-ServerPid $state), $Port)
        return 1
    }

    if (-not $SkipPrepare) {
        $yarn = Resolve-Yarn
        if (-not (Invoke-Prepare $Root $yarn $SkipBuild)) { return 1 }
    }

    if (-not (Test-Path -LiteralPath $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
    if (Test-Path -LiteralPath $logPath) {
        try { Move-Item -LiteralPath $logPath -Destination $prevLogPath -Force }
        catch { Write-Host ('[경고] 이전 로그를 office-server.prev.log로 옮기지 못했습니다: {0}' -f $_.Exception.Message) }
    }

    $inJob = Test-InJob
    $launch = Start-ServerProcess $Root $Port $logPath $inJob
    $jobText = if ($inJob) { '예' } else { '아니오' }
    Write-Host ('서버를 시작합니다 (포트 {0}, 현재 프로세스 job 소속: {1}, 방식: {2}). 최대 {3}초 대기합니다...' -f $Port, $jobText, $launch.Method, $StartTimeoutSec)

    $deadline = (Get-Date).AddSeconds($StartTimeoutSec)
    $ready = $false
    $launcherGone = $false
    while ((Get-Date) -lt $deadline) {
        if (Test-OfficeHttp $Port) { $ready = $true; break }
        if (-not (Test-ProcessAlive $launch.LauncherPid)) {
            # 런처가 끝났으면 마지막으로 한 번 더 확인하고 빠르게 실패 처리합니다.
            Start-Sleep -Milliseconds 500
            if (Test-OfficeHttp $Port) { $ready = $true } else { $launcherGone = $true }
            break
        }
        Start-Sleep -Seconds 1
    }

    if ($ready) {
        $after = Get-OfficeState $Root $Port
        if (-not $after.Ours) {
            Write-Host ('[오류] 포트 {0}이 응답하지만 이 저장소의 서버 프로세스로 확인되지 않습니다.' -f $Port)
            return 1
        }
        Write-Host '서버가 시작되었습니다.'
        Show-RunningInfo $after $logPath
        Write-Host ('  실행 방식: {0}' -f $launch.Method)
        $officeLines = @(Read-LogLines $logPath | Where-Object { $_ -match '^\[office\]' })
        if ($officeLines.Count -gt 0) {
            Write-Host '  [office] 로그:'
            foreach ($line in $officeLines) { Write-Host ('    {0}' -f $line) }
        }
        return 0
    }

    if ($launcherGone) {
        Write-Host '[오류] 서버 프로세스가 응답하기 전에 종료되었습니다.'
    } else {
        Write-Host ('[오류] {0}초 안에 http://127.0.0.1:{1}/api/snapshot 응답이 없습니다. 정리하려면 stop을 실행해 주세요.' -f $StartTimeoutSec, $Port)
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

# ---------------------------------------------------------------------------
# stop
# ---------------------------------------------------------------------------

# 서버 트리 위쪽에서 서버를 띄운 런처(cmd, yarn, tsx 셸, PowerShell Tee)만 골라 기록합니다.
function Get-LauncherChain([int]$TopPid) {
    $chain = @()
    $current = Get-CimInstance -ClassName Win32_Process -Filter ('ProcessId={0}' -f $TopPid)
    for ($i = 0; $i -lt 8 -and $current; $i++) {
        $parent = Get-CimInstance -ClassName Win32_Process -Filter ('ProcessId={0}' -f $current.ParentProcessId)
        if (-not $parent) { break }
        if (@('cmd.exe', 'node.exe', 'powershell.exe') -notcontains $parent.Name.ToLowerInvariant()) { break }
        if ($parent.CreationDate -gt $current.CreationDate) { break }
        $commandLine = [string]$parent.CommandLine
        if ($commandLine -notmatch '(?i)\byarn\b' -and $commandLine -notmatch '(?i)server[/\\]index\.ts' -and $commandLine -notmatch '(?i)office-server\.log') { break }
        $chain += [pscustomobject]@{ ProcessId = [int]$parent.ProcessId; CreationDate = $parent.CreationDate; Name = $parent.Name }
        $current = $parent
    }
    return $chain
}

function Stop-OfficeServer([string]$Root, [int]$Port) {
    $state = Get-OfficeState $Root $Port
    if (-not $state.Ours) {
        if ($state.Foreign -or $state.Ambiguous) {
            $who = if ($state.OwnerPid) { ' ({0}, PID {1})' -f $state.OwnerName, $state.OwnerPid } else { ' (소유 프로세스 확인 불가)' }
            Write-Host ('[경고] 포트 {0}은 이 저장소 서버로 확인되지 않는 프로그램이 사용 중이라{1} 종료하지 않았습니다.' -f $Port, $who)
        }
        Write-Host ('실행 중인 서버 없음 (저장소: {0}, 포트: {1})' -f $Root, $Port)
        return 0
    }

    $top = $state.Ours.Top
    $members = @($state.Ours.Pids)
    $chain = @(Get-LauncherChain $top)
    Write-Host ('서버를 종료합니다 (PID {0}, 프로세스 트리 강제 종료). SQLite WAL 덕분에 커밋된 데이터는 보존됩니다.' -f ($members -join ', '))
    [void](Stop-ProcessTree $top)

    $deadline = (Get-Date).AddSeconds($StopTimeoutSec)
    $gone = $false
    while ((Get-Date) -lt $deadline) {
        $alive = @($members | Where-Object { Test-ProcessAlive $_ })
        if ($alive.Count -eq 0 -and -not (Test-OfficeHttp $Port)) { $gone = $true; break }
        Start-Sleep -Milliseconds 500
    }
    if (-not $gone) {
        Write-Host ('[오류] 종료 후에도 서버 프로세스 또는 포트 {0} 응답이 남아 있습니다.' -f $Port)
        return 1
    }

    # 런처는 자식이 끝나면 스스로 끝나는 것이 정상입니다. 5초 안에 끝나지 않은 것만 정리합니다.
    $leftoverDeadline = (Get-Date).AddSeconds(5)
    $leftovers = @()
    while ($true) {
        $leftovers = @()
        foreach ($launcher in $chain) {
            $current = Get-CimInstance -ClassName Win32_Process -Filter ('ProcessId={0}' -f $launcher.ProcessId)
            if ($current -and $current.CreationDate -eq $launcher.CreationDate) { $leftovers += $launcher }
        }
        if ($leftovers.Count -eq 0 -or (Get-Date) -ge $leftoverDeadline) { break }
        Start-Sleep -Milliseconds 500
    }
    foreach ($launcher in $leftovers) {
        [void](Stop-ProcessTree $launcher.ProcessId)
        Write-Host ('  남은 런처 정리: {0} (PID {1})' -f $launcher.Name, $launcher.ProcessId)
    }

    Write-Host ('서버를 종료했습니다 (포트 {0} 응답 없음).' -f $Port)
    return 0
}

# ---------------------------------------------------------------------------
# status
# ---------------------------------------------------------------------------

function Show-OfficeStatus([string]$Root, [int]$Port) {
    $logPath = Join-Path $Root 'output\office-server.log'
    $state = Get-OfficeState $Root $Port
    $inJob = Test-InJob

    Write-Host 'DevSpace Office 서버 상태'
    Write-Host ('  저장소: {0}' -f $Root)
    Write-Host ('  포트  : {0}' -f $Port)
    if ($state.Running) {
        Write-Host '  상태  : 실행 중'
        if (-not $state.Verified) { Write-Host '          (포트 소유 프로세스를 확인하지 못해 서버 프로세스 존재로만 판정)' }
        Show-RunningInfo $state $logPath
    } elseif ($state.Ours) {
        Write-Host ('  상태  : 응답 없음 (서버 프로세스 PID {0}가 포트를 점유)' -f (Get-ServerPid $state))
        Write-Host ('  로그  : {0}' -f $logPath)
    } elseif ($state.Foreign -or $state.Ambiguous) {
        $who = if ($state.OwnerPid) { ' ({0}, PID {1})' -f $state.OwnerName, $state.OwnerPid } else { ' (소유 프로세스 확인 불가)' }
        Write-Host ('  상태  : 중지됨 - 포트는 이 저장소 서버로 확인되지 않는 프로그램이 사용 중{0}' -f $who)
        Write-Host ('  로그  : {0}' -f $logPath)
    } else {
        Write-Host '  상태  : 실행 중 아님'
        Write-Host ('  로그  : {0}' -f $logPath)
    }
    $otherTrees = @($state.Trees | Where-Object { -not $state.Ours -or $_.Top -ne $state.Ours.Top })
    if ($otherTrees.Count -gt 0) {
        Write-Host ('  참고  : 이 저장소의 서버 프로세스가 다른 포트에서도 실행 중입니다 (PID {0})' -f (($otherTrees | ForEach-Object { $_.Leaf }) -join ', '))
    }
    if ($inJob) {
        Write-Host '  job   : 현재 프로세스가 Windows job에 속함 (또는 판정 불가) - start는 job 밖 분리 실행(WMI, 창 없음)을 사용'
    } else {
        Write-Host '  job   : 현재 프로세스가 job에 속하지 않음 - start는 최소화된 별도 창에서 실행'
    }
    return 0
}

# ---------------------------------------------------------------------------
# 진입점
# ---------------------------------------------------------------------------

function Invoke-Main {
    $root = Get-RepoRoot
    switch ($Action.ToLowerInvariant()) {
        'status' { return (Show-OfficeStatus $root (Get-OfficePort)) }
        'stop' { return (Stop-OfficeServer $root (Get-OfficePort)) }
        'start' { return (Start-OfficeServer $root (Get-OfficePort) $NoBuild.IsPresent $false) }
        'restart' {
            $port = Get-OfficePort
            # 빌드를 먼저 끝내 두면 빌드가 실패해도 기존 서버가 그대로 남고, 중단 시간도 줄어듭니다.
            $yarn = Resolve-Yarn
            if (-not (Invoke-Prepare $root $yarn $NoBuild.IsPresent)) { return 1 }
            $stopped = Stop-OfficeServer $root $port
            if ($stopped -ne 0) { return $stopped }
            return (Start-OfficeServer $root $port $true $true)
        }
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
