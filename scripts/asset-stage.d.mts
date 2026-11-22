export const ASSET_STAGE_RECIPES:Record<string,{scripts:string[];outputs:string[];commands?:string[];inputs?:string[];packages?:string[];referenceManifests?:string[]}>;
export const ASSET_STAGE_LIMITS:{files:number;fileBytes:number;totalBytes:number;contextBytes:number};
export function assetRelativePath(value:unknown):string;
export function assertAssetStage(moduleUrl:string,destination?:string):{runId:string;recipe:string;workRoot:string};
