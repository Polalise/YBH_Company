import {validRetainedAttention} from './attention-retained.ts';
import {canonicalObservationTime} from './attention-time.ts';
import {permissionIncident,restorePermissionIncident} from './permission-attention.ts';
import {eventOwnedBy,isEventIdentifier,uniqueOwnerIndex} from './session-events.ts';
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
const validIncident=validRetainedAttention;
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
function eventKind(e:Observation):'input'|'failure'|'permission'|undefined{
  if(e.kind==='permission.requested'&&e.evidence?.source==='hook')return 'permission';
  if(e.kind==='tool.completed'&&e.outcome==='failed')return 'failure';
  // Only an observed request counts: a manual stage assignment or session summary does not.
  if(e.kind==='tool.started'&&e.activity==='input')return 'input';
}
const legacyId=(kind:'input'|'failure',sessionId:string,key:string)=>`${kind}:${sessionId}:${key}`;
const ordinaryId=(kind:'input'|'failure',projectId:string,sessionId:string,source:string,key:string)=>
  'tool:'+JSON.stringify([kind,projectId,sessionId,source,key]);
export function alertable(incident:AttentionIncident,foreground:boolean){return foreground&&!incident.past&&!incident.acknowledged;}

// A truncated scope could hide a second owner or the replay copy of a live event.
export function withinAttentionLimits(snapshot:Snapshot){
  return Array.isArray(snapshot.projects)&&snapshot.projects.length<=1000&&
    Array.isArray(snapshot.sessions)&&snapshot.sessions.length<=5000&&
    Array.isArray(snapshot.events)&&snapshot.events.length<=10000;
}

/** One ledger for both surfaces. Baselines and replay never dispatch old events. */
export class AttentionLedger{
  saved:AttentionSaved;private seen:Set<string>;private frontier:number|undefined;private online:boolean|undefined;private hadOnline=false;private hiddenDisconnect=false;
  constructor(saved=parseAttention(null)){
    this.saved=saved;this.seen=new Set(saved.seen);
    // Scope old deduplication keys only when retained evidence identifies the owner.
    // Keep the original incident ID for acknowledgement and navigation.
    for(const {id,kind,projectId,sessionId,evidence} of saved.incidents){
      if((kind==='input'||kind==='failure')&&isEventIdentifier(projectId,500)&&isEventIdentifier(sessionId,500)&&
         evidence&&isEventIdentifier(evidence.key)&&
         (evidence.source==='rollout'||evidence.source==='claude')&&id===legacyId(kind,sessionId,evidence.key)){
        const scoped=ordinaryId(kind,projectId,sessionId,evidence.source,evidence.key);
        if(short(scoped,1500)){this.seen.delete(id);this.seen.add(scoped);continue;}
      }
      this.seen.add(id);
    }
  }
  private add(incident:AttentionIncident){
    if(this.seen.has(incident.id))return false;
    this.seen.add(incident.id);this.saved.incidents=[...this.saved.incidents,incident].slice(-ATTENTION_LIMIT);
    this.saved.seen=[...this.seen].slice(-SEEN_LIMIT);this.seen=new Set(this.saved.seen);return true;
  }
  snapshot(snapshot:Snapshot,live:boolean,now=Date.now()):AttentionIncident[]{
    const alerts:AttentionIncident[]=[],previous=this.frontier;
    const reset=previous!==undefined&&snapshot.lastSeq<previous;
    this.frontier=Number.isSafeInteger(snapshot.lastSeq)&&snapshot.lastSeq>=0?snapshot.lastSeq:undefined;
    if(this.frontier===undefined||!withinAttentionLimits(snapshot))return [];
    const sessions=uniqueOwnerIndex(snapshot.sessions),projects=uniqueOwnerIndex(snapshot.projects);
    const ordinary=new Map<string,AttentionIncident>(),permissions=new Map<string,AttentionIncident>();
    for(const e of snapshot.events){if(!e)continue;const kind=eventKind(e);if(!kind)continue;
      if(kind==='permission'){
        const next=permissionIncident(snapshot,e,sessions.get(e.sessionId),{live,previous,reset,now,freshMs:FRESH_MS});
        if(next){const previousCopy=permissions.get(next.id);if(previousCopy){const earliest=previousCopy.at<=next.at?previousCopy:next;permissions.set(next.id,{...earliest,past:previousCopy.past||next.past});}else permissions.set(next.id,next);}
        continue;
      }
      const session=sessions.get(e.sessionId),project=projects.get(e.projectId);
      if(!session||!eventOwnedBy(session,e)||project?.enabled!==true||
         !isEventIdentifier(e.sessionId,500)||!isEventIdentifier(e.projectId,500)||!isEventIdentifier(e.key)||
         !Number.isSafeInteger(e.seq)||e.seq<=0||e.seq>snapshot.lastSeq)continue;
      // A v1 seen-only key has no project or source to disambiguate.
      if(this.seen.has(legacyId(kind,e.sessionId,e.key)))continue;
      const fresh=[e.occurredAt,e.observedAt].every(at=>{
        const time=canonicalObservationTime(at);if(!time)return false;
        const age=now-Date.parse(time);return age>=-5000&&age<=FRESH_MS;
      });
      const id=ordinaryId(kind,e.projectId,e.sessionId,e.evidence.source,e.key);
      const incident:AttentionIncident={id,kind,at:e.occurredAt,projectId:e.projectId,
        projectName:typeof project.name==='string'&&project.name?project.name.slice(0,500):e.projectId,sessionId:e.sessionId,
        sessionName:typeof session.title==='string'&&session.title?session.title.slice(0,500):e.sessionId,
        past:!live||previous===undefined||reset||e.seq<=previous||e.evidence.historical!==false||!fresh,acknowledged:false,
        evidence:{key:e.key,seq:e.seq,source:e.evidence.source,file:e.evidence.file,lineOffset:e.evidence.lineOffset,summary:e.summary}};
      if(!validIncident(incident))continue;
      const copy=ordinary.get(incident.id);
      if(!copy||incident.past&&!copy.past)ordinary.set(incident.id,incident);
    }
    // Resolve replay copies before recording seen IDs or dispatching either kind of alert.
    for(const batch of [ordinary,permissions])for(const incident of batch.values())if(this.add(incident)&&!incident.past)alerts.push(incident);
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
