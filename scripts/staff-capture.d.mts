export const STAFF_CAPTURE_CHECKS:readonly string[];
export const STAFF_CAPTURE_IMAGES:readonly import('./declared-surface-capture.mjs').DeclaredSurfaceImage[];
export const STAFF_CAPTURE_SOURCES:readonly string[];
export function staffMockRoutePolicy(raw:string,method:string,ownedBase:string):{kind:string;target?:string};
export function normalizeStaffCaptureReport(value:unknown,id:string):any;
export function readStaffCaptureResult(options:{root:string;runId:string;sourceCommit:string}):Promise<any>;
