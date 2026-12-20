export const MEMORY_CAPTURE_CHECKS: readonly string[];
export const MEMORY_CAPTURE_IMAGES: readonly {name:string;width:number;minHeight:number;maxHeight:number;maxPixels:number}[];
export const MEMORY_CAPTURE_SOURCES: readonly string[];
export function normalizeMemoryCaptureReport(value:any,id:string):any;
export function readMemoryCaptureResult(input:{root:string;runId:string;sourceCommit:string}):Promise<any>;
