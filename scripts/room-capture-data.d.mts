export const ROOM_CASES:readonly string[];
export const roomSourceRoot:string;
export function roomHash(bytes:Uint8Array):string;
export function roomRequire(value:unknown):asserts value;
export function roomImageNames(studies:{id:string}[],version:string):string[];
export function prepareRoomInputs(root:string,selectedCase:string,runId:string):any;
export function validateRoomRender(value:unknown,prepared:any):{keys:string[];reports:any[]};
export function verifyLegacyRoomData(prepared:any):{keys:string[];reports:any[]};

export function roomV2DependencyDeclarations(studies:any[],historicalAssets:any[],catalog:any,index:any):any[];
