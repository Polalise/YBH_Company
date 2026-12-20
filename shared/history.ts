import {historyCallIdentity,isHistoryCallKind} from './history-call-identity.ts';
import type {Activity,Observation,Outcome,WorkTarget} from './contracts.ts';
export const HISTORY_DAYS=30,HISTORY_PAGE_SIZE=50,HISTORY_SCAN_LIMIT=5000,HISTORY_PAGE_LIMIT=10,HANDOFF_SELECTION_LIMIT=100;
export type LegacyHistoryKind='session.observed'|'turn.started'|'turn.returned'|'turn.interrupted'|'tool.started'|'tool.completed';
export type HistoryKind=LegacyHistoryKind|'permission.requested'|'session.ended';
export const isHistoryKindSource=(kind:unknown,source:unknown)=>source==='hook'?kind==='permission.requested'||kind==='session.ended':(source==='rollout'||source==='claude')&&['session.observed','turn.started','turn.returned','turn.interrupted','tool.started','tool.completed'].includes(kind as string);
export interface HistoryFilters{projectId:string;sessionId:string;from:string;to:string;failuresOnly:boolean}
export interface HistoryEvidence{
  seq:number;key:string;projectId:string;projectName:string;sessionId:string;sessionName:string;occurredAt:string;observedAt:string;
  kind:HistoryKind;activity:Activity;outcome?:Outcome;tool?:string;toolId?:string;targets:WorkTarget[];
  source:{kind:'rollout'|'claude'|'hook';file:string;byteOffset:number;historical:boolean};partialSession:boolean;
}
export interface HistoryPage{
  sourceVersion?:string;
  cacheReceipt?:string;
  filters:HistoryFilters;records:HistoryEvidence[];nextCursor?:string;anchor:number;fetchedAt:string;
  coverage:{days:number;pageSize:number;scanned:number;scanLimit:number;periodClamped:boolean;partialSession:boolean;skipped:number;byteLimited:boolean};
}
export function historyResult(event:Pick<HistoryEvidence,'kind'|'outcome'>){
  if(event.kind==='permission.requested')return '권한 요청 hook 관측 · 승인·실행 여부 미확인';
  if(event.kind==='session.ended')return '세션 종료 hook 관측 · 업무 완료와 별도';
  if(event.kind==='tool.started')return '도구 요청 관측 · 성공 미확인';
  if(event.kind==='tool.completed')return event.outcome==='succeeded'?'해당 도구 성공 기록 · 전체 업무 완료와 별도':event.outcome==='failed'?'도구 실패 기록':'도구 결과 미확인';
  if(event.kind==='turn.returned')return '응답 반환 · 전체 업무 검증 완료 아님';
  if(event.kind==='turn.started')return '턴 시작 기록';if(event.kind==='turn.interrupted')return '턴 중단 기록';return '세션 관측 기록';
}
export interface HandoffNotes{purpose:string;notes:string;unknowns:string;nextSteps:string}
export const emptyHandoffNotes=():HandoffNotes=>({purpose:'',notes:'',unknowns:'선택하지 않은 도구 결과와 전체 업무 완료 여부는 미확인입니다.',nextSteps:'원래 작업의 완료 기준과 선택 범위 밖의 결과를 확인하세요.'});
// New exports use v2 because Hook expands kind/source enums; v1 remains accepted by the text renderer.
interface HandoffFields{generatedAt:string;filters:HistoryFilters;anchor:number;loadedCount:number;selectedCount:number;manual:HandoffNotes;limitations:string[]}
export interface HandoffBundleV1 extends HandoffFields{version:1;evidence:(Omit<HistoryEvidence,'kind'|'source'>&{kind:LegacyHistoryKind;source:Omit<HistoryEvidence['source'],'kind'>&{kind:'rollout'|'claude'}})[]}
export interface HandoffBundleV2 extends HandoffFields{version:2;evidence:HistoryEvidence[]}
export type HandoffBundle=HandoffBundleV1|HandoffBundleV2;
// Outbound v2 projection: extra received fields are not export permission.
const handoffEvidence=(e:HistoryEvidence):HistoryEvidence=>({seq:e.seq,key:e.key,projectId:e.projectId,projectName:e.projectName,sessionId:e.sessionId,sessionName:e.sessionName,occurredAt:e.occurredAt,observedAt:e.observedAt,kind:e.kind,activity:e.activity,...(e.outcome!==undefined?{outcome:e.outcome}:{}),...(e.tool!==undefined?{tool:e.tool}:{}),...(e.toolId!==undefined?{toolId:e.toolId}:{}),targets:e.targets.map(target=>({kind:target.kind,name:target.name,...(target.url!==undefined?{url:target.url}:{})})),source:{kind:e.source.kind,file:e.source.file,byteOffset:e.source.byteOffset,historical:e.source.historical},partialSession:e.partialSession});
export function makeHandoff(page:HistoryPage,records:HistoryEvidence[],selected:string[],manual:HandoffNotes,at=new Date().toISOString()):HandoffBundleV2{
  const ids=new Set(selected);if(!ids.size||ids.size>HANDOFF_SELECTION_LIMIT)throw Error('근거를 1~100건 선택해 주세요.');
  const evidence=records.filter(e=>ids.has(`${e.seq}:${e.key}`));if(evidence.length!==ids.size)throw Error('현재 조회에 없는 근거가 포함되었습니다.');
  for(const e of evidence)if(e.seq>page.anchor||(page.filters.projectId!=='all'&&e.projectId!==page.filters.projectId)||(page.filters.sessionId&&e.sessionId!==page.filters.sessionId)||e.occurredAt<page.filters.from||e.occurredAt>page.filters.to||(page.filters.failuresOnly&&e.outcome!=='failed'))throw Error('현재 필터와 다른 근거는 내보낼 수 없습니다.');
  if(!manual||typeof manual!=='object'||Array.isArray(manual))throw Error('수동 입력은 항목마다 5,000자 이내로 작성해 주세요.');
  const manualFields={purpose:manual.purpose,notes:manual.notes,unknowns:manual.unknowns,nextSteps:manual.nextSteps};
  if(Object.values(manualFields).some(v=>typeof v!=='string'||v.length>5000))throw Error('수동 입력은 항목마다 5,000자 이내로 작성해 주세요.');
  return {version:2,generatedAt:at,filters:{projectId:page.filters.projectId,sessionId:page.filters.sessionId,from:page.filters.from,to:page.filters.to,failuresOnly:page.filters.failuresOnly},anchor:page.anchor,loadedCount:records.length,selectedCount:evidence.length,evidence:structuredClone(evidence.toSorted((a,b)=>a.occurredAt.localeCompare(b.occurredAt)||a.seq-b.seq).map(handoffEvidence)),manual:manualFields,limitations:[
    `저장된 메타데이터 중 최근 ${HISTORY_DAYS}일 조회 범위의 선택 근거만 포함합니다. 원본 전체 이력은 아닙니다.`,
    '수집 시작 전·초기 읽기 범위 밖·보관 또는 조회 범위 밖의 기록은 복구하거나 존재 여부를 확인하지 못합니다.',
    '요청은 성공의 증거가 아니며 응답 반환은 전체 업무 완료의 증거가 아닙니다.',
    ...(page.nextCursor?['다음 조회 구간이 남아 있습니다. 이 묶음은 해당 조건의 전체 결과가 아닙니다.']:[]),
    ...(evidence.some(e=>e.partialSession)?['초기 수집이 일부인 세션의 근거가 포함되어 있습니다.']:[]),
    ...(page.coverage.skipped||page.coverage.byteLimited?['이번 조회에서 형식 또는 크기 제한으로 일부 근거가 제외되었습니다.']:[])]};
}
export function handoffText(bundle:HandoffBundle){
  const f=bundle.filters,lines=['작업 인계 묶음','형식 버전: '+bundle.version,`생성 시각: ${bundle.generatedAt}`,`조회 프로젝트: ${f.projectId} · 세션: ${f.sessionId||'전체'}`,`적용 기간(UTC): ${f.from} ~ ${f.to}`,`실패만: ${f.failuresOnly?'예':'아니오'} · 조회 기준 순번: ${bundle.anchor}`,`불러온 ${bundle.loadedCount}건 중 선택 ${bundle.selectedCount}건`,'','사용자 작성 · 관측 사실과 별도',`작업 목적: ${bundle.manual.purpose||'미작성'}`,`수동 메모: ${bundle.manual.notes||'미작성'}`,`미확인 사항: ${bundle.manual.unknowns||'미작성'}`,`다음 확인 항목: ${bundle.manual.nextSteps||'미작성'}`,'','선택한 관측 근거'];
  for(const e of bundle.evidence){lines.push('',`[${e.seq}:${e.key}] ${historyResult(e)}`,`프로젝트: ${e.projectName} (${e.projectId}) · 세션: ${e.sessionName} (${e.sessionId})`,`발생: ${e.occurredAt} · 수신: ${e.observedAt}`,`유형: ${e.kind} · 활동: ${e.activity}${e.tool?` · 도구: ${e.tool}`:''}`,`출처: ${e.source.kind} · ${e.source.file} · byte ${e.source.byteOffset} · ${e.source.historical?'복원 기록':'수신 기록'}`);if(isHistoryCallKind(e.kind))lines.push(historyCallIdentity(e.toolId)!==null?`도구 호출 ID: ${e.toolId} · 호출 식별자이며 승인·성공 여부와 별도`:e.toolId===undefined?'도구 호출 ID: 미제공 · 호출 대응 미확인':'도구 호출 ID: 미확인 · 표시 형식을 확인하지 못해 원문 제외');if(e.partialSession===true)lines.push('세션 이력: 일부 수집 · 이 근거 밖의 기록은 미확인');for(const target of e.targets)lines.push(`작업 대상: ${target.kind} · ${target.name}${target.url?` · ${target.url}`:''}`);}
  lines.push('','범위와 한계',...bundle.limitations.map(v=>`- ${v}`));return lines.join('\n');
}
