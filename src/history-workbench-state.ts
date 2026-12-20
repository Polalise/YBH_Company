import {readAnalysisDiagnostics} from './history-analysis-state.ts';
import {calendarDay} from '../shared/memory-policy.ts';
import type {ReplayReport,AnalysisReport,ContentSearchReport,RetentionPreview} from '../shared/history-workbench.ts';
const object=(v:unknown):v is Record<string,any>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=(v:unknown,max=2000):v is string=>typeof v==='string'&&v.length<=max&&!/[\p{Cc}\p{Cf}]/u.test(v);
const integer=(v:unknown,max=1000):v is number=>Number.isSafeInteger(v)&&Number(v)>=0&&Number(v)<=max;
const hash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const utc=(v:unknown):v is string=>typeof v==='string'&&v.length===24&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const fail=()=>{throw Error('이력 작업대 응답 형식을 확인하지 못했습니다.');};
function common(value:unknown,projectId:string,sourceVersion:string){if(!object(value)||value.version!==1||value.projectId!==projectId||value.sourceVersion!==sourceVersion||!utc(value.generatedAt))return fail();return value;}
export function readReplayReport(value:unknown,input:{projectId:string;expectedVersion:string;sessionId:string;provider:string;from:string;to:string}):ReplayReport{
 const v=common(value,input.projectId,input.expectedVersion);
 if(v.sessionId!==input.sessionId||v.provider!==input.provider||v.from!==input.from||v.to!==input.to||!hash(v.inputDigest)||v.partial!==true||!integer(v.recordCount)||!Array.isArray(v.frames)||v.frames.length!==v.recordCount+1)return fail();
 const frames=v.frames.map((f:unknown,index:number)=>{if(!object(f)||f.position!==index||!['unknown','active','returned','interrupted'].includes(f.phase)||!['reading','editing','executing','searching','planning','input','neutral'].includes(f.activity)||!integer(f.pendingToolCount)||!['succeeded','failed','unknown','not-recorded'].includes(f.lastOutcome)||!['planning','research','implementation','production','review','testing','integration','reporting','unknown'].includes(f.stage))return fail();if(index===0){if([f.seq,f.eventKind,f.occurredAt,f.observedAt,f.originalHistorical].some(value=>value!==null))return fail();}else if(!integer(f.seq,Number.MAX_SAFE_INTEGER)||f.seq<1||!utc(f.occurredAt)||!utc(f.observedAt)||typeof f.originalHistorical!=='boolean'||!['turn.started','turn.returned','turn.interrupted','tool.started','tool.completed','agent.progress','permission.requested','session.ended'].includes(f.eventKind))return fail();return {position:index,seq:f.seq,eventKind:f.eventKind,occurredAt:f.occurredAt,observedAt:f.observedAt,originalHistorical:f.originalHistorical,phase:f.phase,activity:f.activity,pendingToolCount:f.pendingToolCount,lastOutcome:f.lastOutcome,stage:f.stage};});
 return {version:1,sourceVersion:input.expectedVersion,projectId:input.projectId,sessionId:input.sessionId,provider:input.provider as ReplayReport['provider'],from:input.from,to:input.to,generatedAt:v.generatedAt,inputDigest:v.inputDigest,recordCount:v.recordCount,frames,partial:true,meaning:'저장 순번의 제한 메타데이터 논리 재계산 · 실제 과거/현재 상태·업무 완료 인증 아님'};
}
export function readAnalysisReport(value:unknown,input:{projectId:string;expectedVersion:string;sessionId:string;otherSessionId:string;provider:string;otherProvider:string;from:string;to:string}):AnalysisReport{
 const v=common(value,input.projectId,input.expectedVersion);if(v.from!==input.from||v.to!==input.to||v.partial!==true||!Array.isArray(v.sessions)||v.sessions.length!==2)return fail();
 const sessions=v.sessions.map((s:unknown,index:number)=>{if(!object(s)||s.sessionId!==(index?input.otherSessionId:input.sessionId)||s.provider!==(index?input.otherProvider:input.provider)||!hash(s.inputDigest)||!Array.isArray(s.targets)||s.targets.length>20)return fail();
  const counts:Record<string,number>={};for(const key of ['recordCount','requests','results','pairs','failed','succeeded','unknown','ambiguous','unpaired','failureThenSuccessMarkers','restored']){if(!integer(s[key]))return fail();counts[key]=s[key];}
  const targets=s.targets.map((t:unknown)=>{if(!object(t)||!text(t.name,200)||!integer(t.mentions,3000)||!integer(t.editingMentions,t.mentions))return fail();return {name:t.name,mentions:t.mentions,editingMentions:t.editingMentions};});
  return {provider:s.provider,sessionId:s.sessionId,...counts,targets,inputDigest:s.inputDigest,...(s.diagnostics!==undefined?{diagnostics:readAnalysisDiagnostics(s.diagnostics,{recordCount:s.recordCount,from:input.from,to:input.to,requests:s.requests,results:s.results})}:{})};
 });
 return {version:1,sourceVersion:input.expectedVersion,generatedAt:v.generatedAt,projectId:input.projectId,from:input.from,to:input.to,sessions:sessions as AnalysisReport['sessions'],partial:true,meaning:'같은 요청 기간·저장 버전의 제한 표본 비교 · 실제 재시도/복구·성공률·동일 파일 변경량 인증 아님'};
}
export function readContentSearch(value:unknown,input:{projectId:string;expectedVersion:string}):ContentSearchReport{
 const v=common(value,input.projectId,input.expectedVersion);if(!hash(v.generation)||!Array.isArray(v.hits)||v.hits.length>60||typeof v.partial!=='boolean'||!object(v.coverage))return fail();
 for(const key of ['documents','documentExcluded','notes','historyLoaded'])if(!integer(v.coverage[key],50000))return fail();for(const key of ['historyMore','truncated'])if(typeof v.coverage[key]!=='boolean')return fail();
 const hits=v.hits.map((h:unknown)=>{if(!object(h)||!['document','note','history'].includes(h.kind)||!text(h.id,1500)||!text(h.title,1000)||!text(h.source,2000)||!text(h.excerpt,2000)||!Array.isArray(h.classification)||h.classification.length>4||!h.classification.every((x:unknown)=>text(x,100)))return fail();
  if(h.kind==='document'&&(!hash(h.hash)||!integer(h.line,300000)||!text(h.section,180)||!/^docs\/[A-Za-z0-9_./-]+\.md$/.test(h.source)))return fail();
  if(h.forgetOn!==undefined&&(h.kind!=='note'||!calendarDay(h.forgetOn)))return fail();
  return {kind:h.kind,id:h.id,title:h.title,source:h.source,excerpt:h.excerpt,classification:[...h.classification],...(h.kind==='document'?{hash:h.hash,line:h.line,section:h.section}:{}),...(h.forgetOn?{forgetOn:h.forgetOn}:{})};
 });
 return {version:1,sourceVersion:input.expectedVersion,generatedAt:v.generatedAt,projectId:input.projectId,generation:v.generation,hits,coverage:{documents:v.coverage.documents,documentExcluded:v.coverage.documentExcluded,notes:v.coverage.notes,historyLoaded:v.coverage.historyLoaded,historyMore:v.coverage.historyMore,truncated:v.coverage.truncated},partial:v.partial,meaning:'별도 로컬 본문 허용 문서·수동 노트·정제 이력만 검색 · 미허용 원본/전체 사용자 홈/비공개 추론 검색 아님'};
}
export function readRetentionPreview(value:unknown,input:{projectId:string;expectedVersion:string;before:string}):RetentionPreview{
 const v=common(value,input.projectId,input.expectedVersion);if(v.before!==input.before||!integer(v.count,10000)||typeof v.more!=='boolean'||typeof v.token!=='string'||!v.token||v.token.length>200000||!utc(v.expiresAt)||!Array.isArray(v.preserves)||JSON.stringify(v.preserves)!==JSON.stringify(['sessions','board','directory','execution','backups']))return fail();
 return {version:1,sourceVersion:input.expectedVersion,generatedAt:v.generatedAt,projectId:input.projectId,before:input.before,count:v.count,more:v.more,token:v.token,expiresAt:v.expiresAt,preserves:['sessions','board','directory','execution','backups']};
}
export function reportText(value:ReplayReport|AnalysisReport){return ['읽기 전용 보관 근거 보고서',`형식: ${value.version}`,`프로젝트: ${value.projectId}`,`요청 기간(UTC): ${value.from} ~ ${value.to}`,`자료 버전: ${value.sourceVersion}`,`생성 시각: ${value.generatedAt}`,value.meaning,'부분 보관 자료이며 현재 활동·업무 완료 인증이 아닙니다.','',JSON.stringify(value,null,2)].join('\n');}
export type ReportFormat='json'|'text'|'md'|'csv'|'html';
export function exportReport(value:ReplayReport|AnalysisReport,format:ReportFormat){
 const plain=reportText(value),json=JSON.stringify(value,null,2);
 if(format==='json')return {text:json,type:'application/json',extension:'json'};
 if(format==='text')return {text:plain,type:'text/plain;charset=utf-8',extension:'txt'};
 if(format==='md'){const fence='`'.repeat(Math.max(3,...[...plain.matchAll(/`+/g)].map(m=>m[0].length+1)));return {text:'# 읽기 전용 보관 근거\n\n'+fence+'text\n'+plain+'\n'+fence+'\n',type:'text/markdown;charset=utf-8',extension:'md'};}
 if(format==='html'){const escaped=plain.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));return {text:'<!doctype html><html lang="ko"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>읽기 전용 보관 근거</title><style>body{font-family:system-ui;max-width:80rem;margin:2rem auto;padding:1rem}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><body><pre>'+escaped+'</pre></body></html>',type:'text/html;charset=utf-8',extension:'html'};}
 const cell=(v:unknown)=>{let s=typeof v==='string'?v:JSON.stringify(v);if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 const rows:unknown[][]=[];
 rows.push(['projectId','sourceVersion','from','to','partial','meaning','record']);
 const records='frames' in value?value.frames:value.sessions;
 for(const record of records)rows.push([value.projectId,value.sourceVersion,value.from,value.to,true,value.meaning,record]);
 return {text:rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n',type:'text/csv;charset=utf-8',extension:'csv'};
}
