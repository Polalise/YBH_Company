export const HISTORY_SEARCH_IMAGES:readonly {name:string;width:number;height:number}[];
export const HISTORY_SEARCH_CHECKS:readonly string[];
export function historySearchBuild(root:string):{metadata:any;files:Map<string,{bytes:Buffer;type:string}>};
export function normalizeHistorySearchReport(value:unknown,id:string):any;
export function ownedHistorySearchFixture(options:{root:string;buildRoot:string;stateRoot:string;id:string;signal?:AbortSignal}):Promise<{base:string;token:string;id:string;close:()=>Promise<any>;listenerClosed:()=>Promise<boolean>}>;
export function captureHistorySearch(options:{root:string;invoke:(code:string)=>Promise<any>;closeCli:()=>Promise<void>;ownedSession:string;cliEvidence?:Record<string,unknown>;runId?:string;buildRoot?:string;signal?:AbortSignal}):Promise<import('./capture-staging.mjs').CaptureResult>;
export function readHistorySearchResult(options:{root:string;runId:string;sourceCommit:string}):Promise<any>;
