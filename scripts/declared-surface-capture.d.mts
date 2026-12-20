export const DECLARED_SURFACE_CHECKS:readonly string[];
export type DeclaredSurfaceImage={readonly name:string;readonly width:number;readonly minWidth?:number;readonly maxWidth?:number;readonly minHeight:number;readonly maxHeight:number;readonly maxPixels:number};
export const DECLARED_SURFACE_IMAGES:readonly DeclaredSurfaceImage[];
export const DECLARED_SURFACE_SOURCES:readonly string[];
export function normalizeDeclaredSurfaceReport(value:unknown,id:string):any;
export function decodeDeclaredSurfacePng(bytes:Buffer,spec:DeclaredSurfaceImage):Promise<{width:number;height:number;bytes:number;framing:string}>;
export function readDeclaredSurfaceResult(options:{root:string;runId:string;sourceCommit:string}):Promise<any>;

export function validateDeclaredSurfaceFraming(dimensions:{width:number;height:number},frame:any,spec:DeclaredSurfaceImage):true;
