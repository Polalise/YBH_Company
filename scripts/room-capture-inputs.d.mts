export const ROOM_INPUT_LIMITS:Readonly<Record<string,number>>;
export function roomLogicalPath(value:string):string;
export function decodeRoomInputBundles(archives:Buffer[],overrides?:Record<string,number>):{files:Map<string,{roles:string[];sha256:string;bytes:Buffer}>;coverage:{selectedFiles:number;rawBytes:number;serializedBytes:number;compressedBytes:number};limits:Record<string,number>};
export function writeRoomInputBundles(options:{root:string;sourceRoot:string;runId:string;files:{path:string;roles:string[]}[]}):{inputs:string[];files:Map<string,{roles:string[];sha256:string;bytes:Buffer}>;index:any;prefix:string};
