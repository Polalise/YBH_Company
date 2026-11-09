import {toolAttentionIncident,legacyToolAttentionId} from './tool-attention.ts';
import {permissionIncident,restorePermissionIncident} from './permission-attention.ts';
import type {Observation,Snapshot} from '../shared/contracts.ts';

export const attentionKinds=['input','permission','failure','disconnected','recovered'] as const;
export type AttentionKind=typeof attentionKinds[number];
export const attentionLabels:Record<AttentionKind,string>={input:'입력 요청',permission:'권한 요청 관측',failure:'도구 실패',disconnected:'연결 단절',recovered:'연결 복구'};
export type AttentionPreferences=Record<AttentionKind,{browser:boolean;sound:boolean}>;
export interface AttentionIncident{
  id:string;kind:AttentionKind;at:string;projectId?:string;projectName:string;sessionId?:string;sessionName?:string;
  past:boolean;acknowledged:boolean;
  evidence?:{key:string;seq:number;source:string;file:string;lineOffset:number;summary:string};
}
export interface AttentionSaved{version:1;incidents:AttentionIncident[];seen:string[];preferences:AttentionPreferences}
export const ATTENTION_LIMIT=200,SEEN_LIMIT=2000,FRESH_MS=120000;
export const defaultPreferences=():AttentionPreferences=>Object.fromEntries(attentionKinds.map(kind=>[kind,{browser:false,sound:false}])) as AttentionPreferences;
export const attentionStorageKey=(scope:string)=>`devspace:attention:v1:${encodeURIComponent(scope.replaceAll('\\','/').toLowerCase())}`;
const short=(value:unknown,max=500):value is string=>typeof value==='string'&&value.length<=max;
const validIncident=(v:any):v is AttentionIncident=>!!v&&short(v.id,1500)&&attentionKinds.includes(v.kind)&&short(v.at)&&Number.isFinite(Date.parse(v.at))&&short(v.projectName)&&
  (v.projectId===undefined||short(v.projectId))&&(v.sessionId===undefined||short(v.sessionId))&&(v.sessionName===undefined||short(v.sessionName))&&typeof v.past==='boolean'&&typeof v.acknowledged==='boolean'&&
  (!v.evidence||(short(v.evidence.key,1000)&&Number.isSafeInteger(v.evidence.seq)&&short(v.evidence.source)&&short(v.evidence.file,2000)&&Number.isSafeInteger(v.evidence.lineOffset)&&short(v.evidence.summary,2000)));
export function parseAttention(raw:string|null):AttentionSaved{
  const empty:AttentionSaved={version:1,incidents:[],seen:[],preferences:defaultPreferences()};
  if(!raw)return empty;
  try{const value=JSON.parse(raw);if(value.version!==1)return empty;
    empty.incidents=Array.isArray(value.incidents)?value.incidents.filter(validIncident).flatMap((item:AttentionIncident)=>{if(item.kind!=='permission')return [item];const clean=restorePermissionIncident(item);return clean?[clean]:[];}).slice(-ATTENTION_LIMIT):[];
    empty.seen=Array.isArray(value.seen)?value.seen.filter((v:unknown)=>short(v,1500)).slice(-SEEN_LIMIT):[];
    for(const kind of attentionKinds)if(value.preferences?.[kind])empty.preferences[kind]={browser:value.preferences[kind].browser===true,sound:value.preferences[kind].sound===true};
  }catch{/* A blocked or corrupt preference never prevents observation. */}
  return empty;
}
function eventKind(e:Observation):AttentionKind|undefined{
  if(!e||typeof e!=='object')return;
  if(e.kind==='permission.requested'&&e.evidence?.source==='hook')return 'permission';
  if(e.kind==='tool.completed'&&e.outcome==='failed')return 'failure';
  // Only an observed request counts: a manual stage assignment or session summary does not.
  if(e.kind==='tool.started'&&e.activity==='input')return 'input';
}
export function alertable(incident:AttentionIncident,foreground:boolean){return foreground&&!incident.past&&!incident.acknowledged;}

/** One ledger for both surfaces. Baselines and replay never dispatch old events. */
export class AttentionLedger{
  saved:AttentionSaved;private seen:Set<string>;private frontier:number|undefined;private online:boolean|undefined;private hadOnline=false;private hiddenDisconnect=false;
  constructor(saved=parseAttention(null)){this.saved=saved;this.seen=new Set([...saved.seen,...saved.incidents.map(i=>i.id)]);}
  private add(incident:AttentionIncident){
    if(this.seen.has(incident.id))return false;
    const legacy=legacyToolAttentionId(incident),legacySeen=legacy!==undefined&&this.seen.has(legacy);
    this.seen.add(incident.id);if(!legacySeen)this.saved.incidents=[...this.saved.incidents,incident].slice(-ATTENTION_LIMIT);
    this.saved.seen=[...this.seen].slice(-SEEN_LIMIT);this.seen=new Set(this.saved.seen);return !legacySeen;
  }
  snapshot(snapshot:Snapshot,live:boolean,now=Date.now()):AttentionIncident[]{
    const alerts:AttentionIncident[]=[];
    if(!snapshot||!Array.isArray(snapshot.sessions)||!Array.isArray(snapshot.projects)||!Array.isArray(snapshot.events)||snapshot.sessions.length>5000||snapshot.projects.length>5000||snapshot.events.length>10000||!Number.isSafeInteger(snapshot.lastSeq)||snapshot.lastSeq<0)return alerts;
    const previous=this.frontier;
    const reset=previous!==undefined&&snapshot.lastSeq<previous;
    const sessions=new Map<string,Snapshot['sessions'][number]>(),ambiguous=new Set<string>();
    for(const session of snapshot.sessions){if(!session||typeof session.id!=='string')continue;if(sessions.has(session.id))ambiguous.add(session.id);else sessions.set(session.id,session);}
    for(const id of ambiguous)sessions.delete(id);
    const toolIncidents=new Map<string,AttentionIncident>();
    const permissions=new Map<string,AttentionIncident>();
    for(const e of snapshot.events){const kind=eventKind(e);if(!kind)continue;
      if(kind==='permission'){
        if(snapshot.projects.filter(p=>p?.id===e.projectId).length!==1)continue;
        const next=permissionIncident(snapshot,e,sessions.get(e.sessionId),{live,previous,reset,now,freshMs:FRESH_MS});
        if(next){const previousCopy=permissions.get(next.id);if(previousCopy){const earliest=previousCopy.at<=next.at?previousCopy:next;permissions.set(next.id,{...earliest,past:previousCopy.past||next.past});}else permissions.set(next.id,next);}
        continue;
      }
      const next=toolAttentionIncident(snapshot,e,sessions.get(e.sessionId),{live,previous,reset,now,freshMs:FRESH_MS});
      if(next){const old=toolIncidents.get(next.id);if(old){const earliest=old.at<next.at||old.at===next.at&&old.evidence!.seq<=next.evidence!.seq?old:next;toolIncidents.set(next.id,{...earliest,past:old.past||next.past});}else toolIncidents.set(next.id,next);}
    }
    for(const incident of toolIncidents.values())if(this.add(incident)&&!incident.past)alerts.push(incident);
    // A replay copy of the same call keeps the entire batch quiet, independently of event order.
    for(const incident of permissions.values())if(this.add(incident)&&!incident.past)alerts.push(incident);
    this.frontier=snapshot.lastSeq;
    return alerts;
  }
  connection(online:boolean,now=Date.now(),foreground=true):AttentionIncident[]{
    const previous=this.online;this.online=online;
    if(!this.hadOnline){this.hadOnline=online;return [];}
    if(previous===undefined||previous===online)return [];
    const past=!foreground||(online&&this.hiddenDisconnect);
    this.hiddenDisconnect=online?false:!foreground;
    const incident:AttentionIncident={id:`connection:${now}:${globalThis.crypto.randomUUID()}`,kind:online?'recovered':'disconnected',at:new Date(now).toISOString(),projectName:'전체 관제',past,acknowledged:false};
    this.add(incident);return [incident];
  }
  acknowledge(id:string,value=true){this.saved.incidents=this.saved.incidents.map(i=>i.id===id?{...i,acknowledged:value}:i);}
}
