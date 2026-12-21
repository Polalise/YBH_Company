import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkStageAcceptance } from '../scripts/check-stage-acceptance.mjs';

const read = name => readFileSync(new URL('../docs/' + name, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const record = read('U027_STAGE_ACCEPTANCE.md');
const checklist = read('IMPROVEMENT_CHECKLIST.md');

function reject(pattern, replacement) {
  const changed = record.replace(pattern, replacement);
  assert.notEqual(changed, record);
  assert.throws(() => checkStageAcceptance(changed, checklist), assert.AssertionError);
}

function rejectChecklist(pattern, replacement, reason) {
  const changed = checklist.replace(pattern, replacement);
  assert.notEqual(changed, checklist);
  assert.throws(() => checkStageAcceptance(record, changed), { name: 'AssertionError', message: reason });
}

test('U027 compares the original phases, POCs, questions and criteria with the recorded scope', () => {
  assert(checkStageAcceptance() >= 15);
  reject('새로고침과 연결 중단 후', '새로고침 후');
  reject('3~5명의 영속 직원', '1명의 직원');
  reject('반복 대화의 오작동은?', '대화 길이는?');
  reject('통제군 대비', '통제군 없이');
});

test('U027 keeps the unverified work and memory experiments in the remaining conditions', () => {
  reject('독립/의존 작업 분해 정확성', '');
  reject('직원별 관찰 범위에 따른 정보 격리', '');
  reject('오래된 기억의 유효성 검증', '');
});

test('U027 accepts the recorded checklist decisions and both local script links', () => {
  assert(checkStageAcceptance(record, checklist) >= 15);
});

test('U027 checks current U009 acceptance separately from the recorded CI shortfall', () => {
  rejectChecklist('**완료** (합격표 작성에 한정', '**미착수** (합격표 작성에 한정', 'U027 대조 판정');
  rejectChecklist('U009는 격리 VM 장시간 합성 수용을 충족했고', 'U009는 전체 기준을 충족했고', 'U027 잔여 작업의 U009 판정');
  rejectChecklist('최소 8시간에 미달했다', '최소 8시간을 충족했다', 'U009 지속 시험 한계');
  rejectChecklist('500분을 완료했다', '500분을 시작했다', 'U009 격리 VM 장시간 수용');
  rejectChecklist('망·모델 장애의 종합 실패 행렬은 미확보다', '망·모델 장애의 종합 실패 행렬을 확인했다', 'U009 잔여 작업');
});

test('U027 requires one decision per entry and rejects duplicate or conflicting decisions', () => {
  const u009 = '  - 대조 판정 (2026-12-21): **부분 구현**';
  const u027 = '  - 대조 판정 (2026-12-20): **완료** (합격표 작성에 한정, 단계 합격 0/4)';
  const sameDate = checklist.replace(u009, u009.replace('2026-12-21', '2026-12-20'));
  assert(checkStageAcceptance(record, sameDate) >= 15);
  rejectChecklist(u009, u009 + '\n  - 대조 판정 (2026-12-20): **완료** (8시간 충족)', 'U009 대조 판정');
  rejectChecklist(u027, u027 + '\n  - 대조 판정 (2026-12-21): **미착수**', 'U027 대조 판정');
  rejectChecklist(u009, u009 + '\n' + u009, 'U009 대조 판정');
  rejectChecklist(u027, u027 + '\n' + u027, 'U027 대조 판정');
});

test('U027 rejects a missing checker or regression file in the checklist', () => {
  rejectChecklist('../scripts/check-stage-acceptance.mjs', '../scripts/absent.mjs', 'U027 검사 링크');
  rejectChecklist('../tests/stage-acceptance.test.mjs', '../tests/absent.test.mjs', 'U027 판정 회귀 링크');
});

test('U027 rejects missing or repeated metrics, mismatched results and empty inputs', () => {
  reject(/^\| 05 \| .+\n/m, '');
  reject('Network Centralization', 'Interaction Diversity');
  reject('03 Recovery Success Rate', '04 Cost per Completed Task');
  reject('실제 행동과 같은 시점 UI 상태', '');
  reject(/^\| 15 Cost per Simulated Day .+\n/m, '');
});

test('U027 requires a local evidence link per metric and resolves files and anchors', () => {
  reject('[합성 회복](../tests/p0-seeded-recovery.test.ts)', '합성 회복');
  reject('design/memory-evaluation.json', 'design/absent.json');
  reject('design/SESSION_TIMES.md', 'https://example.org/claim');
  reject('IMPROVEMENT_BACKLOG.md#u081', 'IMPROVEMENT_BACKLOG.md#u999');
});

test('U027 rejects promotion of the short runs, document acceptance or unrelated metrics', () => {
  reject('8시간 미충족', '8시간 충족');
  reject('무결성 미확인', '무결성 확인');
  reject('단계 합격 0/4', '단계 합격 1/4');
  reject('| 미충족 |', '| 합격 |');
  reject('| 부분 구현 | 미확인 |', '| 부분 구현 | 배포 완료 |');
  reject('03 Recovery Success Rate | 미확인', '03 Recovery Success Rate | 100%');
  for (const id of ['U001', 'U013', 'U009', 'U027']) {
    const changed = checklist.replace(id === 'U009' ? '[ ] **U009 —' : '[x] **' + id + ' —',
      id === 'U009' ? '[x] **U009 —' : '[ ] **' + id + ' —');
    assert.throws(() => checkStageAcceptance(record, changed), assert.AssertionError);
  }
  assert.throws(() => checkStageAcceptance(record, checklist.replace('단계 합격 0/4', '단계 합격 4/4')), assert.AssertionError);
});
