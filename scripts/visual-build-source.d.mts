import type {Plugin} from 'vite';
export function stableVisualFile(root:string,relative:string,max?:number):Buffer;
export function visualSourceFingerprint(root:string):{sourceCommit:string;sourceClean:boolean;inputDigest:string|null;fixtureDigest:string|null;inputCount:number;inputBytes:number};
export function visualBuildPlugin():Plugin;
