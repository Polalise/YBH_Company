# DevSpace Office 운영 서버 스크립트의 판정 라이브러리 (Windows PowerShell 5.1 문법)
#
# office-server.ps1이 dot-source로 불러옵니다. 직접 실행하지 않습니다.
# 여기에는 부작용이 적은 "판정"만 둡니다: 서버/런처 프로세스 판정, 포트 소유 PID 탐지,
# 런처 기록 읽기·쓰기, 상태 객체 계산. 명령 처리와 흐름(start/stop/status)은 office-server.ps1에 있습니다.
# 자동 회귀 테스트(tests/office-server-script.test.ts)가 이 파일을 dot-source해서 판정 함수를 검증합니다.

# 로그 파일 경로 (판정 함수가 로그 경로를 포함한 명령줄을 인식할 때도 씁니다).
function Get-LogPath([string]$Root) {
    return (Join-Path $Root 'output\office-server.log')
}

# PowerShell 작은따옴표 문자열 리터럴 안에 넣을 값을 이스케이프합니다.
function Escape-SingleQuoted([string]$Text) {
    return $Text.Replace("'", "''")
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

# 프로세스 하나와 그 자손의 PID 목록. 부모보다 먼저 만들어진 "자식"(PID 재사용으로 생긴 가짜 관계)은 제외합니다.
function Get-ProcessTreePids([int]$RootPid) {
    $all = @(Get-CimInstance -ClassName Win32_Process)
    $byParent = @{}
    foreach ($p in $all) {
        $key = [int]$p.ParentProcessId
        if (-not $byParent.ContainsKey($key)) { $byParent[$key] = New-Object System.Collections.ArrayList }
        [void]$byParent[$key].Add($p)
    }
    $result = New-Object System.Collections.ArrayList
    [void]$result.Add($RootPid)
    $queue = New-Object System.Collections.Queue
    foreach ($p in $all) { if ([int]$p.ProcessId -eq $RootPid) { $queue.Enqueue($p) } }
    while ($queue.Count -gt 0 -and $result.Count -lt 256) {
        $parent = $queue.Dequeue()
        $children = $byParent[[int]$parent.ProcessId]
        if (-not $children) { continue }
        foreach ($child in $children) {
            $childId = [int]$child.ProcessId
            if ($childId -eq [int]$parent.ProcessId -or $result -contains $childId) { continue }
            if ($child.CreationDate -lt $parent.CreationDate) { continue }
            [void]$result.Add($childId)
            $queue.Enqueue($child)
        }
    }
    return @($result)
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

# ---------------------------------------------------------------------------
# 런처 기록 (output\office-server.launcher.json)
#   { "pid", "creationTicks"(UTC ticks), "creationDate"(ISO), "port", "method"("wmi"|"window"), "root", "startedAt" }
# ---------------------------------------------------------------------------

function Get-LauncherRecordPath([string]$Root) {
    return (Join-Path $Root 'output\office-server.launcher.json')
}

function Read-LauncherRecord([string]$Root) {
    $path = Get-LauncherRecordPath $Root
    if (-not (Test-Path -LiteralPath $path)) { return $null }
    try {
        $text = [IO.File]::ReadAllText($path, (New-Object System.Text.UTF8Encoding($false)))
        $record = $text | ConvertFrom-Json
        if (-not $record.pid -or -not $record.creationTicks -or -not $record.port) { return $null }
        return $record
    } catch {
        return $null
    }
}

function Write-LauncherRecord([string]$Root, [int]$Port, $Process, [string]$Method) {
    $created = ([datetime]$Process.CreationDate).ToUniversalTime()
    $record = [ordered]@{
        pid = [int]$Process.ProcessId
        creationTicks = $created.Ticks
        creationDate = $created.ToString('o')
        port = $Port
        method = $Method
        root = $Root
        startedAt = (Get-Date).ToUniversalTime().ToString('o')
    }
    $path = Get-LauncherRecordPath $Root
    $dir = Split-Path -Parent $path
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    [IO.File]::WriteAllText($path, ($record | ConvertTo-Json), (New-Object System.Text.UTF8Encoding($false)))
}

function Remove-LauncherRecord([string]$Root) {
    $path = Get-LauncherRecordPath $Root
    try { Remove-Item -LiteralPath $path -Force -ErrorAction Stop } catch { }
}

# 방금 띄운 런처의 생성 시각(UTC ticks). 프로세스가 없거나 명령줄이 우리 런처(wmi-launcher, window-powershell)의
# 모양이 아니면(런처가 바로 죽고 PID가 재사용된 경우 등) $null을 돌려주고, 이 경우 기록도 정리 대상도 만들지 않습니다.
function Get-LauncherTicks($Process, [string]$Root) {
    if (-not $Process -or -not $Process.CreationDate) { return $null }
    $kind = Get-LauncherKind $Process $Root
    if ($kind -ne 'wmi-launcher' -and $kind -ne 'window-powershell') { return $null }
    return ([datetime]$Process.CreationDate).ToUniversalTime().Ticks
}

# 기록으로 "우리가 띄운 런처"를 인정하는 조건: 포트·루트가 일치하고, PID와 생성 시각이 같은 살아 있는 프로세스이며,
# 그 프로세스의 명령줄이 이 스크립트가 만드는 런처(wmi-launcher, window-powershell)의 모양과 일치해야 합니다.
# 앞의 조건은 맞는데 명령줄이 다르면 오래됐거나 위조된 기록이므로 경고하고 기록을 지우며, 아무것도 종료하지 않습니다.
# GetProcess: PID를 받아 Win32_Process 모양의 객체를 돌려주는 조회 함수(테스트에서 주입).
function Get-LiveLauncher([string]$Root, [int]$Port, [scriptblock]$GetProcess = $null) {
    $record = Read-LauncherRecord $Root
    if (-not $record -or [int]$record.port -ne $Port) { return $null }
    $recordRoot = [string]$record.root
    if ($recordRoot -and -not $recordRoot.TrimEnd('\').Equals($Root.TrimEnd('\'), [StringComparison]::OrdinalIgnoreCase)) { return $null }
    if ($GetProcess) {
        $process = & $GetProcess ([int]$record.pid)
    } else {
        $process = Get-CimInstance -ClassName Win32_Process -Filter ('ProcessId={0}' -f [int]$record.pid)
    }
    if (-not $process -or -not $process.CreationDate) { return $null }
    if (([datetime]$process.CreationDate).ToUniversalTime().Ticks -ne [long]$record.creationTicks) { return $null }
    $kind = Get-LauncherKind $process $Root
    if ($kind -ne 'wmi-launcher' -and $kind -ne 'window-powershell') {
        Write-Host ('[경고] 런처 기록(PID {0})이 가리키는 프로세스가 이 스크립트가 띄운 런처의 모양이 아니라, 오래됐거나 위조된 기록으로 보고 지웁니다. 아무것도 종료하지 않았습니다.' -f [int]$record.pid)
        Remove-LauncherRecord $Root
        return $null
    }
    return [pscustomobject]@{
        ProcessId = [int]$process.ProcessId
        Kind = $kind
        Method = [string]$record.method
        Port = [int]$record.port
    }
}

# ---------------------------------------------------------------------------
# 상태 계산
# ---------------------------------------------------------------------------

function Get-OfficeState([string]$Root, [int]$Port) {
    $trees = @(Get-ServerTrees $Root)
    $http = Test-OfficeHttp $Port
    $probe = Get-PortProbe $Port
    $owner = $probe.OwnerPid
    $launcher = Get-LiveLauncher $Root $Port
    $ours = $null
    $foreign = $false
    $unverified = $false
    if ($owner) {
        foreach ($tree in $trees) { if ($tree.Pids -contains $owner) { $ours = $tree } }
        if (-not $ours) { $foreign = $true }
    } elseif ($launcher) {
        # 소유 PID는 못 읽었지만 이 포트용 런처 기록이 살아 있음: 그 런처 아래의 서버 트리는 우리 서버입니다.
        $launcherPids = @(Get-ProcessTreePids $launcher.ProcessId)
        foreach ($tree in $trees) { if ($launcherPids -contains $tree.Top) { $ours = $tree } }
    } elseif ($probe.Open -or $http) {
        # 포트는 쓰이고 있는데 소유 PID도, 이 포트용 런처 기록도 없음: 이 저장소 서버인지 판정할 수 없습니다.
        $unverified = $true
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
        Open = $probe.Open
        OwnerPid = $owner
        OwnerName = $ownerName
        Trees = $trees
        Ours = $ours
        Launcher = $launcher
        Foreign = $foreign
        Unverified = $unverified
        Running = [bool]($http -and ($ours -or ($launcher -and -not $owner)))
    }
}

function Get-ServerPid($State) {
    if ($State.OwnerPid -and $State.Ours) { return $State.OwnerPid }
    if ($State.Ours) { return $State.Ours.Leaf }
    return $null
}

function Format-OwnerText($State) {
    if ($State.OwnerPid) { return ('{0}, PID {1}' -f $State.OwnerName, $State.OwnerPid) }
    return '소유 프로세스 확인 불가'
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

function Test-ProcessAlive([int]$ProcessId) {
    return [bool](Get-Process -Id $ProcessId -ErrorAction SilentlyContinue)
}

# ---------------------------------------------------------------------------
# 상위 런처 판정
# ---------------------------------------------------------------------------

# 이 저장소가 만드는 모양과 명령줄이 정확히 일치하는 상위 런처인지 판정합니다. 해당 없으면 $null.
# "yarn"이라는 단어가 있다는 것만으로는 어떤 프로세스도 인정하지 않습니다(node.exe는 yarn.js start 만 인정).
function Get-LauncherKind($Process, [string]$Root) {
    $commandLine = [string]$Process.CommandLine
    if (-not $commandLine) { return $null }
    $name = ([string]$Process.Name).ToLowerInvariant()
    $logPath = Get-LogPath $Root
    $logPattern = [regex]::Escape($logPath)
    $rootPattern = [regex]::Escape($Root.TrimEnd('\'))
    $cmdHead = '(?i)^\S*cmd(?:\.exe)?"?\s+'

    if ($name -eq 'cmd.exe') {
        # yarn이 띄운 셸: cmd.exe /d /s /c "tsx server/index.ts ..."
        if ($commandLine -match ($cmdHead + '/d\s+/s\s+/c\s+"tsx server/index\.ts(?:\s[^"]*)?"\s*$')) { return 'yarn-shell' }
        # PowerShell 런처가 띄운 cmd: cmd /c "yarn start 2>&1" (또는 /d /c)
        if ($commandLine -match ($cmdHead + '(?:/d\s+)?/c\s+"yarn start 2>&1"\s*$')) { return 'yarn-cmd' }
        # 이 스크립트의 WMI 명령줄: cd /d "<루트>" && ... && yarn start > "<루트>\output\office-server.log" 2>&1
        if ($commandLine -match ($cmdHead + '/d\s+/s\s+/c\s+"cd /d "' + $rootPattern + '" && .*yarn start > "' + $logPattern + '" 2>&1"\s*$')) { return 'wmi-launcher' }
        return $null
    }
    if ($name -eq 'node.exe') {
        if ($commandLine -match '(?i)[\\/]yarn\.js"?\s+start\s*$') { return 'yarn-js' }
        return $null
    }
    if ($name -eq 'powershell.exe') {
        # 기존 수동 런처: ... | Tee-Object -FilePath output\office-server.log
        if ($commandLine -match ('(?i)\|\s*Tee-Object\s+-FilePath\s+[''"]?(?:(?:\.[\\/])?output\\office-server\.log|' + $logPattern + ')[''"]?\s*"?\s*$')) { return 'tee-powershell' }
        # 이 스크립트의 창 방식 런처: IO.StreamWriter('<루트>\output\office-server.log', ...)
        $quotedLog = [regex]::Escape((Escape-SingleQuoted $logPath))
        if ($commandLine -match ('(?i)IO\.StreamWriter\(''' + $quotedLog + ''',')) { return 'window-powershell' }
        return $null
    }
    return $null
}

# 서버 트리 위쪽 상위 프로세스를 따라 올라가며 Get-LauncherKind에 맞는 것만 기록합니다.
# 처음으로 맞지 않는 상위를 만나면 즉시 멈춥니다.
function Get-LauncherChain([int]$TopPid, [string]$Root) {
    $chain = @()
    $current = Get-CimInstance -ClassName Win32_Process -Filter ('ProcessId={0}' -f $TopPid)
    for ($i = 0; $i -lt 8 -and $current; $i++) {
        $parent = Get-CimInstance -ClassName Win32_Process -Filter ('ProcessId={0}' -f $current.ParentProcessId)
        if (-not $parent) { break }
        if ($parent.CreationDate -gt $current.CreationDate) { break }
        $kind = Get-LauncherKind $parent $Root
        if (-not $kind) { break }
        $chain += [pscustomobject]@{ ProcessId = [int]$parent.ProcessId; CreationDate = $parent.CreationDate; Name = $parent.Name; Kind = $kind }
        $current = $parent
    }
    return $chain
}

