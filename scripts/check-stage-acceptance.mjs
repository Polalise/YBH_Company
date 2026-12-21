import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const docs = fileURLToPath(new URL('../docs/', import.meta.url));
const read = file => readFileSync(path.join(docs, file), 'utf8').replaceAll('\r\n', '\n');
const cells = row => row.slice(1, -1).split('|').map(cell => cell.trim());
const link = /\[[^\]\n]+\]\(([^)\n]+)\)/;

function checkFile(file) {
  const absolute = path.join(docs, file);
  assert(readdirSync(path.dirname(absolute)).includes(path.basename(file)) && statSync(absolute).isFile(),
    'U027 파일 링크 오류: ' + file);
}

function checkLinks(text) {
  const links = [...text.matchAll(new RegExp(link, 'g'))];
  assert.equal(links.length, text.split('](').length - 1, 'U027 링크 형식');
  for (const [, target] of links) {
    const [file, id] = target.split('#');
    // Only local documents, tests and explicit HTML anchors are used in this record.
    assert.match(target, /^(?:(?:design\/)?[\w가-힣.-]+\.(?:md|json)|\.\.\/tests\/[\w.-]+\.test\.ts)(?:#[\w-]+)?$/);
    checkFile(file);
    if (id) assert(read(file).includes('<a id="' + id + '"></a>'), 'U027 앵커 오류: ' + target);
  }
  return links.length;
}

function rows(block, heading, count) {
  const [header, rule, ...body] = block.trim().split('\n').map(cells);
  assert.deepEqual(header, heading.split('|'), 'U027 표 머리글: ' + heading);
  assert.equal(rule.length, header.length);
  assert(rule.every(cell => /^:?-{3,}:?$/.test(cell)));
  assert.equal(body.length, count, 'U027 행 개수: ' + heading);
  for (const row of body) {
    assert.equal(row.length, header.length, 'U027 열 개수: ' + row[0]);
    assert(row.every(cell => cell && cell !== '—'), 'U027 빈 값: ' + row[0]);
  }
  return body;
}

export function checkStageAcceptance(text = read('U027_STAGE_ACCEPTANCE.md'), checklist = read('IMPROVEMENT_CHECKLIST.md')) {
  const source = read('YBH_Company_Integrated_Research_2026-10-28.md');
  const item = JSON.parse(read('IMPROVEMENT_BACKLOG.json')).items.find(entry => entry.id === 'U027');
  const entries = checklist.split(/(?=^- \[[ x]\] \*\*U\d{3} — )/m);
  const entry = (id, checked) => entries.find(block => block.startsWith('- [' + (checked ? 'x' : ' ') + '] **' + id + ' — '));
  const decision = block => {
    const lines = block?.match(/^[ \t]*-[ \t]+대조 판정.*$/gm);
    if (lines?.length !== 1) return;
    return lines[0].match(/^  - 대조 판정 \(\d{4}-\d{2}-\d{2}\): (.+)$/)?.[1];
  };
  const acceptance = entry('U027', true);
  assert(acceptance?.includes('[단계 합격표](U027_STAGE_ACCEPTANCE.md)'), 'U027 체크리스트 연결');
  for (const [label, file] of [['검사', '../scripts/check-stage-acceptance.mjs'], ['판정 회귀', '../tests/stage-acceptance.test.mjs']]) {
    assert(acceptance.includes('[' + label + '](' + file + ')'), 'U027 ' + label + ' 링크');
    checkFile(file);
  }
  assert(decision(acceptance) === '**완료** (합격표 작성에 한정, 단계 합격 0/4)', 'U027 대조 판정');
  assert.match(acceptance, /원 지표 실측 미확인 15\/15/);
  assert.match(acceptance, /^  - 잔여 작업: .*U009는 격리 VM 장시간 합성 수용을 충족했고 부분 구현을 유지한다\./m, 'U027 잔여 작업의 U009 판정');
  for (const field of [item.title, item.scope, item.acceptance]) {
    assert(text.includes(field) && acceptance.includes(field), 'U027 원문 불일치: ' + field);
  }
  for (const id of item.dependsOn) {
    const status = id === 'U009' ? '부분 구현' : '완료';
    assert(text.includes('[' + id + '](IMPROVEMENT_BACKLOG.md#' + id.toLowerCase() + ') ' + status), id);
    const dependency = entry(id, id !== 'U009');
    assert(decision(dependency) === '**' + status + '**', id + ' 대조 판정');
    if (id === 'U009') {
      assert.match(dependency, /^    - 한계: .*최소 8시간에 미달했다\(`longAcceptance:false`\)/m, 'U009 지속 시험 한계');
      assert.match(dependency, /^  - 2026-12-21 격리 VM 수용: .*500분을 완료했다\./m, 'U009 격리 VM 장시간 수용');
      assert.match(dependency, /^  - 잔여 작업: .*망·모델 장애의 종합 실패 행렬은 미확보다\./m, 'U009 잔여 작업');
    }
  }
  assert.match(text, /U009\]\(IMPROVEMENT_BACKLOG\.md#u009\) 부분 구현 · \*\*8시간 미충족\*\*/);
  assert.match(text, /330분·38,820건.*격리 VM 시험은 약 5시간 27분에 자원 충돌로 중단.*무결성 미확인/);
  assert.match(text, /문서 수용 기준 충족\*\* · \*\*단계 합격 0\/4\*\* · \*\*원 지표 실측 미확인 15\/15/);

  const pocs = source.match(/^\d+\. \*\*.+ POC:\*\* .+$/gm);
  assert.equal(pocs.length, 3);
  assert.deepEqual(text.match(/^\d+\. .+$/gm), pocs, '최초 POC');
  const criteria = source.split('## 15.3 ')[1].split('\n---')[0].split('\n')
    .filter(line => line.startsWith('**')).map(line => '- ' + line.trim());
  assert.equal(criteria.length, 4);
  assert.deepEqual(text.match(/^- \*\*.+$/gm), criteria, '실험 성공 판단');

  const tables = text.match(/(?:^\|.*\|(?:\n|$))+/gm);
  assert.equal(tables.length, 4, 'U027 표 개수');
  const decisions = rows(tables[0], '단계|허가|구현|배포|성능|단계 판정', 4);
  const phases = rows(tables[1], '단계와 완료 조건|입력과 선행 조건|확인한 범위|남은 조건', 4);
  const titles = [...source.matchAll(/^## (Phase [A-D] — .+)$/gm)];
  const conditions = [...source.matchAll(/^\*\*완료 조건:\*\* (.+)$/gm)];
  assert.equal(conditions.length, 4);
  assert.deepEqual(phases.map(row => row[0]), titles.map(([, title], i) => title + '<br>' + conditions[i][1]), '단계 완료 조건');
  assert.match(phases[1][3], /독립\/의존 작업 분해 정확성/);
  assert.match(phases[2][3], /직원별 관찰 범위에 따른 정보 격리/);
  assert.match(phases[2][3], /오래된 기억의 유효성 검증/);

  // The snapshot records partial implementations, no accepted stage or full metric experiment.
  const stages = ['A 관찰', 'B 업무', 'C 인지', 'D 사회'];
  assert.deepEqual(decisions, stages.map((stage, index) => [
    stage, '미확인', index === 3 ? '미확인' : '부분 구현', '미확인', '미확인', '미충족',
  ]), 'U027 단계 판정');
  const metrics = rows(tables[2], '번호|지표|평가 질문|단계|입력|선행 조건|남은 조건|근거와 한계', 15);
  const results = rows(tables[3], '번호·지표|실측 값|커밋 SHA|시드|아티팩트|기능|품질|비용', 15);
  const original = source.split('## 12.6 ')[1].split('## 12.7 ')[0].match(/^\|.*\|$/gm).slice(2).map(cells);
  assert.deepEqual(metrics.map(row => row.slice(1, 3)), original, 'U027 15개 지표와 평가 질문');
  for (const [index, [number, name, , stage, , , , evidence]] of metrics.entries()) {
    assert.equal(number, String(index + 1).padStart(2, '0'));
    assert.match(stage, /^[A-D](?:·[A-D])*$/);
    assert.match(evidence, link, 'U027 근거 누락: ' + name);
    assert.deepEqual(results[index], [number + ' ' + name, ...Array(7).fill('미확인')], 'U027 실측 판정: ' + name);
  }
  return checkLinks(text);
}
