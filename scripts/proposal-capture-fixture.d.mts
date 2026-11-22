export function proposalImageNames(plan:any):string[];
export function validateProposalPng(bytes:Buffer,name:string):Promise<{width:number;height:number;bytes:number}>;
export function decodeProposalPng(bytes:Buffer,name:string):Promise<any>;
export function createProposalFixture(options:any):Promise<any>;
