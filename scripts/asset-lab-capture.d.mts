import type {CaptureResult} from './capture-staging.mjs';
export interface AssetLabPixels {visible:number;hash:number;width:number;height:number;dpr:number}
export interface AssetLabRow {case:string;pixels:AssetLabPixels;info?:{body:number;viewport:number;scroll:number;canvasCss:number;canvasBacking:number}}
export interface AssetLabAudit {resolution:string;loaded:number;total:number;missing:number;pages:number}
export interface AssetLabReport {schema:string;fixtureId:string;synthetic:true;audits:AssetLabAudit[];cases:AssetLabRow[];interactions:string[];errors:string[];step:string;failureKind:string;browserVersion:string;counters:{image404:number;catalog503:number;api:number;blocked:number};scope:string}
export const ASSET_LAB_CASES:readonly string[];
export const ASSET_LAB_INTERACTIONS:readonly string[];
export const ASSET_LAB_IMAGES:readonly {name:string;width:number}[];
export function normalizeAssetLabReport(value:unknown,id:string):AssetLabReport;
export function captureAssetLab(options:{root?:string;buildRoot?:string;runId?:string;ownedSession:string;cliEvidence?:unknown;invoke:(code:string)=>Promise<unknown>;closeCli:()=>Promise<void>;signal?:AbortSignal}):Promise<CaptureResult>;
export interface AcceptedAssetLabResult {schema:string;runId:string;sourceCommit:string;startedAt:string;finishedAt:string;assurance:string;rights:string;audits:AssetLabAudit[];cases:AssetLabRow[];interactions:string[];images:string[];scope:string}
export function readAssetLabResult(options:{root:string;runId:string;sourceCommit:string}):Promise<AcceptedAssetLabResult>;
