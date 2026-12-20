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

test('U027 compares the original phases, POCs, questions and criteria with the recorded scope', () => {
  assert(checkStageAcceptance() >= 15);
  reject('새로고침과 연결 중단 후', '새로고침 후');
  reject('3~5명의 영속 직원', '1명의 직원');
  reject('반복 대화의 오작동은?', '대화 길이는?');
  reject('통제군 대비', '통제군 없이');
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
