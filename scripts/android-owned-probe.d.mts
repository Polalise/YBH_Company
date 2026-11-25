export interface AndroidProbeScope {kind:'android-emulator-os-preparation';physicalDevice:false;pwaAcceptance:false;physicalWifiLteHandover:false;oemPowerPolicy:false}
export interface AndroidProbeParameters {sdk:string;runRoot:string;id?:string;consolePort?:number;adbServerPort?:number}
export interface AndroidProbePlan {schema:'ybh-android-owned-plan/v1';id:string;sdk:string;runRoot:string;avdName:string;avdHome:string;avdPath:string;serial:string;consolePort:number;adbPort:number;adbServerPort:number;image:string;imagePath:string;emulator:string;adb:string;scope:AndroidProbeScope}
export interface AndroidChromeObservation {status:'ready'|'guest-chrome-unavailable'|'guest-chrome-foreground-unverified'|'guest-chrome-consent-required';activity?:string}
export interface AndroidProbeReport {schema:'ybh-android-owned-probe/v1';id:string;scope:AndroidProbeScope;status:'incomplete'|'failed'|'quarantined'|'os-probe-passed';phase:string;checks:Record<string,boolean>;cleanup:{emulatorExited:boolean;adbServerExited:boolean;portsClosed:boolean};failure?:string;chromeForeground?:AndroidChromeObservation;binarySha256?:{emulator:string;adb:string};os?:{sdk:number;release:string}}
export const ANDROID_PROBE_SCOPE:Readonly<AndroidProbeScope>;
export function androidProbePlan(parameters:AndroidProbeParameters):AndroidProbePlan;
export function androidProbeEnvironment(plan:AndroidProbePlan,environment?:Record<string,string|undefined>):Record<string,string>;
export function androidAvdConfig(plan:AndroidProbePlan):string;
export function androidAdbService(plan:AndroidProbePlan,service:string,timeout?:number):Promise<string>;
export interface AndroidOwnedAccess {assertOwned:()=>Promise<void>;foregroundChrome:()=>Promise<void>}
export type AndroidLifecyclePhase='booted'|'locked'|'unlocked'|'app-backgrounded'|'before-reboot'|'rebooted'|'closing';
export function runAndroidOwnedProbe(plan:AndroidProbePlan,options?:{onPhase?:(phase:AndroidLifecyclePhase,access:AndroidOwnedAccess)=>Promise<void>}):Promise<AndroidProbeReport>;
