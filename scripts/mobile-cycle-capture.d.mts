export const MOBILE_CYCLE_CASES:ReadonlyArray<Readonly<{key:string;room:string;id:string}>>;
export function cycleCaseReport(value:unknown,selected:{key:string;room:string;id:string},runId:string,requirePass?:boolean):any;
export function cycleAssetPath(value:unknown):string;
export function cycleWriter(options:{writeOutput:(name:string,bytes:Buffer)=>unknown;buildRoot:string}):Promise<any>;
export function captureMobileCycles(options:{root?:string;invoke:(code:string)=>Promise<any>;closeCli:()=>Promise<void>;ownedSession:string;cliEvidence?:unknown;runId?:string;buildRoot?:string;signal?:AbortSignal}):Promise<{status:string;runId:string;reportPath:string;sidecarPath?:string}>;
