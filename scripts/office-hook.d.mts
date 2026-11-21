export const HOOK_INPUT_LIMIT:number,HOOK_QUEUE_LIMIT:number;
export interface HookEnvelope {version:1|2;adapter?:import('../shared/input-adapters.mjs').HookAdapter;id:string;provider:'claude'|'codex';sessionId:string;event:'PermissionRequest'|'SessionEnd';cwd:string;transcript:string;receivedAt:string;tool?:string;toolId?:string}
/** Programmatic v2 envelope; command callback defaults to v1 unless --wire-version 2 is explicit. */
export function hookEnvelope(raw:unknown,provider:unknown,now?:Date):HookEnvelope|undefined;
export function enqueueHook(inbox:string,envelope:HookEnvelope|undefined):Promise<boolean>;
