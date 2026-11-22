export const ACTION_VIDEO_KEYS:ReadonlyArray<string>;
export const ACTION_VIDEO_TIMES:ReadonlyArray<number>;
export function decodeActionFrame(bytes:Buffer):Promise<{width:number;height:number;fullDecode:boolean}>;
export function actionFilmstrip(key:string,frames:Buffer[]):Promise<{png:Buffer;width:number;height:number;fullDecode:boolean}>;
