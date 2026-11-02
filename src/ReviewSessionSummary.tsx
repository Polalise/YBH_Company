import {compareReviewSessions} from './history-review-summary.ts';
import type {FrozenHistoryReview} from './history-review.ts';
const reasons={invalid:'고정 사본의 형식·중복·범위 미확인',project:'여러 프로젝트의 기록이 포함됨',sessions:'같은 프로젝트의 세션 ID 두 개가 필요함',source:'세션 ID 묶음의 비Hook 출처가 없거나 모호함'};
export function ReviewSessionSummary({review}:{review:FrozenHistoryReview}){
 const model=compareReviewSessions(review);
 return <section className="history-session-summary" aria-label="선택 근거의 두 세션 ID 묶음"><h4>선택 근거의 두 세션 ID 묶음</h4>{model.available?<><p>고정 사본의 프로젝트 {model.projectId} · 기존 조회 순서에서 처음 나타난 묶음부터 표시</p><div className="history-session-groups">{model.groups.map(g=><article key={g.sessionId}><h5>세션 ID <code>{g.sessionId}</code></h5><p>비Hook 원수집 출처 {g.sourceKind}</p><dl><dt>선택 기록</dt><dd>{g.counts.total}건</dd><dt>도구 결과 기록</dt><dd>{g.counts.toolResults}건</dd><dt>성공 표식</dt><dd>{g.counts.succeeded}건</dd><dt>실패 표식</dt><dd>{g.counts.failed}건</dd><dt>결과 미확인</dt><dd>{g.counts.unknown}건</dd><dt>기타 사건</dt><dd>{g.counts.other}건</dd></dl></article>)}</div></>:<p>묶음 대조 미확인 · {reasons[model.reason]}.</p>}<p>선택한 같은 사본·필터·기간의 식별 문자열별 건수입니다. 선택 편향·누락·부분 이력과 서로 다른 표본 수가 있으며 성공률·우열·복구·현재 활동·업무 완료를 비교하지 않습니다. 같은 머신·실제 세션 동일성이나 Hook 귀속을 인증하지 않습니다.</p></section>;
}
