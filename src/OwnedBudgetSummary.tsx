import {validOwnedBudgetReport} from '../shared/owned-budget.ts';
export function OwnedBudgetSummary({report}:{report:unknown}){
 if(!validOwnedBudgetReport(report))return <p>횟수·시간 예산 보고 미확인 · 시작할 때 서버에서 다시 확인합니다.</p>;
 const p=report.policy;
 return <section aria-label="소유 실행 횟수와 시간 예산"><p>UTC {report.day} · 전체 등록 프로젝트의 새 소유 실행 시작 예약</p><p>{p?<>개별 실행 {report.reserved.runs}/{p.dailyRuns}회 · 회의 {report.reserved.meetings}/{p.dailyMeetings}회 · 예약 시간 {report.reserved.seconds}/{p.dailySeconds}초 · 발언당 {p.runSeconds}초 뒤 중단 요청</>:<>일별 횟수·시간 예산 미설정 · 발언당 120초 뒤 중단 요청 · 현재 예약 {report.reserved.runs}개별 실행/{report.reserved.meetings}회의</>}</p><p>회의는 두 발언의 시간을 미리 예약하며 내부 발언을 개별 실행 횟수에 중복 차감하지 않습니다. 실패·취소 뒤 예약을 돌려주지 않습니다. 준비 화면은 차감하지 않고 시작할 때 다시 확인합니다.</p><p>시작 기록 {report.runConfirmations.started}건 · 프로세스 종료 확인 {report.runConfirmations.closed}건 · 종료 미확인 {report.runConfirmations.unconfirmed}건(실행 중 포함) · 확인된 시작→종료 확인 간격 {report.runConfirmations.seconds}초. 복구 시각을 실제 종료 시각으로 추정하지 않습니다.</p><p>이 보고는 로컬 소유 실행 원장의 예약과 종료 확인입니다. 관찰 세션·계정 전체 사용량·실제 청구 내역이 아니며 제공자 토큰·금액 상한을 강제하지 않습니다. 중단 요청 뒤 종료 확인 시간이 추가될 수 있습니다.</p></section>;
}
