import type {Observation,Session,Snapshot} from '../shared/contracts.ts';
import type {AttentionIncident} from './attention-state.ts';
export const PERMISSION_SUMMARY='권한 요청 Hook 관측 · 승인·거절·실행 여부 미확인';
const token=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(v);
const packet=(key:unknown)=>typeof key==='string'?key.match(/^hook:([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/)?.[1]:undefined;
function clock(v:unknown){if(typeof v!=='string'||v.length>24||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(v)||!Number.isFinite(Date.parse(v)))return;const at=new Date(v).toISOString();return at.slice(0,19)===v.slice(0,19)?at:undefined;}
function names(projectId:string){return {projectName:'프로젝트 '+projectId,sessionName:'권한 요청 세션'};}
export function permissionIncident(snapshot:Snapshot,event:Observation&{seq:number},session:Session|undefined,context:{live:boolean;previous:number|undefined;reset:boolean;now:number;freshMs:number}):AttentionIncident|undefined{
 const uuid=packet(event.key),at=clock(event.occurredAt),observed=clock(event.observedAt);
 if(event.kind!=='permission.requested'||event.evidence?.source!=='hook'||event.evidence.lineOffset!==0||!uuid||!at||!token(event.projectId)||!token(event.sessionId)||!Number.isSafeInteger(event.seq)||event.seq<=0||!Number.isSafeInteger(snapshot.lastSeq)||event.seq>snapshot.lastSeq)return;
 if(session?.provider!=='claude'||session.projectId!==event.projectId||!snapshot.projects.some(p=>p?.id===event.projectId&&p.enabled===true))return;
 const fresh=!!observed&&[at,observed].every(value=>{const age=context.now-Date.parse(value);return age>=-5000&&age<=context.freshMs;});
 const identity=token(event.toolId)?'call:'+event.toolId:'packet:'+uuid;
 return {id:`permission:${event.projectId}:${event.sessionId}:${identity}`,kind:'permission',at,projectId:event.projectId,sessionId:event.sessionId,...names(event.projectId),past:!context.live||context.previous===undefined||context.reset||event.seq<=context.previous||event.evidence.historical!==false||!fresh,acknowledged:false,evidence:{key:'hook:'+uuid,seq:event.seq,source:'hook',file:uuid+'.json',lineOffset:0,summary:PERMISSION_SUMMARY}};
}
/** Browser storage is untrusted too; only restore the permission metadata contract. */
export function restorePermissionIncident(value:AttentionIncident):AttentionIncident|undefined{
 const uuid=packet(value.evidence?.key),at=clock(value.at);
 if(!uuid||!at||!token(value.projectId)||!token(value.sessionId)||!value.evidence||value.evidence.source!=='hook'||!Number.isSafeInteger(value.evidence.seq)||value.evidence.seq<=0||value.evidence.lineOffset!==0)return;
 const prefix=`permission:${value.projectId}:${value.sessionId}:`,suffix=value.id.startsWith(prefix)?value.id.slice(prefix.length):'';
 if(!(suffix==='packet:'+uuid||suffix.startsWith('call:')&&token(suffix.slice(5))))return;
 return {id:value.id,kind:'permission',at,projectId:value.projectId,sessionId:value.sessionId,...names(value.projectId),past:value.past,acknowledged:value.acknowledged,evidence:{key:'hook:'+uuid,seq:value.evidence.seq,source:'hook',file:uuid+'.json',lineOffset:0,summary:PERMISSION_SUMMARY}};
}
export function permissionNotification(incident:AttentionIncident){
 if(incident.kind!=='permission')return;
 return {title:'DevSpace · 권한 요청 관측',body:'원래 에이전트에서 확인하세요. 승인·거절·실행 여부는 미확인입니다.',tag:'permission:'+(packet(incident.evidence?.key)||'request')};
}
