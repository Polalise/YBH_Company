import path from 'node:path';
import type {Observation,Session,OfficeConfig} from '../shared/contracts.ts';
export interface FileOperands {cwd:string;root:string;rows:{event:Observation;operand:string;admission?:string}[];limited:boolean;absoluteOnly?:boolean}
const object=(v:unknown):v is Record<string,any>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=(v:unknown,max=4096):v is string=>typeof v==='string'&&v.length>0&&v.length<=max&&!/[\p{Cc}\p{Cf}]/u.test(v);
const clock=(v:unknown):v is string=>typeof v==='string'&&v.length===24&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const norm=(p:string)=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
const inside=(root:string,target:string)=>{const rel=path.relative(norm(root),norm(target));return rel===''||rel!=='..'&&!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel);};
/** Literal absolute operands only. Native structured updates or direct patch headers, never shell/wrapper parsing. */
export function codexFileOperands(record:unknown,events:Observation[],session:Session,config:OfficeConfig,now:number):FileOperands|undefined{
 if(!object(record)||session.provider!=='codex'||!object(record.payload)||!Array.isArray(events)||events.length>200||!Number.isFinite(now))return;
 const rawTime=typeof record.timestamp==='string'?Date.parse(record.timestamp):NaN;if(!Number.isFinite(rawTime)||rawTime>now||now-rawTime>30000)return;
 const projects=config.projects.filter(p=>p.enabled&&p.id===session.projectId);if(projects.length!==1||!text(projects[0].root)||!path.isAbsolute(projects[0].root))return;
 const p=record.payload;let id:unknown,paths:string[];
 if(record.type==='event_msg'&&p.type==='item_started'&&object(p.item)&&p.item.type==='FileChange'){
  id=p.item.id;if(!object(p.item.changes))return;paths=Object.keys(p.item.changes);if(!paths.length||paths.length>100||paths.some(name=>!object(p.item.changes[name])||p.item.changes[name].type!=='update'||p.item.changes[name].move_path!==undefined||p.item.changes[name].movePath!==undefined))return;
 }else if(record.type==='response_item'&&['function_call','custom_tool_call'].includes(p.type)&&p.name==='apply_patch'&&(p.namespace===undefined||p.namespace==='functions')){
  id=p.call_id||p.id;if(typeof p.input!=='string'||p.input.length>65536)return;
  const patch=p.input.replaceAll('\r\n','\n').trimEnd();if(!patch.startsWith('*** Begin Patch\n')||!patch.endsWith('\n*** End Patch')||/^\*\*\* (?:Add File:|Delete File:|Move to:)/m.test(patch))return;
  paths=[...patch.matchAll(/^\*\*\* Update File: (.+)$/gm)].map(m=>m[1]);if(!paths.length||paths.length>100)return;
 }else return;
 if(!text(id,200)||new Set(paths).size!==paths.length||paths.some(v=>!text(v)||v.trim()!==v||!path.isAbsolute(v)||(process.platform==='win32'&&!/^[a-z]:[\\/]/i.test(v))||v.replaceAll('\\','/').split('/').some(p=>p==='.'||p==='..')))return;
 const matches=events.filter(e=>e&&e.kind==='tool.started'&&e.activity==='editing'&&e.tool==='apply_patch'&&e.toolId===id&&e.sessionId===session.id&&e.projectId===session.projectId&&e.evidence?.source==='rollout'&&e.evidence.historical===false&&clock(e.occurredAt)&&Date.parse(e.occurredAt)===rawTime&&clock(e.observedAt)&&Date.parse(e.observedAt)>=rawTime&&Date.parse(e.observedAt)<=now&&now-Date.parse(e.observedAt)<=5000);
 if(matches.length!==1)return;
 const roots=[projects[0].root,session.checkout].filter(v=>text(v)&&path.isAbsolute(v));
 const rows:FileOperands['rows']=[];
 for(const operand of paths.slice(0,3)){const admission=roots.find(root=>inside(root,operand));if(!admission)return;rows.push({event:matches[0],operand,admission});}
 return {cwd:roots[0],root:projects[0].root,rows,limited:paths.length>3,absoluteOnly:true};
}
