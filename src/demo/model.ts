import type {Activity,Session,WorkStage} from '../../shared/contracts.ts';
import {roomDefinitions} from '../rooms.ts';
import {allSpecies,type Species} from '../../shared/appearance.ts';
export const DEMO_SCHEMA='ybh-synthetic-demo/v1',DEMO_NOTICE='합성 시연 · 실제 세션·품질·업무 성과의 근거가 아닙니다.';
export const DEMO_ROOMS=['reading','editing','input','planning','searching','executing','review','testing','meeting','production','lounge','quota'] as const;
export type DemoRoom=typeof DEMO_ROOMS[number];
export interface DemoFrame {schema:typeof DEMO_SCHEMA;synthetic:true;position:number;room:DemoRoom;label:string;sessions:Session[];appearances:Record<string,Species>;tokens:{input:number;cachedInput:number;output:number;reasoningOutput:number};childStatement:string}
const stages:Partial<Record<DemoRoom,WorkStage>>={review:'review',testing:'testing',production:'production'};
/** Display-only adapter, never imported by Collector, Store or normalizers. */
export function demoFrame(position:number,now:number):DemoFrame{
 if(!Number.isSafeInteger(position)||position<0||position>=DEMO_ROOMS.length||!Number.isSafeInteger(now)||now<0||now>253402300799000)throw Error('고정 합성 시연 범위를 확인해 주세요.');
 const room=DEMO_ROOMS[position],at=new Date(now).toISOString(),count=room==='executing'?6:4,appearances:Record<string,Species>={};
 const sessions=Array.from({length:count},(_,i):Session=>{
  const id=`synthetic-${room}-${i}`;appearances[id]=allSpecies[(position*5+i)%allSpecies.length];
  // The three presentation rooms are intentionally unreachable from observed
  // silence/title classification. Only this synthetic renderer receives them.
  const activity=(room==='review'||room==='testing'||room==='production'?'executing':room) as Activity;
  return {id,provider:'codex',projectId:'synthetic-demo',parentSessionId:i?'synthetic-'+room+'-0':undefined,checkout:'',version:'synthetic-not-a-runtime',phase:'active',activity,summary:'합성 작업 표본 · 모델/도구 호출 없음',title:`합성 사원 ${i+1}`,lastEventAt:at,lastObservedAt:at,activeTools:{synthetic:activity},...(stages[room]?{stage:{stage:stages[room]!,source:'manual' as const,occurredAt:at}}:{})};
 });
 return {schema:DEMO_SCHEMA,synthetic:true,position,room,label:roomDefinitions.find(r=>r.id===room)!.name,sessions,appearances,tokens:{input:(position+1)*100,cachedInput:(position+1)*20,output:(position+1)*40,reasoningOutput:(position+1)*10},childStatement:'합성 자식 발언: 표본 검토를 표시합니다. 실제 에이전트 발언·추론·위임이 아닙니다.'};
}
/** Export is reconstructed from a fixed scenario ID, never from arbitrary page/API objects. */
export function demoBrief(position:number,selectedId:string,now:number){
 const frame=demoFrame(position,now),session=frame.sessions.find(s=>s.id===selectedId);if(!session)throw Error('현재 합성 사원을 선택해 주세요.');
 return {schema:'ybh-synthetic-brief/v1',synthetic:true,notice:DEMO_NOTICE,scenario:{position,room:frame.room,label:frame.label},generatedAt:new Date(now).toISOString(),session:{id:session.id,title:session.title,parentId:session.parentSessionId??null,species:frame.appearances[session.id]},tokens:{...frame.tokens,basis:'synthetic-values-not-provider-usage'},childStatement:frame.childStatement,modelCalls:0,toolCalls:0,source:'bundled-fixed-fixture',meaning:'민감 원문·인증·실제 세션·경로를 포함하지 않는 고정 시연 공유 카드'};
}
export function demoBriefText(position:number,selectedId:string,now:number){const brief=demoBrief(position,selectedId,now);return [DEMO_NOTICE,brief.scenario.label,`${brief.session.title} · ${brief.session.id}`,brief.childStatement,'합성 토큰 · 입력 '+brief.tokens.input+' / 그중 캐시 '+brief.tokens.cachedInput+' · 출력 '+brief.tokens.output+' / 그중 추론 '+brief.tokens.reasoningOutput,'모델 호출0 · 도구 호출0 · 실제 사용량/청구가 아닙니다.'].join('\n');}
