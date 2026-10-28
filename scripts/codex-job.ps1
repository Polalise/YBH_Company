param([Parameter(Mandatory=$true)][string]$Executable,[Parameter(Mandatory=$true)][string]$WorkDir)
$ErrorActionPreference='Stop'
# The handle belongs only to this worker. Closing it, including on worker crash,
# terminates every descendant. No saved PID is ever used as a kill target.
Add-Type -TypeDefinition @'
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Threading;
public static class OfficeCodexJob {
 [StructLayout(LayoutKind.Sequential)] struct Basic {public long PerProcessUserTimeLimit,PerJobUserTimeLimit;public uint LimitFlags;public UIntPtr MinimumWorkingSetSize,MaximumWorkingSetSize;public uint ActiveProcessLimit;public UIntPtr Affinity;public uint PriorityClass,SchedulingClass;}
 [StructLayout(LayoutKind.Sequential)] struct Io {public ulong ReadOperationCount,WriteOperationCount,OtherOperationCount,ReadTransferCount,WriteTransferCount,OtherTransferCount;}
 [StructLayout(LayoutKind.Sequential)] struct Extended {public Basic BasicLimitInformation;public Io IoInfo;public UIntPtr ProcessMemoryLimit,JobMemoryLimit,PeakProcessMemoryUsed,PeakJobMemoryUsed;}
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode)] static extern IntPtr CreateJobObject(IntPtr attrs,string name);
 [DllImport("kernel32.dll")] static extern bool SetInformationJobObject(IntPtr job,int cls,ref Extended info,uint size);
 [DllImport("kernel32.dll")] static extern bool AssignProcessToJobObject(IntPtr job,IntPtr process);
 [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
 static void CloseJob(ref IntPtr job) {var h=Interlocked.Exchange(ref job,IntPtr.Zero);if(h!=IntPtr.Zero)CloseHandle(h);}
 public static int Run(string executable,string cwd) {
  Console.InputEncoding=new UTF8Encoding(false);Console.OutputEncoding=new UTF8Encoding(false);
  var job=CreateJobObject(IntPtr.Zero,null);if(job==IntPtr.Zero)return 80;
  var info=new Extended();info.BasicLimitInformation.LimitFlags=0x2000;
  if(!SetInformationJobObject(job,9,ref info,(uint)Marshal.SizeOf(info))){CloseJob(ref job);return 81;}
  var p=new Process();p.StartInfo=new ProcessStartInfo(executable,"app-server -c notify=[] -c features.apps=false -c features.plugins=false -c features.hooks=false -c features.multi_agent=false -c web_search=disabled") {
   WorkingDirectory=cwd,UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=new UTF8Encoding(false),StandardErrorEncoding=new UTF8Encoding(false)
  };
  p.OutputDataReceived+=(s,e)=>{if(e.Data!=null)Console.Out.WriteLine(e.Data);};
  p.ErrorDataReceived+=(s,e)=>{}; // Do not copy provider stderr, prompts or secrets.
  try {
   p.Start();if(!AssignProcessToJobObject(job,p.Handle)){p.Kill();return 82;}
   p.BeginOutputReadLine();p.BeginErrorReadLine();p.StandardInput.AutoFlush=true;
   Console.Out.WriteLine("{\"method\":\"office/jobReady\"}");Console.Out.Flush();
   Task.Run(()=>{try{string line;while((line=Console.In.ReadLine())!=null)p.StandardInput.WriteLine(line);}catch{}finally{CloseJob(ref job);}});
   p.WaitForExit();return p.ExitCode;
  } finally {CloseJob(ref job);p.Dispose();}
 }
}
'@
exit [OfficeCodexJob]::Run($Executable,$WorkDir)
