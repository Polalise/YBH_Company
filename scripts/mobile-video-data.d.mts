export const MOBILE_VIDEO_KEYS:ReadonlyArray<string>;
export const MOBILE_VIDEO_TIMES:ReadonlyArray<number>;
export const MOBILE_VIDEO_STATIC:ReadonlyArray<string>;
export const MOBILE_VIDEO_FRAMES:ReadonlyArray<{key:string;index:number;time:number;name:string}>;
export function mobileFrameInfo(bytes:Buffer):Promise<{width:number;height:number;rgbaSha256:string;fullDecode:boolean}>;
export function mobileFrameCheck(row:{key:string;width:number;height:number},images:Array<{key:string;index:number;time:number;width:number;height:number;rgbaSha256:string;fullDecode:boolean}>):{key:string;staticAllowed:boolean;distinctRgba:number;geometry:unknown;passed:boolean};
export function mobileFilmstrip(key:string,frames:Buffer[]):Promise<{png:Buffer;webp:Buffer;width:number;height:number;resized:Array<{index:number;rgbaSha256:string}>;resize:unknown;captionHeight:number;columns:number;rows:number;webpQuality:number;fullDecode:boolean}>;
export function normalizeMobileVideoReport(value:unknown,id:string):{schema:string;runId:string;synthetic:true;rows:Array<{key:string;duration:number;initialDurationFinite:boolean;width:number;height:number;canPlayType:string;frames:Array<{requested:number;currentTime:number;mediaTime:number;presentedFrames:number}>}>;step:string;failureKind:string;errors:string[];browserVersion:string;apiRequests:number;blockedRequests:number;originalCanvasRechecked:false;videoCreated:false};
