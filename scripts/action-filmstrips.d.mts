export const ACTION_VIDEO_KEYS:ReadonlyArray<string>;
export const ACTION_VIDEO_TIMES:ReadonlyArray<number>;
export function decodeActionFrame(bytes:Buffer):Promise<{width:number;height:number;fullDecode:boolean}>;
export function actionFrameGeometry(media:{width:number;height:number},dimensions:Array<{width:number;height:number}>):{mediaWidth:number;mediaHeight:number;pngWidth:number;pngHeight:number;outwardX:number;outwardY:number;scope:string};
export function actionFilmstrip(key:string,frames:Buffer[]):Promise<{png:Buffer;width:number;height:number;fullDecode:boolean}>;
