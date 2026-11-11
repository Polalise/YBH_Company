// An explicit local file inspection receipt, never an inferred tool-event identity or CI verdict.
export interface ArtifactFileEvidence {
 schema:'ybh-artifact-file-evidence/v1'; basis:'explicit-local-inspection'; inspectedAt:string;
 projectId:string; checkout:string; commonGitDir:string; relativePath:string; canonicalPath:string;
 fileId:string; repositoryFileId:string; sha256:string; bytes:number; lines:number; head:string;
 headFile:{state:'same-bytes'|'different-bytes'|'not-in-head'|'unsupported-mode';blob?:string};
 requestedVersion?:string; versionComparison:'same-head'|'different-head'|'unprovided';
 limitations:readonly string[];
}

export interface TaskFileEvidence {
 schema:'ybh-task-file-evidence/v1';
 pr?:import('./file-pr-evidence.ts').FilePullRequestEvidence;
 diff?:import('./artifact-file-diff.ts').ArtifactFileDiff;
 annotations?:import('./file-check-annotations.ts').FileCheckAnnotations;
 binding:{includePr:boolean;includeDiff?:true;selectedCheckout:string;selectedRelativePath:string;workspaceRoot:string;boardRevision:number;taskId:string;taskRevision:number;projectId:string;title:string;artifact:{id:string;name:string;version:string};pullRequestUrl?:string};
 file:ArtifactFileEvidence;
}
