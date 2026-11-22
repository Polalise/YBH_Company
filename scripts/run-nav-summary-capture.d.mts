import type {CaptureResult} from './capture-staging.mjs';
import type {NavSummaryCase} from './nav-summary-capture.mjs';
export function runNavSummaryCaptureCli(options:{root:string;cli:string;caseName:NavSummaryCase;signal?:AbortSignal;execute?:(...args:any[])=>Promise<any>}):Promise<CaptureResult>;
