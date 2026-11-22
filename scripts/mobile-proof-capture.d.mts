import type {CaptureResult} from './capture-staging.mjs';
export const MOBILE_PROOF_CHECKS:readonly string[];
export const MOBILE_PROOF_IMAGES:readonly {name:string;width:number}[];
export interface ProofFixture {readonly apiRequestAttempts:number;base:string;token:string;port:number;id:string;names:Set<string>;errors:string[];close:()=>Promise<void>;verify:()=>void;assetEvidence:()=>{path:string;bytes:number;sha256:string}[]}
export function createMobileProofFixture(options:{root:string;buildRoot:string;runId?:string;writeOutput:(name:string,bytes:Buffer|Uint8Array)=>string}):Promise<ProofFixture>;
export function captureMobileProof(options:{root?:string;buildRoot?:string;runId?:string;ownedSession:string;cliEvidence?:unknown;invoke:(code:string)=>Promise<unknown>;closeCli:()=>Promise<void>;signal?:AbortSignal}):Promise<CaptureResult>;

export function verifyProofInputHashes(entries:readonly {base:string;logical:string;sha256:string}[]):void;

export function proofPublicAssetRelative(value:unknown):string|null;
