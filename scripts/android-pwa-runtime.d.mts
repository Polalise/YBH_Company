import type {AndroidProbePlan,AndroidProbeReport,AndroidLifecyclePhase} from './android-owned-probe.mjs';
export const ANDROID_PWA_PHASES:readonly AndroidLifecyclePhase[];
export const ANDROID_PWA_SCOPE:Readonly<{kind:'owned-android-chrome-pwa';syntheticData:true;physicalDevice:false;physicalWifiLteHandover:false;oemPowerPolicy:false;appInstalled:false;networkInterruption:string;interaction:string}>;
export function androidSnapshotObserver(port:number):{snapshot:()=>{count:number;bounded:boolean};close:()=>{count:number;bounded:boolean}};
export function androidBoundedJson(response:Response,max?:number):Promise<unknown>;
export function androidCreationFailure(cleanup:Record<string,boolean>,error:unknown,kind:'reverse'|'cdp'):void;
export function persistAndroidPwaReport(plan:Pick<AndroidProbePlan,'runRoot'|'id'>,report:Record<string,unknown>,selected:unknown[]):Promise<boolean>;
export function androidPwaCompleted(proof:{phases?:string[];checks?:Record<string,boolean>;cleanup?:Record<string,boolean>;os?:AndroidProbeReport;sourceMatched?:boolean}):boolean;
export function runAndroidPwaProbe(plan:AndroidProbePlan):Promise<Record<string,unknown>>;
