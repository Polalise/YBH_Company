import type {CaptureResult} from './capture-staging.mjs';
export function runOfficeCameraCaptureCli(options:{root:string;cli:string;signal?:AbortSignal;execute?:(file:string,args:string[],options:any)=>Promise<{stdout:string;stderr?:string}>}):Promise<CaptureResult>;
