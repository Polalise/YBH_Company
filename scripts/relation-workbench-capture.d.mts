export const RELATION_WORKBENCH_IMAGES:readonly {name:string;width:number;minHeight:number;maxHeight:number;maxPixels:number}[];
export const RELATION_WORKBENCH_PROOFS:readonly string[];
export const RELATION_WORKBENCH_SOURCES:readonly string[];
export function relationSnapshotProof(name:string,bytes:Buffer):any;
export function normalizeRelationWorkbenchReport(value:any,id:string):any;
export function relationWorkbenchWriter(writeOutput:(name:string,bytes:Buffer)=>unknown):Promise<any>;
export function captureRelationWorkbench(options:{root?:string;runId?:string;buildRoot?:string;invoke:(code:string)=>Promise<any>;closeCli:()=>Promise<void>;ownedSession:string;cliEvidence?:any;signal?:AbortSignal}):Promise<{status:string;runId:string;sidecarPath?:string;reportPath:string;acceptance?:any}>;
export function readRelationWorkbenchResult(options:{root:string;runId:string;sourceCommit:string}):Promise<any>;
export function closeRelationWorkbenchOwners(options:{writer?:any;closeCli:()=>Promise<void>;fixture?:any}):Promise<any>;
