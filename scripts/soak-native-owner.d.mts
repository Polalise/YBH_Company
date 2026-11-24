export function validateNativeRequest(options?:{sessions?:number;durationMs?:number}):{sessions:number;durationMs:number;longRequested:boolean};
export function prepareNativeSoak(options?:{sessions?:number;durationMs?:number}):Promise<{root:string;manifest:Record<string,unknown>}>;
export function verifyNativeStage(id:string):Promise<{root:string;manifest:Record<string,unknown>}>;
export function executeNativeSoak(id:string,options?:{signal?:AbortSignal;safetyRunId?:string;onEvent?:(event:unknown)=>void;admissionOnly?:boolean}):Promise<{root:string;report:Record<string,unknown>}>;
