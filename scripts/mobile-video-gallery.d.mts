export function mobileVideoGalleryHtml():Buffer;
export function createMobileVideoGallery(options:{runId:string;clips:Map<string,Buffer>;writeFrame:(req:import('node:http').IncomingMessage,res:import('node:http').ServerResponse)=>Promise<void>}):Promise<{base:string;token:string;port:number;requested:Set<string>;apiRequests:()=>number;close:()=>Promise<boolean>}>;
