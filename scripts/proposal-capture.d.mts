export const PROPOSAL_CHECKS:string[];
export function proposalVerifierSource(bytes:Buffer):string;
export function proposalBrowserReport(value:unknown,prepared:any):any;
export function capturePreparedProposal(prepared:any,options:any):Promise<any>;
export function captureOfficeProposal(options:any):Promise<any>;
