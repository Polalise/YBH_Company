import type {Project,Snapshot} from '../shared/contracts.ts';
export const projectPinLimit=20;
export type ProjectPinSnapshot=Pick<Snapshot,'workspaceRoot'|'projects'|'directory'>;
export interface ProjectPinsState{scope:string|null;available:string[];ids:string[]}
export const emptyProjectPins=():ProjectPinsState=>({scope:null,available:[],ids:[]});
const safe=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&!/[\p{Cc}\p{Cf}]/u.test(v);
const validId=(v:unknown):v is string=>safe(v,200)&&/^[a-z0-9_-]+$/.test(v)&&v!=='all';
function scopeOf(snapshot:ProjectPinSnapshot|undefined):string|null{if(!snapshot||!safe(snapshot.workspaceRoot,4096))return null;const generation=snapshot.directory?.generation;if(generation!==undefined&&!safe(generation,200))return null;return JSON.stringify([snapshot.workspaceRoot,generation??null]);}
export function pinnableProjects(snapshot:ProjectPinSnapshot|undefined):Project[]{if(scopeOf(snapshot)===null||!Array.isArray(snapshot?.projects)||snapshot.projects.length>200)return [];const counts=new Map<string,number>();for(const p of snapshot.projects)if(p&&validId(p.id))counts.set(p.id,(counts.get(p.id)||0)+1);return snapshot.projects.filter(p=>p&&validId(p.id)&&counts.get(p.id)===1&&safe(p.name,300));}
/** Memory for this connection only; neither workspace path nor DB generation identifies a machine. */
export function reconcileProjectPins(state:ProjectPinsState,snapshot:ProjectPinSnapshot|undefined):ProjectPinsState{const scope=scopeOf(snapshot),available=pinnableProjects(snapshot).map(p=>p.id);return {scope,available,ids:scope!==null&&scope===state.scope?state.ids.filter((id,i,a)=>available.includes(id)&&a.indexOf(id)===i).slice(0,projectPinLimit):[]};}
export function toggleProjectPin(state:ProjectPinsState,id:string,snapshot:ProjectPinSnapshot|undefined):ProjectPinsState{const current=reconcileProjectPins(state,snapshot);if(state.scope===null||current.scope!==state.scope)return state;if(!current.available.includes(id)||!state.available.includes(id))return state;return {...state,ids:state.ids.includes(id)?state.ids.filter(v=>v!==id):state.ids.length<projectPinLimit?[...state.ids,id]:state.ids};}
export function canOpenProjectPin(state:ProjectPinsState,id:string,snapshot:ProjectPinSnapshot|undefined){const current=reconcileProjectPins(state,snapshot);return current.scope!==null&&current.scope===state.scope&&state.available.includes(id)&&current.ids.includes(id);}

export type ProjectPinSearch={available:false}|{available:true;ids:string[];eligible:number};
/** Local candidate-list search only; hidden project fields and pin state are never matched. */
export function searchProjectPins(snapshot:ProjectPinSnapshot|undefined,query:string):ProjectPinSearch{
 if(scopeOf(snapshot)===null||!Array.isArray(snapshot?.projects)||snapshot.projects.length>200||typeof query!=='string'||query.length>200||/[\p{Cc}\p{Cf}]/u.test(query))return {available:false};
 const projects=pinnableProjects(snapshot),normalized=query.normalize('NFKC').toLowerCase().trim(),tokens=normalized?normalized.split(/\s+/u):[];
 return {available:true,eligible:projects.length,ids:projects.filter(p=>{const name=p.name.normalize('NFKC').toLowerCase(),id=p.id.normalize('NFKC').toLowerCase();return tokens.every(t=>name.includes(t)||id.includes(t));}).map(p=>p.id)};
}
