import type {CaptureResult} from './capture-staging.mjs';
export const LIGHT_LIFECYCLE_IMAGES:readonly {name:string;width:number;height:number;kind:string}[];
export const LIGHT_LIFECYCLE_PHASES:readonly string[];
export function lifecycleInputReadLimit(perFile:number,total:number,count:number):number;
export function lifecycleSourceEndMatches(start:{sourceCommit:string;sourceClean:boolean;inputDigest:string|null},end:{sourceCommit:string;sourceClean:boolean;inputDigest:string|null}):boolean;
export function normalizeLifecycleReport(value:unknown,id:string):Record<string,any>;
export function lifecycleImageWriter(writeOutput:(name:string,bytes:Buffer)=>string):Promise<{endpoint:string;token:string;images:Map<string,{name:string;width:number;height:number;sha256:string;bytes:number}>;errors:string[];close:()=>Promise<boolean>}>;
export function startLifecycleFixture(options:{stateRoot:string;id:string;buildRoot:string;signal?:AbortSignal;entry?:string}):Promise<{base:string;id:string;token:string;close:()=>Promise<boolean>}>;
export function captureLightLifecycle(options:{root:string;invoke:(code:string)=>Promise<unknown>;closeCli:()=>Promise<void>;ownedSession:string;cliEvidence?:{name:string;version:string;entrySha256:string;packageSha256:string};configEvidence?:Record<string,unknown>;runId?:string;buildRoot?:string;signal?:AbortSignal}):Promise<CaptureResult>;
