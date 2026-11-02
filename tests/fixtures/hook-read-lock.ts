import{spawn}from'node:child_process';
import{randomUUID}from'node:crypto';
import path from'node:path';
import os from'node:os';
import assert from'node:assert/strict';
// Only an already-created packet beneath its owned temporary test root can be leased.
export async function lockHookRead(root:string,file:string,mode:'read-block'|'delete-block'='read-block'){
 assert.equal(process.platform,'win32');assert(['read-block','delete-block'].includes(mode));root=path.resolve(root);file=path.resolve(file);
 assert.equal(path.dirname(root).toLowerCase(),os.tmpdir().toLowerCase());
 assert(path.basename(root).startsWith('office-'));
 assert(/^[a-f0-9-]{36}\.json$/.test(path.basename(file)));
 assert(file.toLowerCase().startsWith((root+path.sep).toLowerCase()));
 const nonce=randomUUID();
 const script=String.raw`$ErrorActionPreference='Stop'; $p=[IO.Path]::GetFullPath($env:YBH_HOOK_TEST_PACKET); $r=[IO.Path]::GetFullPath($env:YBH_HOOK_TEST_ROOT)+[IO.Path]::DirectorySeparatorChar; if(-not $p.StartsWith($r,[StringComparison]::OrdinalIgnoreCase)){throw 'test path outside owned root'}; $share=if($env:YBH_HOOK_TEST_MODE -eq 'read-block'){[IO.FileShare]::Delete}elseif($env:YBH_HOOK_TEST_MODE -eq 'delete-block'){[IO.FileShare]::Read}else{throw 'unknown test share mode'}; $h=[IO.File]::Open($p,[IO.FileMode]::Open,[IO.FileAccess]::ReadWrite,$share); try { [Console]::Out.WriteLine((@{pid=$PID;nonce=$env:YBH_HOOK_TEST_NONCE;file=$p;mode=$env:YBH_HOOK_TEST_MODE}|ConvertTo-Json -Compress)); $t=[Console]::In.ReadLineAsync(); if(-not $t.Wait(15000)){throw 'test lease release timeout'}; if($t.Result -ne ('release '+$env:YBH_HOOK_TEST_NONCE)){throw 'test lease release mismatch'} } finally { $h.Dispose() }`;
 const child=spawn('powershell.exe',['-NoLogo','-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,env:{...process.env,YBH_HOOK_TEST_ROOT:root,YBH_HOOK_TEST_PACKET:file,YBH_HOOK_TEST_NONCE:nonce,YBH_HOOK_TEST_MODE:mode},stdio:['pipe','pipe','pipe']});
 let stdout='',stderr='';child.stdin.on('error',()=>{});
 const closed=new Promise<{code:number|null;signal:NodeJS.Signals|null}>(resolve=>child.once('close',(code,signal)=>resolve({code,signal})));
 child.stderr.on('data',b=>stderr+=b);
 let ready:any;
 try{
  ready=await new Promise<any>((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('owned lock readiness timeout: '+stderr)),10000);
   child.once('error',e=>{clearTimeout(timer);reject(e)});
   child.stdout.on('data',b=>{stdout+=b;if(stdout.includes('\n')){clearTimeout(timer);try{resolve(JSON.parse(stdout.split(/\r?\n/)[0]));}catch(e){reject(e)}}});
   child.once('exit',code=>{if(!stdout.includes('\n')){clearTimeout(timer);reject(Error('owned lock early exit '+code+': '+stderr))}});
  });
  assert.equal(ready.mode,mode);assert.equal(ready.pid,child.pid);assert.equal(ready.nonce,nonce);assert.equal(path.resolve(ready.file),file);
 }catch(error){child.stdin.end('release '+nonce+'\n');await closed;throw error;}
 let release:Promise<{code:number|null;signal:NodeJS.Signals|null;stdout:string;stderr:string}>|undefined;
 return{identity:{pid:child.pid,nonce,file,root,mode},release(){return release??=(async()=>{child.stdin.end('release '+nonce+'\n');const result=await closed;assert.equal(result.code,0,stderr);assert.equal(result.signal,null);return{...result,stdout,stderr};})();}};
}
