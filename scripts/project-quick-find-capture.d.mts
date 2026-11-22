import type {CaptureResult} from './capture-staging.mjs';
export const PROJECT_FIND_IMAGES:readonly {name:string;width:number;height:number;kind:string;landscape?:boolean}[];
export function projectFindWriter(writeOutput:(name:string,bytes:Buffer)=>string):Promise<{endpoint:string;token:string;names:Set<string>;errors:string[];close:()=>Promise<boolean>}>;
export function captureProjectQuickFind(options:{root:string;invoke:(code:string)=>Promise<unknown>;closeCli:()=>Promise<void>;ownedSession:string;cliEvidence?:{name:string;version:string;entrySha256:string;packageSha256:string};configEvidence?:Record<string,unknown>;runId?:string;buildRoot?:string;signal?:AbortSignal}):Promise<CaptureResult>;
