export function validateRoomPng(bytes:Buffer):Promise<void>;
export function roomListenerClosed(port:number):Promise<boolean>;
export function createRoomCaptureFixture(options:{prepared:any;writeOutput:(name:string,bytes:Buffer)=>string;bindBrowser:(value:any)=>Promise<any>}):Promise<any>;

export function closeRoomCaptureResources(vite:{close:()=>Promise<unknown>},server:import('node:http').Server,port:number):Promise<boolean>;
