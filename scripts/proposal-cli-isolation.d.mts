export function proposalCliSourceContract(cli:string):Promise<any>;
export function proposalLaunchConfiguration():any;
export function createProposalCliIsolation(options:{root:string;cli:string;runId:string;environment?:NodeJS.ProcessEnv},dependencies?:{inspect?:(cli:string)=>Promise<any>;execute?:(file:string,args:string[],options:any)=>Promise<any>}):Promise<{record:any;inputs:string[];execute:(file:string,args:string[],options:any)=>Promise<any>;verify:()=>Promise<boolean>}>;
