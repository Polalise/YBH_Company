import {sessionContextFromClaudeRecord,type SessionContext} from '../shared/session-context.mjs';
import { open,readdir } from 'node:fs/promises';
import { join,basename } from 'node:path';
import type { Activity,Observation,Session } from '../shared/contracts.ts';
import { classify } from './normalize.ts';
import { commandDetail,fileTarget,webTarget } from './work-detail.ts';
import { progressText } from './progress.ts';
import { readJsonlWindow } from './tailer.ts';

type Json=Record<string,any>;
const excludedTranscriptCopy=(r:Json)=>!!(r.isMeta||r.isCompactSummary||r.isVisibleInTranscriptOnly||((r.type==='assistant'||r.type==='user')&&r.message?.role!==undefined&&r.message.role!==r.type));
// Only an explicit string is transcript time evidence; Date.parse otherwise coerces arrays/numbers.
const transcriptTime=(value:unknown):number=>typeof value==='string'?Date.parse(value):NaN;
export type Candidate={file:string;meta:Json;mtime:number;cwdAt:number;sessionContext?:SessionContext};

// Transcripts are private and version-dependent. Keep routing and bounded explicit context only.
export class ClaudeSource {
  private cache=new Map<string,{signature:string;candidate:Candidate|undefined}>();
  constructor(private home:string,private maxBytes:number){}
  async discover(onReadError:()=>void=()=>{}):Promise<Candidate[]>{
    let projects;try{projects=await readdir(join(this.home,'projects'),{withFileTypes:true});}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return [];throw e;}
    // Child enumeration failure is partial discovery, not evidence that all projects are empty.
    const children=async(folder:string)=>{
      try{return await readdir(folder,{withFileTypes:true});}
      catch(error){if((error as NodeJS.ErrnoException)?.code!=='ENOENT')onReadError();return [];}
    };
    const files:{file:string;parent?:string}[]=[];
    for(const project of projects){if(!project.isDirectory()||project.isSymbolicLink())continue;
      const root=join(this.home,'projects',project.name);
      for(const entry of await children(root)){
        if(entry.isSymbolicLink())continue;
        if(entry.isFile()&&entry.name.endsWith('.jsonl'))files.push({file:join(root,entry.name)});
        if(entry.isDirectory()){
          const agents=await children(join(root,entry.name,'subagents'));
          for(const agent of agents)if(agent.isFile()&&!agent.isSymbolicLink()&&/^agent-.+\.jsonl$/.test(agent.name))files.push({file:join(root,entry.name,'subagents',agent.name),parent:entry.name});
        }
      }
    }
    const found:Candidate[]=[];
    for(const {file,parent} of files){const candidate=await this.metadata(file,parent).catch(error=>{if(error&&typeof error==='object'&&typeof (error as NodeJS.ErrnoException).code==='string')onReadError();return undefined;});if(candidate)found.push(candidate);}
    const present=new Set(files.map(f=>f.file));for(const file of this.cache.keys())if(!present.has(file))this.cache.delete(file);
    return found;
  }
  private async metadata(file:string,parent?:string):Promise<Candidate|undefined>{
    const f=await open(file,'r');try{
      const s=await f.stat(),signature=`${s.dev}:${s.ino}:${s.birthtimeMs}:${s.size}:${s.mtimeMs}`;
      const cached=this.cache.get(file);if(cached?.signature===signature)return cached.candidate;
      let meta:Json|undefined,cwdAt=0,startAt=Infinity,contextId:string|undefined,contextAmbiguous=false,sessionContext:SessionContext|undefined;
      const scan=async(offset:number,length:number)=>{const {text}=await readJsonlWindow(f,offset,length);
        for(const line of text.split('\n')){try{
          const row=JSON.parse(line),at=transcriptTime(row.timestamp);
          if(excludedTranscriptCopy(row)||typeof row.cwd!=='string'||typeof row.sessionId!=='string'||!Number.isFinite(at))continue;
          startAt=Math.min(startAt,at);if(contextId===undefined)contextId=row.sessionId;else if(contextId!==row.sessionId)contextAmbiguous=true;sessionContext=sessionContextFromClaudeRecord(sessionContext,row);
          if(!meta||at>=cwdAt){meta={id:parent?`claude:${parent}:${basename(file,'.jsonl')}`:`claude:${row.sessionId}`,cwd:row.cwd,cli_version:typeof row.version==='string'?row.version:'unknown',timestamp:row.timestamp,provider:'claude',parent_thread_id:parent?`claude:${parent}`:undefined};cwdAt=at;}
        }catch{/* Partial and non-message records contain no routing metadata. */}}
      };
      await scan(0,Math.min(s.size,2*1024*1024));
      if(s.size>2*1024*1024)await scan(Math.max(0,s.size-this.maxBytes),Math.min(s.size,this.maxBytes));
      if(meta)meta.timestamp=new Date(startAt).toISOString();
      const candidate=meta?{file,meta,mtime:s.mtimeMs,cwdAt,sessionContext:contextAmbiguous?undefined:sessionContext}:undefined;this.cache.set(file,{signature,candidate});return candidate;
    }finally{await f.close();}
  }
}

export function claudeActivity(name:string,input:Json):Activity {
  if(/^(Read|Glob|Grep|LS)$/.test(name))return 'reading';
  if(/^(Edit|MultiEdit|Write|NotebookEdit)$/.test(name))return 'editing';
  if(/^(WebSearch|WebFetch)$/.test(name)||/playwright|chrome|browser|puppeteer/i.test(name))return 'searching';
  if(/^(TodoWrite|EnterPlanMode|ExitPlanMode|TaskCreate|TaskUpdate|TaskList)$/.test(name))return 'planning';
  if(name==='AskUserQuestion')return 'input';
  return classify(name,typeof input.command==='string'?input.command:'');
}
function claudeDetail(name:string,input:Json,checkout:string):Observation['detail']{
  if(name==='Bash')return commandDetail(typeof input.command==='string'?input.command:'',checkout);
  if(/^(Read|Edit|MultiEdit|Write|NotebookEdit)$/.test(name)){
    const target=fileTarget(input.file_path||input.notebook_path,checkout);if(target)return {label:name==='Read'?'파일 확인':'파일 수정',targets:[target]};
  }
  if(name==='WebFetch'){const target=webTarget(input.url);if(target)return {label:'웹 자료 요청',targets:[target]};}
  if(name==='WebSearch')return {label:'웹 검색 요청',targets:[]};
  if(/playwright|chrome|browser|puppeteer/i.test(name))return {label:'브라우저 작업',targets:[]};
}

// Claude Code writes local slash-command and shell echoes as user records; they are not requests.
const LOCAL_COMMAND=/^\s*<(command-name|command-message|command-args|local-command-stdout|local-command-stderr|local-command-caveat|bash-input|bash-stdout|bash-stderr)>/;
// Text is read only to classify the record; it is never stored, summarized or returned.
function userText(r:Json):string{
  const c=r.message?.content;if(typeof c==='string')return c;
  return Array.isArray(c)?c.filter((b:Json)=>b?.type==='text'&&typeof b.text==='string').map((b:Json)=>b.text).join('\n'):'';
}

export function normalizeClaude(record:unknown,context:{session:Session;key:string;file:string;offset:number;historical:boolean}):Observation[]{
  if(!record||typeof record!=='object')return [];const r=record as Json;
  // Explicit contradictory roles and transcript-only/meta copies cannot supply live evidence.
  // Older supported native rows omit message.role; absence is not a contradictory role.
  if(excludedTranscriptCopy(r))return [];
  const at=transcriptTime(r.timestamp);if(!Number.isFinite(at))return [];
  const base={sessionId:context.session.id,projectId:context.session.projectId,occurredAt:new Date(at).toISOString(),observedAt:new Date().toISOString(),evidence:{source:'claude' as const,file:context.file,lineOffset:context.offset,historical:context.historical}};
  const events:Observation[]=[];
  const add=(suffix:string,event:Omit<Observation,'key'|'sessionId'|'projectId'|'occurredAt'|'observedAt'|'evidence'>)=>events.push({...base,key:`${context.key}:${suffix}`,...event});
  const content=Array.isArray(r.message?.content)?r.message.content:[];
  if(r.type==='user'){
    const results=content.filter((b:Json)=>b?.type==='tool_result');
    results.forEach((b:Json,i:number)=>{
      if(typeof b.tool_use_id!=='string')return;
      add(`result-${i}`,{kind:'tool.completed',toolId:b.tool_use_id,activity:'neutral',outcome:b.is_error===true?'failed':b.is_error===false?'succeeded':'unknown',summary:b.is_error===true?'도구 실패 기록':'도구 결과 기록'});
    });
    const text=userText(r);
    if(text.trimStart().startsWith('[Request interrupted by user')){add('interrupted',{kind:'turn.interrupted',activity:'neutral',summary:'턴 중단 기록'});return events;}
    if(results.length||LOCAL_COMMAND.test(text))return events;
    if(!r.isMeta&&!r.isCompactSummary&&!r.isVisibleInTranscriptOnly&&(typeof r.message?.content==='string'||content.some((b:Json)=>b?.type==='text'&&typeof b.text==='string')))
      add('start',{kind:'turn.started',activity:'neutral',summary:'요청 처리 시작'});
  }
  if(r.type==='assistant'){
    const uses=content.filter((b:Json)=>b?.type==='tool_use'&&typeof b.name==='string'&&typeof b.id==='string');
    // Text accompanying an explicit tool request is user-visible progress.
    // Final answers and thinking/redacted_thinking blocks remain excluded.
    if(uses.length&&r.message?.stop_reason!=='end_turn'&&!r.isMeta&&!r.isCompactSummary){
      const progress=progressText('commentary',content.filter((b:Json)=>b?.type==='text').map((b:Json)=>b.text));
      if(progress)add('progress',{kind:'agent.progress',activity:'neutral',summary:'공개 진행 설명',progress});
    }
    uses.forEach((b:Json,i:number)=>{if(typeof b.name!=='string'||typeof b.id!=='string')return;
      const tool=(/^[a-zA-Z0-9_./:-]{1,100}$/.test(b.name)?b.name:'unknown'),input=b.input&&typeof b.input==='object'?b.input:{};
      add(`use-${i}`,{kind:'tool.started',tool,toolId:b.id,activity:claudeActivity(tool,input),detail:claudeDetail(tool,input,context.session.checkout),summary:`${tool} 요청`});
    });
    if(!uses.length&&r.message?.stop_reason==='end_turn')add('returned',{kind:'turn.returned',activity:'neutral',summary:'응답 반환 기록'});
  }
  return events;
}
