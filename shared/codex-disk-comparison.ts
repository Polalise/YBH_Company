// Browser-side contract for the sanitized JSON emitted by #517 (2606cf2).
// Keep this independent of the native reader and its Node dependencies.
export const CODEX_DISK_REPORT_LIMIT = 8 * 1024;
const diskConfigFields = {
  model_reasoning_effort: ['none', 'minimal', 'low', 'medium', 'high', 'xhigh'],
  model_reasoning_summary: ['auto', 'concise', 'detailed', 'none'],
  model_verbosity: ['low', 'medium', 'high'],
  web_search: ['disabled', 'cached', 'indexed', 'live'],
} as const;
const scope = 'codex-disk-config-at-capture-time';
const version = '0.172.0';
const sourceTypes = [
  'packagedDefaults', 'mdm', 'system', 'enterpriseManaged', 'user', 'project',
  'legacyManagedConfigTomlFromFile', 'legacyManagedConfigTomlFromMdm',
] as const;
const sources = [...sourceTypes, 'unreported', 'unrecognized', 'sessionFlags'] as const;
const failures = [
  'project-not-registered', 'project-unavailable', 'project-changed', 'unsupported-platform',
  'local-transport-unavailable', 'unsupported-version-or-contract', 'config-read-failed',
] as const;
type Field = keyof typeof diskConfigFields;
const fieldNames = Object.keys(diskConfigFields) as Field[];
type Setting = {value: string | null; state: 'reported' | 'unset' | 'unavailable'; source: typeof sources[number]};
type Captured = {state: 'captured'; capturedAt: string; appServerVersion: typeof version; fields: Record<Field, Setting>};
type Unavailable = {state: 'unavailable'; reason: typeof failures[number]};
type Status = 'same' | 'changed' | 'unavailable';
export type CodexDiskComparison =
  | {state: 'compared'; before: Captured; after: Captured; fields: {field: Field; value: Status; sourceType: Status}[]}
  | {state: 'unavailable'; before: Unavailable; after: null}
  | {state: 'unavailable'; before: Captured; after: Unavailable};

function invalid(): never {
  throw new Error('Invalid Codex disk comparison report');
}

function object(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) invalid();
  return value as Record<string, unknown>;
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[]) {
  if (Object.keys(value).length !== keys.length || !keys.every(key => Object.hasOwn(value, key))) invalid();
}

function member<T extends string>(options: readonly T[], value: unknown): value is T {
  return options.some(option => option === value);
}

function parseSetting(input: unknown, field: Field): Setting {
  const data = object(input);
  exactKeys(data, ['value', 'state', 'source']);
  const {value, state, source} = data;
  if (!member(sources, source)) invalid();
  if (state === 'unavailable' && value === null) return {value, state, source};
  if (source === 'unrecognized' || source === 'sessionFlags') invalid();
  if (state === 'unset' && value === null) return {value, state, source};
  if (state === 'reported' && member(diskConfigFields[field] as readonly string[], value)) return {value, state, source};
  return invalid();
}

function parseSnapshot(input: unknown): Captured | Unavailable {
  const data = object(input);
  if (data.state === 'unavailable') {
    exactKeys(data, ['state', 'reason']);
    if (!member(failures, data.reason)) invalid();
    return {state: data.state, reason: data.reason};
  }
  exactKeys(data, ['state', 'capturedAt', 'appServerVersion', 'fields']);
  const {state, capturedAt, appServerVersion} = data;
  if (state !== 'captured' || appServerVersion !== version || typeof capturedAt !== 'string') invalid();
  const time = new Date(capturedAt);
  if (!Number.isFinite(time.getTime()) || time.toISOString() !== capturedAt) invalid();
  const fields = object(data.fields);
  exactKeys(fields, fieldNames);
  return {state, capturedAt, appServerVersion, fields: {
    model_reasoning_effort: parseSetting(fields.model_reasoning_effort, 'model_reasoning_effort'),
    model_reasoning_summary: parseSetting(fields.model_reasoning_summary, 'model_reasoning_summary'),
    model_verbosity: parseSetting(fields.model_verbosity, 'model_verbosity'),
    web_search: parseSetting(fields.web_search, 'web_search'),
  }};
}

export function parseCodexDiskComparison(text: string): CodexDiskComparison {
  if (text.length > CODEX_DISK_REPORT_LIMIT || new TextEncoder().encode(text).length > CODEX_DISK_REPORT_LIMIT) invalid();
  let data: Record<string, unknown>;
  try {
    data = object(JSON.parse(text));
  } catch {
    return invalid();
  }
  if (data.scope !== scope) invalid();
  const before = parseSnapshot(data.before);
  if (before.state === 'unavailable') {
    exactKeys(data, ['scope', 'before']);
    return {state: 'unavailable', before, after: null};
  }
  const after = parseSnapshot(data.after);
  if (after.state === 'unavailable') {
    exactKeys(data, ['scope', 'state', 'before', 'after']);
    if (data.state !== 'unavailable') invalid();
    return {state: 'unavailable', before, after};
  }
  exactKeys(data, ['scope', 'state', 'before', 'after', 'fields']);
  const rows: unknown = data.fields;
  if (data.state !== 'compared' || !Array.isArray(rows) || rows.length !== fieldNames.length) invalid();
  const fields = fieldNames.map((field, index) => {
    const row = object(rows[index]);
    exactKeys(row, ['field', 'value', 'sourceType']);
    const a = before.fields[field];
    const b = after.fields[field];
    const value: Status = a.state === 'unavailable' || b.state === 'unavailable'
      ? 'unavailable' : a.value === b.value ? 'same' : 'changed';
    const sourceType: Status = !member(sourceTypes, a.source) || !member(sourceTypes, b.source)
      ? 'unavailable' : a.source === b.source ? 'same' : 'changed';
    if (row.field !== field || row.value !== value || row.sourceType !== sourceType) invalid();
    return {field, value, sourceType};
  });
  return {state: 'compared', before, after, fields};
}
