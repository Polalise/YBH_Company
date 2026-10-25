import { DatabaseSync } from 'node:sqlite';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { OfficeConfig,Session } from '../shared/contracts.ts';
import { SQLITE_BUSY_TIMEOUT_MS } from './store.ts';

export interface WorkCatalogState { status:'watching'|'unavailable'|'error'; sessions:number; error?:string }
// Desktop catalog metadata only. Never read conversation bodies, credentials or turn outputs.
export async function readWorkCatalog(config:OfficeConfig,codexHome:string):Promise<{sessions:Session[];state:WorkCatalogState}>{
  const file=join(codexHome,'sqlite','codex-dev.db');
  let db:DatabaseSync|undefined;
  try{
    if(!await stat(file).catch((e:NodeJS.ErrnoException)=>{if(e.code==='ENOENT')return undefined;throw e;}))return {sessions:[],state:{status:'unavailable',sessions:0}};
    db=new DatabaseSync(file,{readOnly:true,timeout:SQLITE_BUSY_TIMEOUT_MS});
    const query=db.prepare(`SELECT thread_id,display_title,source_updated_at,project_id FROM local_thread_catalog
      WHERE source_kind='chatgpt' AND conversation_origin='tpp' AND missing_candidate=0 AND project_id=?
      ORDER BY source_updated_at DESC LIMIT ?`);
    const sessions:Session[]=[];
    for(const project of config.projects.filter(p=>p.enabled)){
      const rows=(project.workProjectIds||[]).flatMap(id=>query.all(id,config.observer.maxSessionsPerProject)) as {thread_id:string;display_title:string;source_updated_at:number;project_id:string}[];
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
  finally{db?.close();}
}
