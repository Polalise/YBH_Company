import {summarizeAttention} from './attention-summary.ts';
export function AttentionSummary({items}:{items:readonly unknown[]|undefined}){
 const model=summarizeAttention(items),c=model.counts;
 return <section className="attention-summary" aria-label="보관된 미확인 사건 요약"><h3>보관된 미확인 사건 요약</h3>{model.available?<><ul><li>입력 요청 <strong>{c.input}건</strong></li><li>권한 요청 관측 <strong>{c.permission}건</strong></li><li>도구 실패 <strong>{c.failure}건</strong></li></ul><p>관찰기 연결 사건 별도 · 단절 {c.disconnected}건 · 복구 {c.recovered}건</p><p>집계 제외 {model.excluded}건 · 중복 ID 또는 손상 항목</p><p>전체 프로젝트 · 이 브라우저의 보관 범위 · 미확인 {model.total}건 중 과거·복원 등 알림 제외 기록 {model.past}건 포함. 목록 필터와 별도이며 현재 활동·대기·해결 여부가 아닙니다.</p></>:<p>보관 원장 미연결 · 사건 수 미확인</p>}</section>;
}
