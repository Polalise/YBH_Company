export const GITHUB_CAPTURE_CHECKS: readonly string[];
export const GITHUB_CAPTURE_IMAGES: readonly {name:string;width:number;minHeight:number;maxHeight:number;maxPixels:number}[];
export const GITHUB_CAPTURE_SOURCES: readonly string[];
export function normalizeGitHubCaptureReport(value:any,id:string):any;
export function readGitHubCaptureResult(input:{root:string;runId:string;sourceCommit:string}):Promise<any>;
