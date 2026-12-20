export const HOOK_ADAPTER_VERSION:'2.0.0',HOOK_WIRE_VERSION:2;
export interface HookAdapter {id:'devspace-command-hook';version:'2.0.0';inputProfile:'codex-command-fields/v1'|'claude-command-fields/v1'}
export interface HookAdapterState {schema:'devspace-hook-input/v1';implementation:'2.0.0';supportedVersions:[1,2];lastInput:'none'|'v1'|'v2'|'unknown';validatedReadAttempts:{v1:number;v2:number};unknownReadAttempts:number;runtimeVersion:'unknown'}
export function hookAdapter(provider:unknown):HookAdapter|undefined;
export function supportedHookWire(input:unknown):boolean;
export function emptyHookAdapterState():HookAdapterState;
export function publicHookAdapterState(input:unknown):HookAdapterState|undefined;
export function hookAdapterReceipt(previous:unknown,version:unknown):HookAdapterState;
