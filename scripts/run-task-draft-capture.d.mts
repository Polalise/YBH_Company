import type {CaptureResult} from './capture-staging.mjs';
export function runTaskDraftCaptureCli(options:{root:string;cli:string;signal?:AbortSignal;execute?:(...args:any[])=>Promise<any>}):Promise<CaptureResult>;
