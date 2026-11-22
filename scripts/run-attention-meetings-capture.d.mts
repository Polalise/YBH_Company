import type {CaptureResult} from './capture-staging.mjs';
export function runAttentionMeetingsCaptureCli(options:{root:string;cli:string;caseName:'attention'|'meetings';signal?:AbortSignal;execute?:(...args:any[])=>Promise<any>}):Promise<CaptureResult>;
