import { fork } from 'node:child_process';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { OfficeConfig,Session } from '../shared/contracts.ts';
import { SQLITE_BUSY_TIMEOUT_MS } from './store.ts';

export interface WorkCatalogState { status:'watching'|'unavailable'|'error'; sessions:number; error?:string }
export const WORK_CATALOG_TIMEOUT_MS=2500;
type CatalogRow={thread_id:string;display_title:string;source_updated_at:number;project_id:string};
type CatalogResult={projects:{id:string;rows:CatalogRow[]}[];error?:boolean};
export async function readCatalogRows(file:string,config:OfficeConfig,options:{readerFile?:URL;timeoutMs?:number}={}):Promise<CatalogResult>{
  const projects=config.projects.filter(p=>p.enabled).map(p=>({id:p.id,ids:p.workProjectIds||[]}));
  // An OS process can be killed even while SQLite is busy in native code; JS timers cannot interrupt DatabaseSync.
  const reader=fork(options.readerFile||new URL('./work-reader.mjs',import.meta.url),[],{execArgv:['--max-old-space-size=32'],stdio:['ignore','ignore','ignore','ipc'],windowsHide:true});
  const closed=new Promise<void>(resolve=>reader.once('close',()=>resolve()));
  try{return await new Promise<CatalogResult>((resolve,reject)=>{
    const fail=()=>reject(new Error('Work catalog unavailable'));
    const timer=setTimeout(fail,options.timeoutMs??WORK_CATALOG_TIMEOUT_MS);
    const finish=()=>clearTimeout(timer);
    reader.once('message',(message:CatalogResult)=>{finish();message.error?fail():resolve(message);});
    reader.once('error',()=>{finish();fail();});reader.once('exit',()=>{finish();fail();});
    reader.send({file,projects,limit:config.observer.maxSessionsPerProject,busyTimeout:SQLITE_BUSY_TIMEOUT_MS},error=>{if(error){finish();fail();}});
  });}finally{reader.kill('SIGKILL');await closed;}
}
// Desktop catalog metadata only. Never read conversation bodies, credentials or turn outputs.
export async function readWorkCatalog(config:OfficeConfig,codexHome:string):Promise<{sessions:Session[];state:WorkCatalogState}>{
  const file=join(codexHome,'sqlite','codex-dev.db');
  try{
    if(!await stat(file).catch((e:NodeJS.ErrnoException)=>{if(e.code==='ENOENT')return undefined;throw e;}))return {sessions:[],state:{status:'unavailable',sessions:0}};
    const result=await readCatalogRows(file,config);
    const sessions:Session[]=[];
    for(const project of result.projects){
      const rows=project.rows;
      const seen=new Set<string>();
      for(const row of rows.sort((a,b)=>b.source_updated_at-a.source_updated_at)){
        if(seen.has(row.thread_id)||seen.size>=config.observer.maxSessionsPerProject)continue;
        if(typeof row.thread_id!=='string'||!row.thread_id||!Number.isFinite(row.source_updated_at)||row.source_updated_at<=0)continue;
        const updated=new Date(row.source_updated_at*1000);if(!Number.isFinite(updated.getTime()))continue;
        seen.add(row.thread_id);
        sessions.push({id:`work:${row.thread_id}`,provider:'work',title:typeof row.display_title==='string'?row.display_title.slice(0,300):'Work 대화',projectId:project.id,
          checkout:'',version:'목록 메타데이터',phase:'unknown',activity:'neutral',summary:'Work 대화 목록 · 실행 상태 미확인',
          lastEventAt:updated.toISOString(),lastObservedAt:new Date().toISOString(),activeTools:{}});
      }
    }
    return {sessions,state:{status:'watching',sessions:sessions.length}};
  }catch{return {sessions:[],state:{status:'error',sessions:0,error:'Work 대화 목록을 읽을 수 없습니다. 데스크톱 앱의 로컬 목록 형식 또는 접근 상태를 확인해야 합니다.'}};}
}
