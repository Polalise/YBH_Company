// Display only an identifier-shaped value. This is not proof of provenance or a
// complete secret detector, and never links calls across sessions automatically.
export function historyCallIdentity(value:unknown):string|null {
  if(typeof value!=='string'||
    !/^[a-z0-9][a-z0-9_.:-]{0,999}$/i.test(value)||/[\p{Cc}\p{Cf}]/u.test(value)||
    /(?:sk-[a-z0-9_-]{8,}|gh[pousr]_|github_pat_|xox[baprs]-|AKIA[A-Z0-9]{16}|(?:api[_-]?key|password|passwd|secret|token):)/i.test(value))return null;
  return value;
}

// Presentation scope only; raw DTO/JSON retains optional IDs on every kind.
export const isHistoryCallKind=(kind:unknown):boolean=>kind==='tool.started'||kind==='tool.completed'||kind==='permission.requested';
