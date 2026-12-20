export type BoardReceiptCaseProof={case:number;family:string;mobile:boolean;mode:string;seq:number;sessionCount:number;taskCount:number;notifications:number;requests:Array<{before:number;requestRevision:number;after:number;status:number}>};
export const BOARD_PROOF_CASES:ReadonlyArray<{family:string;mobile:boolean;mode:string}>;
export function sanitizeBoardReceiptFixtureProof(records:unknown,runId:string):{schema:string;runId:string;synthetic:true;cases:BoardReceiptCaseProof[];assurance:string};
