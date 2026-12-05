// #394 pure models and #503 opt-in frozen native runtime. Compilation never admits execution.
using System;
using System.Collections.Generic;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Threading;
using Microsoft.Win32.SafeHandles;
using System.Web.Script.Serialization;

internal static class OwnedSoakReview {
 internal const ulong MiB=1048576;
 internal const uint BaseFlags=0x308, KillOnClose=0x2000;
 internal enum Variant { ChildOnly, FreshSelf }
 internal enum Caller { ExistingOperatorHost, NewDedicatedHelperOutside, Unknown }
 internal sealed class Policy {
  internal uint Flags,Active,CpuFlags=5,CpuRate=500;
  internal ulong ProcessBytes=512*MiB,JobBytes=640*MiB;
  internal Policy(Variant variant,bool armed){Active=variant==Variant.FreshSelf?2u:1u;Flags=BaseFlags|(armed?KillOnClose:0);}
 }
 internal static bool Exact(Policy actual,Variant variant,bool armed){var expected=new Policy(variant,armed);return actual.Flags==expected.Flags&&actual.Active==expected.Active&&actual.CpuFlags==5&&actual.CpuRate==500&&actual.ProcessBytes==512*MiB&&actual.JobBytes==640*MiB;}
 internal enum PolicyPhase { Fresh,BaseAttempted,BaseVerified,SelfAttempted,SelfVerified,ArmAttempted,Armed,NodeReserved,Quarantine,Closed }
 internal sealed class PolicyLifecycle {
  internal PolicyPhase Phase{get;private set;}internal bool MayHaveKillOnClose{get;private set;}
  internal PolicyLifecycle(){Phase=PolicyPhase.Fresh;}
  internal bool BeginBase(bool fresh,bool empty){if(Phase!=PolicyPhase.Fresh)return false;if(!fresh||!empty){Phase=PolicyPhase.Quarantine;return false;}Phase=PolicyPhase.BaseAttempted;return true;}
  internal bool FinishBase(bool verified){if(Phase!=PolicyPhase.BaseAttempted)return false;Phase=verified?PolicyPhase.BaseVerified:PolicyPhase.Quarantine;return verified;}
  internal bool BeginSelf(){if(Phase!=PolicyPhase.BaseVerified)return false;Phase=PolicyPhase.SelfAttempted;return true;}
  internal bool FinishSelf(bool verified){if(Phase!=PolicyPhase.SelfAttempted)return false;Phase=verified?PolicyPhase.SelfVerified:PolicyPhase.Quarantine;return verified;}
  internal bool BeginArm(bool selfOnly,bool soleNoninherit){if(Phase!=PolicyPhase.SelfVerified)return false;if(!selfOnly||!soleNoninherit){Phase=PolicyPhase.Quarantine;return false;}Phase=PolicyPhase.ArmAttempted;MayHaveKillOnClose=true;return true;}
  internal bool FinishArm(bool verified){if(Phase!=PolicyPhase.ArmAttempted)return false;Phase=verified?PolicyPhase.Armed:PolicyPhase.Quarantine;return verified;}
  internal bool ReserveNode(bool selfOnly){if(Phase!=PolicyPhase.Armed)return false;if(!selfOnly){Phase=PolicyPhase.Quarantine;return false;}Phase=PolicyPhase.NodeReserved;return true;}
  internal bool CloseUnarmed(){if(Phase==PolicyPhase.Closed||MayHaveKillOnClose)return false;Phase=PolicyPhase.Closed;return true;}
 }
 internal sealed class Outcome {
  internal bool Resumed,NodeCreated,Stop,Armed,TerminalCloseInitiated,Quarantine,OrphanPossible,ExitMayAffectUnknown,Evidence,WaitSignaled,KernelCleanupExpected,ExitUnconfirmed;
  internal bool PlannedProtectedSetMatches,NativeExecutionApproved; // Always false for actual execution in this review program.
  internal int ResumeCalls,ChildCreates;internal string Reason="not-started";
 }
 internal sealed class Injection {
  internal int StopBefore=-1,LossAfter=-1,FailAt=-1,UnknownAt=-1;
  internal bool WrongImage,InheritedJob,UnknownBeforeArm,UnknownAfterArm,LeakedJobHandle,WaitTimeout,TerminateDenied,WrongResume,ControllerBlocked,AlreadyExitedBeforeTerminate;
  internal string LossKind="native-controller";
  internal Caller Caller=Caller.ExistingOperatorHost;
 }
 // This is a pure capability/state model. Synthetic identities below are never Windows PIDs/HANDLEs.
 internal sealed class Model {
  internal readonly Variant Variant;internal readonly Injection Fault;internal readonly Outcome Result=new Outcome();
  internal readonly List<string> Actions=new List<string>();internal bool selfKnown,nodeKnown,freshEmpty,soleNoninherit=true,policyVerified,memberProof;
  internal bool foreign,childExited,owner=true;internal int stage;
  internal Model(Variant variant,Injection fault){Variant=variant;Fault=fault;}
  bool Step(string action){
   if(stage==Fault.StopBefore)Result.Stop=true;if(stage==Fault.UnknownAt&&Result.Armed){foreign=true;Result.ExitMayAffectUnknown=true;Result.Quarantine=true;Result.Reason="unknown-after-arm-exit-not-safe";return false;}
   Actions.Add(action);int at=stage++;
   if(at==Fault.FailAt){Result.Quarantine=true;Result.Reason="injected-api-failure";return false;}
   return true;
  }
  bool Lost(){if(stage-1!=Fault.LossAfter)return false;owner=false;Result.Stop=true;
   if(Fault.LossKind=="caller"){
    Result.Reason=Fault.ControllerBlocked?"caller-loss-controller-blocked-unconfirmed":"caller-loss-retained-cleanup-model";
    if(Result.NodeCreated){
     if(Fault.ControllerBlocked||Fault.WaitTimeout||Fault.TerminateDenied){Result.ExitUnconfirmed=true;Result.Quarantine=true;}
     else{Actions.Add("request-retained-child-stop");Actions.Add("wait-same-retained-child-signaled");Result.WaitSignaled=true;}
    }
    return true;
   }
   if(Result.Armed&&!Fault.LeakedJobHandle){if(foreign){Result.ExitMayAffectUnknown=true;Result.Quarantine=true;}else{Result.KernelCleanupExpected=true;Result.TerminalCloseInitiated=true;Result.ExitUnconfirmed=Result.NodeCreated&&!childExited;}Result.Reason="last-close-expected-not-exit-confirmed";}
   else if(Result.NodeCreated){Result.OrphanPossible=true;Result.ExitUnconfirmed=true;Result.Reason="orphan-possible";}
   else Result.Reason="startup-loss-node-zero";
   return true;
  }
  bool Check(string action){return Step(action)&&!Lost();}
  void Reject(string reason){Result.Quarantine=true;Result.Reason=reason;}
  bool PermitChild(){return owner&&!Result.Stop&&policyVerified&&(Variant==Variant.ChildOnly||Result.Armed&&memberProof&&!foreign);}
  internal Outcome Run(){
   Result.PlannedProtectedSetMatches=Variant==Variant.FreshSelf&&Fault.Caller==Caller.ExistingOperatorHost;
   if(!Check("caller-scope"))return Result;if(Fault.Caller!=Caller.ExistingOperatorHost){Reject("caller-scope-unverified");return Result;}
   if(!Check("fresh-executable-image"))return Result;if(Fault.WrongImage){Reject("host-is-not-fresh-native-image");return Result;}selfKnown=true;
   if(!Check("no-existing-job"))return Result;if(Fault.InheritedJob){Reject("inherited-or-unknown-job");return Result;}
   if(!Check("create-private-unnamed-job"))return Result;
   if(!Check("complete-empty-census"))return Result;freshEmpty=true;
   if(!Check("configure-base-policy"))return Result;
   if(!Check("exact-policy-readback"))return Result;policyVerified=Exact(new Policy(Variant,false),Variant,false);
   if(Variant==Variant.FreshSelf){
    if(!Check("assign-verified-self"))return Result;
    if(!Check("self-only-census"))return Result;if(Fault.UnknownBeforeArm){foreign=true;Reject("unknown-before-arm");return Result;}memberProof=selfKnown;
    if(!Check("owner-only-proof-before-arm"))return Result;if(!freshEmpty||!soleNoninherit||!memberProof||foreign){Reject("owner-only-proof-missing");return Result;}
    if(!Step("arm-private-last-close"))return Result;Result.Armed=true;if(Lost())return Result;
    if(Fault.UnknownAfterArm){foreign=true;Result.ExitMayAffectUnknown=true;Reject("unknown-after-arm-exit-not-safe");return Result;}
    if(!Check("armed-policy-readback"))return Result;if(!Exact(new Policy(Variant,true),Variant,true)){Reject("arm-readback-mismatch");return Result;}
   }
   if(!Check("lease-before-create"))return Result;if(!PermitChild()){Reject("stop-before-create");return Result;}
   // In FreshSelf this creation inherits the already verified private Job; no create->assign gap for Node.
   if(!Step(Variant==Variant.FreshSelf?"create-inherited-node-suspended":"create-unassigned-node-suspended"))return Result;
   Result.NodeCreated=true;Result.ChildCreates++;nodeKnown=true;if(Lost())return Result;
   if(Variant==Variant.ChildOnly){if(!Check("assign-retained-child"))return Result;}
   if(!Check("complete-owned-member-census"))return Result;memberProof=nodeKnown&&(Variant==Variant.ChildOnly||selfKnown);
   if(!Check("lease-before-resume"))return Result;if(!PermitChild()||!memberProof){Reject("stop-before-resume");return Result;}
   if(!Step("resume-once-expect-previous-one"))return Result;if(Result.Stop||!owner){Reject("stop-at-resume-boundary");return Result;}Result.ResumeCalls++;
   if(Fault.WrongResume){Reject("resume-count-mismatch");return Result;}Result.Resumed=true;if(Lost())return Result;
   if(!Check("cooperative-drain"))return Result;
   if(!Check("wait-same-retained-handle"))return Result;
   if(Fault.WaitTimeout||(Fault.TerminateDenied&&!Fault.AlreadyExitedBeforeTerminate)){Reject("exit-unconfirmed-no-pid-reacquire");return Result;}childExited=true;Result.WaitSignaled=true;
   if(!Check("evidence-flushed"))return Result;Result.Evidence=true;
   if(!Check("close-terminal"))return Result;
   if(foreign||!childExited){Reject("close-proof-missing");return Result;}Result.TerminalCloseInitiated=true;Result.Reason="model-complete";
   // There is intentionally no operation after terminal close in the modeled program.
   return Result;
  }
 }
 internal sealed class ModelCapability {
  readonly object domain;bool closed;internal ModelCapability(object owner){domain=owner;}
  internal bool Usable(object owner){return !closed&&Object.ReferenceEquals(domain,owner);}
  internal bool Close(object owner){if(!Usable(owner))return false;closed=true;return true;}
 }
 internal sealed class OwnerLease {
  readonly string nonce;readonly long startupDeadline;readonly object gate=new object();long sequence=-1,lastAt;int stopped;
  internal bool Stopped{get{return Interlocked.CompareExchange(ref stopped,0,0)!=0;}}
  internal OwnerLease(string ownerNonce,long now,long startupMs){nonce=ownerNonce;lastAt=now;startupDeadline=checked(now+startupMs);}
  internal bool Heartbeat(string incoming,long next,long now){lock(gate){if(Stopped||incoming!=nonce||next<=sequence||next<0||now<Interlocked.Read(ref lastAt))return false;sequence=next;Interlocked.Exchange(ref lastAt,now);return !Stopped;}}
  // Cancellation publication never waits for a gate held by an in-flight Win32 call.
  internal void Stop(){Interlocked.Exchange(ref stopped,1);}
  // A concurrent heartbeat may publish a timestamp newer than the observer's
  // already captured 'now'. Stopwatch is monotonic; this is not a clock rollback.
  internal bool Alive(long now,bool ready){long last=Interlocked.Read(ref lastAt);if(now-last>15000||(!ready&&now>startupDeadline))Stop();return !Stopped;}
  // The delegate may already be in flight when Stop arrives. Publication remains
  // bounded; containment then uses the retained capability, not this lease gate.
  internal bool WithAlivePermit(long now,Func<bool> action){lock(gate){return Alive(now,false)&&action();}}
 }
 internal enum WatchdogPhase { Unarmed,Arming,Armed,Creating,Published,Flushing,Quarantine,WatchdogClaimed,TerminalClaimed }
 internal enum WatchdogDecision { Wait,Quarantine,ContainRetained,CloseSelfOnly }
 internal sealed class PhaseWatchdog {
  int phase=(int)WatchdogPhase.Unarmed,stopped;object child;long pulse,stopAt=-1;
  internal WatchdogPhase Phase{get{return (WatchdogPhase)Interlocked.CompareExchange(ref phase,0,0);}}
  internal object Child{get{return Interlocked.CompareExchange(ref child,null,null);}}
  internal bool Stopped{get{return Interlocked.CompareExchange(ref stopped,0,0)!=0;}}
  internal long LastPulse{get{return Interlocked.Read(ref pulse);}}
  internal long StopAt{get{return Interlocked.Read(ref stopAt);}}
  internal void Pulse(long now){Interlocked.Exchange(ref pulse,now);}
  internal void Stop(long now){Interlocked.CompareExchange(ref stopAt,now,-1);Interlocked.Exchange(ref stopped,1);}
  internal bool Advance(WatchdogPhase from,WatchdogPhase to){return Interlocked.CompareExchange(ref phase,(int)to,(int)from)==(int)from;}
  internal bool BeginCreate(){return !Stopped&&Advance(WatchdogPhase.Armed,WatchdogPhase.Creating);}
  // Publish the immutable retained capability before any pipe/console work can throw.
  // A late return cannot erase an already sticky quarantine decision.
  internal bool Publish(object retained){if(retained==null||Interlocked.CompareExchange(ref child,retained,null)!=null)return false;return Advance(WatchdogPhase.Creating,WatchdogPhase.Published);}
  internal void Quarantine(){for(;;){var current=Phase;if(current==WatchdogPhase.TerminalClaimed||current==WatchdogPhase.Quarantine)return;if(Advance(current,WatchdogPhase.Quarantine))return;}}
  internal WatchdogDecision Decide(){switch(Phase){case WatchdogPhase.Armed:return Child==null?WatchdogDecision.CloseSelfOnly:WatchdogDecision.Quarantine;case WatchdogPhase.Published:case WatchdogPhase.Flushing:return Child!=null?WatchdogDecision.ContainRetained:WatchdogDecision.Quarantine;case WatchdogPhase.TerminalClaimed:return WatchdogDecision.Wait;default:return WatchdogDecision.Quarantine;}}
  internal bool ClaimTerminal(WatchdogPhase expected){if(expected!=WatchdogPhase.Armed&&expected!=WatchdogPhase.Published&&expected!=WatchdogPhase.Flushing)return false;return Advance(expected,WatchdogPhase.TerminalClaimed);}
  // This phase is both the sticky failure latch and exclusive observer authority.
  // Normal terminal success cannot win while failure evidence IO is pending.
  internal bool ClaimWatchdog(WatchdogPhase expected){if(expected!=WatchdogPhase.Armed&&expected!=WatchdogPhase.Published&&expected!=WatchdogPhase.Flushing)return false;return Advance(expected,WatchdogPhase.WatchdogClaimed);}
  internal bool ConsumeWatchdogTerminal(){return Advance(WatchdogPhase.WatchdogClaimed,WatchdogPhase.TerminalClaimed);}
 }
  const uint ResumeOwner=1,ResumePolicy=2,ResumeCensus=4,ResumeMembership=8,ResumeSelf=16,ResumeLease=32,ResumeStopClear=64,ResumeOpen=128,AllResumeFacts=255;
 static bool RunningWaitStatus(uint status){return status==258;}
 static bool CompleteResumeFacts(uint facts){return facts==AllResumeFacts;}
 private sealed class ResumePermitCore {
  readonly object owner,child;readonly Func<uint> recheck;readonly object gate=new object();bool consumed;
  internal ResumePermitCore(object job,object node,Func<uint> currentProof){owner=job;child=node;recheck=currentProof;}
  internal bool Consume(object job,object node){lock(gate){if(consumed||!Object.ReferenceEquals(owner,job)||!Object.ReferenceEquals(child,node))return false;consumed=true;return CompleteResumeFacts(recheck());}}
 }
 private sealed class VerifiedResumePermit {
  readonly PrivateJob owner;readonly CreatedChild child;readonly ResumePermitCore core;
  private VerifiedResumePermit(PrivateJob job,CreatedChild node){owner=job;child=node;core=new ResumePermitCore(job,node,delegate{return node.CurrentResumeFacts(job);});}
  internal static VerifiedResumePermit Grant(PrivateJob job,CreatedChild node){if(job==null||node==null||!CompleteResumeFacts(node.CurrentResumeFacts(job)))return null;return new VerifiedResumePermit(job,node);}
  internal bool ConsumeFor(CreatedChild node){return Object.ReferenceEquals(child,node)&&core.Consume(owner,node);}
 }
 static void RunWatchdogModels(){
  foreach(WatchdogPhase phase in Enum.GetValues(typeof(WatchdogPhase))){var control=new PhaseWatchdog();object retained=new object();
   if(phase==WatchdogPhase.Published||phase==WatchdogPhase.Flushing){control.Advance(WatchdogPhase.Unarmed,WatchdogPhase.Creating);Assert(control.Publish(retained),"model-retained-publication");if(phase==WatchdogPhase.Flushing)control.Advance(WatchdogPhase.Published,phase);}else if(phase!=WatchdogPhase.Unarmed)control.Advance(WatchdogPhase.Unarmed,phase);
   control.Stop(100);control.Stop(200);cases++;Assert(control.Stopped&&control.StopAt==100,"first-stop-sticky-in-every-phase");
   var decision=control.Decide();if(phase==WatchdogPhase.Armed)Assert(decision==WatchdogDecision.CloseSelfOnly,"armed-zero-child-eligible-for-exact-claim");else if(phase==WatchdogPhase.Published||phase==WatchdogPhase.Flushing)Assert(decision==WatchdogDecision.ContainRetained&&Object.ReferenceEquals(control.Child,retained),"observer-retains-same-capability-through-flush");else if(phase==WatchdogPhase.TerminalClaimed)Assert(decision==WatchdogDecision.Wait,"single-terminal-owner");else Assert(decision==WatchdogDecision.Quarantine,"unknown-or-inflight-never-close");
   if(phase==WatchdogPhase.Arming||phase==WatchdogPhase.Creating||phase==WatchdogPhase.Quarantine)Assert(!control.ClaimTerminal(phase),"no-terminal-authority-for-unknown-phase");
  }
  var late=new PhaseWatchdog();late.Advance(WatchdogPhase.Unarmed,WatchdogPhase.Armed);Assert(late.BeginCreate(),"creation-phase-published-before-call");late.Stop(1);late.Quarantine();object lateHandle=new object();Assert(!late.Publish(lateHandle)&&Object.ReferenceEquals(late.Child,lateHandle),"late-native-return-retained-without-erasing-quarantine");Assert(!late.BeginCreate()&&!late.ClaimTerminal(WatchdogPhase.Published)&&late.Decide()==WatchdogDecision.Quarantine,"late-return-never-resume-or-close");cases++;
  var raced=new PhaseWatchdog();raced.Advance(WatchdogPhase.Unarmed,WatchdogPhase.Armed);WatchdogPhase observed=raced.Phase;Assert(raced.BeginCreate()&&raced.Publish(new object()),"creation-wins-race-after-stale-self-census");Assert(!raced.ClaimTerminal(observed),"stale-phase-cannot-authorize-close-after-create");cases++;
  var claimed=new PhaseWatchdog();claimed.Advance(WatchdogPhase.Unarmed,WatchdogPhase.Armed);Assert(claimed.ClaimTerminal(WatchdogPhase.Armed)&&!claimed.BeginCreate(),"terminal-winner-excludes-future-creation");claimed.Quarantine();Assert(claimed.Phase==WatchdogPhase.TerminalClaimed,"terminal-claim-never-regresses");cases++;
  var closing=new PhaseWatchdog();closing.Advance(WatchdogPhase.Unarmed,WatchdogPhase.Creating);object sameHandle=new object();closing.Publish(sameHandle);closing.Advance(WatchdogPhase.Published,WatchdogPhase.Flushing);var start=new ManualResetEvent(false);int winners=0;ThreadStart claim=delegate{start.WaitOne();if(closing.ClaimTerminal(WatchdogPhase.Flushing))Interlocked.Increment(ref winners);};var first=new Thread(claim);var second=new Thread(claim);first.Start();second.Start();start.Set();bool joined=first.Join(1000)&&second.Join(1000);Assert(joined&&winners==1&&Object.ReferenceEquals(closing.Child,sameHandle),"main-and-observer-one-terminal-claim-no-handle-retirement");start.Dispose();cases++;
  var lease=new OwnerLease("blocked-expiry",0,10000);var inAction=new ManualResetEvent(false);var release=new ManualResetEvent(false);var holding=new Thread(delegate(){lease.WithAlivePermit(1,delegate{inAction.Set();release.WaitOne();return true;});});holding.Start();bool reached=inAction.WaitOne(1000);bool expired=!lease.Alive(15001,true);release.Set();bool ended=holding.Join(1000);Assert(reached&&expired&&ended&&lease.Stopped,"lease-expiry-observable-with-native-action-gate-held");inAction.Dispose();release.Dispose();cases++;
  var concurrentHeartbeat=new OwnerLease("snapshot",0,10000);Assert(concurrentHeartbeat.Heartbeat("snapshot",1,101)&&concurrentHeartbeat.Alive(100,true),"new-heartbeat-after-observer-time-sample-is-not-clock-rollback");Assert(!concurrentHeartbeat.Alive(15102,true),"concurrent-heartbeat-still-has-bounded-expiry");cases++;
  var failure=new PhaseWatchdog();failure.Advance(WatchdogPhase.Unarmed,WatchdogPhase.Creating);object retainedDuringIo=new object();failure.Publish(retainedDuringIo);failure.Advance(WatchdogPhase.Published,WatchdogPhase.Flushing);Assert(failure.ClaimWatchdog(WatchdogPhase.Flushing),"watchdog-claims-before-failure-marker-io");
  var ioEntered=new ManualResetEvent(false);var ioRelease=new ManualResetEvent(false);var markerWriter=new Thread(delegate(){ioEntered.Set();ioRelease.WaitOne();});markerWriter.Start();bool markerPending=ioEntered.WaitOne(1000);bool normalDenied=!failure.ClaimTerminal(WatchdogPhase.Flushing)&&!failure.ClaimTerminal(WatchdogPhase.WatchdogClaimed);bool failureLatchVisible=failure.Phase==WatchdogPhase.WatchdogClaimed;ioRelease.Set();bool writerQuiesced=markerWriter.Join(1000);Assert(markerPending&&normalDenied&&failureLatchVisible&&writerQuiesced&&Object.ReferenceEquals(failure.Child,retainedDuringIo),"blocked-marker-io-cannot-reopen-normal-terminal-success");Assert(failure.ConsumeWatchdogTerminal()&&!failure.ConsumeWatchdogTerminal(),"only-observer-claim-consumed-once-before-final-census");ioEntered.Dispose();ioRelease.Dispose();cases++;
  var mainFirst=new PhaseWatchdog();mainFirst.Advance(WatchdogPhase.Unarmed,WatchdogPhase.Flushing);Assert(mainFirst.ClaimTerminal(WatchdogPhase.Flushing)&&!mainFirst.ClaimWatchdog(WatchdogPhase.Flushing)&&!mainFirst.ConsumeWatchdogTerminal(),"main-terminal-winner-yields-no-observer-failure-authority");cases++;
  foreach(WatchdogPhase unknown in new[]{WatchdogPhase.Arming,WatchdogPhase.Creating}){var blocked=new PhaseWatchdog();blocked.Advance(WatchdogPhase.Unarmed,unknown);Assert(!blocked.ClaimWatchdog(unknown)&&!blocked.ConsumeWatchdogTerminal(),"unknown-inflight-cannot-obtain-observer-close-authority");cases++;}
  for(int iteration=0;iteration<8;iteration++){var competing=new PhaseWatchdog();competing.Advance(WatchdogPhase.Unarmed,WatchdogPhase.Flushing);var go=new ManualResetEvent(false);int normal=0,observer=0;var normalThread=new Thread(delegate(){go.WaitOne();if(competing.ClaimTerminal(WatchdogPhase.Flushing))Interlocked.Increment(ref normal);});var observerThread=new Thread(delegate(){go.WaitOne();if(competing.ClaimWatchdog(WatchdogPhase.Flushing))Interlocked.Increment(ref observer);});normalThread.Start();observerThread.Start();go.Set();bool bothEnded=normalThread.Join(1000)&&observerThread.Join(1000);Assert(bothEnded&&normal+observer==1,"failure-latch-and-normal-terminal-arbitrate-one-winner");if(observer==1)Assert(competing.Phase==WatchdogPhase.WatchdogClaimed&&!competing.ClaimTerminal(WatchdogPhase.WatchdogClaimed),"observer-winner-excludes-normal-success-until-evidence");else Assert(competing.Phase==WatchdogPhase.TerminalClaimed&&!competing.ConsumeWatchdogTerminal(),"normal-winner-cannot-be-reclassified-as-observer-close");go.Dispose();cases++;}
 }
 static int assertions,cases;static string failedModelCheck="unknown-model-check";
 static void Assert(bool condition,string code){assertions++;if(!condition){failedModelCheck=code;throw new InvalidOperationException("model-invariant");}}
 static void Verify(Model model,Outcome o){
  cases++;Assert(!o.NativeExecutionApproved,"model-must-not-admit-native");Assert(o.ChildCreates<=1&&o.ResumeCalls<=1,"no-repeat-create-resume");
  if(o.Resumed){Assert(o.NodeCreated,"resume-requires-created-capability");Assert(model.Actions.Contains("complete-owned-member-census"),"resume-requires-census");Assert(model.Actions.Contains("lease-before-resume"),"resume-requires-live-lease");}
  if(o.TerminalCloseInitiated&&o.Reason=="model-complete")Assert(o.WaitSignaled&&o.Evidence,"close-requires-exit-and-flush");
  if(model.Fault.Caller!=Caller.ExistingOperatorHost||model.Fault.WrongImage||model.Fault.InheritedJob)Assert(!o.NodeCreated&&!o.Armed,"host-refusal-must-precede-node-and-arm");
  if(model.Variant==Variant.FreshSelf&&model.Fault.UnknownBeforeArm)Assert(!o.Armed&&!o.NodeCreated,"unknown-before-arm-refused");
  if(o.ExitMayAffectUnknown)Assert(o.Quarantine&&!o.TerminalCloseInitiated,"post-arm-unknown-is-counterexample");
 }
 static void RunModels(){
  Assert(AllowedRootDrive("D",@"E:\WinNT\System32"),"data-drive-beside-non-c-system-drive");
  Assert(!AllowedRootDrive("E",@"e:\WinNT\System32"),"non-c-system-drive-refused");
  Assert(!AllowedRootDrive("C",@"E:\WinNT\System32"),"c-drive-always-refused");
  Assert(!AllowedRootDrive("D",""),"unknown-system-drive-refused");
  foreach(Variant variant in Enum.GetValues(typeof(Variant))){
   var normal=new Model(variant,new Injection());var outcome=normal.Run();Verify(normal,outcome);Assert(outcome.Resumed&&outcome.TerminalCloseInitiated,"normal-model-lifecycle");
   int phases=normal.Actions.Count;
   if(variant==Variant.FreshSelf){var armLoss=new Model(variant,new Injection{LossAfter=normal.Actions.IndexOf("arm-private-last-close")});var armResult=armLoss.Run();Verify(armLoss,armResult);Assert(armResult.Armed&&armResult.KernelCleanupExpected&&!armResult.NodeCreated,"loss-after-arm-observes-arm-side-effect");}
   for(int at=0;at<phases;at++){
    foreach(string mode in new[]{"stop","loss","failure"}){var f=new Injection();if(mode=="stop")f.StopBefore=at;if(mode=="loss")f.LossAfter=at;if(mode=="failure")f.FailAt=at;var m=new Model(variant,f);var o=m.Run();Verify(m,o);if(mode=="stop"&&at<=normal.Actions.IndexOf("resume-once-expect-previous-one"))Assert(!o.Resumed,"sticky-stop-before-resume");}
   }
   for(int at=0;at<phases;at++)foreach(string kind in new[]{"caller","simultaneous"})foreach(bool blocked in new[]{false,true}){
    var m=new Model(variant,new Injection{LossAfter=at,LossKind=kind,ControllerBlocked=blocked});var o=m.Run();Verify(m,o);
    if(kind=="caller"&&blocked&&o.NodeCreated)Assert(o.ExitUnconfirmed&&!o.KernelCleanupExpected,"live-controller-block-is-not-last-close");
    if(o.KernelCleanupExpected&&o.NodeCreated)Assert(o.ExitUnconfirmed!=o.WaitSignaled,"kernel-expectation-is-not-wait-confirmation");
   }
   if(variant==Variant.FreshSelf){for(int at=normal.Actions.IndexOf("armed-policy-readback");at<phases;at++){var m=new Model(variant,new Injection{UnknownAt=at});var o=m.Run();Verify(m,o);Assert(o.ExitMayAffectUnknown&&o.Quarantine&&!o.TerminalCloseInitiated,"unknown-at-every-post-arm-boundary");}}
   var alreadyExited=new Model(variant,new Injection{TerminateDenied=true,AlreadyExitedBeforeTerminate=true});var confirmed=alreadyExited.Run();Verify(alreadyExited,confirmed);Assert(confirmed.WaitSignaled&&confirmed.TerminalCloseInitiated,"wait-signaled-beats-denied-terminate");
   foreach(Caller caller in new[]{Caller.NewDedicatedHelperOutside,Caller.Unknown}){var m=new Model(variant,new Injection{Caller=caller});Verify(m,m.Run());}
   foreach(string fault in new[]{"image","inherited","unknown-before","unknown-after","wait","denied","resume","leaked"}){
    var f=new Injection{WrongImage=fault=="image",InheritedJob=fault=="inherited",UnknownBeforeArm=fault=="unknown-before",UnknownAfterArm=fault=="unknown-after",WaitTimeout=fault=="wait",TerminateDenied=fault=="denied",WrongResume=fault=="resume",LeakedJobHandle=fault=="leaked"};if(f.LeakedJobHandle)f.LossAfter=normal.Actions.IndexOf("resume-once-expect-previous-one");var m=new Model(variant,f);var o=m.Run();Verify(m,o);if(f.LeakedJobHandle)Assert(o.OrphanPossible,"leaked-handle-can-block-last-close");
   }
  }
  // Numeric equality includes full-width commit fields, all flags and member budget.
  foreach(Variant v in Enum.GetValues(typeof(Variant)))foreach(bool armed in new[]{false,true}){
   var p=new Policy(v,armed);Assert(Exact(p,v,armed),"exact-baseline");p.ProcessBytes+=1UL<<32;Assert(!Exact(p,v,armed),"no-truncated-process-limit");p=new Policy(v,armed);p.JobBytes+=1UL<<32;Assert(!Exact(p,v,armed),"no-truncated-job-limit");p=new Policy(v,armed);p.Flags|=0x800;Assert(!Exact(p,v,armed),"no-breakaway");p=new Policy(v,armed);p.Active++;Assert(!Exact(p,v,armed),"exact-active-process-limit");
  }
  object ownerIdentity=new object(),otherIdentity=new object();var capability=new ModelCapability(ownerIdentity);Assert(!capability.Usable(otherIdentity),"foreign-domain-refused");Assert(capability.Close(ownerIdentity),"first-capability-close");Assert(!capability.Close(ownerIdentity)&&!capability.Usable(ownerIdentity),"closed-capability-cannot-be-reused");
  var lease=new OwnerLease("owned-model-nonce",0,10000);Assert(lease.Alive(1,false),"startup-lease-starts-before-ready");Assert(!lease.Heartbeat("wrong",1,2),"nonce-mismatch-no-renewal");Assert(lease.Heartbeat("owned-model-nonce",1,3),"first-fresh-heartbeat");Assert(!lease.Heartbeat("owned-model-nonce",1,9000),"replayed-sequence-no-renewal");Assert(!lease.Alive(10001,false),"startup-deadline-is-real");Assert(!lease.Heartbeat("owned-model-nonce",2,10002),"stop-is-sticky");
  var atomicLease=new OwnerLease("atomic",0,10000);int actions=0;Assert(atomicLease.WithAlivePermit(1,delegate{actions++;return true;}),"live-lease-action");atomicLease.Stop();Assert(!atomicLease.WithAlivePermit(2,delegate{actions++;return true;})&&actions==1,"stopped-lease-cannot-enter-resume");
  var serialLease=new OwnerLease("serial",0,10000);var entered=new ManualResetEvent(false);var release=new ManualResetEvent(false);var stopCompleted=new ManualResetEvent(false);var active=new Thread(delegate(){serialLease.WithAlivePermit(1,delegate{entered.Set();release.WaitOne();return true;});});active.Start();bool enteredOnTime=entered.WaitOne(1000);var stopping=new Thread(delegate(){serialLease.Stop();stopCompleted.Set();});stopping.Start();bool stopWithoutGate=stopCompleted.WaitOne(1000);bool visibleWhileBlocked=serialLease.Stopped;release.Set();Assert(active.Join(1000)&&stopping.Join(1000),"managed-contention-threads-quiesce");Assert(enteredOnTime&&stopWithoutGate&&visibleWhileBlocked,"stop-publication-independent-of-native-delegate-gate");Assert(!serialLease.Alive(2,false),"already-inflight-action-does-not-clear-stop");entered.Dispose();release.Dispose();stopCompleted.Dispose();
  RunWatchdogModels();
  for(int duplicate=0;duplicate<100;duplicate++){var item=new OwnerLease("n",100,10000);Assert(item.Heartbeat("n",1,101),"fresh-sequence");Assert(!item.Heartbeat("n",1,102),"duplicate-does-not-renew");Assert(!item.Alive(15102,true),"stale-heartbeat-expires");item.Stop();Assert(!item.Alive(15103,true),"duplicate-stop-stays-stopped");}
  var policyGate=new PolicyLifecycle();Assert(policyGate.BeginBase(true,true)&&policyGate.FinishBase(true)&&policyGate.BeginSelf()&&policyGate.FinishSelf(true)&&policyGate.BeginArm(true,true)&&policyGate.FinishArm(true),"monotonic-base-self-arm");Assert(!policyGate.BeginBase(true,true)&&!policyGate.BeginArm(true,true),"armed-cannot-disarm-or-rearm");Assert(policyGate.ReserveNode(true)&&!policyGate.BeginBase(true,true)&&!policyGate.BeginArm(true,true)&&!policyGate.ReserveNode(true),"post-create-cannot-reconfigure-or-recreate");Assert(!policyGate.CloseUnarmed(),"armed-is-not-unarmed-close");
  var failedArm=new PolicyLifecycle();Assert(failedArm.BeginBase(true,true)&&failedArm.FinishBase(true)&&failedArm.BeginSelf()&&failedArm.FinishSelf(true)&&failedArm.BeginArm(true,true),"failed-arm-setup");Assert(!failedArm.FinishArm(false)&&failedArm.MayHaveKillOnClose&&!failedArm.BeginArm(true,true)&&!failedArm.BeginBase(true,true)&&!failedArm.CloseUnarmed(),"failed-arm-is-sticky-no-retry-or-disarm");
  var failedBase=new PolicyLifecycle();Assert(failedBase.BeginBase(true,true)&&!failedBase.FinishBase(false)&&!failedBase.BeginBase(true,true)&&!failedBase.BeginSelf(),"failed-base-cannot-retry");
  var nonempty=new PolicyLifecycle();Assert(!nonempty.BeginBase(true,false)&&!nonempty.BeginBase(true,true),"base-needs-fresh-unjoined-state");
  object permitOwner=new object(),permitChild=new object();
  for(uint mask=0;mask<=AllResumeFacts;mask++){uint current=mask;var permit=new ResumePermitCore(permitOwner,permitChild,delegate{return current;});Assert(permit.Consume(permitOwner,permitChild)==(mask==AllResumeFacts),"all-current-resume-facts-required");Assert(!permit.Consume(permitOwner,permitChild),"resume-permit-one-use");}
  uint changed=AllResumeFacts;var stale=new ResumePermitCore(permitOwner,permitChild,delegate{return changed;});changed&=~ResumeCensus;Assert(!stale.Consume(permitOwner,permitChild),"census-changed-after-grant");changed=AllResumeFacts;Assert(!stale.Consume(permitOwner,permitChild),"failed-permit-cannot-recover-by-replay");
  var foreignPermit=new ResumePermitCore(permitOwner,permitChild,delegate{return AllResumeFacts;});Assert(!foreignPermit.Consume(new object(),permitChild)&&!foreignPermit.Consume(permitOwner,new object()),"permit-binds-exact-job-and-child");
  Assert(!CompleteResumeFacts(ResumeLease|ResumeStopClear|ResumeOpen),"legacy-lease-only-resume-counterexample");
  Assert(RunningWaitStatus(258)&&!RunningWaitStatus(0)&&!RunningWaitStatus(0xFFFFFFFF)&&!RunningWaitStatus(128),"unknown-or-failed-wait-is-not-running");
  MethodInfo resumeApi=typeof(CreatedChild).GetMethod("ResumeOnce",BindingFlags.Instance|BindingFlags.NonPublic);Assert(resumeApi!=null&&resumeApi.GetParameters().Length==1&&resumeApi.GetParameters()[0].ParameterType==typeof(VerifiedResumePermit),"no-direct-unverified-resume-api");
  Assert(IntPtr.Size==8,"review-abi-is-x64-only");Assert(Marshal.SizeOf(typeof(NativeCpu))==8,"cpu-abi");Assert(Marshal.SizeOf(typeof(NativeBasic))==64,"basic-abi");Assert(Marshal.SizeOf(typeof(NativeExtended))==144,"extended-abi");Assert(Marshal.SizeOf(typeof(NativeProcessInfo))==24,"process-info-abi");
  Console.WriteLine("{\"schema\":1,\"mode\":\"pure-models\",\"cases\":"+cases+",\"assertions\":"+assertions+",\"clr\":\""+Environment.Version.ToString()+"\",\"nativeJobCalls\":0,\"nativeProcessCreates\":0,\"longAcceptance\":false,\"osAdmission\":false,\"orphanAndPostArmUnknown\":\"explicit-counterexamples\"}");
 }
 [StructLayout(LayoutKind.Sequential)] internal struct NativeCpu {internal uint Flags,Rate;}
 [StructLayout(LayoutKind.Sequential)] internal struct NativeBasic {internal long PerProcessTime,PerJobTime;internal uint Flags;internal UIntPtr MinimumWorkingSet,MaximumWorkingSet;internal uint ActiveProcessLimit;internal UIntPtr Affinity;internal uint Priority,Scheduling;}
 [StructLayout(LayoutKind.Sequential)] internal struct NativeIo {internal ulong ReadOperations,WriteOperations,OtherOperations,ReadBytes,WriteBytes,OtherBytes;}
 [StructLayout(LayoutKind.Sequential)] internal struct NativeExtended {internal NativeBasic Basic;internal NativeIo Io;internal UIntPtr ProcessMemory,JobMemory,PeakProcessMemory,PeakJobMemory;}
 [StructLayout(LayoutKind.Sequential)] internal struct NativeProcessInfo {internal IntPtr Process,Thread;internal uint ProcessId,ThreadId;}
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] internal struct NativeStartup {internal uint Size;internal string Reserved,Desktop,Title;internal uint X,Y,XSize,YSize,XCount,YCount,Fill,Flags;internal ushort Show,ReservedBytes;internal IntPtr ReservedPointer,Input,Output,Error;}
 [StructLayout(LayoutKind.Sequential)] internal struct NativeStartupEx {internal NativeStartup Startup;internal IntPtr Attributes;}
 [StructLayout(LayoutKind.Sequential)] internal struct SecurityAttributes {internal int Size;internal IntPtr Descriptor;internal int Inherit;}
 [StructLayout(LayoutKind.Sequential)] internal struct MemoryStatus {internal uint Length,Load;internal ulong TotalPhysical,AvailablePhysical,TotalPage,AvailablePage,TotalVirtual,AvailableVirtual,AvailableExtended;}
 [StructLayout(LayoutKind.Sequential)] internal struct ProcessMemory {internal uint Size,PageFaults;internal UIntPtr PeakWorkingSet,WorkingSet,PeakPaged,Paged,PeakNonpaged,Nonpaged,Pagefile,PeakPagefile;}
 // Private native capabilities; only a complete --run frozen contract reaches this surface.
 // No OpenProcess/OpenJobObject/TerminateJobObject/Process.Kill API exists in this artifact.
 private static class Native {
  [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] internal static extern IntPtr CreateJobObjectW(IntPtr security,IntPtr name);
  [DllImport("kernel32.dll",SetLastError=true)] internal static extern bool CloseHandle(IntPtr handle);
  [DllImport("kernel32.dll")] internal static extern IntPtr GetCurrentProcess();
  [DllImport("kernel32.dll")] internal static extern uint GetCurrentProcessId();
  [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] internal static extern uint GetModuleFileNameW(IntPtr module,StringBuilder path,uint size);
  [DllImport("kernel32.dll",SetLastError=true)] internal static extern bool IsProcessInJob(IntPtr process,IntPtr job,out bool inJob);
  [DllImport("kernel32.dll",SetLastError=true)] internal static extern bool GetHandleInformation(IntPtr handle,out uint flags);
  [DllImport("kernel32.dll",SetLastError=true)] internal static extern bool SetInformationJobObject(IntPtr job,int kind,IntPtr data,uint size);
  [DllImport("kernel32.dll",SetLastError=true)] internal static extern bool QueryInformationJobObject(IntPtr job,int kind,IntPtr data,uint size,out uint returned);
  [DllImport("kernel32.dll",SetLastError=true)] internal static extern bool AssignProcessToJobObject(IntPtr job,IntPtr process);
  [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] internal static extern bool CreateProcessW(string app,StringBuilder command,IntPtr processSecurity,IntPtr threadSecurity,bool inherit,uint flags,IntPtr environment,string directory,ref NativeStartup startup,out NativeProcessInfo info);
  [DllImport("kernel32.dll",SetLastError=true)] internal static extern uint ResumeThread(IntPtr thread);
  [DllImport("kernel32.dll",SetLastError=true)] internal static extern bool TerminateProcess(IntPtr process,uint exitCode);
  [DllImport("kernel32.dll",SetLastError=true)] internal static extern uint WaitForSingleObject(IntPtr handle,uint milliseconds);
  [DllImport("kernel32.dll",SetLastError=true)] internal static extern bool GetProcessIoCounters(IntPtr process,out NativeIo counters);
  [DllImport("kernel32.dll",SetLastError=true)] internal static extern bool GetExitCodeProcess(IntPtr process,out uint code);
  [DllImport("psapi.dll",SetLastError=true)] internal static extern bool GetProcessMemoryInfo(IntPtr process,out ProcessMemory counters,uint size);
  [DllImport("kernel32.dll",SetLastError=true)] internal static extern bool GlobalMemoryStatusEx(ref MemoryStatus status);
  [DllImport("kernel32.dll",SetLastError=true)] internal static extern bool GetSystemTimes(out long idle,out long kernel,out long user);
  [DllImport("kernel32.dll",SetLastError=true)] internal static extern bool CreatePipe(out IntPtr read,out IntPtr write,ref SecurityAttributes security,uint size);
  [DllImport("kernel32.dll",SetLastError=true)] internal static extern bool SetHandleInformation(IntPtr handle,uint mask,uint flags);
  [DllImport("kernel32.dll",SetLastError=true)] internal static extern bool InitializeProcThreadAttributeList(IntPtr attributes,int count,uint flags,ref IntPtr bytes);
  [DllImport("kernel32.dll",SetLastError=true)] internal static extern bool UpdateProcThreadAttribute(IntPtr attributes,uint flags,IntPtr attribute,IntPtr value,IntPtr bytes,IntPtr previous,IntPtr returned);
  [DllImport("kernel32.dll")] internal static extern void DeleteProcThreadAttributeList(IntPtr attributes);
  [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true,EntryPoint="CreateProcessW")] internal static extern bool CreateProcessExtended(string app,StringBuilder command,IntPtr processSecurity,IntPtr threadSecurity,bool inherit,uint flags,IntPtr environment,string directory,ref NativeStartupEx startup,out NativeProcessInfo info);
 }
 // Capability constructors are private and never accept external PIDs or persisted integer HANDLEs.
 private sealed class CreatedChild {
  private readonly NativeProcessInfo info;private readonly PrivateJob owner;private readonly OwnerLease lease;private readonly Func<long> clock;private readonly object gate=new object();private bool resumeAttempted;private volatile bool terminateRequested;
  private CreatedChild(NativeProcessInfo value,PrivateJob job,OwnerLease ownerLease,Func<long> monotonicClock){info=value;owner=job;lease=ownerLease;clock=monotonicClock;}
  internal PrivateJob Owner{get{return owner;}}
  internal NativeProcessInfo CreatedInfo{get{return info;}}
  internal uint CurrentResumeFacts(PrivateJob expectedOwner){lock(gate){if(resumeAttempted||terminateRequested||expectedOwner==null||!Object.ReferenceEquals(owner,expectedOwner)||lease.Stopped||!lease.Alive(clock(),false)||!RunningWaitStatus(Native.WaitForSingleObject(info.Process,0)))return 0;uint facts=expectedOwner.FactsFor(this);if(lease.Alive(clock(),false))facts|=ResumeLease;if(!lease.Stopped)facts|=ResumeStopClear;facts|=ResumeOpen;return facts;}}
  internal bool ResumeOnce(VerifiedResumePermit permit){lock(gate){if(resumeAttempted||terminateRequested||permit==null||!permit.ConsumeFor(this))return false;return lease.WithAlivePermit(clock(),delegate{if(terminateRequested)return false;resumeAttempted=true;return Native.ResumeThread(info.Thread)==1;});}}
  internal bool ExitConfirmed(uint timeout){lock(gate){return timeout<=5000&&Native.WaitForSingleObject(info.Process,timeout)==0;}}
  internal bool TerminateAndConfirm(uint timeout){lock(gate){if(timeout>5000)return false;if(ExitConfirmed(0))return true;if(!terminateRequested){terminateRequested=true;Native.TerminateProcess(info.Process,2);}return ExitConfirmed(timeout);}}
  internal bool TryIo(out NativeIo io){lock(gate){io=new NativeIo();return Native.GetProcessIoCounters(info.Process,out io);}}
  // Independent watchdog never waits for gate, which the main native path may hold.
  // Both immutable HANDLEs remain retained until terminal process exit.
  internal bool WatchdogTerminateAndConfirm(){terminateRequested=true;if(Native.WaitForSingleObject(info.Process,0)==0)return true;Native.TerminateProcess(info.Process,2);return Native.WaitForSingleObject(info.Process,5000)==0;}
  // Only the frozen runtime constructs a child; no external PID/HANDLE constructor exists.
  internal static CreatedChild CreateSuspended(PrivateJob owner,OwnerLease lease,Func<long> clock,string executable,string command,string directory,IntPtr scrubbedEnvironment,ChildPipes pipes){
   if(owner==null||lease==null||clock==null||!lease.Alive(clock(),false)||scrubbedEnvironment==IntPtr.Zero||!Path.IsPathRooted(executable)||!Path.IsPathRooted(directory)||!owner.ReserveOnlyNode())return null;
   var startup=pipes.Startup;NativeProcessInfo pi;
   if(!Native.CreateProcessExtended(executable,new StringBuilder(command),IntPtr.Zero,IntPtr.Zero,true,0x4|0x400|0x08000000|0x80000,scrubbedEnvironment,directory,ref startup,out pi))return null;
   if(pi.Process==IntPtr.Zero||pi.Thread==IntPtr.Zero)throw new InvalidOperationException("creation-capability-incomplete");return new CreatedChild(pi,owner,lease,clock);
  }
 }
 private sealed class PrivateJob {
  private readonly IntPtr handle;private readonly object gate=new object();private readonly PolicyLifecycle lifecycle=new PolicyLifecycle();private readonly bool fresh;
  bool closed{get{return lifecycle.Phase==PolicyPhase.Closed;}}
  private PrivateJob(IntPtr value){handle=value;fresh=true;}
  internal static PrivateJob CreateEmpty(){var h=Native.CreateJobObjectW(IntPtr.Zero,IntPtr.Zero);if(h==IntPtr.Zero)return null;uint flags;if(!Native.GetHandleInformation(h,out flags)||flags!=0){Native.CloseHandle(h);return null;}var result=new PrivateJob(h);if(!result.Census(new uint[0])){Native.CloseHandle(h);return null;}return result;}
  internal bool Census(uint[] expected){lock(gate){return !closed&&RawCensus(expected);}}
  bool RawCensus(uint[] expected){if(expected.Length>2)return false;const int bytes=64;IntPtr data=Marshal.AllocHGlobal(bytes);try{uint returned;if(!Native.QueryInformationJobObject(handle,3,data,bytes,out returned)||returned>bytes||returned<8)return false;uint assigned=(uint)Marshal.ReadInt32(data),listed=(uint)Marshal.ReadInt32(data,4);if(assigned!=expected.Length||listed!=expected.Length||returned<8+expected.Length*IntPtr.Size)return false;var actual=new HashSet<ulong>();for(int i=0;i<expected.Length;i++)actual.Add((ulong)Marshal.ReadIntPtr(data,8+i*IntPtr.Size).ToInt64());if(actual.Count!=expected.Length)return false;foreach(uint id in expected)if(!actual.Contains(id))return false;return true;}finally{Marshal.FreeHGlobal(data);}}
  internal bool ConfigureFreshBase(){lock(gate){if(lifecycle.Phase!=PolicyPhase.Fresh)return false;if(!lifecycle.BeginBase(fresh,Census(new uint[0])))return false;return lifecycle.FinishBase(ApplyPolicy(new Policy(Variant.FreshSelf,false)));}}
  bool ApplyPolicy(Policy policy){
   bool wantsArm=(policy.Flags&KillOnClose)!=0;if(!Exact(policy,Variant.FreshSelf,wantsArm)||(wantsArm?lifecycle.Phase!=PolicyPhase.ArmAttempted:lifecycle.Phase!=PolicyPhase.BaseAttempted))return false;
   var cpu=new NativeCpu{Flags=policy.CpuFlags,Rate=policy.CpuRate};var extended=new NativeExtended{Basic=new NativeBasic{Flags=policy.Flags,ActiveProcessLimit=policy.Active},ProcessMemory=new UIntPtr(policy.ProcessBytes),JobMemory=new UIntPtr(policy.JobBytes)};
   return SetRead(15,cpu,delegate(NativeCpu read){return read.Flags==cpu.Flags&&read.Rate==cpu.Rate;})&&SetRead(9,extended,delegate(NativeExtended read){return read.Basic.Flags==extended.Basic.Flags&&read.Basic.ActiveProcessLimit==extended.Basic.ActiveProcessLimit&&read.ProcessMemory.ToUInt64()==policy.ProcessBytes&&read.JobMemory.ToUInt64()==policy.JobBytes;});
  }
  bool SetRead<T>(int kind,T value,Func<T,bool> matches){int size=Marshal.SizeOf(typeof(T));IntPtr data=Marshal.AllocHGlobal(size);try{Marshal.StructureToPtr(value,data,false);if(!Native.SetInformationJobObject(handle,kind,data,(uint)size))return false;uint returned;if(!Native.QueryInformationJobObject(handle,kind,data,(uint)size,out returned)||returned!=(uint)size)return false;return matches((T)Marshal.PtrToStructure(data,typeof(T)));}finally{Marshal.FreeHGlobal(data);}}
  internal bool AssignVerifiedSelf(){lock(gate){if(!lifecycle.BeginSelf())return false;bool inherited;if(!CurrentImageIsOwnExecutable()||!Native.IsProcessInJob(Native.GetCurrentProcess(),IntPtr.Zero,out inherited)||inherited)return lifecycle.FinishSelf(false);return lifecycle.FinishSelf(Native.AssignProcessToJobObject(handle,Native.GetCurrentProcess())&&Census(new[]{Native.GetCurrentProcessId()}));}}
  internal bool ArmForVerifiedSelf(){lock(gate){if(lifecycle.Phase!=PolicyPhase.SelfVerified)return false;uint flags;bool selfOnly=fresh&&CurrentImageIsOwnExecutable()&&Census(new[]{Native.GetCurrentProcessId()}),noninherit=Native.GetHandleInformation(handle,out flags)&&flags==0;if(!lifecycle.BeginArm(selfOnly,noninherit))return false;return lifecycle.FinishArm(ApplyPolicy(new Policy(Variant.FreshSelf,true)));}}
  internal uint FactsFor(CreatedChild child){lock(gate){
   if(lifecycle.Phase!=PolicyPhase.NodeReserved||child==null)return 0;uint facts=0;var info=child.CreatedInfo;
   if(!Object.ReferenceEquals(child.Owner,this))return 0;facts|=ResumeOwner;
   NativeCpu cpu;NativeExtended extended;if(ReadOnly(15,out cpu)&&ReadOnly(9,out extended)&&cpu.Flags==5&&cpu.Rate==500&&extended.Basic.Flags==(BaseFlags|KillOnClose)&&extended.Basic.ActiveProcessLimit==2&&extended.ProcessMemory.ToUInt64()==512*MiB&&extended.JobMemory.ToUInt64()==640*MiB)facts|=ResumePolicy;
   if(Census(new[]{Native.GetCurrentProcessId(),info.ProcessId}))facts|=ResumeCensus;
   bool member;if(Native.IsProcessInJob(info.Process,handle,out member)&&member)facts|=ResumeMembership;
   bool self;if(fresh&&CurrentImageIsOwnExecutable()&&Native.IsProcessInJob(Native.GetCurrentProcess(),handle,out self)&&self)facts|=ResumeSelf;
   return facts;
  }}
  bool ReadOnly<T>(int kind,out T value){value=default(T);if(closed)return false;int size=Marshal.SizeOf(typeof(T));IntPtr data=Marshal.AllocHGlobal(size);try{uint returned;if(!Native.QueryInformationJobObject(handle,kind,data,(uint)size,out returned)||returned!=(uint)size)return false;value=(T)Marshal.PtrToStructure(data,typeof(T));return true;}finally{Marshal.FreeHGlobal(data);}}
  internal bool ReserveOnlyNode(){lock(gate){if(lifecycle.Phase!=PolicyPhase.Armed)return false;return lifecycle.ReserveNode(Census(new[]{Native.GetCurrentProcessId()}));}}
  internal void CloseUnarmedOnly(){lock(gate){if(closed)return;if(!lifecycle.CloseUnarmed())throw new InvalidOperationException("possibly-armed-job-needs-terminal-ownership-proof");Native.CloseHandle(handle);}}
  internal bool PossiblyArmed{get{return lifecycle.MayHaveKillOnClose;}}
  internal bool SelfOnly(){return Census(new[]{Native.GetCurrentProcessId()});}
  internal bool RuntimeProof(CreatedChild child,bool exited){if(exited)return SelfOnly();return (FactsFor(child)&(ResumeOwner|ResumePolicy|ResumeCensus|ResumeMembership|ResumeSelf))==(ResumeOwner|ResumePolicy|ResumeCensus|ResumeMembership|ResumeSelf);}
  // No private Job handle is closed while main/observer code can reuse it. The
  // single terminal claim ends this process (self is a member); no code follows it.
  internal void TerminalClose(PhaseWatchdog watchdog){var expected=watchdog.Phase;if(!watchdog.ClaimTerminal(expected)||!SelfOnly())Quarantine();Native.CloseHandle(handle);Quarantine();}
  internal bool WatchdogSelfOnly(){return RawCensus(new[]{Native.GetCurrentProcessId()});}
  internal void WatchdogTerminalClose(PhaseWatchdog watchdog){uint flags;if(!watchdog.ConsumeWatchdogTerminal()||!Native.GetHandleInformation(handle,out flags)||flags!=0||!WatchdogSelfOnly())Quarantine();Native.CloseHandle(handle);Quarantine();}
 }
 static bool CurrentImageIsOwnExecutable(){var file=new StringBuilder(32768);uint count=Native.GetModuleFileNameW(IntPtr.Zero,file,(uint)file.Capacity);if(count==0||count>=file.Capacity)return false;string image=Path.GetFullPath(file.ToString()),assembly=Path.GetFullPath(typeof(OwnedSoakReview).Assembly.Location);return String.Equals(image,assembly,StringComparison.OrdinalIgnoreCase)&&String.Equals(Path.GetExtension(image),".exe",StringComparison.OrdinalIgnoreCase);}
 // A quarantine deliberately holds the private Job HANDLE. Returning/last-close here could
 // kill a member whose identity has not been proved. No external PID or Job is reacquired.
 static void Quarantine(){for(;;)Thread.Sleep(1000);}
 private sealed class ChildPipes : IDisposable {
  internal NativeStartupEx Startup;internal IntPtr ParentInput,ParentOutput,ParentError;
  IntPtr input,output,error,attributes,list;bool initialized;
  static void Pipe(out IntPtr read,out IntPtr write){var sa=new SecurityAttributes{Size=Marshal.SizeOf(typeof(SecurityAttributes)),Inherit=1};if(!Native.CreatePipe(out read,out write,ref sa,4096))throw new InvalidOperationException("pipe-create");}
  internal ChildPipes(){try{
   Pipe(out input,out ParentInput);Pipe(out ParentOutput,out output);Pipe(out ParentError,out error);
   foreach(IntPtr h in new[]{ParentInput,ParentOutput,ParentError})if(!Native.SetHandleInformation(h,1,0))throw new InvalidOperationException("pipe-parent-noninherit");
   IntPtr size=IntPtr.Zero;Native.InitializeProcThreadAttributeList(IntPtr.Zero,1,0,ref size);if(size==IntPtr.Zero||size.ToInt64()>65536)throw new InvalidOperationException("attribute-size");attributes=Marshal.AllocHGlobal(size);if(!Native.InitializeProcThreadAttributeList(attributes,1,0,ref size))throw new InvalidOperationException("attribute-init");initialized=true;
   list=Marshal.AllocHGlobal(3*IntPtr.Size);Marshal.WriteIntPtr(list,0,input);Marshal.WriteIntPtr(list,IntPtr.Size,output);Marshal.WriteIntPtr(list,2*IntPtr.Size,error);
   if(!Native.UpdateProcThreadAttribute(attributes,0,new IntPtr(0x20002),list,new IntPtr(3*IntPtr.Size),IntPtr.Zero,IntPtr.Zero))throw new InvalidOperationException("handle-list");
   Startup=new NativeStartupEx{Startup=new NativeStartup{Size=(uint)Marshal.SizeOf(typeof(NativeStartupEx)),Flags=0x100,Input=input,Output=output,Error=error},Attributes=attributes};
  }catch{Dispose();throw;}}
  internal void AfterCreate(){foreach(IntPtr h in new[]{input,output,error})if(h!=IntPtr.Zero)Native.CloseHandle(h);input=output=error=IntPtr.Zero;}
  internal FileStream TakeInput(){var h=ParentInput;ParentInput=IntPtr.Zero;return new FileStream(new SafeFileHandle(h,true),FileAccess.Write,4096,false);}
  internal FileStream TakeOutput(bool stderr){var h=stderr?ParentError:ParentOutput;if(stderr)ParentError=IntPtr.Zero;else ParentOutput=IntPtr.Zero;return new FileStream(new SafeFileHandle(h,true),FileAccess.Read,4096,false);}
  public void Dispose(){foreach(IntPtr h in new[]{input,output,error,ParentInput,ParentOutput,ParentError})if(h!=IntPtr.Zero)Native.CloseHandle(h);input=output=error=ParentInput=ParentOutput=ParentError=IntPtr.Zero;if(initialized){Native.DeleteProcThreadAttributeList(attributes);initialized=false;}if(attributes!=IntPtr.Zero){Marshal.FreeHGlobal(attributes);attributes=IntPtr.Zero;}if(list!=IntPtr.Zero){Marshal.FreeHGlobal(list);list=IntPtr.Zero;}}
 }
 private sealed class FrozenRun : IDisposable {
  internal string Root,Nonce,Node,Worker;internal long Duration;readonly List<FileStream> pins=new List<FileStream>();
  static bool Hex(string text,int min,int max){if(text.Length<min||text.Length>max)return false;foreach(char c in text)if(!(c>='0'&&c<='9'||c>='a'&&c<='f'))return false;return true;}
  internal static string RegularPath(string value,bool directory){if(!Path.IsPathRooted(value)||value.IndexOf('"')>=0||value.IndexOf('\n')>=0||value.StartsWith("\\\\")||value.IndexOf(':',2)>=0)throw new InvalidOperationException("local-path-required");string full=Path.GetFullPath(value);string current=full;while(!String.IsNullOrEmpty(current)){if((File.GetAttributes(current)&FileAttributes.ReparsePoint)!=0)throw new InvalidOperationException("reparse-refused");string next=Path.GetDirectoryName(current);if(next==current)break;current=next;}if(directory?!Directory.Exists(full):!File.Exists(full))throw new InvalidOperationException("path-kind");return full;}
  void Pin(string path,string hash){if(!Hex(hash,64,64))throw new InvalidOperationException("pin-format");var file=new FileStream(RegularPath(path,false),FileMode.Open,FileAccess.Read,FileShare.Read);pins.Add(file);if(file.Length<1||file.Length>256*(long)MiB)throw new InvalidOperationException("pin-size");using(var sha=SHA256.Create()){string actual=BitConverter.ToString(sha.ComputeHash(file)).Replace("-","").ToLowerInvariant();if(actual!=hash)throw new InvalidOperationException("pin-mismatch");}file.Position=0;}
  internal FrozenRun(string root){try{Root=RegularPath(root,true);string config=Path.Combine(Root,"native.config");using(var file=new FileStream(RegularPath(config,false),FileMode.Open,FileAccess.Read,FileShare.Read)){if(file.Length>16384)throw new InvalidOperationException("config-bound");using(var reader=new StreamReader(file,Encoding.UTF8,true)){var lines=new List<string>();string line;while((line=reader.ReadLine())!=null){if(lines.Count==9||line.Length>4096)throw new InvalidOperationException("config-lines");lines.Add(line);}if(lines.Count!=9||lines[0]!="owned-soak-v1"||!Hex(lines[1],32,128)||!Int64.TryParse(lines[6],out Duration)||Duration<250||Duration>60000)throw new InvalidOperationException("config-contract");Nonce=lines[1];Node=RegularPath(lines[2],false);Worker=RegularPath(lines[4],false);string prefix=Root.TrimEnd(Path.DirectorySeparatorChar)+Path.DirectorySeparatorChar;if(!Node.StartsWith(prefix,StringComparison.OrdinalIgnoreCase)||!Worker.StartsWith(prefix,StringComparison.OrdinalIgnoreCase)||!Node.EndsWith(".exe",StringComparison.OrdinalIgnoreCase)||!Worker.EndsWith(".mjs",StringComparison.OrdinalIgnoreCase))throw new InvalidOperationException("frozen-files-outside-run");Pin(Node,lines[3]);Pin(Worker,lines[5]);Pin(typeof(OwnedSoakReview).Assembly.Location,lines[7]);string leaf=Path.Combine(Root,"leaf.config");if(new FileInfo(RegularPath(leaf,false)).Length>16384)throw new InvalidOperationException("leaf-config-bound");Pin(leaf,lines[8]);}}}catch{Dispose();throw;}}
  public void Dispose(){foreach(var file in pins)file.Dispose();pins.Clear();}
 }
 private sealed class RuntimeState {
  internal readonly Stopwatch Clock=Stopwatch.StartNew();internal readonly OwnerLease Lease;internal readonly FrozenRun Run;internal readonly PhaseWatchdog Watchdog=new PhaseWatchdog();
  internal volatile bool Ready,Drained,Closed,OutputFailed,OwnerSeen;internal long OutputBytes,ReadyAt=-1,LastProgress=-1;internal string StopReason;internal bool DurationReached;long lastCycles=-1,lastEvents=-1,lastFrames=-1,lastSeq=-1;
  internal RuntimeState(FrozenRun run){Run=run;Lease=new OwnerLease(run.Nonce,0,10000);}
  internal void Stop(string reason){Interlocked.CompareExchange(ref StopReason,reason,null);Watchdog.Stop(Clock.ElapsedMilliseconds);Lease.Stop();}
  static long Counter(Dictionary<string,object> value,string key){object item;if(!value.TryGetValue(key,out item)||!(item is int||item is long))throw new InvalidOperationException("worker-counter-type");long counter=Convert.ToInt64(item);if(counter<0)throw new InvalidOperationException("worker-counter-negative");return counter;}
  internal void Event(string line){try{var parser=new JavaScriptSerializer{MaxJsonLength=65536,RecursionLimit=8};var value=parser.DeserializeObject(line) as Dictionary<string,object>;object nonce,type;if(value==null||!value.TryGetValue("nonce",out nonce)||!(nonce is string)||(string)nonce!=Run.Nonce||!value.TryGetValue("type",out type)||!(type is string))throw new InvalidOperationException("worker-event-envelope");string kind=(string)type;long now=Clock.ElapsedMilliseconds;if(kind=="ready"){if(Ready)throw new InvalidOperationException("worker-ready-replay");Interlocked.Exchange(ref ReadyAt,now);Interlocked.Exchange(ref LastProgress,now);Ready=true;}else if(kind=="sample"){if(!Ready||Drained||Closed)throw new InvalidOperationException("worker-sample-order");long cycles=Counter(value,"cycles"),events=Counter(value,"events"),frames=Counter(value,"frames"),seq=Counter(value,"lastSeq");if(cycles<lastCycles||events<lastEvents||frames<lastFrames||seq<lastSeq||cycles==lastCycles&&frames==lastFrames)throw new InvalidOperationException("worker-progress-replay");lastCycles=cycles;lastEvents=events;lastFrames=frames;lastSeq=seq;Interlocked.Exchange(ref LastProgress,now);}else if(kind=="drained"){if(!Ready||Drained||Closed)throw new InvalidOperationException("worker-drain-order");Drained=true;}else if(kind=="closed"){if(!Drained||Closed)throw new InvalidOperationException("worker-close-order");Closed=true;}else throw new InvalidOperationException("worker-event-type");}catch{OutputFailed=true;Stop("worker-protocol");}}
  internal void OwnerInput(){try{var line=new StringBuilder();for(;;){int next=Console.In.Read();if(next<0){Stop("owner-eof");return;}if(next=='\n'){string input=line.ToString().TrimEnd('\r');line.Length=0;string[] parts=input.Split(' ');long seq;if(parts.Length==3&&parts[0]=="HB"&&parts[1]==Run.Nonce&&Int64.TryParse(parts[2],out seq)){if(Lease.Heartbeat(parts[1],seq,Clock.ElapsedMilliseconds))OwnerSeen=true;}else if(parts.Length==2&&parts[0]=="STOP"&&parts[1]==Run.Nonce)Stop("owner-stop");else Stop("owner-protocol");}else if(next<32&&next!='\r'||next>126||line.Length>=256){Stop("owner-input-bound");return;}else line.Append((char)next);}}catch{Stop("owner-input-failure");}}
  internal void Pump(FileStream input,string target,bool events){try{using(input)using(var output=new FileStream(target,FileMode.CreateNew,FileAccess.Write,FileShare.Read)){byte[] buffer=new byte[4096];var line=new StringBuilder();int count;while((count=input.Read(buffer,0,buffer.Length))>0){long total=Interlocked.Add(ref OutputBytes,count);if(total>16*(long)MiB){OutputFailed=true;Stop("stdout-limit");continue;}output.Write(buffer,0,count);if(events){for(int i=0;i<count;i++){char c=(char)buffer[i];if(c=='\n'){string text=line.ToString();line.Length=0;Event(text);}else if(line.Length<65536)line.Append(c);else{OutputFailed=true;Stop("worker-line-bound");}}}}output.Flush(true);}}catch{OutputFailed=true;Stop("worker-output-failure");}}
 }
 static Thread Background(ThreadStart action){var thread=new Thread(action);thread.IsBackground=true;thread.Start();return thread;}
 // The observer never acquires lease/job/child/main gates. It can contain a known
 // retained child even if the main thread is blocked inside a native call. A
 // creation/arm still in flight is unknown, not a zero-child proof. Kernel calls
 // and filesystem flush themselves remain potentially uninterruptible.
 static void ObserveRuntime(RuntimeState state,PrivateJob job){
  try{for(;;){Thread.Sleep(250);long now=state.Clock.ElapsedMilliseconds;
   if(!state.Lease.Alive(now,state.Ready))state.Stop("owner-lease");
   bool stale=now-state.Watchdog.LastPulse>15000,stopExpired=state.Watchdog.Stopped&&now-state.Watchdog.StopAt>=5000;
   if(!stale&&!stopExpired)continue;state.Stop("controller-watchdog");
   var observed=state.Watchdog.Phase;var decision=state.Watchdog.Decide();if(decision==WatchdogDecision.Wait)return;
   if(decision==WatchdogDecision.Quarantine){state.Watchdog.Quarantine();Quarantine();}
   // Claim before retained termination or any evidence IO. If the main path
   // already won terminal ownership there is no observer failure to publish.
   if(!state.Watchdog.ClaimWatchdog(observed)){if(state.Watchdog.Phase==WatchdogPhase.TerminalClaimed)return;state.Watchdog.Quarantine();Quarantine();}
   var retained=state.Watchdog.Child as CreatedChild;bool exited=false;
   if(decision==WatchdogDecision.ContainRetained){if(retained==null||!retained.WatchdogTerminateAndConfirm()){state.Watchdog.Quarantine();Quarantine();}exited=true;}
   // Separate failure evidence cannot overwrite a concurrently flushing normal
   // result. Do not claim the main drain/flush or controller exit was observed.
   string json="{\"schema\":1,\"mode\":\"native-watchdog\",\"reason\":\"controller-watchdog\",\"childExitConfirmed\":"+exited.ToString().ToLowerInvariant()+",\"mainResultFlushConfirmed\":false,\"terminalClosePrepared\":false,\"controllerExitObserved\":false,\"longAcceptance\":false}\n";
   using(var file=new FileStream(Path.Combine(state.Run.Root,"native-watchdog-result.json"),FileMode.CreateNew,FileAccess.Write,FileShare.Read)){byte[] bytes=Encoding.UTF8.GetBytes(json);file.Write(bytes,0,bytes.Length);file.Flush(true);}
   job.WatchdogTerminalClose(state.Watchdog);return;
  }}catch{state.Stop("watchdog-unconfirmed");state.Watchdog.Quarantine();Quarantine();}
 }
 static ulong FreeRam(){var value=new MemoryStatus{Length=(uint)Marshal.SizeOf(typeof(MemoryStatus))};if(!Native.GlobalMemoryStatusEx(ref value))throw new InvalidOperationException("ram-unverified");return value.AvailablePhysical;}
 static long DirectoryBytes(string root,long limit){long total=0;var pending=new Stack<string>();pending.Push(FrozenRun.RegularPath(root,true));int entries=0;while(pending.Count>0){string directory=pending.Pop();foreach(string path in Directory.EnumerateFileSystemEntries(directory)){if(++entries>50000)throw new InvalidOperationException("output-entry-bound");var attributes=File.GetAttributes(path);if((attributes&FileAttributes.ReparsePoint)!=0)throw new InvalidOperationException("output-reparse");if((attributes&FileAttributes.Directory)!=0)pending.Push(path);else{total=checked(total+new FileInfo(path).Length);if(total>limit)return total;}}}return total;}
 static void WriteResult(FrozenRun run,string reason,long elapsed,long readyElapsed,bool durationReached,bool exited,bool drained,bool closed,uint code,bool hard,bool terminal){string json="{\"schema\":1,\"mode\":\"native-owned\",\"reason\":\""+reason+"\",\"elapsedMs\":"+elapsed+",\"readyElapsedMs\":"+readyElapsed+",\"durationReached\":"+durationReached.ToString().ToLowerInvariant()+",\"childExitConfirmed\":"+exited.ToString().ToLowerInvariant()+",\"drained\":"+drained.ToString().ToLowerInvariant()+",\"closed\":"+closed.ToString().ToLowerInvariant()+",\"workerExitCode\":"+code+",\"hardPolicyVerified\":"+hard.ToString().ToLowerInvariant()+",\"terminalClosePrepared\":"+terminal.ToString().ToLowerInvariant()+",\"longAcceptance\":false}";using(var file=new FileStream(Path.Combine(run.Root,"native-result.json"),FileMode.CreateNew,FileAccess.Write,FileShare.Read)){byte[] bytes=Encoding.UTF8.GetBytes(json+"\n");file.Write(bytes,0,bytes.Length);file.Flush(true);}}
 static bool AllowedRootDrive(string rootDrive,string systemDirectory){
  if(String.IsNullOrEmpty(systemDirectory))return false;
  string systemRoot=Path.GetPathRoot(systemDirectory);
  return systemRoot!=null&&systemRoot.Length==3&&Char.ToUpperInvariant(systemRoot[0])>='A'&&Char.ToUpperInvariant(systemRoot[0])<='Z'&&systemRoot[1]==':'&&systemRoot[2]=='\\'
   &&rootDrive.Length==1&&rootDrive[0]>='A'&&rootDrive[0]<='Z'&&rootDrive!="C"
   &&!String.Equals(systemRoot,rootDrive+":\\",StringComparison.OrdinalIgnoreCase);
 }
 static int RunNative(string directory,bool admissionOnly,string rootDrive){
  if(Environment.OSVersion.Platform!=PlatformID.Win32NT||IntPtr.Size!=8)return 2;
  if(!AllowedRootDrive(rootDrive,Environment.SystemDirectory))return 2;
  PrivateJob job=null;CreatedChild child=null;RuntimeState state=null;ChildPipes pipes=null;IntPtr environment=IntPtr.Zero;
  using(var run=new FrozenRun(directory)){
   if(!String.Equals(Path.GetPathRoot(run.Root),rootDrive+":\\",StringComparison.OrdinalIgnoreCase))return 2;
   try{
    state=new RuntimeState(run);Background(state.OwnerInput);while(!state.OwnerSeen&&!state.Lease.Stopped&&state.Clock.ElapsedMilliseconds<10000)Thread.Sleep(10);if(!state.OwnerSeen||!state.Lease.Alive(state.Clock.ElapsedMilliseconds,false))throw new InvalidOperationException("owner-startup");
    long cStart=new DriveInfo("C").AvailableFreeSpace;if(FreeRam()<6UL*1024*MiB||cStart<30L*1024*(long)MiB||new DriveInfo(rootDrive).AvailableFreeSpace<20L*1024*(long)MiB)throw new InvalidOperationException("resource-admission");
    // No Job capability exists anywhere above this boundary.
    bool inherited=false;bool membershipKnown=CurrentImageIsOwnExecutable()&&Native.IsProcessInJob(Native.GetCurrentProcess(),IntPtr.Zero,out inherited);
    if(admissionOnly){string membership=membershipKnown?(inherited?"present":"absent"):"unknown";string json="{\"schema\":1,\"mode\":\"admission-only\",\"jobMembership\":\""+membership+"\",\"safeToMutate\":false,\"nativeJobCalls\":0,\"nativeProcessCreates\":0,\"longAcceptance\":false,\"reason\":\""+(membership=="present"?"inherited-job-refused":membership=="unknown"?"membership-unverified":"safety-matrix-unverified")+"\"}";using(var file=new FileStream(Path.Combine(run.Root,"admission-result.json"),FileMode.CreateNew,FileAccess.Write,FileShare.Read)){byte[] bytes=Encoding.UTF8.GetBytes(json+"\n");file.Write(bytes,0,bytes.Length);file.Flush(true);}Console.WriteLine(json);Console.Out.Flush();return 0;}
    if(!membershipKnown||inherited)throw new InvalidOperationException("inherited-or-unknown-job");
    pipes=new ChildPipes();environment=Marshal.StringToHGlobalUni("HOME="+run.Root+"\0NODE_NO_WARNINGS=1\0SystemRoot=C:\\Windows\0TEMP="+run.Root+"\0TMP="+run.Root+"\0USERPROFILE="+run.Root+"\0WINDIR=C:\\Windows\0\0");
    job=PrivateJob.CreateEmpty();if(job==null||!job.ConfigureFreshBase()||!state.Lease.Alive(state.Clock.ElapsedMilliseconds,false)||!job.AssignVerifiedSelf())throw new InvalidOperationException("native-policy-admission");
    state.Watchdog.Pulse(state.Clock.ElapsedMilliseconds);if(!state.Watchdog.Advance(WatchdogPhase.Unarmed,WatchdogPhase.Arming))Quarantine();
    // Publish/start the phase observer before the arm attempt, not after resume or stdout.
    Background(delegate{ObserveRuntime(state,job);});
    if(!job.ArmForVerifiedSelf()||!state.Watchdog.Advance(WatchdogPhase.Arming,WatchdogPhase.Armed))throw new InvalidOperationException("native-arm-unconfirmed");
    if(!state.Lease.Alive(state.Clock.ElapsedMilliseconds,false)||!state.Watchdog.BeginCreate())throw new InvalidOperationException("stop-before-create");
    child=CreatedChild.CreateSuspended(job,state.Lease,delegate{return state.Clock.ElapsedMilliseconds;},run.Node,"\""+run.Node+"\" \""+run.Worker+"\" --owned-native \""+run.Root+"\" "+run.Nonce,run.Root,environment,pipes);
    if(child==null){state.Watchdog.Quarantine();Quarantine();}
    if(!state.Watchdog.Publish(child)){child.WatchdogTerminateAndConfirm();Quarantine();}
    if(state.Watchdog.Stopped||!state.Lease.Alive(state.Clock.ElapsedMilliseconds,false))throw new InvalidOperationException("stop-after-create");pipes.AfterCreate();
    var childInput=pipes.TakeInput();var outStream=pipes.TakeOutput(false);var errStream=pipes.TakeOutput(true);
    Thread stdout=Background(delegate{state.Pump(outStream,Path.Combine(run.Root,"native-worker.stdout"),true);});Thread stderr=Background(delegate{state.Pump(errStream,Path.Combine(run.Root,"native-worker.stderr"),false);});
    var permit=VerifiedResumePermit.Grant(job,child);if(permit==null||!child.ResumeOnce(permit))throw new InvalidOperationException("resume-proof");
    Console.WriteLine("{\"type\":\"admitted\",\"hardPolicyVerified\":true}");Console.Out.Flush();
    state.Watchdog.Pulse(state.Clock.ElapsedMilliseconds);
    long lowRam=-1,highWrite=-1,highCpu=-1,lastAt=state.Clock.ElapsedMilliseconds,lastDirectory=-10000;ulong lastWrite=0;long idle,kernel,user;if(!Native.GetSystemTimes(out idle,out kernel,out user))throw new InvalidOperationException("system-cpu-unverified");
    Thread.Sleep(500);while(!child.ExitConfirmed(0)){
     long now=state.Clock.ElapsedMilliseconds;state.Watchdog.Pulse(now);
     if(!job.RuntimeProof(child,false))Quarantine();
     if(!state.Lease.Alive(now,state.Ready))state.Stop("owner-lease");if(!state.Ready&&now>10000)state.Stop("worker-ready-deadline");if(state.Ready&&now-Interlocked.Read(ref state.LastProgress)>20000)state.Stop("worker-progress-deadline");if(state.Ready&&now-Interlocked.Read(ref state.ReadyAt)>=run.Duration){state.DurationReached=true;state.Stop("duration-complete");}if(now-lastAt>5000)state.Stop("monitor-gap");
     NativeIo selfIo,childIo;if(!Native.GetProcessIoCounters(Native.GetCurrentProcess(),out selfIo)||!child.TryIo(out childIo))state.Stop("write-io-unverified");else{ulong write=checked(selfIo.WriteBytes+childIo.WriteBytes);if(write>8UL*1024*MiB)state.Stop("write-total");double rate=lastAt<now?(double)(write-lastWrite)*1000/(now-lastAt):0;if(rate>MiB){if(highWrite<0)highWrite=now;else if(now-highWrite>=10000)state.Stop("write-rate");}else highWrite=-1;lastWrite=write;}
     ulong ram=FreeRam();if(ram<4UL*1024*MiB){if(lowRam<0)lowRam=now;else if(now-lowRam>=10000)state.Stop("ram-low");}else lowRam=-1;
     long idleNext,kernelNext,userNext;if(!Native.GetSystemTimes(out idleNext,out kernelNext,out userNext))state.Stop("system-cpu-unverified");else{long total=kernelNext-kernel+userNext-user;if(total<=0||idleNext<idle)state.Stop("system-cpu-counter");else if(100.0*(total-(idleNext-idle))/total>80){if(highCpu<0)highCpu=now;else if(now-highCpu>=60000)state.Stop("system-cpu-high");}else highCpu=-1;idle=idleNext;kernel=kernelNext;user=userNext;}
     ProcessMemory selfMemory,nodeMemory;uint memorySize=(uint)Marshal.SizeOf(typeof(ProcessMemory));if(!Native.GetProcessMemoryInfo(Native.GetCurrentProcess(),out selfMemory,memorySize)||!Native.GetProcessMemoryInfo(child.CreatedInfo.Process,out nodeMemory,memorySize))state.Stop("rss-unverified");else if(selfMemory.WorkingSet.ToUInt64()+nodeMemory.WorkingSet.ToUInt64()>384UL*MiB)state.Stop("rss-limit");
     long cFree=new DriveInfo("C").AvailableFreeSpace;if(cFree<30L*1024*(long)MiB||new DriveInfo(rootDrive).AvailableFreeSpace<20L*1024*(long)MiB||cStart-cFree>4L*1024*(long)MiB)state.Stop("disk-low");
     if(now-lastDirectory>=10000){lastDirectory=now;if(DirectoryBytes(run.Root,512L*(long)MiB)>512L*(long)MiB||DirectoryBytes(Path.GetDirectoryName(run.Root),1536L*(long)MiB)>1536L*(long)MiB)state.Stop("output-size");}
     lastAt=now;if(state.Lease.Stopped)break;Thread.Sleep(500);
    }
    byte[] stop=Encoding.ASCII.GetBytes("STOP "+run.Nonce+"\n");try{childInput.Write(stop,0,stop.Length);childInput.Flush();}catch{}childInput.Dispose();
    bool exited=child.ExitConfirmed(5000);if(!exited){state.Stop("drain-timeout");exited=child.TerminateAndConfirm(5000);}if(!exited)Quarantine();
    if(!state.Watchdog.Advance(WatchdogPhase.Published,WatchdogPhase.Flushing))Quarantine();state.Watchdog.Pulse(state.Clock.ElapsedMilliseconds);
    bool pumped=stdout.Join(5000)&&stderr.Join(5000);uint exitCode;if(!Native.GetExitCodeProcess(child.CreatedInfo.Process,out exitCode))throw new InvalidOperationException("exit-code-unverified");
    if(!job.RuntimeProof(child,true))Quarantine();
    // Retire logically, retaining both immutable HANDLEs until terminal process
    // exit. The observer can still wait/contain through result and stdout flush;
    // no native HANDLE is closed/recycled underneath it on success or failure.
    string reason=state.StopReason??"worker-early-exit";if(!pumped||state.OutputFailed)reason="output-unconfirmed";else if(exitCode!=0||!state.Drained||!state.Closed)reason="worker-not-drained";
    WriteResult(run,reason,state.Clock.ElapsedMilliseconds,state.ReadyAt<0?0:state.Clock.ElapsedMilliseconds-state.ReadyAt,state.DurationReached,true,state.Drained,state.Closed,exitCode,true,true);Console.WriteLine("{\"type\":\"terminal-close\",\"reason\":\""+reason+"\"}");Console.Out.Flush();job.TerminalClose(state.Watchdog);return 0;
   }catch(InvalidOperationException error){
    if(state!=null)state.Stop("native-runtime-failure");
    if(job!=null&&state.Watchdog.Phase!=WatchdogPhase.Unarmed){if(child!=null&&!child.WatchdogTerminateAndConfirm())Quarantine();if(state.Watchdog.Decide()==WatchdogDecision.Quarantine||!job.SelfOnly())Quarantine();try{WriteResult(run,"native-runtime-failure",state.Clock.ElapsedMilliseconds,0,false,child!=null,false,false,2,false,true);}catch{Quarantine();}job.TerminalClose(state.Watchdog);Quarantine();}
    if(job!=null)job.CloseUnarmedOnly();Console.Error.WriteLine("{\"type\":\"refused\",\"reason\":\""+error.Message+"\"}");return 2;
   }catch{if(state!=null)state.Stop("native-runtime-failure");if(job!=null&&(job.PossiblyArmed||state.Watchdog.Phase!=WatchdogPhase.Unarmed))Quarantine();if(job!=null)job.CloseUnarmedOnly();Console.Error.WriteLine("{\"type\":\"refused\",\"reason\":\"native-runtime-failure\"}");return 2;}
   finally{if(pipes!=null)pipes.Dispose();if(environment!=IntPtr.Zero)Marshal.FreeHGlobal(environment);}
  }
 }
 public static int Main(string[] args){
  try{
   // Frozen bytes and heartbeat prove neither ExistingOperatorHost provenance nor
   // inclusion of a newly created owner helper in the original aggregate budget.
   // Reject before opening config or calling any Job API; keep wiring reviewable.
   if(args.Length==2&&args[0]=="--run"){Console.Error.WriteLine("{\"type\":\"refused\",\"reason\":\"caller-provenance-unverified\",\"nativeJobCalls\":0,\"nativeProcessCreates\":0}");return 2;}
   if((args.Length==2||args.Length==3)&&args[0]=="--admission")return RunNative(args[1],true,args.Length==3?args[2]:"F");
   if(args.Length==1&&args[0]=="--models"){RunModels();return 0;}
   if(args.Length==1&&args[0]=="--plan"){Console.WriteLine("{\"schema\":1,\"mode\":\"plan-only\",\"nativeEntry\":true,\"nativeJobEntryEnabled\":false,\"runtimeWired\":true,\"callerProvenanceVerified\":false,\"osAdmission\":false,\"longAcceptance\":false,\"variants\":[\"fresh-self-frozen-runtime\"],\"requiredReadback\":{\"cpuFlags\":5,\"cpuRate\":500,\"processMiB\":512,\"jobMiB\":640,\"selfVariantActiveProcesses\":2},\"unverified\":[\"actual-kernel-enforcement\",\"actual-ownerloss-and-terminal-close\",\"long-acceptance\"]}");return 0;}
   Console.Error.WriteLine("{\"schema\":1,\"code\":\"owned-controller-arguments-refused\",\"nativeEntry\":true}");return 2;
  }catch{Console.Error.WriteLine("{\"schema\":1,\"code\":\"owned-controller-input-or-model-failed\",\"nativeEntry\":true,\"check\":\""+failedModelCheck+"\",\"case\":"+cases+"}");return 3;}
 }
}
