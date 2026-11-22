import {verifyBudgetFixtureCheckout} from './owned-budget-fixture.mjs';
import {createDirectoryEditor} from '../server/directory.ts';
import {observerHealth} from '../shared/observer-health.mjs';
import {observationSupport,sessionObservation} from '../shared/observation-support.ts';
import {memoryFixture} from './memory-fixture.ts';
import {manageHooks,inspectOfficeInputs} from './manage-office-hooks.mjs';
import {normalizeClaude} from '../server/claude.ts';
import {emptyHookAdapterState,hookAdapterReceipt} from '../shared/input-adapters.mjs';
import {declaredSurfaceFromMetadata} from '../shared/declared-surface.mjs';

import {mkdir,writeFile,readFile,mkdtemp} from 'node:fs/promises';
import {MeetingManager} from '../server/meetings.ts';
// Synthetic records, real App + HTTP/SSE/board handlers, isolated in-memory store.
import http from 'node:http';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {nativeLocalDirectory} from '../server/native-local-file.ts';
import type {Activity,Observation,Session,Snapshot,OfficeConfig} from '../shared/contracts.ts';
import {createBroadcast,createRequestHandler} from '../server/http.ts';
import {Store} from '../server/store.ts';
import {HistoryReader} from '../server/history.ts';
import {createBoardEditor,projectStages} from '../server/board.ts';
import {runtimeSpecies,speciesForSession} from '../src/office/runtime.ts';
import {GitHubObserver,validateGitHubBoardInput} from '../server/github.ts';
import {githubFixture} from './github-fixture.ts';

import {normalize,reduce} from '../server/normalize.ts';

import {randomUUID,randomBytes} from 'node:crypto';
import {ExecutionManager} from '../server/execution.ts';
import type {DriverFactory} from '../server/codex-driver.ts';
export interface MobileRuntimeFixtureOptions {port?:number;distRoot?:string;stateRoot?:string;capture?:boolean;captureId?:string;executionRoot?:string;executionMode?:string}
/** Every call owns synthetic memory state, one loopback server and a new state directory. Import performs no startup. */
export async function createMobileRuntimeFixture(options:MobileRuntimeFixtureOptions={}){
let port=options.port??0;
if(!Number.isInteger(port)||port<0||port>65535||port>0&&port<1024||[4310,4311].includes(port))throw Error('Use an isolated verification port.');
if(options.captureId!==undefined&&(!options.capture||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(options.captureId)))throw Error('Invalid synthetic capture identity');
if((options.executionRoot!==undefined||options.executionMode!==undefined)&&(!options.capture||!options.captureId||!options.stateRoot||!options.executionRoot||options.executionMode!=='synthetic-linked-v1'))throw Error('Capture-only synthetic execution root required');
const distRoot=path.resolve(options.distRoot??'dist');
let stateRoot:string;
if(options.stateRoot!==undefined){stateRoot=await nativeLocalDirectory(options.stateRoot,true);await mkdir(stateRoot);}else stateRoot=await mkdtemp(path.join(tmpdir(),'office-mobile-fixture-'));
const capture=options.capture?{id:options.captureId??randomUUID(),token:randomBytes(32).toString('hex')}:undefined;
const syntheticCheckout=options.executionRoot!==undefined?await verifyBudgetFixtureCheckout({stateRoot,id:options.captureId!,checkout:options.executionRoot,mode:options.executionMode!,capture:options.capture===true}):undefined;
const executionRoot=syntheticCheckout?.checkout??stateRoot;
const stamp=()=>new Date().toISOString();
const store=new Store(':memory:');
const ids=Object.fromEntries(runtimeSpecies.map(animal=>{for(let i=0;i<1000;i++){const id=`mobile-${animal}-${i}`;if(speciesForSession(id)===animal)return [animal,id];}throw Error('Fixture identity');}));
const session=(id:string,title:string,activity:Activity,extra:Partial<Session>={}):Session=>({id,title,provider:'codex',projectId:'mobile-fixture',checkout:'F:/synthetic-mobile-fixture',version:'fixture',phase:'active',activity,summary:title,lastEventAt:stamp(),lastObservedAt:stamp(),activeTools:{fixture:activity},...extra});
let seq=0;
function event(s:Session,summary:string,kind:Observation['kind']='tool.started',target='fixture.md'){
 return {seq:++seq,key:`fixture-${seq}`,sessionId:s.id,projectId:s.projectId,occurredAt:stamp(),observedAt:stamp(),kind,activity:s.activity,summary,detail:{label:summary,targets:[{kind:'file' as const,name:target}]},outcome:s.lastOutcome,evidence:{source:s.provider==='claude'?'claude' as const:'rollout' as const,file:'synthetic-fixture.jsonl',lineOffset:0,historical:false}};
}
function initial():Snapshot{
 const sessions=[session(ids.cat,'검증 고양이 · 자료 확인','reading'),session(ids.rabbit,'검증 토끼 · 빌드 실행','executing',{provider:'claude'}),session(ids.dog,'검증 강아지 · 화면 구현','editing'),session(ids.bear,'검증 곰 · 빌드 실패','executing',{phase:'returned',activeTools:{},lastOutcome:'failed'}),session('mobile-processing','검증 요청 처리','neutral',{activeTools:{}}),session('mobile-input','검증 입력 요청','input',{activeTools:{}}),session('mobile-work','검증 Work 대화','editing',{provider:'work'}),session('mobile-other','다른 프로젝트 직원','searching',{projectId:'other'})];
 const events=sessions.filter(s=>s.provider!=='work').map(s=>event(s,s.summary,s.phase==='returned'?'tool.completed':'tool.started'));
 return {workspaceRoot:'F:/synthetic-mobile-fixture',projects:[{id:'mobile-fixture',name:'검증 데이터 · 실제 세션 아님',floor:1,root:'F:/synthetic-mobile-fixture',enabled:true,exists:true,color:'#336ab1',sessionCount:7},{id:'other',name:'다른 검증 프로젝트',floor:2,root:'F:/synthetic-other',enabled:true,exists:true,color:'#4b896c',sessionCount:1},{id:'empty',name:'빈 검증 프로젝트',floor:3,root:'F:/synthetic-empty',enabled:true,exists:true,color:'#526358',sessionCount:0}],sessions,events,lastSeq:seq,observer:{mode:'rollout',status:'watching',lastPollAt:stamp(),files:7,parseErrors:0,unsupported:0,codexHome:'synthetic-fixture',scope:'Synthetic HTTP/SSE mobile integration'},board:{tasks:[],collaborations:[],revision:0}};
}
let state=initial(),offline=false,denied=false,shellMode='normal';state.directory=store.directory();
const clients=new Set<http.ServerResponse>(),broadcast=createBroadcast(()=>state,clients);
const config:OfficeConfig={workspaceRoot:state.workspaceRoot,projects:state.projects,observer:{mode:'rollout',pollMs:1000,discoveryMs:15000,maxSessionsPerProject:12,maxInitialBytes:2097152}};
const fakeDriver:DriverFactory=(_bin,cwd,event)=>{const threadId='fixture-'+randomUUID(),turnId='turn-'+randomUUID();let timer:NodeJS.Timeout|undefined,closed=false;
 return {pid:process.pid,ready:Promise.resolve(),notify(){},async request(method,params:any){
  if(method==='config/read')return {config:{mcp_servers:{},hooks:{}}};
  if(method==='thread/start')return {thread:{id:threadId},model:'합성 검증 · 모델 호출 없음',cwd,sandbox:{type:'readOnly',networkAccess:false},approvalPolicy:'never'};
  if(method==='mcpServerStatus/list')return {data:[],nextCursor:null};
  if(method==='turn/start'){const text=params.input[0].text;timer=setTimeout(()=>{if(closed)return;event({method:'turn/started',params:{threadId,turn:{id:turnId}}});if(text.includes('합성 중단 검증'))return;const failed=text.includes('합성 실패 검증');if(!params.outputSchema)event({method:'item/completed',params:{threadId,turnId,item:{id:'command',type:'commandExecution',exitCode:failed?1:0}}});const second=text.includes('\"peerResponse\":\"not_applicable\"');const answer=params.outputSchema?JSON.stringify({position:second?'needs_changes':'no_blocker_found',peerResponse:second?'disagrees':'not_applicable',findings:[{line:1,note:second?'합성 반례: 추가 기준을 확인해 주세요.':'합성 검토: 문서의 두 역할 제한을 확인했습니다.'}]}):'합성 검증 답변 · 실제 모델 호출 없음';event({method:'item/completed',params:{threadId,turnId,item:{id:'answer',type:'agentMessage',text:answer}}});event({method:'turn/completed',params:{threadId,turn:{id:turnId,status:failed?'failed':'completed'}}});},200);return {turn:{id:turnId}};}
  if(method==='turn/interrupt')timer=setTimeout(()=>{if(!closed)event({method:'turn/completed',params:{threadId,turn:{id:turnId,status:'interrupted'}}});},200);
  return {};
 },async close(){closed=true;clearTimeout(timer);return true;}};
};
const runConfig={...config,projects:config.projects.map(p=>p.id==='mobile-fixture'?{...p,root:syntheticCheckout?.repository??stateRoot}:p)};
await mkdir(path.join(executionRoot,'output/meeting'),{recursive:true});await writeFile(path.join(executionRoot,'output/meeting/ui-fixture.md'),'Two sequential review roles; returned speech is not task completion.\n',{flag:'wx'});
const execution=new ExecutionManager(store,runConfig,{enabled:true,meetingsEnabled:true,reason:'합성 실행 어댑터 · 실제 모델 호출 없음',bin:'synthetic.exe',roots:[{id:'fixture-root',projectId:'mobile-fixture',path:executionRoot}]},()=>{},fakeDriver);
const meetings=new MeetingManager(store,runConfig,execution);
const editBoard=createBoardEditor(store,config,()=>state.sessions,()=>{state.board=store.board();state.sessions=projectStages(state.sessions,state.board);broadcast();});
const editDirectory=createDirectoryEditor(store,config,()=>state.sessions,()=>{state.directory=store.directory();broadcast();});
const history=new HistoryReader(store,config);
const githubMock=githubFixture(),github=new GitHubObserver(config,()=>store.board(),githubMock);
let handler:ReturnType<typeof createRequestHandler>|undefined;
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url||'/',`http://127.0.0.1:${port}`);
 if(capture&&(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!==`127.0.0.1:${port}`||req.headers.origin!==undefined&&req.headers.origin!==`http://127.0.0.1:${port}`||req.headers.authorization!=='Bearer '+capture.token)){res.writeHead(403).end();return;}
 if(url.pathname==='/__probe/capture-identity'){
  if(!capture||req.method!=='GET'||url.search){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify({kind:'ybh-mobile-runtime-capture/v1',id:capture.id,synthetic:true,state:'memory',modelCalls:0,surface:'mobile-runtime-built-ui',scenarioProtocol:'mobile-runtime/v1'}));return;
 }
 if(url.pathname==='/__mobile/scenario'){
  if(![`127.0.0.1:${port}`,`localhost:${port}`].includes(req.headers.host||'')){res.writeHead(403).end();return;}
  const action=url.searchParams.get('name');
  if(action?.startsWith('github-')){res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(githubMock.scenario(action)));return;}
  if(action==='reset'){offline=false;denied=false;shellMode='normal';store.saveBoard({tasks:[],collaborations:[],revision:0});state=initial();githubMock.scenario('reset');state.directory=store.directory();}
  else if(action==='render-seed'){const stages=['research','implementation','integration','review','testing','planning','production','reporting'] as const;state.sessions=Array.from({length:100},(_,i)=>session('render-'+i,'합성 렌더 직원 '+i,'editing',{stage:{stage:stages[i%stages.length],source:'command',occurredAt:stamp()}}));state.sessions.push(session('render-work','합성 Work · 실행 미확인','neutral',{provider:'work',phase:'unknown',activeTools:{}}),session('render-unknown','합성 위치 미확인','neutral',{activeTools:{}}));state.events=state.sessions.slice(0,20).map(s=>event(s,'합성 부하 사건 · 렌더가 추가하지 않음'));}
  else if(action==='bad-delta'){for(const client of clients)client.write('event: delta\ndata: {"syntheticBrokenDelta":true}\n\n');}
  else if(action==='auth-denied'){denied=true;for(const client of clients)client.end();clients.clear();}
  else if(action==='auth-restore')denied=false;
  else if(action==='shell-bad-update')shellMode='bad-worker';
  else if(action==='shell-tamper-static')shellMode='tamper-static';
  else if(action==='shell-normal')shellMode='normal';
  if(action==='reset'){offline=false;store.saveBoard({tasks:[],collaborations:[],revision:0});state=initial();githubMock.scenario('reset');state.directory=store.directory();}
  else if(action==='budget-seed'){if(execution.view().runs.some(r=>['starting','running','cancelling','unconfirmed'].includes(r.state))||meetings.view().busy){res.writeHead(409).end();return;}store.db.exec('DELETE FROM office_budget_runs;DELETE FROM office_budget_reservations;DELETE FROM office_runs;DELETE FROM office_meetings;');execution.settings.budget={dailyRuns:1,dailyMeetings:1,dailySeconds:360,runSeconds:120};}
  else if(action==='input-diagnostics-seed'){
   const s=state.sessions.find(s=>s.provider==='claude')!;
   for(const tool of ['Skill','Agent','Task'])for(const e of normalizeClaude({type:'assistant',timestamp:stamp(),message:{content:[{type:'tool_use',id:'diagnostic-'+tool,name:tool,input:{skill:'INPUT_DIAGNOSTIC_PRIVATE_CANARY',prompt:'INPUT_DIAGNOSTIC_PRIVATE_CANARY'}}]}},{session:s,key:'input-diagnostic-'+tool,file:'synthetic-input.jsonl',offset:0,historical:false}))state.events.push({...e,seq:++seq});
   state.observer.hooks={status:'watching',accepted:2,rejected:0,pending:1,inputAdapter:hookAdapterReceipt(hookAdapterReceipt(emptyHookAdapterState(),1),2)};
  }
  else if(action==='input-diagnostics-unknown')state.observer.hooks={status:'watching',accepted:2,rejected:1,pending:0,inputAdapter:{...emptyHookAdapterState(),implementation:'99.0.0',private:'INPUT_DIAGNOSTIC_PRIVATE_CANARY'} as any};
  else if(action==='input-diagnostics-report'){
   const base=path.resolve('output/playwright/input-diagnostics',randomUUID()),home=path.join(base,'home'),project=path.join(base,'project'),inbox=path.join(base,'inbox'),user=path.join(home,'.claude/settings.json'),shared=path.join(project,'.claude/settings.json'),local=path.join(project,'.claude/settings.local.json'),skill=path.join(project,'.claude/skills/fixture/SKILL.md'),agent=path.join(home,'.claude/agents/fixture.md');
   await Promise.all([mkdir(path.dirname(user),{recursive:true}),mkdir(path.dirname(shared),{recursive:true}),mkdir(path.dirname(skill),{recursive:true}),mkdir(path.dirname(agent),{recursive:true})]);
   await Promise.all([writeFile(user,JSON.stringify({model:'INPUT_DIAGNOSTIC_PRIVATE_CANARY',env:{TOKEN:'INPUT_DIAGNOSTIC_PRIVATE_CANARY'}}),{flag:'wx'}),writeFile(shared,JSON.stringify({disableAllHooks:true}),{flag:'wx'}),writeFile(local,JSON.stringify({disableAllHooks:false}),{flag:'wx'}),writeFile(skill,'---\nname: INPUT_DIAGNOSTIC_PRIVATE_CANARY\nversion: 1.2.3\n---\nINPUT_DIAGNOSTIC_PRIVATE_CANARY',{flag:'wx'}),writeFile(agent,'---\nname: INPUT_DIAGNOSTIC_PRIVATE_CANARY\nversion: 4.5.6\n---\nINPUT_DIAGNOSTIC_PRIVATE_CANARY',{flag:'wx'})]);
   await manageHooks('install',local,'claude',inbox);const report=await inspectOfficeInputs('claude',[user,shared,local],inbox,{homeRoot:home,projectRoot:project,definitions:[{kind:'skill',file:skill},{kind:'agent',file:agent}]}),file=path.join(base,'report.json');await writeFile(file,JSON.stringify(report,null,2),{flag:'wx'});res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({report,file}));return;
  }
  else if(action==='integrity-seed'){
   state.sessions=[session('integrity-codex','호출 대응 합성 검증','reading',{activeTools:{},version:'unknown',historyLimited:true}),session('integrity-claude','Claude 호출 대응 합성 검증','reading',{provider:'claude',activeTools:{},version:'unknown'}),session('integrity-work','Work 호출 미관측','neutral',{provider:'work',phase:'unknown',activeTools:{},version:'unknown'})];
   const s=state.sessions[0],make=(kind:'tool.started'|'tool.completed',toolId?:string,turnId?:string,outcome?:Observation['outcome'],historical=false)=>({...event(s,'합성 호출 표식',kind),tool:'Read',toolId,turnId,outcome,evidence:{source:'rollout' as const,file:'synthetic-integrity.jsonl',lineOffset:0,historical}});
   state.events=[make('tool.completed','reverse','t','unknown',true),make('tool.started','reverse','t'),make('tool.started','pair','t'),make('tool.completed','pair','t','succeeded'),make('tool.started','only-request','t'),make('tool.completed','only-result','t','failed'),make('tool.started','duplicate','t'),make('tool.started','duplicate','t'),make('tool.started',undefined,'t'),make('tool.started','unknown-turn'),make('tool.completed','unknown-turn',undefined,'unknown')];
   state.events.push({...event(s,'공개 소유 범위 검증','agent.progress'),progress:{kind:'commentary',text:'공개 소유 범위 검증'},turnId:'t'}, {...event(s,'PUBLIC_FOREIGN_CANARY','agent.progress'),projectId:'other',progress:{kind:'commentary',text:'PUBLIC_FOREIGN_CANARY'}});
   const c=state.sessions[1];for(const turnId of ['explicit-a','explicit-b'])state.events.push({...event(c,'구조화 요청 합성 검증','tool.started'),tool:'Skill',toolId:'reused-skill',turnId});
  }
  else if(action==='support-health-seed'){
   const at=stamp();state.sessions=state.sessions.map(s=>({...s,version:s.provider==='codex'?'1.2.3':s.provider==='claude'?'4.5.6':'unknown'}));
   state.events=state.events.map((e,i)=>i===0?{...e,evidence:{...e.evidence,historical:true}}:e);state.sessions=state.sessions.map(s=>({...s,observation:sessionObservation(s,state.events)}));
   state.observer.support=observationSupport(state.sessions).map(row=>row.provider==='codex'&&row.surface==='local-hook'&&row.signal==='session-end'?{...row,status:'unknown',reasonCode:'unverified-path'}:row);
   state.observer.hooks={status:'disabled',accepted:0,rejected:0,pending:0};
   state.observer.health=observerHealth(state,{lastPollAttemptAt:at,lastPollCompletedAt:at,lastSuccessfulCheckAt:at,lastCompletedPollDurationMs:12,lastCompletedStageDurationsMs:{discovery:2,records:8,hooks:1},assessedAt:at,staleAfterMs:60000,recentIssues:[{code:'source-unreadable',observedAt:at}]});
   (state.observer.health.local as any).private='HEALTH_SUPPORT_PRIVATE_CANARY';
  }
  else if(action==='support-health-error'){
   const prior=state.observer.health?.local;state.observer.status='error';state.observer.error='합성 읽기 오류 · 실제 운영 오류 아님';state.observer.health=observerHealth(state,{...prior,issues:['source-unreadable'],assessedAt:stamp(),staleAfterMs:60000});
  }
  else if(action==='support-health-no-data'){
   state.sessions=[];state.events=[];state.observer.status='watching';state.observer.files=0;state.observer.health=observerHealth(state,{assessedAt:stamp(),staleAfterMs:60000});state.observer.support=observationSupport();
  }
  else if(action==='declared-surface-seed'){
   const metaById:Record<string,unknown>={[ids.cat]:{source:'vscode',originator:'Codex Desktop'},[ids.rabbit]:{source:'cli',originator:'codex_cli_rs'},[ids.dog]:{},[ids.bear]:{source:'cli',originator:'Codex Desktop'},'mobile-processing':{source:{subagent:{thread_spawn:{parent_thread_id:'SYNTHETIC_DECLARATION_PRIVATE'}}},originator:'Codex Desktop'}};
   state.sessions=state.sessions.map(s=>Object.hasOwn(metaById,s.id)?{...s,provider:'codex',declaredExecutionSurface:declaredSurfaceFromMetadata(metaById[s.id],'codex')}:s);
   state.events=state.events.map((e,i)=>({...e,evidence:{...e.evidence,source:'rollout',historical:i===0}}));
   state.sessions=state.sessions.map(s=>({...s,observation:sessionObservation(s,state.events)}));state.observer.support=observationSupport(state.sessions);
  }
  else if(action==='declared-surface-change'){state.sessions=state.sessions.map(s=>s.id===ids.cat?{...s,declaredExecutionSurface:declaredSurfaceFromMetadata({source:'cli',originator:'codex_cli_rs'},'codex')}:s);}
  else if(action==='declared-surface-invalid'){state.sessions=state.sessions.map(s=>s.id===ids.cat?{...s,declaredExecutionSurface:{kind:'app',basis:'recorded-declaration',reason:'explicit-pair',coverage:'partial',runtimeBinding:'verified',rawOriginator:'SYNTHETIC_DECLARATION_PRIVATE'} as never}:s);}
  else if(action==='declared-surface-legacy'){state.sessions=state.sessions.map(({declaredExecutionSurface:_,...s})=>s);}
  else if(action==='workbench-seed'){
   const stages=['review','testing','integration','production','reporting'] as const;
   state.sessions=Array.from({length:65},(_,i)=>session('wb-'+i,'같은 검증 이름','editing',{provider:'codex',parentSessionId:i===0?undefined:i===64?'outside-parent':'wb-'+(i-1),stage:{stage:stages[i%5],source:i%2?'manual':'command',occurredAt:stamp()},historyLimited:i===0,lastOutcome:i===3?'failed':undefined}));
   state.sessions.push(session('wb-work','integration review testing · Work 제목 추정 금지','neutral',{provider:'work',activeTools:{},phase:'unknown'}));
   state.sessions.push(session('wb-claude-parent','같은 검증 이름','reading',{provider:'claude'}),session('wb-claude-child','같은 검증 이름','reading',{provider:'claude',parentSessionId:'wb-claude-parent'}));
   state.events=state.sessions.filter(s=>s.provider!=='work').map(s=>event(s,'공개 합성 작업 대상','tool.started','workbench-fixture.md'));
   const task=(id:string,state:'active'|'completed')=>({id,projectId:'mobile-fixture',title:'수동 검증 카드 '+id,ownerSessionId:'wb-0',dependsOn:[],stage:'review' as const,state,acceptanceCriteria:['수동 완료와 실제 검증을 구분'],completionNote:state==='completed'?'수동 완료 기록':'',artifact:{id:'wb-artifact',name:'검증 산출물',version:'v1'},studioSeat:'document' as const,updatedAt:stamp(),source:'manual' as const,revision:1});
   store.saveBoard({revision:4,tasks:[task('wb-active','active'),task('wb-completed','completed')],collaborations:[{id:'wb-link',projectId:'mobile-fixture',taskId:'wb-active',kind:'review-handoff',requesterSessionId:'wb-0',reviewerSessionId:'wb-1',artifactId:'wb-artifact',artifactVersion:'v1',state:'returned',note:'수동 연결 · 실제 팀/참석 미확인',updatedAt:stamp(),source:'manual',revision:1,history:[]}]});state.board=store.board();
  }
  else if(action==='history-seed'){
   store.db.exec('DELETE FROM events');
   for(let i=0;i<120;i++){const s={...state.sessions[i%2?0:2],historyLimited:true};const e=event(s,'EXCLUDED synthetic raw summary',i%3===0?'turn.returned':i%3===1?'tool.started':'tool.completed','same.ts');e.occurredAt=new Date(Date.now()-3600000-i*1000).toISOString();e.outcome=i%3===2?'failed':undefined;store.append(e,s);}
  }
  else if(action==='hook-permission'||action==='hook-ended'){
   const s=state.sessions.find(s=>s.id===ids.rabbit)!,permission=action==='hook-permission';
   state.events.push({...event(s,permission?'권한 요청 hook 관측 · 승인·실행 여부 미확인':'세션 종료 hook 관측 · 업무 완료와 별도',permission?'permission.requested':'session.ended'),activity:'neutral',detail:undefined,outcome:undefined,evidence:{source:'hook',file:'synthetic-hook.json',lineOffset:0,historical:false}});
   state.observer.hooks={status:'watching',accepted:(state.observer.hooks?.accepted||0)+1,rejected:0,pending:0};
  }
  else if(action==='hook-error')state.observer.hooks={status:'error',accepted:2,rejected:1,pending:1,error:'Hooks 수신함 확인 실패 · 기존 JSONL 관찰은 계속됩니다.'};
  else if(action==='directory-reset'){store.saveDirectory({generation:randomUUID(),revision:0,employees:[],links:[],notes:[]});state.directory=store.directory();}
  else if(action==='memory-seed'){store.saveDirectory(memoryFixture(Date.now(),randomUUID()));state.directory=store.directory();}
  else if(action==='staff-new-session'){if(!state.sessions.some(s=>s.id==='mobile-new-link'))state.sessions.push(session('mobile-new-link','새 검증 세션','reading'));}
  else if(action==='usage-ledger'){
   const s={...state.sessions[0],context:{schema:'ybh-session-context/v1' as const,coverage:'bounded-log-metadata' as const,model:{value:'fixture-model',source:'turn_context.model' as const,occurredAt:new Date(Date.now()-120000).toISOString()}}};
   for(let i=1;i<=3;i++){const at=new Date(Date.now()-120000+i*30000).toISOString(),e=normalize({timestamp:at,type:'event_msg',payload:{type:'token_count',turn_id:'fixture-turn',info:{total_token_usage:{input_tokens:100*i,cached_input_tokens:50*i,output_tokens:20*i,reasoning_output_tokens:10*i,total_tokens:120*i}}}},{session:s,key:'ledger-fixture-'+i,file:'synthetic-usage.jsonl',offset:i,historical:false})!;store.append(e,s,false,{pathKey:'a'.repeat(64),generation:'synthetic'});s.usage=e.usage;}
   state.sessions=state.sessions.map(old=>old.id===s.id?s:old);
  }
  else if(action?.startsWith('usage-')){
   const s=state.sessions[0],now=Date.now(),at=new Date(now-(action==='usage-old'?600000:0)).toISOString();
   const payload=action==='usage-missing'?{type:'token_count',info:null,rate_limits:null}:{type:'token_count',info:{total_token_usage:{input_tokens:1000,cached_input_tokens:800,output_tokens:200,total_tokens:1200}},rate_limits:{limit_id:'codex',primary:{used_percent:action==='usage-expired'?100:25,window_minutes:10080,resets_at:Math.floor(now/1000)+(action==='usage-expired'?-30:3600)},secondary:null}};
   const e=normalize({timestamp:at,type:'event_msg',payload},{session:s,key:`usage-${++seq}`,file:'synthetic-usage.jsonl',offset:123,historical:false})!;
   let updated=reduce(s,e);
   if(action==='usage-error'||action==='usage-resumed'){
    const error=normalize({timestamp:stamp(),type:'event_msg',payload:{type:'error',codex_error_info:'usage_limit_exceeded',turn_id:'fixture-turn'}},{session:s,key:`quota-${++seq}`,file:'synthetic-usage.jsonl',offset:456,historical:false})!;
    updated=reduce({...updated,turnId:action==='usage-resumed'?'later-turn':'fixture-turn',lastEventAt:at},error);
   }
   state.sessions[0]=updated;
  }
  else if(action==='meeting-seed'){store.saveBoard({tasks:[{id:'meeting-task',projectId:'mobile-fixture',title:'합성 문서 자동 검토',artifact:{id:'fixture-artifact',name:'검토 문서',version:'v1'},dependsOn:[],stage:'research',state:'pending',acceptanceCriteria:['검토와 카드 완료를 구분한다.'],completionNote:'',studioSeat:'document',updatedAt:stamp(),source:'manual',revision:1}],collaborations:[],revision:1});state.board=store.board();}
  else if(action==='execution-seed'){store.saveBoard({tasks:['합성 실행 결과 확인','합성 중단 검증','합성 실패 검증'].map((title,i)=>({id:'run-task-'+i,projectId:'mobile-fixture',title,dependsOn:[],stage:'research' as const,state:'pending' as const,acceptanceCriteria:['합성 실행 결과를 구분한다.'],completionNote:'',studioSeat:'document' as const,updatedAt:stamp(),source:'manual' as const,revision:1})),collaborations:[],revision:1});state.board=store.board();}
  else if(action==='waiting'){state.sessions=state.sessions.filter(s=>s.projectId==='mobile-fixture');state.sessions=state.sessions.map((s,i)=>i<4?{...s,activity:'neutral' as const,stage:undefined,activeTools:{},phase:i===3?'returned' as const:'active' as const,lastOutcome:undefined,lastEventAt:stamp()}:s);state.sessions[3].phase='active';state.events=state.sessions.filter(s=>s.provider!=='work').map(s=>event(s,'위치 미확인 · 합성 검증'));}
  else if(action==='layout'){state.sessions=state.sessions.map((s,i)=>({...s,title:i%2?'짧은 이름':('긴 한국어 직원 이름과 경로를 표시하는 검증 '+i+' /src/mobile/example.tsx'),summary:i%2?'짧은 작업':'긴 한국어 작업 요약을 여러 줄로 표시합니다. '.repeat(5)}));state.events=state.sessions.filter(s=>s.provider!=='work').map(s=>event(s,s.summary));state.observer.parseErrors=1;}
  else if(action==='attention-input'){const s=state.sessions.find(s=>s.id===ids.cat)!;s.activity='input';s.activeTools={ask:'input'};s.lastEventAt=stamp();state.events.push(event(s,'합성 입력 요청','tool.started'));}
  else if(action==='attention-failure'||action==='attention-past'){const s=state.sessions.find(s=>s.id==='mobile-other')!;s.lastOutcome='failed';s.lastEventAt=stamp();const e=event(s,'합성 도구 실패','tool.completed');if(action==='attention-past'){e.evidence.historical=true;e.occurredAt=new Date(Date.now()-300000).toISOString();}state.events.push(e);}
  else if(action==='attention-replay'){/* Broadcast identical evidence without creating another event. */}
  else if(action==='move'){const s=state.sessions.find(s=>s.id===ids.cat)!;s.activity='executing';s.activeTools={build:'executing'};s.summary='동적 빌드 실행';s.stage={stage:'integration',source:'command',occurredAt:stamp()};s.lastEventAt=stamp();state.events.push(event(s,'동적 빌드 실행','tool.started','build-report.md'));}
  else if(action==='returned'){const s=state.sessions.find(s=>s.id===ids.cat)!;s.phase='returned';s.activeTools={};s.lastOutcome='succeeded';s.lastEventAt=stamp();state.events.push(event(s,'응답 반환','turn.returned'));}
  else if(action==='old')state.sessions=state.sessions.map(s=>({...s,lastEventAt:new Date(Date.now()-180000).toISOString()}));
  else if(action==='future')state.sessions=state.sessions.map(s=>({...s,lastEventAt:new Date(Date.now()+3600000).toISOString()}));
  else if(action==='projection-recovery')state.sessions=state.sessions.map(s=>s.id===ids.cat?{...s,projectionRecovery:{source:'synthetic-source',untilOffset:1024,untilAt:stamp()}}:s);
  else if(action==='work-only')state.sessions=state.sessions.filter(s=>s.provider==='work');
  else if(action==='empty'){state.sessions=[];state.events=[];}
  else if(action==='disconnect'){offline=true;for(const client of clients)client.end();clients.clear();}
  else if(action==='restore')offline=false;
  else if(action==='collector-error'){state.observer.status='error';state.observer.error='검증용 수집 오류';}
  else if(action==='work-stale')state.observer.work={status:'error',sessions:1,stale:true,error:'검증용 Work 갱신 실패',lastSuccessAt:stamp()};
  else if(action==='many'){state.sessions=Array.from({length:30},(_,i)=>session(`mobile-many-${i}`,`검증 직원 ${i} · 아주 긴 작업 이름과 파일 경로를 확인합니다`,(['reading','editing','executing'] as const)[i%3]));state.events=state.sessions.slice(0,5).map(s=>event(s,s.summary));}
  else if(action==='stats'){res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({clients:clients.size,ids,offline}));return;}
  state.lastSeq=seq;state.observer.lastPollAt=stamp();if(!offline)broadcast();
  res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({ids,offline,lastSeq:state.lastSeq}));return;
 }
 if(denied&&url.pathname.startsWith('/api/')){res.writeHead(403,{'Content-Type':'text/plain','Cache-Control':'no-store'}).end('Synthetic access refusal');return;}
 if(shellMode==='bad-worker'&&url.pathname==='/office-shell-worker.js'){res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'}).end("self.addEventListener('install',event=>event.waitUntil(Promise.reject(Error('synthetic install refusal'))));");return;}
 if(shellMode==='tamper-static'&&/^\/assets\/[a-zA-Z0-9_.-]+\.js$/.test(url.pathname)){const body=await readFile(path.join(distRoot,url.pathname));res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'}).end(Buffer.concat([body,Buffer.from('\n/* synthetic previous bundle mismatch */')]));return;}
 if(offline&&url.pathname.startsWith('/api/')){res.writeHead(503,{'Content-Type':'text/plain'}).end('Synthetic disconnect');return;}
 if(!handler){res.writeHead(503).end();return;}await handler(req,res);
});
let closing:Promise<void>|undefined;
const close=()=>closing??=(async()=>{await meetings.stop().finally(()=>execution.stop());for(const client of clients)client.end();server.closeAllConnections();if(server.listening)await new Promise<void>(resolve=>server.close(()=>resolve()));store.close();})();
try{await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});}catch{await close();throw Error('Synthetic fixture could not listen');}
const address=server.address();if(!address||typeof address==='string'||[4310,4311].includes(address.port)){await close();throw Error('Synthetic loopback address unavailable');}port=address.port;
handler=createRequestHandler({usageLedger:input=>store.usageLedger.read(input,config.projects.map(p=>p.id)),port,distRoot,snapshot:()=>state,after:cursor=>state.events.filter(e=>e.seq>cursor),clients,editBoard,execution,meetings,editDirectory,directory:()=>store.directory(),history:params=>history.read(params),validateBoard:validateGitHubBoardInput(config,githubMock.repository),github:(id,force)=>github.read(id,force)});
return {base:`http://127.0.0.1:${port}`,port,stateRoot,capture,close};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const owned=process.argv.includes('--capture-owned'),nonce=process.env.OFFICE_CAPTURE_OWNER;
 if(owned&&(!process.send||typeof nonce!=='string'||!/^[a-f0-9]{64}$/.test(nonce))){console.error('{"error":"owned-fixture-ipc-required"}');process.exitCode=1;}
 else try{
  const fixture=await createMobileRuntimeFixture({port:owned?0:Number(process.env.OFFICE_PORT||4334),distRoot:owned?process.env.OFFICE_CAPTURE_DIST_ROOT:undefined,capture:owned,captureId:owned?process.env.OFFICE_CAPTURE_ID:undefined,stateRoot:owned?process.env.OFFICE_CAPTURE_STATE_ROOT:undefined,executionRoot:owned?process.env.OFFICE_CAPTURE_BUDGET_ROOT:undefined,executionMode:owned?process.env.OFFICE_CAPTURE_BUDGET_MODE:undefined});
  const stop=()=>{void fixture.close().finally(()=>{if(process.connected)process.disconnect();});};process.once('SIGINT',stop);process.once('SIGTERM',stop);
  if(owned){process.on('message',value=>{if(value&&typeof value==='object'&&(value as any).nonce===nonce&&(value as any).type==='stop')stop();});process.once('disconnect',stop);process.send?.({type:'mobile-fixture-ready',nonce,base:fixture.base,id:fixture.capture!.id,token:fixture.capture!.token});}
  else console.log(`Isolated real HTTP/SSE mobile fixture: ${fixture.base}`);
 }catch{console.error('{"error":"synthetic-mobile-fixture-failed"}');process.exitCode=1;}
}
