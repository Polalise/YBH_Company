import type {CaptureResult} from './capture-staging.mjs';
export const OFFICE_CAMERA_IMAGES:readonly {name:string;width:number;height:number;exact:boolean}[];
export const OFFICE_CAMERA_STEPS:readonly string[];
export function cameraInputReadLimit(perFile:number,total:number,count:number):number;
export function cameraSourceEndMatches(start:{sourceCommit:string;sourceClean:boolean;inputDigest:string|null},end:{sourceCommit:string;sourceClean:boolean;inputDigest:string|null}):boolean;
export function cameraImageWriter(writeOutput:(name:string,bytes:Buffer)=>string):Promise<{endpoint:string;token:string;images:Map<string,{name:string;width:number;height:number;sha256:string;bytes:number}>;errors:string[];close:()=>Promise<boolean>}>;
export function captureOfficeCamera(options:{root:string;invoke:(code:string)=>Promise<unknown>;closeCli:()=>Promise<void>;ownedSession:string;cliEvidence?:{name:string;version:string;entrySha256:string;packageSha256:string};configEvidence?:Record<string,unknown>;runId?:string;buildRoot?:string;signal?:AbortSignal}):Promise<CaptureResult>;

export function cameraPanDiagnostic(value:unknown):Record<string,string|number|boolean|null>|undefined;
export function cameraMobileDiagnostic(value:unknown):Record<string,string|number|boolean>|undefined;
