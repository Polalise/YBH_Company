export type BoardReceiptImage={family:string;mobile:boolean;mode:string;name:string;width:number};
export const BOARD_RECEIPT_CASES:ReadonlyArray<BoardReceiptImage>;
export function normalizeBoardReceiptReport(value:unknown,family:string):{family:string;synthetic:true;actualNetworkFailure:false;actualDevice:false;results:Array<{mobile:boolean;mode:string;revisions:number[];tasks:number;passed:true}>};
export function decodeBoardReceiptImage(bytes:Buffer,image:BoardReceiptImage):Promise<{width:number;height:number;fullDecode:string}>;
export function captureBoardReceipt(options:{root?:string;buildRoot?:string;runId?:string;ownedSession:string;cliEvidence?:unknown;invoke:(code:string)=>Promise<unknown>;closeCli:()=>Promise<void>;signal?:AbortSignal}):Promise<{status:string;runId:string;reportPath:string;sidecarPath?:string;reasonCode?:string}>;
