import {unambiguousNamedRequests,type NamedRequest} from './tool-correspondence.ts';
import type {Snapshot} from './contracts.ts';
export const INPUT_REPORT_LIMIT=64*1024;
export type InputSource='user'|'project'|'local'|'unclassified';
export interface InputLayer {id:string;source:InputSource;sourceBasis:'file-location'|'explicit-selected-file';read:'readable'|'absent'|'unknown';format:'json-hooks'|'unknown';disableAllHooks:'true'|'false'|'not-provided'|'unknown';modelSetting:'declared'|'absent'|'unknown';events:{event:'PermissionRequest'|'SessionEnd';observer:'present'|'absent'|'unknown';otherHandlers:number|null}[];installation:{state:'unknown'|'none'|'same-installation-bytes'|'later-edits';backupVersion:1|2|null;adapterVersion:'unknown'|'2.0.0';restore:'original-if-unchanged-otherwise-owned-entries-only'}}
export interface InputDefinition {id:string;kind:'skill'|'agent';source:InputSource;read:'readable'|'absent'|'unknown';format:'markdown-frontmatter'|'unknown';declaredVersion:string;runtimeLoaded:'unknown'}
export interface InputDiagnosticsReport {schema:'devspace-input-diagnostics/v1';generatedAt:string;provider:'codex'|'claude';sourceScope:'explicit-selected-files';adapterVersion:'2.0.0';wireVersions:[1,2];effective:'unknown';layers:InputLayer[];definitions:InputDefinition[]}
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,allowed:string[])=>Object.keys(v).every(k=>allowed.includes(k))&&allowed.every(k=>Object.hasOwn(v,k));
const member=(v:unknown,values:readonly unknown[])=>values.includes(v),source=(v:unknown)=>member(v,['user','project','local','unclassified']),read=(v:unknown)=>member(v,['readable','absent','unknown']);
const count=(v:unknown)=>v===null||Number.isSafeInteger(v)&&Number(v)>=0&&Number(v)<=250000;
/** Strict, value-free report. Imported evidence never declares actual runtime effectiveness. */
export function parseInputDiagnosticsReport(raw:string):InputDiagnosticsReport{
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>INPUT_REPORT_LIMIT)throw Error('진단 보고서 크기 미확인');
 let v:unknown;try{v=JSON.parse(raw);}catch{throw Error('진단 보고서 JSON 형식 미확인');}
 const fail=()=>{throw Error('지원하는 값 없는 진단 보고서 형식·범위를 확인하지 못했습니다.');};
 if(!object(v)||!keys(v,['schema','generatedAt','provider','sourceScope','adapterVersion','wireVersions','effective','layers','definitions'])||v.schema!=='devspace-input-diagnostics/v1'||v.sourceScope!=='explicit-selected-files'||v.adapterVersion!=='2.0.0'||v.effective!=='unknown'||!member(v.provider,['claude','codex'])||JSON.stringify(v.wireVersions)!=='[1,2]'||typeof v.generatedAt!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v.generatedAt)||!Number.isFinite(Date.parse(v.generatedAt))||new Date(v.generatedAt).toISOString()!==v.generatedAt||!Array.isArray(v.layers)||v.layers.length>20||!Array.isArray(v.definitions)||v.definitions.length>20)fail();
 const value=v as unknown as InputDiagnosticsReport,ids=new Set<string>();
 for(const layer of value.layers){
  if(!object(layer)||!keys(layer,['id','source','sourceBasis','read','format','disableAllHooks','modelSetting','events','installation'])||typeof layer.id!=='string'||!/^layer-\d{1,2}$/.test(layer.id)||ids.has(layer.id)||!source(layer.source)||!member(layer.sourceBasis,['file-location','explicit-selected-file'])||(layer.source==='unclassified')!==(layer.sourceBasis==='explicit-selected-file')||!read(layer.read)||!member(layer.format,['json-hooks','unknown'])||!member(layer.disableAllHooks,['true','false','not-provided','unknown'])||!member(layer.modelSetting,['declared','absent','unknown'])||!Array.isArray(layer.events)||layer.events.length!==(value.provider==='claude'?2:1))fail();ids.add(layer.id);
  const events=new Set();for(const event of layer.events){if(!object(event)||!keys(event,['event','observer','otherHandlers'])||!member(event.event,value.provider==='claude'?['PermissionRequest','SessionEnd']:['SessionEnd'])||events.has(event.event)||!member(event.observer,['present','absent','unknown'])||!count(event.otherHandlers)||event.observer==='unknown'&&event.otherHandlers!==null)fail();events.add(event.event);}
  const i=layer.installation;if(!object(i)||!keys(i,['state','backupVersion','adapterVersion','restore'])||!member(i.state,['unknown','none','same-installation-bytes','later-edits'])||!member(i.backupVersion,[null,1,2])||!member(i.adapterVersion,['unknown','2.0.0'])||i.restore!=='original-if-unchanged-otherwise-owned-entries-only'||i.backupVersion!==2&&i.adapterVersion!=='unknown'||member(i.state,['none','unknown'])&&(i.backupVersion!==null||i.adapterVersion!=='unknown'))fail();
  if(layer.read!=='readable'&&layer.format!=='unknown'||layer.format==='unknown'&&(layer.disableAllHooks!=='unknown'||layer.modelSetting!=='unknown'||layer.events.some(e=>e.observer!=='unknown')||i.state!=='unknown')||member(i.state,['same-installation-bytes','later-edits'])&&!member(i.backupVersion,[1,2])||layer.events.some(e=>e.observer!=='unknown'&&e.otherHandlers===null))fail();
 }
 for(const d of value.definitions){if(!object(d)||!keys(d,['id','kind','source','read','format','declaredVersion','runtimeLoaded'])||typeof d.id!=='string'||!/^definition-\d{1,2}$/.test(d.id)||ids.has(d.id)||!member(d.kind,['skill','agent'])||!source(d.source)||!read(d.read)||!member(d.format,['markdown-frontmatter','unknown'])||d.runtimeLoaded!=='unknown'||typeof d.declaredVersion!=='string'||d.declaredVersion!=='unknown'&&!/^\d{1,4}\.\d{1,4}\.\d{1,4}(?:[-+][A-Za-z0-9.-]{1,40})?$/.test(d.declaredVersion)||(d.read!=='readable'||d.format==='unknown')&&d.declaredVersion!=='unknown'||d.read!=='readable'&&d.format!=='unknown')fail();ids.add(d.id);}
 return value;
}

export function compareInputDiagnostics(before:InputDiagnosticsReport, after:InputDiagnosticsReport) {
 if(before.provider!==after.provider || before.generatedAt>=after.generatedAt) return;
 const changed=(a:string,b:string)=>a==='unknown'||b==='unknown'?null:a!==b;
 const comparableSources=['user','project','local'] as const;
 const layers=comparableSources.flatMap(source=>{
  const previous=before.layers.filter(layer=>layer.source===source);
  const current=after.layers.filter(layer=>layer.source===source);
  if(previous.length!==1||current.length!==1||previous[0].format!=='json-hooks'||current[0].format!=='json-hooks')return [];
  const [a]=previous,[b]=current;
  const events=a.events.map(event=>{
   const next=b.events.find(item=>item.event===event.event);
   const observer=next?changed(event.observer,next.observer):null;
   return {event:event.event,changed:observer===null?null:observer||event.otherHandlers!==next?.otherHandlers};
  });
  return [{source,model:changed(a.modelSetting,b.modelSetting),disableAllHooks:changed(a.disableAllHooks,b.disableAllHooks),events}];
 });
 const definitionCounts=(report:InputDiagnosticsReport)=>report.definitions.reduce((counts,row)=>{
  if(row.kind==='skill')counts[row.read]++;
  return counts;
 },{readable:0,absent:0,unknown:0});
 return {layers,skills:{before:definitionCounts(before),after:definitionCounts(after)}};
}
const identity=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=1000&&v.trim()===v&&!/[\p{Cc}\p{Cf}]/u.test(v);
export function inputInvocationSummary(snapshot:Snapshot|null|undefined){
 const unknown={kind:'unknown' as const,skillRequests:null,agentRequests:null,legacyTaskRequests:null,structuredRequests:null,excluded:0};
 if(!snapshot||!Array.isArray(snapshot.sessions)||snapshot.sessions.length>5000||!Array.isArray(snapshot.events)||snapshot.events.length>10000)return unknown;
 const owners=new Map<string,typeof snapshot.sessions>();for(const s of snapshot.sessions)if(s&&identity(s.id))owners.set(s.id,[...(owners.get(s.id)||[]),s]);
 const keys=new Map<string,number>();for(const e of snapshot.events)if(e&&identity(e.key))keys.set(e.key,(keys.get(e.key)||0)+1);
 const calls:NamedRequest[]=[];let excluded=0;
 for(const e of snapshot.events){if(!e||e.kind!=='tool.started')continue;const owner=owners.get(e.sessionId);if(e.evidence?.source!=='claude')continue;if(owner?.length!==1||owner[0].provider!=='claude'||owner[0].projectId!==e.projectId){excluded++;continue;}
  if(!identity(e.toolId)||!identity(e.tool)){excluded++;continue;}
  calls.push({scope:JSON.stringify([e.projectId,e.sessionId,'claude']),toolId:e.toolId,tool:e.tool,...(identity(e.turnId)?{turn:e.turnId}:{}),damaged:!identity(e.key)||keys.get(e.key)!==1||e.turnId!==undefined&&!identity(e.turnId)});
 }
 const grouped=unambiguousNamedRequests(calls);excluded+=grouped.excluded;const tools=grouped.accepted.map(row=>row.tool);
 if(!tools.length)return {...unknown,excluded};return {kind:'bounded-claude-requests' as const,skillRequests:tools.filter(t=>t==='Skill').length||null,agentRequests:tools.filter(t=>t==='Agent').length||null,legacyTaskRequests:tools.filter(t=>t==='Task').length||null,structuredRequests:tools.length,excluded};
}
