import type {BrowserPinOptions,BrowserPinPlan} from './browser-pin.mjs';
export function browserPinReportedVersion(value:unknown):string;
export function browserPinFixture():Promise<{id:string;url:string;body:string;close:()=>Promise<boolean>}>;
export function browserPinExecutor(options:{config:string;environment:NodeJS.ProcessEnv;execute?:(file:string,args:string[],options:any)=>Promise<{stdout:string;stderr?:string}>}):(file:string,args:string[],options:any)=>Promise<{stdout:string;stderr?:string}>;
export function runBrowserPin(options:BrowserPinOptions,dependencies?:{inspect?:(options:BrowserPinOptions)=>Promise<BrowserPinPlan>;validateRoot?:(root:string|undefined)=>string;fixture?:typeof browserPinFixture;session?:(options:any)=>{invoke:(code:string)=>Promise<unknown>;close:()=>Promise<void>;cleanupFailed:()=>boolean};execute?:(file:string,args:string[],options:any)=>Promise<{stdout:string;stderr?:string}>}):Promise<Record<string,unknown>>;
