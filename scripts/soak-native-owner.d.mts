export function validateNativeRequest(options?:{sessions?:number;durationMs?:number}):{sessions:number;durationMs:number;longRequested:boolean};
export function selectNativeRootDrive(rootDrive?:string,host?:{systemDrive?:string;systemRoot?:string;checkout?:string}):string;
export function readNativeStartSample(rootDrive:string,resources:{free:(root:string)=>Promise<number>;availableRam?:()=>number}):Promise<{
  at:string;cFreeBytes:number;availableRamBytes:number;
} & ({fFreeBytes:number}|{rootDrive:string;rootFreeBytes:number})>;
export function prepareNativeSoak(options?:{sessions?:number;durationMs?:number;rootDrive?:string}):Promise<{root:string;manifest:Record<string,unknown>}>;
export function verifyNativeStage(id:string,options?:{rootDrive?:string}):Promise<{root:string;manifest:Record<string,unknown>}>;
export function executeNativeSoak(id:string,options?:{signal?:AbortSignal;safetyRunId?:string;onEvent?:(event:unknown)=>void;admissionOnly?:boolean;rootDrive?:string}):Promise<{root:string;report:Record<string,unknown>}>;

export function assessNativeSoakCompletion(evidence: {
  id: string;
  output: string;
  exitCode: number | null;
  exitSignal: NodeJS.Signals | null;
  admissionOnly: boolean;
  watchdogFailure: boolean;
  spawnError: boolean;
  overflow: boolean;
  aborted?: boolean;
  native: Partial<{
    hardPolicyVerified: boolean;
    childExitConfirmed: boolean;
    drained: boolean;
    closed: boolean;
    workerExitCode: number;
    terminalClosePrepared: boolean;
    reason: string;
    durationReached: boolean;
    readyElapsedMs: number;
  }> | null;
  leaf: Partial<{closed: boolean; cycles: number; events: number; frames: number}> | null;
  manifest: {sessions: number; longRequested: boolean; durationMs: number};
  elapsedMs: number;
}): {terminalEvidenceVerified: boolean; completed: boolean; longAcceptance: boolean};
