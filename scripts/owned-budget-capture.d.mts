export const OWNED_BUDGET_CAPTURE_CHECKS: readonly string[];
export const OWNED_BUDGET_CAPTURE_IMAGES: readonly {name:string;width:number;minHeight:number;maxHeight:number;maxPixels:number}[];
export const OWNED_BUDGET_CAPTURE_SOURCES: readonly string[];
export function normalizeOwnedBudgetCaptureReport(value:any,id:string):any;
export function readOwnedBudgetCaptureResult(input:{root:string;runId:string;sourceCommit:string}):Promise<any>;
