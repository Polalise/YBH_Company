import {parsePullRequest,type GitHubObservation} from '../shared/github.ts';
export type ArtifactPRComparison={state:'match'|'different'|'unknown';previous:boolean;reason?:'unobserved'|'connection'|'version'|'head'};
const fullSha=(value:unknown):value is string=>typeof value==='string'&&value.length===40&&/^[0-9a-f]+$/i.test(value);
/** Manual strings only: no commit/file/repository existence or verification assurance. */
export function compareArtifactPR({artifactVersion,url,observation,busy=false,now}:{artifactVersion:unknown;url:string;observation?:GitHubObservation|null;busy?:boolean;now:number}):ArtifactPRComparison{
 const checked=Date.parse(observation?.checkedAt||'');
 const previous=!!observation&&(busy||observation.state!=='ready'||observation.stale||!Number.isFinite(checked)||!Number.isFinite(now)||checked>now||now-checked>=60000);
 const unknown=(reason:ArtifactPRComparison['reason']):ArtifactPRComparison=>({state:'unknown',previous,reason});
 if(!observation?.data)return unknown('unobserved');
 let canonical:string;try{canonical=parsePullRequest(url).url;}catch{return unknown('connection');}
 if(url!==canonical||observation.url!==canonical||observation.data.url!==canonical)return unknown('connection');
 if(!fullSha(artifactVersion))return unknown('version');if(!fullSha(observation.data.headSha))return unknown('head');
 return {state:artifactVersion.toLowerCase()===observation.data.headSha.toLowerCase()?'match':'different',previous};
}

export type ArtifactCheckComparison={state:'match'|'different'|'unknown'|'merge';previous:boolean};
/** Target correspondence only; limited/empty/skipped checks never become artifact verification. */
export function compareArtifactCheckTarget(input:Parameters<typeof compareArtifactPR>[0]&{targetIndex:number}):ArtifactCheckComparison{
 const comparison=compareArtifactPR(input),unknown:ArtifactCheckComparison={state:'unknown',previous:comparison.previous};
 if(comparison.state==='unknown')return unknown;
 const targets=input.observation?.data?.checks;if(!Array.isArray(targets)||!Number.isSafeInteger(input.targetIndex)||input.targetIndex<0)return unknown;
 const target=targets[input.targetIndex];if(!target)return unknown;
 if(target.kind==='merge')return {state:'merge',previous:comparison.previous};
 if(target.kind!=='head'||targets.filter(t=>t?.kind==='head').length!==1||target.verified!==true||!fullSha(target.sha)||target.sha.toLowerCase()!==input.observation!.data!.headSha.toLowerCase())return unknown;
 return {state:comparison.state,previous:comparison.previous};
}
