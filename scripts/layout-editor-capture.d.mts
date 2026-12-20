export const LAYOUT_EDITOR_IMAGES:readonly {name:string;width:number;minHeight:number;maxHeight:number;maxPixels:number}[];
export const LAYOUT_EDITOR_EXPORTS:readonly string[];
export const LAYOUT_EDITOR_RESULTS:readonly string[];
export function layoutEditorSource(bytes:Buffer):{rawSha256:string;canonicalSha256:string;ids:string[];normalizedExport:string};
export function layoutEditorExport(name:string,bytes:Buffer,source:any):any;
export function normalizeLayoutEditorReport(value:any,id:string,source:any):any;
export function layoutEditorWriter(options:{writeOutput:(name:string,bytes:Buffer)=>unknown;source:any}):Promise<any>;
export function captureLayoutEditor(options:{root?:string;runId?:string;buildRoot?:string;invoke:(code:string)=>Promise<any>;closeCli:()=>Promise<void>;ownedSession:string;cliEvidence?:any;signal?:AbortSignal}):Promise<{status:string;runId:string;sidecarPath?:string;reportPath:string;acceptance?:any}>;
export function readLayoutEditorResult(options:{root:string;runId:string;sourceCommit:string}):Promise<any>;
