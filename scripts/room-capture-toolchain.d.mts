export function roomToolchainBinding(options:{root:string;cliFile:string;signal:{status:string;executable?:string;browserVersion:string}}):Promise<any>;

export function roomReceiptFingerprint(binding:any):{sha256:string;knownFiles:number;scope:string}|null;
