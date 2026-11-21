export interface HookHandler {type:'command';command:string;timeout:number}
export interface HookGroup {hooks:HookHandler[];matcher?:string}
export interface HookFragment {hooks:Record<string,HookGroup[]>}
export function hookFragment(provider:string,inbox:string,script?:string):HookFragment;
export function mergeHooks<T extends Record<string,unknown>>(settings:T,fragment:HookFragment,remove?:boolean):T;
export function manageHooks(mode:'plan',settingsFile:string,provider:string,inbox:string):Promise<HookFragment>;
export function manageHooks(mode:'install'|'remove',settingsFile:string,provider:string,inbox:string):Promise<{changed:boolean;backup?:string}>;
export interface InputInspectionOptions {projectRoot?:string;homeRoot?:string;definitions?:{kind:'skill'|'agent';file:string}[]}
export function inspectOfficeInputs(provider:string,settingsFiles:string[],inbox:string,options?:InputInspectionOptions):Promise<import('../shared/input-diagnostics.ts').InputDiagnosticsReport>;
export function manageHooks(mode:'inspect',settingsFile:string,provider:string,inbox:string,options?:InputInspectionOptions):Promise<import('../shared/input-diagnostics.ts').InputDiagnosticsReport>;
