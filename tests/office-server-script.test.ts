// 운영 서버 스크립트(scripts/office-server*.ps1)의 판정 로직 회귀 테스트(Windows 전용).
// lib를 dot-source한 PowerShell 프로세스 하나에서 가짜 프로세스 객체(PSCustomObject)로 판정 함수를 실행하고
// 결과를 JSON으로 받아 검증합니다. 실제 서버·프로세스는 띄우지 않으며 종료 동작도 일으키지 않습니다.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const skip=process.platform!=='win32'?'Windows 전용(PowerShell 5.1 스크립트)':false;
const scripts=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','scripts');
const lib=path.join(scripts,'office-server-lib.ps1'),main=path.join(scripts,'office-server.ps1');

const root='C:\\fake\\YBH_Company',log=root+'\\output\\office-server.log';
const wmi=(r:string)=>`C:\\WINDOWS\\system32\\cmd.exe /d /s /c "cd /d "${r}" && set "OFFICE_PORT=4396" && yarn start > "${r}\\output\\office-server.log" 2>&1"`;
const win=(l:string)=>`powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$w = New-Object IO.StreamWriter('${l}', $false, (New-Object Text.UTF8Encoding $false)); $w.AutoFlush = $true"`;
const accepted:[string,string,string,string][]=[
 ['yarn-shell','cmd.exe','C:\\WINDOWS\\system32\\cmd.exe /d /s /c "tsx server/index.ts --production"','yarn-shell'],
 ['yarn-cmd','cmd.exe','C:\\WINDOWS\\system32\\cmd.exe /d /c "yarn start 2>&1"','yarn-cmd'],
 ['yarn-cmd-c','cmd.exe','cmd.exe /c "yarn start 2>&1"','yarn-cmd'],
 ['wmi-launcher','cmd.exe',wmi(root),'wmi-launcher'],
 ['yarn-js','node.exe','"F:\\nodejs\\node.exe" "C:\\Users\\x\\AppData\\Local\\Yarn\\bin\\yarn.js" start','yarn-js'],
 ['tee-relative','powershell.exe','powershell -NoExit -NoProfile -Command "yarn start 2>&1 | Tee-Object -FilePath output\\office-server.log"','tee-powershell'],
 ['tee-absolute','powershell.exe',`powershell -NoExit -Command "yarn start 2>&1 | Tee-Object -FilePath ${log}"`,'tee-powershell'],
 ['window-powershell','powershell.exe',win(log),'window-powershell'],
];
const rejected:[string,string,string][]=[
 ['node-yarn-word','node.exe','"F:\\nodejs\\node.exe" C:\\work\\tool.js --label yarn start now'],
 ['powershell-yarn-word','powershell.exe','powershell.exe -NoProfile -Command "yarn start"'],
 ['other-root-wmi','cmd.exe',wmi('C:\\fake\\YBH_Company-foo')],
 ['other-root-window','powershell.exe',win('C:\\fake\\YBH_Company-foo\\output\\office-server.log')],
 ['cmd-k-yarn-start','cmd.exe','cmd.exe /k yarn start'],
 ['start-office-server-cmd','cmd.exe','C:\\WINDOWS\\system32\\cmd.exe /c "D:\\x\\start-office-server.cmd"'],
 ['ping-tree','cmd.exe','cmd.exe /c ping -t 127.0.0.1'],
];
const servers:[string,string,boolean][]=[
 ['own root',`node.exe --require ${root}\\node_modules\\tsx\\dist\\preflight.cjs ${root}\\server\\index.ts --production`,true],
 ['case-insensitive',`node.exe ${root.toUpperCase()}\\NODE_MODULES\\tsx\\dist\\cli.mjs server/index.ts`,true],
 ['file URL',`node.exe --import file:///C:/fake/YBH_Company/node_modules/tsx/dist/loader.mjs C:/fake/YBH_Company/server/index.ts`,true],
 ['sibling worktree',`node.exe C:\\fake\\YBH_Company-foo\\node_modules\\tsx\\dist\\cli.mjs server/index.ts`,false],
 ['sibling file URL',`node.exe --import file:///C:/fake/YBH_Company-foo/node_modules/tsx/dist/loader.mjs server/index.ts`,false],
 ['no server entry',`node.exe ${root}\\node_modules\\vite\\bin\\vite.js build`,false],
 ['empty','',false],
];

const probe=String.raw`
$ErrorActionPreference = 'Stop'
. $env:OFFICE_TEST_LIB
$spec = Get-Content -LiteralPath $env:OFFICE_TEST_SPEC -Raw | ConvertFrom-Json
$out = [ordered]@{}
$out.kinds = @($spec.kinds | ForEach-Object {
    $p = [pscustomobject]@{ Name = $_.name; CommandLine = $_.commandLine }
    [ordered]@{ id = $_.id; kind = (Get-LauncherKind $p $spec.root) }
})
$out.servers = @($spec.servers | ForEach-Object {
    [ordered]@{ id = $_.id; result = [bool](Test-RepoServerCommandLine $_.commandLine $spec.root) }
})

$tmp = Join-Path ([IO.Path]::GetTempPath()) ('office-lib-test-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path (Join-Path $tmp 'output') -Force | Out-Null
$recordPath = Get-LauncherRecordPath $tmp
$created = [datetime]::UtcNow.AddMinutes(-5)
$script:fake = $null
$getProcess = { param($id) return $script:fake }
$live = @()
try {
    foreach ($c in $spec.live) {
        Write-LauncherRecord $tmp ([int]$c.recordPort) ([pscustomobject]@{ ProcessId = 4242; CreationDate = $created }) 'wmi'
        if ($c.alive) {
            $script:fake = [pscustomobject]@{
                ProcessId = 4242; Name = $c.name
                CommandLine = ([string]$c.commandLine).Replace('{ROOT}', $tmp)
                CreationDate = $created.AddSeconds([int]$c.skewSeconds)
            }
        } else { $script:fake = $null }
        $r = Get-LiveLauncher $tmp 4396 $getProcess 6>$null
        $live += [ordered]@{ id = $c.id; found = [bool]$r; kind = $(if ($r) { $r.Kind } else { $null }); recordKept = (Test-Path -LiteralPath $recordPath) }
    }
    $out.live = $live

    . $env:OFFICE_TEST_MAIN
    $ghost = 2147480000
    $ticks = $created.Ticks
    $launch = [pscustomobject]@{ LauncherPid = $ghost; LauncherTicks = $ticks; Method = 'test' }
    $cleanup = @()
    foreach ($c in $spec.cleanup) {
        $recPid = if ($c.recordPid -eq 'launch') { $ghost } else { 4242 }
        $recTicks = if ($c.recordTicks -eq 'launch') { $ticks } else { $ticks + 1 }
        $rec = [pscustomobject]@{ ProcessId = $recPid; CreationDate = ([datetime]::new($recTicks, [DateTimeKind]::Utc)) }
        Write-LauncherRecord $tmp 4396 $rec 'wmi'
        $res = Stop-StartedLauncher $tmp $launch 6>$null
        $cleanup += [ordered]@{ id = $c.id; cleaned = [bool]$res; recordKept = (Test-Path -LiteralPath $recordPath) }
    }
    $out.cleanup = $cleanup

    # 살아 있는 더미 프로세스로 생성 시각 비교를 검증합니다(Stop-ProcessTree는 가로채서 호출 여부만 기록).
    $script:stopCalls = @()
    function Stop-ProcessTree([int]$ProcessId) { $script:stopCalls += $ProcessId; return 0 }
    # 유한 횟수(약 2분)라서 spawnSync 타임아웃으로 finally가 돌지 못해도 더미가 스스로 끝납니다.
    $dummy = Start-Process -FilePath cmd.exe -ArgumentList '/c ping -n 120 127.0.0.1 > nul' -WindowStyle Hidden -PassThru
    Start-Sleep -Milliseconds 800
    $cim = Get-CimInstance -ClassName Win32_Process -Filter ('ProcessId={0}' -f $dummy.Id)
    $realTicks = ([datetime]$cim.CreationDate).ToUniversalTime().Ticks
    $live2 = @()
    foreach ($c in $spec.ticks) {
        $script:stopCalls = @()
        $t = if ($c.ticks -eq 'same') { $realTicks } elseif ($c.ticks -eq 'other') { $realTicks + 10000000 } else { $null }
        $res = Stop-StartedLauncher $tmp ([pscustomobject]@{ LauncherPid = $dummy.Id; LauncherTicks = $t; Method = 'test' }) 6>$null
        $live2 += [ordered]@{ id = $c.id; cleaned = [bool]$res; stopped = ($script:stopCalls -contains $dummy.Id) }
    }
    $out.ticks = $live2
    $fakeWmi = [pscustomobject]@{ ProcessId = 1; Name = 'cmd.exe'; CommandLine = ([string]$spec.wmiLive).Replace('{ROOT}', $tmp); CreationDate = $created }
    $out.launcherTicks = @(
        [ordered]@{ id = 'wmi'; ticks = [string](Get-LauncherTicks $fakeWmi $tmp); expected = [string]$created.Ticks },
        [ordered]@{ id = 'reused-pid'; ticks = [string](Get-LauncherTicks $cim $tmp); expected = '' },
        [ordered]@{ id = 'no-process'; ticks = [string](Get-LauncherTicks $null $tmp); expected = '' }
    )
} finally {
    if ($dummy) { & cmd.exe /d /c ('taskkill /T /F /PID {0} >nul 2>&1' -f $dummy.Id) }
    Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
Write-Output ('@@RESULT@@' + ($out | ConvertTo-Json -Depth 6 -Compress))
`;

const wmiLive='cmd.exe /d /s /c "cd /d "{ROOT}" && set "OFFICE_PORT=4396" && yarn start > "{ROOT}\\output\\office-server.log" 2>&1"';
const spec={
 root,
 kinds:[...accepted.map(([id,name,commandLine])=>({id,name,commandLine})),...rejected.map(([id,name,commandLine])=>({id,name,commandLine}))],
 servers:servers.map(([id,commandLine])=>({id,commandLine})),
 live:[
  {id:'forged-kind',name:'cmd.exe',commandLine:'cmd.exe /c ping -t 127.0.0.1',alive:true,skewSeconds:0,recordPort:4396},
  {id:'forged-powershell',name:'powershell.exe',commandLine:'powershell.exe -NoProfile -Command "yarn start"',alive:true,skewSeconds:0,recordPort:4396},
  {id:'wmi-ok',name:'cmd.exe',commandLine:wmiLive,alive:true,skewSeconds:0,recordPort:4396},
  {id:'window-ok',name:'powershell.exe',commandLine:"powershell.exe -Command \"$w = New-Object IO.StreamWriter('{ROOT}\\output\\office-server.log', $false)\"",alive:true,skewSeconds:0,recordPort:4396},
  {id:'yarn-shell-not-launcher',name:'cmd.exe',commandLine:'cmd.exe /d /s /c "tsx server/index.ts --production"',alive:true,skewSeconds:0,recordPort:4396},
  {id:'ticks-mismatch',name:'cmd.exe',commandLine:wmiLive,alive:true,skewSeconds:7,recordPort:4396},
  {id:'port-mismatch',name:'cmd.exe',commandLine:wmiLive,alive:true,skewSeconds:0,recordPort:4397},
  {id:'dead',name:'cmd.exe',commandLine:wmiLive,alive:false,skewSeconds:0,recordPort:4396},
 ],
 wmiLive,
 ticks:[
  {id:'same-ticks',ticks:'same'},
  {id:'other-ticks',ticks:'other'},
  {id:'no-ticks',ticks:'none'},
 ],
 cleanup:[
  {id:'record-is-other-launcher',recordPid:'other',recordTicks:'launch'},
  {id:'record-ticks-differ',recordPid:'launch',recordTicks:'other'},
  {id:'record-is-this-launcher',recordPid:'launch',recordTicks:'launch'},
 ],
};

type Result={kinds:{id:string,kind:string|null}[],servers:{id:string,result:boolean}[],live:{id:string,found:boolean,kind:string|null,recordKept:boolean}[],cleanup:{id:string,cleaned:boolean,recordKept:boolean}[],ticks:{id:string,cleaned:boolean,stopped:boolean}[],launcherTicks:{id:string,ticks:string,expected:string}[]};
let cached:Result|undefined;
const run=():Result=>{
 if(cached)return cached;
 const dir=mkdtempSync(path.join(tmpdir(),'office-server-test-'));
 try{
  const probeFile=path.join(dir,'probe.ps1'),specFile=path.join(dir,'spec.json');
  writeFileSync(probeFile,probe,'utf8');writeFileSync(specFile,JSON.stringify(spec),'utf8');
  const r=spawnSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',probeFile],{encoding:'utf8',timeout:120_000,env:{...process.env,OFFICE_TEST_LIB:lib,OFFICE_TEST_MAIN:main,OFFICE_TEST_SPEC:specFile}});
  const line=(r.stdout??'').split(/\r?\n/).find(l=>l.startsWith('@@RESULT@@'));
  assert.ok(line,`probe failed (status ${r.status}): ${r.stdout}\n${r.stderr}`);
  return cached=JSON.parse(line.slice('@@RESULT@@'.length)) as Result;
 }finally{rmSync(dir,{recursive:true,force:true});}
};
const kindOf=(id:string)=>run().kinds.find(k=>k.id===id)!.kind;
const live=(id:string)=>run().live.find(l=>l.id===id)!;

test('Get-LauncherKind accepts the launcher shapes this repository creates',{skip},()=>{
 for(const [id,,,expected] of accepted)assert.equal(kindOf(id),expected,id);
});
test('Get-LauncherKind rejects look-alike processes (yarn word only, other root, cmd /k, removed start-cmd anchor)',{skip},()=>{
 for(const [id] of rejected)assert.equal(kindOf(id),null,id);
});
test('server process check ignores sibling worktrees and accepts case and file URL forms',{skip},()=>{
 const results=run().servers;
 servers.forEach(([name,,expected],i)=>assert.equal(results[i].result,expected,name));
});
test('Get-LiveLauncher rejects a record whose fields match but whose process is not our launcher, and deletes the record',{skip},()=>{
 for(const id of ['forged-kind','forged-powershell','yarn-shell-not-launcher']){
  const r=live(id);assert.equal(r.found,false,id);assert.equal(r.recordKept,false,id+' record');
 }
});
test('Get-LiveLauncher accepts wmi-launcher and window-powershell launchers and keeps the record',{skip},()=>{
 assert.deepEqual([live('wmi-ok').found,live('wmi-ok').kind,live('wmi-ok').recordKept],[true,'wmi-launcher',true]);
 assert.deepEqual([live('window-ok').found,live('window-ok').kind,live('window-ok').recordKept],[true,'window-powershell',true]);
});
test('Get-LiveLauncher treats creation-time, port mismatch and dead processes as not ours without touching the record',{skip},()=>{
 for(const id of ['ticks-mismatch','port-mismatch','dead']){
  const r=live(id);assert.equal(r.found,false,id);assert.equal(r.recordKept,true,id+' record');
 }
});
test('Stop-StartedLauncher only removes the record that points at this call\'s launcher',{skip},()=>{
 const c=Object.fromEntries(run().cleanup.map(x=>[x.id,x]));
 assert.equal(c['record-is-other-launcher'].recordKept,true);
 assert.equal(c['record-ticks-differ'].recordKept,true);
 assert.equal(c['record-is-this-launcher'].recordKept,false);
 for(const x of Object.values(c))assert.equal(x.cleaned,false,x.id+' (launcher pid does not exist, nothing to stop)');
});
test('Stop-StartedLauncher stops a live launcher only when its creation time matches this call launcher',{skip},()=>{
 const c=Object.fromEntries(run().ticks.map(x=>[x.id,x]));
 assert.deepEqual([c['same-ticks'].cleaned,c['same-ticks'].stopped],[true,true]);
 assert.deepEqual([c['other-ticks'].cleaned,c['other-ticks'].stopped],[false,false]);
 assert.deepEqual([c['no-ticks'].cleaned,c['no-ticks'].stopped],[false,false]);
});
test('Get-LauncherTicks fills ticks only for our launcher shapes (reused PID or missing process gives none)',{skip},()=>{
 for(const x of run().launcherTicks)assert.equal(x.ticks,x.expected,x.id);
 assert.notEqual(run().launcherTicks[0].expected,'');
});

test('Windows stop and restart continue after Orca cleanup refuses a junction',{skip},()=>{
 const dir=mkdtempSync(path.join(tmpdir(),'office-restart-test-'));
 try{
  const junction=path.join(dir,'.office','orca-reader-copies');
  const target=path.join(dir,'other-copies');
  const copy=path.join(target,'reader-ABC123');
  const canary=path.join(copy,'agent-session-domain.db');
  mkdirSync(copy,{recursive:true});
  writeFileSync(canary,'fixture bytes');
  writeFileSync(path.join(copy,'orca-reader-owner'),'office-orca-reader-v1:reader-ABC123');
  writeFileSync(path.join(copy,'lease.sqlite'),'');
  mkdirSync(path.dirname(junction));
  symlinkSync(target,junction,'junction');
  const server=path.join(dir,'server');
  mkdirSync(server);
  writeFileSync(path.join(dir,'package.json'),'{"type":"module"}');
  copyFileSync(new URL('../server/orca-session-copies.ts',import.meta.url),path.join(server,'orca-session-copies.ts'));

  const file=path.join(dir,'restart.ps1');
  writeFileSync(file,String.raw`
$ErrorActionPreference = 'Stop'
. $env:OFFICE_TEST_MAIN
$script:running = $false
$script:starts = 0
$script:stops = 0
function Get-OfficeState {
    $ours = if ($script:running) { @{ Top = 1234; Pids = @(1234) } } else { $null }
    return @{ Ours = $ours; Launcher = $null; Foreign = $false; Unverified = $false }
}
function Get-LauncherChain { return @() }
function Test-ProcessAlive { return $true }
function Stop-ProcessTree { $script:stops++; return 0 }
function Wait-StopComplete { return $true }
function Test-InJob { return $false }
function Resolve-Yarn { return 'fixture' }
function Invoke-Prepare { return $true }
function Start-OfficeServer { $script:starts++; return 0 }

$idle = Stop-OfficeServer $env:OFFICE_TEST_ROOT 4396
$script:running = $true
$stop = Stop-OfficeServer $env:OFFICE_TEST_ROOT 4396
$restart = Invoke-Restart $env:OFFICE_TEST_ROOT
Write-Output ('@@RESULT@@' + (@{idle=$idle;stop=$stop;restart=$restart;starts=$script:starts;stops=$script:stops} | ConvertTo-Json -Compress))
`,'utf8');
  const result=spawnSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',file],{
   encoding:'utf8',timeout:30_000,
   env:{...process.env,OFFICE_PORT:'4396',OFFICE_TEST_MAIN:main,OFFICE_TEST_ROOT:dir},
  });
  const line=result.stdout?.split(/\r?\n/).find(value=>value.startsWith('@@RESULT@@'));
  assert.equal(result.status,0,result.stderr);
  assert.ok(line,result.stdout);
  assert.deepEqual(JSON.parse(line.slice('@@RESULT@@'.length)),{idle:0,stop:0,restart:0,starts:1,stops:2});
  assert.match(result.stdout,/Orca reader cleanup failed\./);
  assert.equal(readFileSync(canary,'utf8'),'fixture bytes');
 }finally{rmSync(dir,{recursive:true,force:true});}
});
