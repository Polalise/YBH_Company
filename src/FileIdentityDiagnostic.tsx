import {FileOverlapAdvisory} from './FileOverlapAdvisory.tsx';
import type {Observation,Session} from '../shared/contracts.ts';
import {fileIdentityDiagnostic} from './file-identity-diagnostic.ts';
export function FileIdentityDiagnostic({sessionId,sessions,events,observing,workspace='',lastSeq=0}:{workspace?:string;lastSeq?:number;sessionId:string;sessions:readonly Session[];events:readonly Observation[];observing:boolean}){
 const model=fileIdentityDiagnostic(sessionId,sessions,events,observing);
 const evidence=model.targetEvidence==='display-only'?'보관 범위에 파일 대상 표시 기록 있음':model.targetEvidence==='not-observed'?'보관 범위의 파일 대상 표시 기록 미확인':model.selection==='metadata-only'?'대화 목록 메타데이터 · 파일 대상 근거 미제공':'선택 세션 참조 미확인';
 return <section className="file-identity-diagnostic" aria-label="파일 대상 식별 한계"><h3>파일 대상 식별 한계</h3><p><strong>겹침 미평가</strong> · {evidence}</p><ul><li>표시용 이름 · 실제 파일 ID 미확인</li><li>사건 당시 checkout 미확인</li><li>검증된 작업 구간 없음</li><li>겹침 여부 미평가 · 대상 기록이 없어도 충돌 없음으로 판정하지 않음</li></ul><details><summary>판정 범위와 한계</summary><p>{model.connection==='connection-unconfirmed'?'연결 미확인 · 마지막 받은 자료 기준':'받은 보관 자료 기준 · 현재 활동 인증 아님'}</p><p>과거·복원·부분 기록을 포함할 수 있습니다. 파일명이나 checkout 문자열 일치로 동일 파일·동시 작업을 판정하지 않습니다. 이 표시는 잠금·소유권·현재 작업·성공을 뜻하지 않으며 작업을 중단하거나 알리지 않습니다.</p><p>원문 경로·명령·본문을 추가 표시하거나 파일·Git을 조회하지 않습니다.</p></details><p>기존 표시용 대상은 위 한계를 유지합니다. 정규 ID가 보존된 최근 요청은 아래에서 따로 비교합니다.</p><FileOverlapAdvisory workspace={workspace} lastSeq={lastSeq} sessionId={sessionId} sessions={sessions} events={events as readonly (Observation&{seq:number})[]} observing={observing}/></section>;
}
