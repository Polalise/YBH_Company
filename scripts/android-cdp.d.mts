import type {AndroidProbePlan} from './android-owned-probe.mjs';
export interface AndroidReverseHandle {readonly origin:string;readonly ownsReverse:true;close():Promise<{reverseRemoved:boolean}>}
export interface AndroidCdpCleanup {targetClosed:boolean;webSocketClosed:boolean;forwardRemoved:boolean;healthy:boolean}
export interface AndroidCdpHandle {readonly ownsTarget:string;readonly browserVersion:string;readonly healthy:boolean;send(method:string,params?:Record<string,unknown>):Promise<Record<string,any>>;onEvent(method:'Fetch.requestPaused',callback:(params:Record<string,any>)=>void|Promise<void>):()=>void;waitForEvent(method:string,options?:{timeoutMs?:number}):Promise<Record<string,any>>;close():Promise<AndroidCdpCleanup>}
export function createAndroidReverse(plan:AndroidProbePlan,options:{assertOwned:()=>void|Promise<void>;assertFixtureOwned:(hostPort:number)=>void|Promise<void>;hostPort:number;guestPort?:number}):Promise<AndroidReverseHandle>;
export function createAndroidCdp(plan:AndroidProbePlan,options:{assertOwned:()=>void|Promise<void>;reverse?:AndroidReverseHandle}):Promise<AndroidCdpHandle>;
