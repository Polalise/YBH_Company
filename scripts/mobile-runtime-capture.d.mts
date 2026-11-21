export const ROTATION_CHECKS:readonly string[];
export function mobileCaptureRoot(root:string):string;
export function captureMobileRuntimeRotation(options:{root:string;invoke:(code:string)=>Promise<unknown>;closeCli:()=>Promise<void>;ownedSession:string;runId?:string;signal?:AbortSignal;buildRoot?:string;cliEvidence?:{name:string;version:string;entrySha256:string;packageSha256:string}}):Promise<{status:string;runId:string;reportPath:string;sidecarPath?:string;recordId?:string;reasonCode?:string}>;
export function mobileCaptureWriter(writeOutput:(name:string,bytes:Buffer)=>string):Promise<{endpoint:string;token:string;names:Set<string>;errors:string[];close:()=>Promise<void>}>;
