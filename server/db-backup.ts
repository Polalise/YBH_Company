import {fork,type ChildProcess} from 'node:child_process';
import {mkdir,readdir,rm,stat} from 'node:fs/promises';
import {basename,dirname,extname,join,resolve} from 'node:path';
import type {StorageIssue,StorageState} from '../shared/contracts.ts';

export interface BackupSettings {enabled:boolean;intervalMs:number;keep:number}
export const DEFAULT_BACKUP_SETTINGS:BackupSettings={enabled:true,intervalMs:24*60*60*1000,keep:7};
export const BACKUP_DIRECTORY='backups';
const WORKER_TIMEOUT_MS=10*60*1000;
const WORKER_BUSY_TIMEOUT_MS=5000;
const RETRY_MS=60*60*1000;
const MIN_DELAY_MS=1000;
// While rotation is held back by a shrink, at most this many times `keep` generations accumulate.
const SHRUNK_CAP_FACTOR=2;

type WorkerBackup={ok:true;vacuumMs:number;verifyMs:number;bytes:number;suffix:number};
type WorkerResult={integrity:'ok'|'corrupt'|'unavailable';checkMs?:number;issue?:StorageIssue;backup?:WorkerBackup};
type Generation={name:string;at:number;suffix:number};
type BackupTarget={tmp:string;finalStem:string;suffix:number};
export interface BackupOptions {
  file:string;settings:BackupSettings;onState?:(state:StorageState)=>void;
  log?:(line:string)=>void;workerFile?:URL;timeoutMs?:number;now?:()=>Date;
}

// A database recreated from nothing is valid and passes quick_check, so size is the only signal that it lost its contents.
const isShrunk=(bytes:number,largest:number)=>bytes*2<largest;
const stamp=(at:Date)=>at.toISOString().replace(/[-:.]/g,'');
function stampTime(value:string){
  const at=Date.parse(`${value.slice(0,4)}-${value.slice(4,6)}-${value.slice(6,8)}T${value.slice(9,11)}:${value.slice(11,13)}:${value.slice(13,15)}.${value.slice(15,18)}Z`);
  return Number.isFinite(at)?at:undefined;
}
export function backupPatterns(file:string){
  const stem=basename(file,extname(file)).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  return {
    generation:new RegExp(`^${stem}-(\\d{8}T\\d{9}Z)(?:-([1-9]\\d{0,8}))?\\.sqlite$`),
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
      if(match&&at!==null&&at!==undefined)generations.push({name:entry.name,at,suffix:Number(match[2]??0)});
      else if(this.patterns.temporary.test(entry.name))temporary.push(entry.name);
    }
    return {generations:generations.sort((a,b)=>b.at-a.at||b.suffix-a.suffix),temporary};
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
    const stem=`${basename(this.file,extname(this.file))}-${stamp(started)}`;
    const sameTime=generations.find(generation=>generation.at===started.getTime());
    const target=due&&!prepared?{tmp:join(this.directory,`${stem}.sqlite.tmp`),finalStem:join(this.directory,stem),suffix:sameTime?sameTime.suffix+1:0}:undefined;
    if(this.stopped)return RETRY_MS;
    const result=await this.work(target);
    if(this.stopped)return RETRY_MS;
    return this.settle(result,{prepared,generations,attempted:!!target,stem,started,keep,intervalMs});
  }
  private async settle(result:WorkerResult,{prepared,generations,attempted,stem,started,keep,intervalMs}:{prepared?:StorageIssue;generations:Generation[];attempted:boolean;stem:string;started:Date;keep:number;intervalMs:number}){
    const base={...this.state,integrity:result.integrity==='ok'?'ok' as const:result.integrity,lastCheckAt:started.toISOString(),generations:prepared?null:generations.length,...(result.checkMs===undefined?{}:{lastCheckDurationMs:result.checkMs}),...(attempted?{lastBackupAttemptAt:started.toISOString()}:{}),...(generations[0]?{lastBackupAt:new Date(generations[0].at).toISOString()}:{})};
    if(result.integrity==='corrupt'){
      // Keep every generation: they may be the only copies from before the damage.
      this.log('database damage detected; backups and rotation are paused');
      this.publish({...base,backup:'blocked',issues:['integrity-corrupt','backup-blocked']});
      return Math.min(intervalMs,RETRY_MS);
    }
    if(result.integrity==='unavailable'||result.issue||prepared){
      const issue=result.issue||prepared||'backup-failed';
      await this.removeTemporaryQuietly();
      // A failed attempt says nothing about the generations on disk, so it must not lower an open shrink warning.
      const issues:StorageIssue[]=[...(result.integrity==='unavailable'?['integrity-unavailable','backup-blocked',issue] as StorageIssue[]:['backup-failed',issue] as StorageIssue[]),...await this.shrinkIssues()];
      this.log(`${[...new Set(issues)].join(', ')}; observation continues`);
      this.publish({...base,backup:result.integrity==='unavailable'?'blocked':'failed',issues:[...new Set(issues)]});
      return Math.min(intervalMs,RETRY_MS);
    }
    if(!result.backup){
      // Re-derived from disk so a restart neither hides the warning nor needs a new backup to clear it.
      this.publish({...base,backup:generations.length?'ok':'pending',issues:await this.shrinkIssues()});
      return generations.length?generations[0].at+intervalMs-started.getTime():RETRY_MS;
    }
    const {suffix}=result.backup;
    const issues=await this.rotate(`${stem}${suffix?`-${suffix}`:''}.sqlite`,keep);
    const remaining=await this.list().then(found=>found.generations.length).catch(()=>null);
    this.log(`completed in ${result.backup.vacuumMs}ms (check ${result.checkMs??'?'}ms, verify ${result.backup.verifyMs}ms, ${result.backup.bytes} bytes)`);
    this.publish({...base,backup:'ok',issues,generations:remaining,lastBackupAt:started.toISOString(),lastBackupDurationMs:result.backup.vacuumMs});
    return intervalMs;
  }
  private async removeTemporaryQuietly(){
    await this.list().then(found=>this.removeTemporary(found.temporary)).catch(()=>{});
  }
  private async sized(){
    const {generations}=await this.list();
    return Promise.all(generations.map(async generation=>({...generation,bytes:(await stat(join(this.directory,generation.name))).size})));
  }
  private async shrinkIssues():Promise<StorageIssue[]>{
    try{
      const [newest,...others]=await this.sized();
      return newest&&isShrunk(newest.bytes,Math.max(0,...others.map(other=>other.bytes)))?['backup-shrunk']:[];
    }catch{this.log('generation sizes unavailable');return [];}
  }
  // Only called after a new generation is on disk, so rotation can never leave fewer good copies than it found.
  // The new file is named explicitly: with a clock moved backwards it sorts as the oldest.
  private async rotate(created:string,keep:number):Promise<StorageIssue[]>{
    try{
      const sized=await this.sized(),others=sized.filter(generation=>generation.name!==created);
      const bytes=sized.find(generation=>generation.name===created)?.bytes;
      if(bytes===undefined)throw new Error('New generation is missing');
      const largest=Math.max(0,...others.map(other=>other.bytes));
      if(!isShrunk(bytes,largest)){
        // A hold may have left small generations behind; they go first so that ending it cannot cost the larger copies.
        const oldestFirst=[...others].reverse();
        const removal=[...oldestFirst.filter(other=>isShrunk(other.bytes,largest)),...oldestFirst.filter(other=>!isShrunk(other.bytes,largest))];
        for(const old of removal.slice(0,Math.max(0,sized.length-keep)))await rm(join(this.directory,old.name));
        return [];
      }
      // Hold rotation back: the larger generations may be the only copies of the lost contents.
      // Past the cap, only the oldest small generations make room, so the larger ones are never the ones removed.
      this.log(`backup-shrunk: new generation ${bytes} bytes, largest ${largest} bytes; rotation is paused`);
      const excess=Math.max(0,sized.length-keep*SHRUNK_CAP_FACTOR);
      for(const old of others.filter(other=>isShrunk(other.bytes,largest)).reverse().slice(0,excess))await rm(join(this.directory,old.name));
      return ['backup-shrunk'];
    }catch{this.log('backup-prune-failed');return ['backup-prune-failed'];}
  }
  private work(backup?:BackupTarget){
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
