import type {CaptureResult} from './capture-staging.mjs';
export function lifecycleFixtureChild(options?:{channel?:any;environment?:Record<string,string|undefined>;loadFactory?:()=>Promise<any>}):Promise<void>;
export function runLightLifecycleCaptureCli(options:{root:string;cli:string;signal?:AbortSignal;execute?:(...args:any[])=>Promise<{stdout:string;stderr?:string}>}):Promise<CaptureResult>;
