export interface SessionContext {schema:'ybh-session-context/v1';coverage:'bounded-log-metadata';model?:{value:string;source:'turn_context.model'|'assistant.message.model';occurredAt:string};branch?:{value:string;source:'session_meta.git.branch'|'transcript.gitBranch';occurredAt:string}}
export function publicSessionContext(value:unknown,provider:unknown):SessionContext|undefined;
export function sessionContextFromRecord(previous:unknown,record:unknown):SessionContext|undefined;
export function sessionContextFromClaudeRecord(previous:unknown,record:unknown):SessionContext|undefined;
