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
