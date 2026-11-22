export {MOBILE_VIDEO_FRAMES} from './mobile-video-data.mjs';
export function mobileVideoVerifierSource(source:string):string;
export function prepareMobileVideoInputs(root:string,id:string):{fingerprint:unknown;inputs:string[];originals:Array<{logical:string;bytes:number;sha256:string}>;clips:Map<string,Buffer>;tools:unknown;historicalVerification:unknown;sharpMetadata:string;verifier:string};
export function captureMobileVideoReview(options:{root?:string;runId?:string;invoke:(code:string)=>Promise<unknown>;closeCli:()=>Promise<void>;ownedSession:string;cliEvidence?:unknown;signal?:AbortSignal}):Promise<{status:string;runId:string;reportPath:string;sidecarPath?:string;reasonCode?:string}>;
