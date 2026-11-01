import type {Snapshot} from '../shared/contracts.ts';
import {observerHealth,type ObserverHealth} from '../shared/observer-health.mjs';
export function healthForDisplay(snapshot:Snapshot|null|undefined):ObserverHealth|undefined {
 if(!snapshot?.observer.health)return;
 try{return observerHealth(snapshot);}catch{return;}
}
export const healthStates:Record<string,string>={starting:'시작 중',unknown:'미확인',error:'오류', 'no-data':'관측 자료 없음','metadata-only':'목록 정보만 확인','records-present':'보관된 기록 있음','restored-only':'과거 복원 기록만 있음',degraded:'기록 일부 오류',disabled:'사용 안 함','not-configured':'연결 미설정',unavailable:'현재 조회 불가',stale:'이전 성공 자료 유지'};
export const healthIssues:Record<string,string>={'discovery-failed':'기록 탐색 실패','source-changed':'기록의 세션 연결 변경','source-unreadable':'기록 읽기 실패','storage-retry':'저장 재시도 중','poll-failed':'확인 단계 실패','parse-errors':'누적 형식 처리 오류','unsupported-records':'지원하지 않는 기록 형식','hook-inbox-failed':'Hook 수신함 확인 실패','rejected-packets':'거부된 Hook 자료 있음','catalog-failed':'대화 목록 처리 실패','catalog-unavailable':'대화 목록 조회 불가','retained-stale-catalog':'이전 목록을 임시 유지'};
export const healthCount=(value:unknown)=>Number.isSafeInteger(value)&&Number(value)>=0?String(value):'미확인';
export const healthDuration=(value:unknown)=>Number.isSafeInteger(value)&&Number(value)>=0?String(value)+'ms':'미확인';
export const healthTime=(value:string|undefined)=>value&&Number.isFinite(Date.parse(value))?new Date(value).toLocaleString('ko-KR'):'미확인';
export function healthReportJson(snapshot:Snapshot|null|undefined):string|undefined {const report=healthForDisplay(snapshot);return report?JSON.stringify(report,null,2):undefined;}
