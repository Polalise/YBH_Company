import {fork,type ChildProcess} from 'node:child_process';
import {mkdir,readdir,rm} from 'node:fs/promises';
import {basename,dirname,extname,join,resolve} from 'node:path';
import type {StorageIssue,StorageState} from '../shared/contracts.ts';

export interface BackupSettings {enabled:boolean;intervalMs:number;keep:number}
export const DEFAULT_BACKUP_SETTINGS:BackupSettings={enabled:true,intervalMs:24*60*60*1000,keep:7};
export const BACKUP_DIRECTORY='backups';
const WORKER_TIMEOUT_MS=10*60*1000;
const WORKER_BUSY_TIMEOUT_MS=5000;
const RETRY_MS=60*60*1000;
const MIN_DELAY_MS=1000;

type WorkerBackup={ok:true;vacuumMs:number;verifyMs:number;bytes:number};
type WorkerResult={integrity:'ok'|'corrupt'|'unavailable';checkMs?:number;issue?:StorageIssue;backup?:WorkerBackup};
type Generation={name:string;at:number};
export interface BackupOptions {
  file:string;settings:BackupSettings;onState?:(state:StorageState)=>void;
  log?:(line:string)=>void;workerFile?:URL;timeoutMs?:number;now?:()=>Date;
}

const stamp=(at:Date)=>at.toISOString().replace(/[-:.]/g,'');
function stampTime(value:string){
  const at=Date.parse(`${value.slice(0,4)}-${value.slice(4,6)}-${value.slice(6,8)}T${value.slice(9,11)}:${value.slice(11,13)}:${value.slice(13,15)}.${value.slice(15,18)}Z`);
  return Number.isFinite(at)?at:undefined;
}
export function backupPatterns(file:string){
  const stem=basename(file,extname(file)).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  return {
    generation:new RegExp(`^${stem}-(\\d{8}T\\d{9}Z)\\.sqlite$`),
    // SQLite may leave a rollback journal beside an interrupted output file.
    temporary:new RegExp(`^${stem}-\\d{8}T\\d{9}Z\\.sqlite\\.tmp(?:-journal|-wal|-shm)?$`),
  };
}
const issueOfFs=(error:unknown):StorageIssue=>{
  const code=(error as NodeJS.ErrnoException)?.code;
  return code==='ENOSPC'?'backup-disk-full':code==='EACCES'||code==='EPERM'||code==='EROFS'?'backup-permission':code==='EBUSY'?'backup-busy':'backup-failed';
};

// Backs up the file in a child process so that the observer's event loop never waits on it.
// A failure here only changes this state and the log; nothing propagates to the caller.
export class DbBackupManager {
  state:StorageState;
  private readonly file:string;private readonly directory:string;private readonly patterns:ReturnType<typeof backupPatterns>;private readonly active:boolean;
  private timer?:NodeJS.Timeout;private child?:ChildProcess;private inFlight?:Promise<StorageState>;private stopped=false;
  constructor(private options:BackupOptions){
    this.active=options.settings.enabled&&options.file!==':memory:';
    this.file=options.file===':memory:'?options.file:resolve(options.file);
    this.directory=join(dirname(this.file),BACKUP_DIRECTORY);
    this.patterns=backupPatterns(this.file);
    this.state=this.active?{integrity:'pending',backup:'pending',issues:[],generations:null}:{integrity:'disabled',backup:'disabled',issues:[],generations:null};
  }
  private now(){return this.options.now?.()||new Date();}
  private log(line:string){(this.options.log||console.error)(`[office] DB backup: ${line}`);}
  private publish(next:StorageState){this.state=next;try{this.options.onState?.(next);}catch{/* A display failure cannot affect the backup. */}}
  start(){if(this.active&&!this.stopped)void this.runOnce();}
  // Never rejects. Concurrent callers share the cycle already running.
  runOnce():Promise<StorageState>{
    if(!this.active||this.stopped)return Promise.resolve(this.state);
    this.inFlight??=this.cycle().catch(()=>{
      this.log('backup-failed (unexpected)');
      this.publish({...this.state,backup:'failed',issues:['backup-failed']});
      return RETRY_MS;
    }).then(delay=>{
      this.inFlight=undefined;
      if(!this.stopped){clearTimeout(this.timer);this.timer=setTimeout(()=>void this.runOnce(),Math.max(MIN_DELAY_MS,delay));this.timer.unref();}
      return this.state;
    });
    return this.inFlight;
  }
  async stop(){this.stopped=true;clearTimeout(this.timer);this.child?.kill('SIGKILL');await this.inFlight;}
  private async list(){
    const entries=await readdir(this.directory,{withFileTypes:true});
    const generations:Generation[]=[],temporary:string[]=[];
    for(const entry of entries){
      if(!entry.isFile())continue; // Directories and links are never ours, whatever they are called.
      const match=this.patterns.generation.exec(entry.name),at=match&&stampTime(match[1]);
      if(at!==null&&at!==undefined)generations.push({name:entry.name,at});
      else if(this.patterns.temporary.test(entry.name))temporary.push(entry.name);
    }
    return {generations:generations.sort((a,b)=>b.at-a.at),temporary};
  }
  private async removeTemporary(names:string[]){
    for(const name of names)await rm(join(this.directory,name),{force:true}).catch(()=>this.log('temporary file not removed'));
  }
  private async cycle():Promise<number>{
    const {intervalMs,keep}=this.options.settings,started=this.now();
    let generations:Generation[]=[],prepared:StorageIssue|undefined;
    try{
      await mkdir(this.directory,{recursive:true});
      const found=await this.list();generations=found.generations;
      await this.removeTemporary(found.temporary);
    }catch(error){prepared=issueOfFs(error);}
    // Restarts do not consume generations: otherwise a few restarts would rotate a week of history away.
    const age=generations.length?started.getTime()-generations[0].at:undefined;
    const due=age===undefined||age<0||age>=intervalMs;
    const name=`${basename(this.file,extname(this.file))}-${stamp(started)}.sqlite`;
    const target=due&&!prepared?{tmp:join(this.directory,`${name}.tmp`),final:join(this.directory,name)}:undefined;
    if(this.stopped)return RETRY_MS;
    const result=await this.work(target);
    if(this.stopped)return RETRY_MS;
    return this.settle(result,{prepared,generations,attempted:!!target,started,keep,intervalMs});
  }
  private async settle(result:WorkerResult,{prepared,generations,attempted,started,keep,intervalMs}:{prepared?:StorageIssue;generations:Generation[];attempted:boolean;started:Date;keep:number;intervalMs:number}){
    const base={...this.state,integrity:result.integrity==='ok'?'ok' as const:result.integrity,lastCheckAt:started.toISOString(),generations:prepared?null:generations.length,...(result.checkMs===undefined?{}:{lastCheckDurationMs:result.checkMs}),...(attempted?{lastBackupAttemptAt:started.toISOString()}:{}),...(generations[0]?{lastBackupAt:new Date(generations[0].at).toISOString()}:{})};
    if(result.integrity==='corrupt'){
      // Keep every generation: they may be the only copies from before the damage.
      this.log('database damage detected; backups and rotation are paused');
      this.publish({...base,backup:'blocked',issues:['integrity-corrupt','backup-blocked']});
      return Math.min(intervalMs,RETRY_MS);
    }
    if(result.integrity==='unavailable'||result.issue||prepared){
      const issue=result.issue||prepared||'backup-failed',issues:StorageIssue[]=result.integrity==='unavailable'?['integrity-unavailable','backup-blocked',issue]:['backup-failed',issue];
      await this.removeTemporaryQuietly();
      this.log(`${[...new Set(issues)].join(', ')}; observation continues`);
      this.publish({...base,backup:result.integrity==='unavailable'?'blocked':'failed',issues:[...new Set(issues)]});
      return Math.min(intervalMs,RETRY_MS);
    }
    if(!result.backup){
      this.publish({...base,backup:generations.length?'ok':'pending',issues:[]});
      return generations.length?generations[0].at+intervalMs-started.getTime():RETRY_MS;
    }
    const issues=await this.prune(keep);
    const remaining=await this.list().then(found=>found.generations.length).catch(()=>null);
    this.log(`completed in ${result.backup.vacuumMs}ms (check ${result.checkMs??'?'}ms, verify ${result.backup.verifyMs}ms, ${result.backup.bytes} bytes)`);
    this.publish({...base,backup:'ok',issues,generations:remaining,lastBackupAt:started.toISOString(),lastBackupDurationMs:result.backup.vacuumMs});
    return intervalMs;
  }
  private async removeTemporaryQuietly(){
    await this.list().then(found=>this.removeTemporary(found.temporary)).catch(()=>{});
  }
  // Only called after a new generation is on disk, so rotation can never leave fewer good copies than it found.
  private async prune(keep:number):Promise<StorageIssue[]>{
    try{
      const {generations}=await this.list();
      for(const old of generations.slice(keep))await rm(join(this.directory,old.name));
      return [];
    }catch{this.log('backup-prune-failed');return ['backup-prune-failed'];}
  }
  private work(backup?:{tmp:string;final:string}){
    return new Promise<WorkerResult>(done=>{
      let result:WorkerResult|undefined,timedOut=false;
      const finish=()=>{clearTimeout(timer);this.child=undefined;done(result||{integrity:'unavailable',issue:timedOut?'backup-timeout':'backup-failed'});};
      let timer:NodeJS.Timeout|undefined;
      try{
        // Explicit execArgv keeps the worker out of the tsx loader; it only needs node:sqlite.
        const child=this.child=fork(this.options.workerFile||new URL('./db-backup-worker.mjs',import.meta.url),[],{execArgv:['--max-old-space-size=64'],stdio:['ignore','ignore','ignore','ipc'],windowsHide:true});
        timer=setTimeout(()=>{timedOut=true;child.kill('SIGKILL');},this.options.timeoutMs??WORKER_TIMEOUT_MS);
        child.once('message',message=>{result=message as WorkerResult;});
        child.once('error',()=>{child.kill('SIGKILL');});
        child.once('close',finish);
        child.send({file:this.file,busyTimeout:WORKER_BUSY_TIMEOUT_MS,backup},error=>{if(error)child.kill('SIGKILL');});
      }catch{finish();}
    });
  }
}
