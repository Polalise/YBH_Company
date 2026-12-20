import assert from 'node:assert/strict';
import test from 'node:test';
import {CODEX_DISK_REPORT_LIMIT, parseCodexDiskComparison} from '../shared/codex-disk-comparison.ts';

const scope = 'codex-disk-config-at-capture-time';
const failed = {state: 'unavailable', reason: 'config-read-failed'};

// Shapes mirror the interactive CLI's output at #517 head 2606cf2.
function receipt() {
  const before = {state: 'captured', capturedAt: '2026-11-25T08:00:00.000Z', appServerVersion: '0.172.0', fields: {
    model_reasoning_effort: {value: 'low', state: 'reported', source: 'user'},
    model_reasoning_summary: {value: null, state: 'unset', source: 'packagedDefaults'},
    model_verbosity: {value: null, state: 'unavailable', source: 'sessionFlags'},
    web_search: {value: 'cached', state: 'reported', source: 'unreported'},
  }};
  const after = structuredClone(before);
  after.capturedAt = '2026-11-25T08:00:01.000Z';
  after.fields.model_reasoning_effort = {value: 'high', state: 'reported', source: 'project'};
  after.fields.model_verbosity.source = 'system';
  after.fields.web_search.source = 'user';
  return {scope, state: 'compared', before, after, fields: [
    {field: 'model_reasoning_effort', value: 'changed', sourceType: 'changed'},
    {field: 'model_reasoning_summary', value: 'same', sourceType: 'same'},
    {field: 'model_verbosity', value: 'unavailable', sourceType: 'unavailable'},
    {field: 'web_search', value: 'same', sourceType: 'unavailable'},
  ]};
}

test('reads and independently verifies the four value and origin comparisons', () => {
  const output = receipt();
  const report = parseCodexDiskComparison(JSON.stringify(output, null, 2));
  assert.deepEqual(report, {state: 'compared', before: output.before, after: output.after, fields: output.fields});

  output.before.fields.model_verbosity.source = 'system';
  output.fields[2].sourceType = 'same';
  assert.equal(parseCodexDiskComparison(JSON.stringify(output)).state, 'compared');
});

test('distinguishes an unavailable first read from an unavailable second read', () => {
  const {before} = receipt();
  assert.deepEqual(parseCodexDiskComparison(JSON.stringify({scope, before: failed})), {
    state: 'unavailable', before: failed, after: null,
  });
  assert.deepEqual(parseCodexDiskComparison(JSON.stringify({scope, state: 'unavailable', before, after: failed})), {
    state: 'unavailable', before, after: failed,
  });
  assert.throws(() => parseCodexDiskComparison(JSON.stringify({scope, state: 'unavailable', before: failed, after: failed})));
});

test('rejects unrelated JSON, unknown keys and free-form data at every display boundary', () => {
  const {before, after, fields} = receipt();
  const privateValue = 'SYNTHETIC_PRIVATE_CANARY';
  for (const input of [
    {provider: 'codex', generatedAt: before.capturedAt, layers: []},
    {scope, result: {config: before.fields, origins: {}}},
    {...receipt(), path: privateValue},
    {...receipt(), before: {...before, capturedAt: privateValue}},
    {...receipt(), before: {...before, appServerVersion: '0.173.0'}},
    {...receipt(), after: {...after, fields: {...after.fields, model: privateValue}}},
    {...receipt(), after: {...after, fields: {...after.fields, web_search: {...after.fields.web_search, path: privateValue}}}},
    {...receipt(), after: {...after, fields: {...after.fields, web_search: {value: privateValue, state: 'reported', source: 'user'}}}},
    {...receipt(), fields: [{...fields[0], path: privateValue}, ...fields.slice(1)]},
    {scope, before: {...failed, reason: privateValue}},
  ]) assert.throws(() => parseCodexDiskComparison(JSON.stringify(input)), {
    message: 'Invalid Codex disk comparison report',
  });
});

test('rejects impossible state/value pairs and inconsistent or incomplete comparisons', () => {
  const {before, fields} = receipt();
  for (const input of [
    {...receipt(), fields: [{...fields[0], value: 'same'}, ...fields.slice(1)]},
    {...receipt(), fields: [{...fields[0], sourceType: 'unavailable'}, ...fields.slice(1)]},
    {...receipt(), fields: [fields[1], fields[1], fields[2], fields[3]]},
    {...receipt(), fields: fields.slice(0, 3)},
    {...receipt(), before: {...before, fields: {...before.fields, model_verbosity: {value: 'low', state: 'reported', source: 'sessionFlags'}}}},
    {...receipt(), before: {...before, fields: {...before.fields, web_search: {value: 'low', state: 'reported', source: 'user'}}}},
    {...receipt(), before: {...before, capturedAt: '2026-02-31T08:00:00.000Z'}},
  ]) assert.throws(() => parseCodexDiskComparison(JSON.stringify(input)));
});

test('bounds the input and requires only the JSON object from the terminal', () => {
  const json = JSON.stringify(receipt());
  assert.equal(parseCodexDiskComparison(json.padEnd(CODEX_DISK_REPORT_LIMIT, ' ')).state, 'compared');
  assert.throws(() => parseCodexDiskComparison(json.padEnd(CODEX_DISK_REPORT_LIMIT + 1, ' ')));
  assert.throws(() => parseCodexDiskComparison(`First disk configuration snapshot captured.\n${json}`));
  assert.throws(() => parseCodexDiskComparison('null'));
});
