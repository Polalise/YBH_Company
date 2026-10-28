// Synthetic GitHub boundary for the isolated real App/HTTP/SSE fixture only.
import {GitHubReadError} from '../server/github.ts';
import type {PullRequestRef} from '../shared/github.ts';
export function githubFixture(){
  const a='a'.repeat(40),b='b'.repeat(40),c='c'.repeat(40),d='d'.repeat(40);
  let clock=Date.now(),head=a,check='SUCCESS',review:string|null=null,reviewHead=a,state='OPEN',failure=false,repository='fixture/office',calls=0;
  return {
    now:()=>clock,repository:async()=>repository,
    read:async(ref:PullRequestRef)=>{calls++;if(failure)throw new GitHubReadError('auth','합성 GitHub 읽기 권한 오류');
      const nodes=check?[{__typename:'CheckRun',name:'합성 build',status:'COMPLETED',conclusion:check,detailsUrl:'https://github.com/fixture/office/actions/runs/1'}]:[];
      return {data:{repository:{nameWithOwner:'fixture/office',pullRequest:{number:ref.number,url:ref.url,state,isDraft:false,merged:state==='MERGED',mergedAt:state==='MERGED'?new Date(clock).toISOString():null,mergeCommit:state==='MERGED'?{oid:d}:null,headRefOid:head,baseRefOid:b,headRefName:'synthetic-feature',baseRefName:'main',commits:{nodes:[{commit:{oid:head,statusCheckRollup:{contexts:{nodes,totalCount:nodes.length,pageInfo:{hasNextPage:false}}}}}]},potentialMergeCommit:null,reviewDecision:review,latestOpinionatedReviews:{nodes:review&&review!=='REVIEW_REQUIRED'?[{state:review,commit:{oid:reviewHead}}]:[],totalCount:review&&review!=='REVIEW_REQUIRED'?1:0,pageInfo:{hasPreviousPage:false}}}}}};
    },
    scenario:(action:string)=>{
      if(action!=='github-stats')clock=Math.max(clock,Date.now())+60001;
      if(action==='reset'){head=a;check='SUCCESS';review=null;reviewHead=a;state='OPEN';failure=false;repository='fixture/office';calls=0;}
      if(action==='github-head-change'){head=c;check='';}
      if(action==='github-failure')check='FAILURE';
      if(action==='github-review-changes'){review='CHANGES_REQUESTED';reviewHead=head;}
      if(action==='github-review-approved'){review='APPROVED';reviewHead=head;}
      if(action==='github-old-review'){review='APPROVED';reviewHead=a;}
      if(action==='github-error')failure=true;
      if(action==='github-restore'){failure=false;check='SUCCESS';}
      if(action==='github-merged')state='MERGED';
      if(action==='github-closed')state='CLOSED';
      return {synthetic:true,calls,head,state,review};
    }
  };
}
