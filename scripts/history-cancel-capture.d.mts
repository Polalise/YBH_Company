export const HISTORY_CANCEL_IMAGES:readonly {name:string;width:number;height:number;minHeight:number;maxHeight:number;maxPixels:number}[];
export const HISTORY_CANCEL_CHECKS:readonly string[];
export const HISTORY_CANCEL_SOURCES:readonly string[];
export function normalizeHistoryCancelReport(value:any,id:string):any;
export function historyCancelClosedPort(port:number):Promise<boolean>;
export function historyCancelWriter(writeOutput:(name:string,bytes:Buffer)=>unknown):Promise<{endpoint:string;port:number;token:string;names:Set<string>;errors:string[];close:()=>Promise<void>}>;
export function captureHistoryCancel(options:{root:string;invoke:(code:string)=>Promise<any>;closeCli:()=>Promise<void>;ownedSession:string;cliEvidence?:Record<string,unknown>;runId?:string;buildRoot?:string;signal?:AbortSignal}):Promise<import('./capture-staging.mjs').CaptureResult>;
export function readHistoryCancelResult(options:{root:string;runId:string;sourceCommit:string}):Promise<any>;
export function readHistoryCancelInput(root:string,logical:string,count:number,total:number,originalBytes?:number):Buffer;
