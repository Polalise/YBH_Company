import type { Activity, Observation, Session, Outcome } from '../shared/contracts.ts';
import { commandDetail,patchDetail,patchTextDetail,toolDetail,webDetail } from './work-detail.ts';
import { wrapperActivity } from './codex-wrapper.ts';
import { progressText } from './progress.ts';
import {usageSample} from './usage.ts';
type Json=Record<string,any>;
export function classify(name:string,command=''):Activity {
  // Tool names come from logs; bound them so the backtracking patterns below stay linear.
  const n=name.slice(0,256).toLowerCase();
  if(/request_user_input|ask_user|elicitation/.test(n))return 'input';
  if(/apply_patch|filechange|write_file|edit_file|replace_file/.test(n))return 'editing';
  if(/update_plan|todo_write/.test(n))return 'planning';
  if(/read_file|list_dir|search_files|read_resource/.test(n))return 'reading';
  if(/chrome_devtools|cua_repl|playwright|puppeteer|browser/.test(n))return 'searching';
  if(/web.*search|web.*fetch|web.*run|query_docs|fetch.*docs|search.*web/.test(n))return 'searching';
  if(/exec_command|commandexecution|shell|bash/.test(n)){
    // Deliberately conservative: compound/unknown commands stay in the server room.
    if(!/[;&|\n\r`$<>]/.test(command)&&/^\s*(rg\b|cat\b|type\b|ls\b|pwd\b|Get-Content\b|Get-ChildItem\b)/i.test(command))return 'reading';return 'executing';
  }
  return 'neutral';
}
// Preserve existing field precedence/fallback, but never invent an ID by coercion.
const toolIdentity=(value:unknown):string|undefined=>typeof value==='string'?value:undefined;
// Exact typed evidence only; preserve the existing numeric-code precedence.
function itemOutcome(item:Json):Outcome{
  const code=item.exit_code;
  if(code!==undefined&&code!==null)return Number.isSafeInteger(code)?code===0?'succeeded':'failed':'unknown';
  const status=typeof item.status==='string'?item.status.toLowerCase():undefined;
  if(status==='failed'||status==='error'||item.result?.isError===true)return 'failed';
  if(status==='completed'||status==='success')return 'succeeded';
  return 'unknown';
}
const safeTool=(v:unknown)=>typeof v==='string'&&/^[a-zA-Z0-9_./:-]{1,100}$/.test(v)?v:'unknown';
// Only object-shaped arguments supply fields; malformed containers do not erase an explicit call.
function args(value:unknown):Json{
  let parsed:unknown=value;if(typeof value==='string'){try{parsed=JSON.parse(value);}catch{return {};}}
  return parsed!==null&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed as Json:{};
}
export function commandText(item:Json):string {
  // Parsed commands are all-or-nothing; a damaged list falls back without dropping the native record.
  if(Array.isArray(item.parsed_cmd)&&item.parsed_cmd.length&&item.parsed_cmd.every((c:unknown)=>c!==null&&typeof c==='object'&&!Array.isArray(c)&&typeof (c as Json).cmd==='string'))return item.parsed_cmd.map((c:Json)=>c.cmd).join('; ');
  if(typeof item.command==='string')return item.command;
  if(Array.isArray(item.command)&&item.command.every((v:unknown)=>typeof v==='string')){
    const argv=item.command as string[];const executable=argv[0]?.split(/[\\/]/).at(-1)?.toLowerCase();
    if(['pwsh.exe','powershell.exe','pwsh','powershell','sh','bash','zsh'].includes(executable||'')){
      const flag=argv.findIndex(v=>['-command','-c','-lc'].includes(v.toLowerCase()));if(flag>=0&&flag===argv.length-2)return argv[flag+1];
    }
    return argv.join(' ');
  }return '';
}
export function normalize(record:unknown,context:{session:Session;key:string;file:string;offset:number;historical:boolean}):Observation|undefined {
  if(!record||typeof record!=='object')return;const r=record as Json,p=r.payload as Json;if(!p)return;
  if(r.isMeta||r.isCompactSummary||r.isVisibleInTranscriptOnly||p.isMeta||p.isCompactSummary||p.isVisibleInTranscriptOnly)return;
  // Usage and quota metadata require an explicit provider clock, never coercion.
  if(r.type==='event_msg'&&(p.type==='token_count'||p.type==='error')&&typeof r.timestamp!=='string')return;
  // Ordinary events keep the existing observed-time fallback; never coerce a source clock.
  const observedAt=new Date().toISOString();const rawTime=typeof r.timestamp==='string'?Date.parse(r.timestamp):NaN;const occurredAt=Number.isFinite(rawTime)?new Date(rawTime).toISOString():observedAt;
  const base={key:context.key,sessionId:context.session.id,projectId:context.session.projectId,occurredAt,observedAt,turnId:typeof p.turn_id==='string'?p.turn_id:undefined,evidence:{source:'rollout' as const,file:context.file,lineOffset:context.offset,historical:context.historical}};
  const toolBase={...base,evidence:{...base.evidence,occurredAtSource:Number.isFinite(rawTime)?'recorded' as const:'observed' as const}};
  if(r.type==='event_msg'){
    // Metadata has its own clock. It must not revive work, animate actors or erase failures.
    if(p.type==='token_count'&&Number.isFinite(rawTime))return {...base,kind:'usage.observed',activity:'neutral',summary:'제공자 사용량 기록',usage:usageSample(p,{occurredAt,observedAt,file:context.file,lineOffset:context.offset})};
    if(p.type==='error'&&['UsageLimitExceeded','usage_limit_exceeded'].includes(p.codex_error_info)&&Number.isFinite(rawTime))return {...base,kind:'quota.exceeded',activity:'neutral',summary:'제공자가 보고한 사용 한도 오류 · 적용 범위 확인 필요',quotaError:{occurredAt,observedAt,file:context.file,lineOffset:context.offset,key:context.key,code:'usage_limit_exceeded',turnId:base.turnId}};
    if(p.type==='task_started')return {...base,kind:'turn.started',activity:'neutral',summary:'요청 처리 시작'};
    if(p.type==='task_complete')return {...base,kind:'turn.returned',activity:'neutral',summary:'응답 반환 · 업무 검증 여부는 별도'};
    if(p.type==='turn_aborted')return {...base,kind:'turn.interrupted',activity:'neutral',summary:'턴 중단 기록'};
    const i=p.item as Json;if(!i||!['item_started','item_completed'].includes(p.type))return;
    let tool:string,activity:Activity,detail:Observation['detail'];
    if(i.type==='CommandExecution'){tool='command';activity=classify('CommandExecution',commandText(i));detail=commandDetail(commandText(i),context.session.checkout);}
    else if(i.type==='FileChange'){tool='apply_patch';activity='editing';detail=patchDetail(i.changes,context.session.checkout);}
    else if(i.type==='McpToolCall'){tool=safeTool(i.tool);const name=`${safeTool(i.server)}__${tool}`;activity=tool==='unknown'?'neutral':classify(name);detail=tool==='unknown'?undefined:toolDetail(name,args(i.arguments),context.session.checkout);}
    else if(i.type==='Extension'&&(i.kind==='web.search'||i.kind==='web_search')){tool='web_search';activity='searching';detail=webDetail(i);}
    else return;
    const completed=p.type==='item_completed',outcome=completed?itemOutcome(i):undefined;
    return {...toolBase,kind:completed?'tool.completed':'tool.started',tool,toolId:toolIdentity(i.id||context.key),activity,detail,outcome,summary:`${tool} ${completed?(outcome==='failed'?'실패 기록':'결과 수신'):'시작'}`};
  }
  if(r.type==='response_item'){
    const progress=p.type==='reasoning'&&(p.role===undefined||p.role==='assistant')&&Array.isArray(p.summary)
      ?progressText('reasoning-summary',p.summary.filter((b:Json)=>b?.type==='summary_text').map((b:Json)=>b.text))
      :p.type==='message'&&p.role==='assistant'&&p.phase==='commentary'&&Array.isArray(p.content)
        ?progressText('commentary',p.content.filter((b:Json)=>b?.type==='output_text').map((b:Json)=>b.text)):undefined;
    if(progress)return {...base,kind:'agent.progress',activity:'neutral',summary:progress.kind==='reasoning-summary'?'제공된 추론 요약':'공개 진행 설명',progress};
    if(p.type==='function_call'||p.type==='custom_tool_call'){
      if(p.role!==undefined&&p.role!=='assistant')return;
      if(p.name==='exec'&&(p.namespace===undefined||p.namespace==='functions')){
        const requested=wrapperActivity(p.input||args(p.arguments).code,context.session.checkout);
        return {...toolBase,kind:'tool.started',tool:'exec',toolId:toolIdentity(p.call_id||p.id||context.key),...requested,summary:'도구 실행 요청'};
      }
      const tool=safeTool(p.name);if(['wait','yield_control','write_stdin'].includes(tool))return;const a=args(p.arguments);const detail=tool==='apply_patch'?patchTextDetail(p.input,context.session.checkout):toolDetail(tool,a,context.session.checkout);return {...toolBase,kind:'tool.started',tool,toolId:toolIdentity(p.call_id||p.id||context.key),activity:tool==='unknown'?'neutral':classify(`${safeTool(p.namespace)}__${tool}`,typeof a.cmd==='string'?a.cmd:''),detail,summary:`${tool} 요청`};
    }
    if((p.type==='function_call_output'||p.type==='custom_tool_call_output')&&(p.role===undefined||p.role==='tool'))return {...toolBase,kind:'tool.completed',toolId:toolIdentity(p.call_id||p.id||context.key),activity:'neutral',summary:'도구 결과 수신',outcome:'unknown'};
  }
}
export function reduce(session:Session,event:Observation):Session {
  if(event.kind==='usage.observed')return event.usage&&(!session.usage||event.occurredAt>session.usage.occurredAt||event.occurredAt===session.usage.occurredAt&&event.usage.file===session.usage.file&&event.usage.lineOffset>session.usage.lineOffset)?{...session,usage:event.usage}:session;
  if(event.kind==='quota.exceeded')return event.quotaError&&(!session.quotaError||event.occurredAt>session.quotaError.occurredAt)?{...session,quotaError:event.quotaError}:session;
  // Display content never starts work or refreshes the activity/animation clock.
  if(event.kind==='agent.progress'||event.kind==='permission.requested'||event.kind==='session.ended')return session;
  if(Date.parse(event.occurredAt)<Date.parse(session.lastEventAt))return session;
  // A late result or termination from another turn cannot resolve known active work.
  // A start boundary or pending tools confirms that identity; an unlinked wrapper
  // with neither still needs its native result to recover a missing start.
  const knownActiveTurn=!!session.turnStartedAt||Object.keys(session.activeTools).length>0;
  if(session.phase==='active'&&knownActiveTurn&&session.turnId&&event.turnId&&session.turnId!==event.turnId&&
    (event.kind==='tool.completed'||event.kind==='turn.returned'||event.kind==='turn.interrupted'))return session;
  const next={...session,activeTools:{...session.activeTools},lastEventAt:event.occurredAt,lastObservedAt:event.observedAt,summary:event.summary};
  if(event.kind==='tool.started'){if(event.detail?.stage)next.stage={stage:event.detail.stage,source:'command',occurredAt:event.occurredAt};else delete next.stage;}
  if(event.kind==='tool.completed'&&event.detail?.stage)next.stage={stage:event.detail.stage,source:'command',occurredAt:event.occurredAt};
  if(event.kind==='turn.started'||event.kind==='turn.returned'||event.kind==='turn.interrupted')delete next.stage;
  if(event.kind==='turn.started'){next.phase='active';next.activeTools={};next.activity='neutral';next.lastOutcome=undefined;next.turnId=event.turnId;next.turnStartedAt=event.occurredAt;}
  if(event.kind==='turn.returned'||event.kind==='turn.interrupted'){next.phase=event.kind==='turn.returned'?'returned':'interrupted';next.activeTools={};next.activity='neutral';if(event.turnId)next.turnId=event.turnId;}
  // Claude tool-use records are explicit work, including when a tail starts after the user message.
  if(event.kind==='tool.started'&&session.provider==='claude'){if(session.phase!=='active')delete next.turnStartedAt;next.phase='active';}
  if((event.kind==='tool.started'||event.kind==='tool.completed')&&session.provider!=='claude'&&next.phase!=='active'){
    // A new request is work evidence even when the initial tail lost task_started.
    // Unidentified results can arrive after return; only requests may revive without a turn ID.
    const newTurn=event.turnId?event.turnId!==session.turnId:event.kind==='tool.started'&&Date.parse(event.occurredAt)>Date.parse(session.lastEventAt);
    if(next.phase==='unknown'||newTurn){next.phase='active';next.turnId=event.turnId;delete next.turnStartedAt;next.activeTools={};next.lastOutcome=undefined;}
  }
  // Opaque tool IDs are own data keys, including '__proto__', never inherited object members.
  if(event.kind==='tool.started'&&(next.phase==='active'||next.phase==='unknown')){if(event.toolId&&event.tool!=='exec')Object.defineProperty(next.activeTools,event.toolId,{value:event.activity,enumerable:true,configurable:true,writable:true});next.activity=event.activity;}
  if(event.kind==='tool.completed'){
    const previous=event.toolId&&Object.hasOwn(next.activeTools,event.toolId)?next.activeTools[event.toolId]:undefined;if(event.toolId)delete next.activeTools[event.toolId];
    // Object key order cannot establish which pending activity started last.
    const remaining=Object.values(next.activeTools);
    next.lastOutcome=event.outcome;
    next.activity=remaining.some(activity=>activity!==remaining[0])?'neutral':remaining[0]??previous??event.activity;
  }
  if(next.phase!=='active')delete next.stage;
  return next;
}
