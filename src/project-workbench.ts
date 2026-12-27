import type {Session} from '../shared/contracts.ts';
import {publicDeclaredSurface} from '../shared/declared-surface.mjs';
import {uniqueSceneSessions} from './scene-identity.ts';
export const workbenchViews={all:'현재 목록 전체',review:'검사·실험',integration:'통합·빌드',failure:'마지막 실패 기록',production:'제작',reporting:'결과·인계',metadata:'Work 목록',
 app:'Codex 기록상 선언 · 앱',cli:'Codex 기록상 선언 · CLI',unknown:'Codex 기록상 선언 · 미확인'} as const;
export type WorkbenchView=keyof typeof workbenchViews;
/** Existing source/list filters only. Names/body are never stage or availability signals. */
export function projectWorkbenchRows(source:readonly Session[],listed:readonly Session[],view:WorkbenchView){
 if(!Array.isArray(source)||!Array.isArray(listed)||source.length>5000||listed.length>5000||!Object.hasOwn(workbenchViews,view))return [];
 const unique=uniqueSceneSessions(source),list=uniqueSceneSessions(listed),byId=new Map(unique.map(s=>[s.id,s]));
 return list.filter(s=>{const current=byId.get(s.id);return current&&current.projectId===s.projectId&&current.provider===s.provider&&['codex','claude','work'].includes(s.provider||'');}).filter(s=>{
  if(view==='app'||view==='cli'||view==='unknown'){
   return s.provider==='codex'&&(publicDeclaredSurface(s.declaredExecutionSurface,s.provider)?.kind??'unknown')===view;
  }
  if(view==='all')return true;if(s.provider==='work')return view==='metadata';if(view==='metadata')return false;
  if(view==='failure')return s.lastOutcome==='failed';const stage=s.stage&&['manual','command'].includes(s.stage.source)&&Number.isFinite(Date.parse(s.stage.occurredAt))?s.stage.stage:undefined;
  return view==='review'?stage==='review'||stage==='testing':view==='integration'?stage==='integration':view==='production'?stage==='production':stage==='reporting';
 });
}
