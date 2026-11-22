export const ROTATION_CHECKS:readonly string[];
export type MobileCaptureProfile='rotation'|'runtime'|'runtime-errors'|'waiting'|'waiting-errors'|'layout'|'declared-surface';
export const MOBILE_CAPTURE_PROFILES:Readonly<Record<MobileCaptureProfile,{source:string;schema:string;checks:readonly string[];images:readonly {name:string;width:number}[];viewport:Readonly<{width:number;height:number;deviceScaleFactor:number}>}>>;
export function captureMobileRuntimeProfile(options:{profile?:MobileCaptureProfile;root:string;invoke:(code:string)=>Promise<unknown>;closeCli:()=>Promise<void>;ownedSession:string;runId?:string;signal?:AbortSignal;buildRoot?:string;cliEvidence?:{name:string;version:string;entrySha256:string;packageSha256:string}}):Promise<{status:string;runId:string;reportPath:string;sidecarPath?:string;recordId?:string;reasonCode?:string}>;
export function mobileCaptureRoot(root:string):string;
export function captureMobileRuntimeRotation(options:{root:string;invoke:(code:string)=>Promise<unknown>;closeCli:()=>Promise<void>;ownedSession:string;runId?:string;signal?:AbortSignal;buildRoot?:string;cliEvidence?:{name:string;version:string;entrySha256:string;packageSha256:string}}):Promise<{status:string;runId:string;reportPath:string;sidecarPath?:string;recordId?:string;reasonCode?:string}>;
export function mobileCaptureWriter(writeOutput:(name:string,bytes:Buffer)=>string,profile?:MobileCaptureProfile):Promise<{endpoint:string;token:string;names:Set<string>;errors:string[];close:()=>Promise<void>}>;

export function closeMobileCaptureOwners(options:{writer?:{close:()=>Promise<void>;endpoint:string};closeCli:()=>Promise<void>;fixture?:{close:()=>Promise<boolean>;base:string}}):Promise<{writerClosed:boolean;cliClosed:boolean;fixtureClosed:boolean;errors:string[]}>;
