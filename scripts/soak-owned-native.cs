// Review artifact for #394. Main exposes pure models/plan ONLY; no native runtime entry.
using System;
using System.Collections.Generic;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;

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
  readonly string nonce;readonly long startupDeadline;readonly object gate=new object();long sequence=-1,lastAt;volatile bool stopped;
  internal bool Stopped{get{return stopped;}}
  internal OwnerLease(string ownerNonce,long now,long startupMs){nonce=ownerNonce;lastAt=now;startupDeadline=checked(now+startupMs);}
  internal bool Heartbeat(string incoming,long next,long now){lock(gate){if(stopped||incoming!=nonce||next<=sequence||next<0||now<lastAt)return false;sequence=next;lastAt=now;return true;}}
  internal void Stop(){lock(gate){stopped=true;}}
  internal bool Alive(long now,bool ready){lock(gate){if(now<lastAt||now-lastAt>15000||(!ready&&now>startupDeadline))stopped=true;return !stopped;}}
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
 // Native interop review surface. It is deliberately unreachable from Main's allowed modes.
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
 }
 // Capability constructors are private and never accept external PIDs or persisted integer HANDLEs.
 private sealed class CreatedChild {
  private readonly NativeProcessInfo info;private readonly PrivateJob owner;private readonly OwnerLease lease;private readonly Func<long> clock;private readonly object gate=new object();private bool closed,resumeAttempted,terminateRequested;
  private CreatedChild(NativeProcessInfo value,PrivateJob job,OwnerLease ownerLease,Func<long> monotonicClock){info=value;owner=job;lease=ownerLease;clock=monotonicClock;}
  internal PrivateJob Owner{get{return owner;}}
  internal NativeProcessInfo CreatedInfo{get{return info;}}
  internal uint CurrentResumeFacts(PrivateJob expectedOwner){lock(gate){if(closed||resumeAttempted||terminateRequested||expectedOwner==null||!Object.ReferenceEquals(owner,expectedOwner)||lease.Stopped||!lease.Alive(clock(),false)||!RunningWaitStatus(Native.WaitForSingleObject(info.Process,0)))return 0;uint facts=expectedOwner.FactsFor(this);if(lease.Alive(clock(),false))facts|=ResumeLease;if(!lease.Stopped)facts|=ResumeStopClear;facts|=ResumeOpen;return facts;}}
  internal bool ResumeOnce(VerifiedResumePermit permit){lock(gate){if(closed||resumeAttempted||terminateRequested||permit==null||!permit.ConsumeFor(this)||lease.Stopped||!lease.Alive(clock(),false))return false;resumeAttempted=true;return Native.ResumeThread(info.Thread)==1;}}
  internal bool ExitConfirmed(uint timeout){lock(gate){return timeout<=5000&&!closed&&Native.WaitForSingleObject(info.Process,timeout)==0;}}
  internal bool TerminateAndConfirm(uint timeout){lock(gate){if(closed||timeout>5000)return false;if(ExitConfirmed(0))return true;if(!terminateRequested){terminateRequested=true;Native.TerminateProcess(info.Process,2);}return ExitConfirmed(timeout);}}
  internal bool TryIo(out NativeIo io){lock(gate){io=new NativeIo();return !closed&&Native.GetProcessIoCounters(info.Process,out io);}}
  internal void CloseAfterConfirmedExit(){lock(gate){if(closed||!ExitConfirmed(0))throw new InvalidOperationException("child-exit-unconfirmed");closed=true;Native.CloseHandle(info.Thread);Native.CloseHandle(info.Process);}}
  // Only a future separately reviewed frozen plan could call this private prototype; the current CLI cannot.
  internal static CreatedChild CreateSuspended(PrivateJob owner,OwnerLease lease,Func<long> clock,string executable,string command,string directory,IntPtr scrubbedEnvironment){
   if(owner==null||lease==null||clock==null||!lease.Alive(clock(),false)||scrubbedEnvironment==IntPtr.Zero||!Path.IsPathRooted(executable)||!Path.IsPathRooted(directory)||!owner.ReserveOnlyNode())return null;
   var startup=new NativeStartup{Size=(uint)Marshal.SizeOf(typeof(NativeStartup))};NativeProcessInfo pi;
   if(!Native.CreateProcessW(executable,new StringBuilder(command),IntPtr.Zero,IntPtr.Zero,false,0x4|0x400|0x08000000,scrubbedEnvironment,directory,ref startup,out pi))return null;
   if(pi.Process==IntPtr.Zero||pi.Thread==IntPtr.Zero)throw new InvalidOperationException("creation-capability-incomplete");return new CreatedChild(pi,owner,lease,clock);
  }
 }
 private sealed class PrivateJob {
  private readonly IntPtr handle;private readonly object gate=new object();private readonly PolicyLifecycle lifecycle=new PolicyLifecycle();private readonly bool fresh;
  bool closed{get{return lifecycle.Phase==PolicyPhase.Closed;}}
  private PrivateJob(IntPtr value){handle=value;fresh=true;}
  internal static PrivateJob CreateEmpty(){var h=Native.CreateJobObjectW(IntPtr.Zero,IntPtr.Zero);if(h==IntPtr.Zero)return null;uint flags;if(!Native.GetHandleInformation(h,out flags)||flags!=0){Native.CloseHandle(h);return null;}var result=new PrivateJob(h);if(!result.Census(new uint[0])){Native.CloseHandle(h);return null;}return result;}
  internal bool Census(uint[] expected){lock(gate){if(closed||expected.Length>2)return false;const int bytes=64;IntPtr data=Marshal.AllocHGlobal(bytes);try{uint returned;if(!Native.QueryInformationJobObject(handle,3,data,bytes,out returned)||returned>bytes||returned<8)return false;uint assigned=(uint)Marshal.ReadInt32(data),listed=(uint)Marshal.ReadInt32(data,4);if(assigned!=expected.Length||listed!=expected.Length||returned<8+expected.Length*IntPtr.Size)return false;var actual=new HashSet<ulong>();for(int i=0;i<expected.Length;i++)actual.Add((ulong)Marshal.ReadIntPtr(data,8+i*IntPtr.Size).ToInt64());if(actual.Count!=expected.Length)return false;foreach(uint id in expected)if(!actual.Contains(id))return false;return true;}finally{Marshal.FreeHGlobal(data);}}}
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
  // No armed Close method is exposed: final-close/IPC/lease/wiring requires a later reviewed native runtime.
 }
 static bool CurrentImageIsOwnExecutable(){var file=new StringBuilder(32768);uint count=Native.GetModuleFileNameW(IntPtr.Zero,file,(uint)file.Capacity);if(count==0||count>=file.Capacity)return false;string image=Path.GetFullPath(file.ToString()),assembly=Path.GetFullPath(typeof(OwnedSoakReview).Assembly.Location);return String.Equals(image,assembly,StringComparison.OrdinalIgnoreCase)&&String.Equals(Path.GetExtension(image),".exe",StringComparison.OrdinalIgnoreCase);}
 public static int Main(string[] args){
  try{
   if(args.Length==1&&args[0]=="--models"){RunModels();return 0;}
   if(args.Length==1&&args[0]=="--plan"){Console.WriteLine("{\"schema\":1,\"mode\":\"plan-only\",\"nativeEntry\":false,\"osAdmission\":false,\"longAcceptance\":false,\"variants\":[\"child-only-unresolved\",\"fresh-self-owner-proof-review\"],\"requiredReadback\":{\"cpuFlags\":5,\"cpuRate\":500,\"processMiB\":512,\"jobMiB\":640,\"selfVariantActiveProcesses\":2},\"unverified\":[\"caller-provenance\",\"source-to-runtime-pin\",\"ipc-and-stdio-handle-list\",\"terminal-close-and-ownerloss\",\"actual-resume-permit-enforcement\",\"actual-kernel-enforcement\"]}");return 0;}
   Console.Error.WriteLine("{\"schema\":1,\"code\":\"compile-model-review-only\",\"nativeEntry\":false}");return 2;
  }catch{Console.Error.WriteLine("{\"schema\":1,\"code\":\"model-review-failed\",\"nativeEntry\":false,\"check\":\""+failedModelCheck+"\",\"case\":"+cases+"}");return 3;}
 }
}
