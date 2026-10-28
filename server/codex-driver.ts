import {spawn,type ChildProcessWithoutNullStreams} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {StringDecoder} from 'node:string_decoder';
export interface RuntimeDriver {pid?:number;ready:Promise<void>;request(method:string,params:unknown):Promise<any>;notify(method:string,params:unknown):void;close():Promise<boolean>}
export type DriverFactory=(bin:string,cwd:string,event:(message:any)=>void,gone:()=>void)=>RuntimeDriver;
export class CodexDriver implements RuntimeDriver {
 private child:ChildProcessWithoutNullStreams;pid?:number;ready:Promise<void>;private readyResolve!:()=>void;private readyReject!:(e:Error)=>void;
 private pending=new Map<number,{resolve:(v:any)=>void;reject:(e:Error)=>void;timer:NodeJS.Timeout}>();private serial=0;private closed=false;private ended:Promise<void>;
 constructor(bin:string,cwd:string,event:(message:any)=>void,gone:()=>void){
  const worker=fileURLToPath(new URL('../scripts/codex-job.ps1',import.meta.url));
  this.child=spawn(path.join(process.env.SystemRoot||'C:/Windows','System32/WindowsPowerShell/v1.0/powershell.exe'),['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',worker,'-Executable',bin,'-WorkDir',cwd],{cwd,windowsHide:true,stdio:'pipe'});this.pid=this.child.pid;
  this.ready=new Promise((resolve,reject)=>{this.readyResolve=resolve;this.readyReject=reject;});void this.ready.catch(()=>{});
  const decoder=new StringDecoder('utf8');let buffer='';
  this.child.stdout.on('data',(chunk:Buffer)=>{
   buffer+=decoder.write(chunk);if(Buffer.byteLength(buffer)>1024*1024){void this.close();return;}
   let n:number;while((n=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,n);buffer=buffer.slice(n+1);let m:any;try{m=JSON.parse(line);}catch{continue;}
    if(m.method==='office/jobReady'){this.readyResolve();continue;}
    if(typeof m.id==='number'&&!m.method){const p=this.pending.get(m.id);if(p){clearTimeout(p.timer);this.pending.delete(m.id);m.error?p.reject(new Error('Codex RPC 거부')):p.resolve(m.result);}continue;}
    if(m.method&&m.id!==undefined){ // Approval/elicitation cannot escalate the fixed read-only policy.
     this.write({id:m.id,error:{code:-32601,message:'Interactive requests are disabled in Office read-only runs'}});continue;
    }
    try{event(m);}catch{void this.close();}
   }
  });this.child.stderr.resume();
  this.ended=new Promise(resolve=>{const rejectPending=()=>{this.readyReject(new Error('Codex worker 연결 오류'));for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(new Error('Codex 연결 종료'));}this.pending.clear();};const finish=()=>{if(this.closed)return;this.closed=true;rejectPending();resolve();gone();};this.child.on('error',()=>{rejectPending();if(!this.child.pid)finish();else gone();});this.child.once('close',finish);});
  this.child.stdin.on('error',()=>{});
 }
 private write(value:unknown){if(this.closed)throw new Error('Codex 연결 종료');this.child.stdin.write(JSON.stringify(value)+'\n');}
 request(method:string,params:unknown):Promise<any>{const id=++this.serial;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{this.pending.delete(id);reject(new Error('Codex RPC 응답 시간 초과'));},15000);this.pending.set(id,{resolve,reject,timer});try{this.write({id,method,params});}catch{clearTimeout(timer);this.pending.delete(id);reject(new Error('Codex 전송 실패'));}});}
 notify(method:string,params:unknown){this.write({method,params});}
 async close(){if(this.closed)return true;this.child.stdin.end();let timer:NodeJS.Timeout|undefined;const confirmed=await Promise.race([this.ended.then(()=>true),new Promise<false>(resolve=>{timer=setTimeout(()=>resolve(false),5000);})]);clearTimeout(timer);if(!confirmed)this.child.kill();return confirmed;}
}
