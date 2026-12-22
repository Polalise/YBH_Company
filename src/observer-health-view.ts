import type {Snapshot} from '../shared/contracts.ts';
import {diagnosticReport,publicStorageState,type DiagnosticReport,type LiveReceiptStatus} from '../shared/observer-health.mjs';
const receiptStatuses:Record<LiveReceiptStatus,string>={available:'보관 범위의 수신 시각 확인', 'no-eligible-records':'대상 비복원 로그 기록 없음 · 현재 수신 여부 미확인', 'ambiguous-owner':'같은 세션 ID의 소유 정보 중복 · 수신 시각 미확인', 'invalid-snapshot-sequence':'자료의 기준 순번 형식 미확인', 'invalid-record-sequence':'대상 기록 순번이 없거나 기준 범위 밖', 'invalid-receipt-time':'대상 기록의 수신 UTC 시각 형식 미확인', 'duplicate-record-sequence':'대상 기록의 순번 중복 · 수신 시각 미확인', 'receipt-order-reversed':'저장 순서와 수신 시각 순서 불일치 · 수신 시각 미확인'};
export const healthReceiptStatus=(value:unknown):string=>typeof value==='string'&&Object.hasOwn(receiptStatuses,value)?receiptStatuses[value as LiveReceiptStatus]:'수신 시각 판단 정보 미제공';
export function healthForDisplay(snapshot:Snapshot|null|undefined):DiagnosticReport|undefined {
 if(!snapshot?.observer.health)return;
 try{return diagnosticReport(snapshot);}catch{return;}
}
export const healthStates:Record<string,string>={starting:'시작 중',unknown:'미확인',error:'오류', 'no-data':'관측 자료 없음','metadata-only':'목록 정보만 확인','records-present':'보관된 기록 있음','restored-only':'과거 복원 기록만 있음',degraded:'기록 일부 오류',disabled:'사용 안 함',ok:'정상',attention:'확인 필요',corrupt:'손상 감지','not-configured':'연결 미설정',unavailable:'현재 조회 불가',stale:'이전 성공 자료 유지'};
export const healthIssues:Record<string,string>={'discovery-failed':'기록 탐색 실패','source-changed':'기록의 세션 연결 변경','source-unreadable':'기록 읽기 실패','storage-retry':'저장 재시도 중','poll-failed':'확인 단계 실패','parse-errors':'누적 형식 처리 오류','unsupported-records':'지원하지 않는 기록 형식','hook-inbox-failed':'Hook 수신함 확인 실패','rejected-packets':'거부된 Hook 자료 있음','catalog-failed':'대화 목록 처리 실패','catalog-unavailable':'대화 목록 조회 불가','retained-stale-catalog':'이전 목록을 임시 유지','integrity-corrupt':'DB 손상 감지','integrity-unavailable':'DB 무결성 점검 실패','backup-blocked':'백업 보류 중(기존 세대 보존)','backup-failed':'DB 백업 실패','backup-disk-full':'백업 디스크 공간 부족','backup-permission':'백업 경로 권한 오류','backup-busy':'DB 사용 중으로 백업 실패','backup-timeout':'백업 시간 초과','backup-prune-failed':'오래된 백업 정리 실패','backup-shrunk':'새 백업이 기존보다 크게 작음(세대 삭제 보류)'};
export const healthCount=(value:unknown)=>Number.isSafeInteger(value)&&Number(value)>=0?String(value):'미확인';
export const healthDuration=(value:unknown)=>Number.isSafeInteger(value)&&Number(value)>=0?String(value)+'ms':'미확인';
export const healthPollFreshness=(value:unknown)=>typeof value==='string'?({fresh:'최근 완료 확인',stale:'완료 확인 오래됨',unknown:'완료 신선도 미확인','clock-ahead':'완료 시각이 평가 시각보다 미래 · 신선도 미확인'} as Record<string,string>)[value]||'완료 신선도 미확인':'완료 신선도 미제공';
export const healthTime=(value:string|undefined)=>value&&Number.isFinite(Date.parse(value))?new Date(value).toLocaleString('ko-KR'):'미확인';
export function healthReportJson(snapshot:Snapshot|null|undefined):string|undefined {const report=healthForDisplay(snapshot);return report?JSON.stringify(report,null,2):undefined;}
// Storage trouble does not change observer.status: collection is still running, so it gets its own notice.
export function storageNotice(snapshot:Snapshot|null|undefined):{level:'alert'|'status';text:string}|undefined {
 const storage=publicStorageState(snapshot?.observer.storage);
 if(storage?.integrity==='corrupt')return {level:'alert',text:'관찰 DB 손상이 감지되어 백업을 멈췄습니다. 기존 백업 세대는 보존합니다. README의 DB 복구 절차를 확인해 주세요.'};
 if(storage?.issues.includes('backup-shrunk'))return {level:'alert',text:'새 백업이 기존 백업의 절반보다 작아 오래된 세대 삭제를 멈췄습니다. DB가 새로 만들어졌을 수 있습니다. README의 DB 백업과 복구를 확인해 주세요.'};
 if(storage&&(storage.backup==='failed'||storage.backup==='blocked'||storage.issues.includes('backup-prune-failed')))return {level:'status',text:'관찰 DB 백업을 완료하지 못했습니다. 수집은 계속됩니다. 관찰 상태·진단에서 원인을 확인해 주세요.'};
}
