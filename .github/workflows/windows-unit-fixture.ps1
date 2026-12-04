[CmdletBinding()]
param([Parameter(Mandatory)][ValidateSet('Preflight', 'Register', 'Run', 'Cleanup')][string] $Mode)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false

function Assert-HostedWindows {
    if ($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted' -or
        $env:RUNNER_OS -cne 'Windows' -or $env:RUNNER_ARCH -cne 'X64' -or
        -not [OperatingSystem]::IsWindows() -or
        [Runtime.InteropServices.RuntimeInformation]::ProcessArchitecture -ne 'X64') {
        throw 'The unit fixture requires a GitHub-hosted Windows x64 job.'
    }
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    try {
        $principal = [Security.Principal.WindowsPrincipal]::new($identity)
        if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
            throw 'The unit fixture requires an effective administrator token.'
        }
    } finally {
        $identity.Dispose()
    }
    $os = Get-CimInstance -ClassName Win32_OperatingSystem
    if ($os.ProductType -ne 3 -or [int] $os.BuildNumber -lt 26100) {
        throw 'The unit fixture requires Windows Server 2025 or later.'
    }
}

function Import-FixtureNativeMethods {
    # Pin ordinary entries by canonical path, volume serial and file ID.
    Add-Type -TypeDefinition @'
using System;
using System.ComponentModel;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using Microsoft.Win32.SafeHandles;

public static class UnitFixtureNative
{
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern uint QueryDosDevice(string name, StringBuilder target, uint length);
    [DllImport("mpr.dll", CharSet = CharSet.Unicode)]
    private static extern int WNetGetConnection(string name, StringBuilder remote, ref int length);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern SafeFileHandle CreateFile(string name, uint access, uint sharing,
        IntPtr security, uint disposition, uint flags, IntPtr template);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern uint GetFinalPathNameByHandle(SafeFileHandle file, StringBuilder path,
        uint length, uint flags);
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool GetFileInformationByHandle(SafeFileHandle file, out FileInfo info);
    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool SetFileInformationByHandle(SafeFileHandle file, int kind,
        ref byte information, uint size);
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool ConvertStringSecurityDescriptorToSecurityDescriptor(
        string descriptor, uint revision, out IntPtr pointer, IntPtr size);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool CreateDirectory(string name, ref SecurityAttributes attributes);
    [DllImport("kernel32.dll")]
    private static extern IntPtr LocalFree(IntPtr pointer);

    [StructLayout(LayoutKind.Sequential)]
    private struct FileInfo
    {
        public uint Attributes, CreationLow, CreationHigh, AccessLow, AccessHigh, WriteLow,
            WriteHigh, Volume, SizeHigh, SizeLow, Links, IndexHigh, IndexLow;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct SecurityAttributes
    {
        public int Size;
        public IntPtr Descriptor;
        public int InheritHandle;
    }

    public static string DosTarget(string name)
    {
        var target = new StringBuilder(32768);
        if (QueryDosDevice(name, target, (uint)target.Capacity) != 0)
            return target.ToString().Split('\0')[0];
        int error = Marshal.GetLastWin32Error();
        if (error == 2) return null; // ERROR_FILE_NOT_FOUND
        throw new Win32Exception(error, "QueryDosDevice failed for " + name);
    }

    public static bool HasNetworkDrive(string name)
    {
        var remote = new StringBuilder(32768);
        int length = remote.Capacity;
        int error = WNetGetConnection(name, remote, ref length);
        if (error == 0 || error == 1201) return true; // Connected or remembered/disconnected
        if (error == 2250) return false; // ERROR_NOT_CONNECTED
        throw new Win32Exception(error, "WNetGetConnection failed for " + name);
    }

    public static void CreatePrivateDirectory(string path, string sid)
    {
        IntPtr descriptor;
        string sddl = "D:P(A;OICI;FA;;;SY)(A;OICI;FA;;;" + sid + ")";
        if (!ConvertStringSecurityDescriptorToSecurityDescriptor(sddl, 1, out descriptor, IntPtr.Zero))
            throw new Win32Exception(Marshal.GetLastWin32Error(), "Invalid job directory ACL");
        try {
            var attributes = new SecurityAttributes {
                Size = Marshal.SizeOf(typeof(SecurityAttributes)), Descriptor = descriptor
            };
            if (!CreateDirectory(path, ref attributes))
                throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot create fresh job directory");
        } finally {
            LocalFree(descriptor);
        }
    }

    public sealed class Entry : IDisposable
    {
        private readonly SafeFileHandle handle;
        private readonly FileStream records;
        public string Id { get; private set; }

        public Entry(string path, bool directory, bool delete)
            : this(path, directory, delete, false, false) {}

        public static Entry OpenRecords(string path, bool create, bool delete)
        {
            return new Entry(path, false, delete, true, create);
        }

        private Entry(string path, bool directory, bool delete, bool recordFile, bool create)
        {
            const uint readAttributes = 0x80, deleteAccess = 0x10000, shareReadWrite = 3;
            const uint readWrite = 0xc0000000, shareRead = 1, writeThrough = 0x80000000;
            const uint createNew = 1, openExisting = 3, openReparsePoint = 0x200000, backupSemantics = 0x2000000;
            uint access = (recordFile ? readWrite : readAttributes) | (delete ? deleteAccess : 0);
            uint flags = openReparsePoint | backupSemantics | (recordFile ? writeThrough : 0);
            handle = CreateFile(path, access, recordFile ? shareRead : shareReadWrite,
                IntPtr.Zero, create ? createNew : openExisting, flags, IntPtr.Zero);
            try {
                if (handle.IsInvalid) throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot open " + path);
                FileInfo info;
                if (!GetFileInformationByHandle(handle, out info))
                    throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot identify " + path);
                if ((info.Attributes & 0x400) != 0 || ((info.Attributes & 0x10) != 0) != directory ||
                    (!directory && info.Links != 1))
                    throw new InvalidOperationException("Expected an ordinary single-link entry: " + path);
                var canonical = new StringBuilder(32768);
                uint length = GetFinalPathNameByHandle(handle, canonical, (uint)canonical.Capacity, 0);
                if (length == 0 || length >= canonical.Capacity ||
                    !String.Equals(canonical.ToString(), @"\\?\" + path, StringComparison.OrdinalIgnoreCase))
                    throw new InvalidOperationException("Path is not canonical: " + path);
                if (info.IndexHigh == 0 && info.IndexLow == 0)
                    throw new InvalidOperationException("Missing file ID: " + path);
                Id = String.Format("{0:x8}:{1:x8}{2:x8}", info.Volume, info.IndexHigh, info.IndexLow);
                if (recordFile)
                    records = new FileStream(handle, FileAccess.ReadWrite);
            } catch {
                handle.Dispose();
                throw;
            }
        }

        private byte[] RecordBytes()
        {
            if (records.Length > 262144)
                throw new InvalidDataException("Fixture records exceed the job metadata limit.");
            records.Position = 0;
            var data = new byte[(int)records.Length];
            int offset = 0;
            while (offset < data.Length) {
                int count = records.Read(data, offset, data.Length - offset);
                if (count == 0) throw new EndOfStreamException("Fixture records changed while reading.");
                offset += count;
            }
            return data;
        }

        public string ReadRecords()
        {
            byte[] data = RecordBytes();
            // A truncated final append has no committed frame.
            int length = Array.LastIndexOf(data, (byte)10) + 1;
            return new UTF8Encoding(false, true).GetString(data, 0, length);
        }

        public void AppendRecord(string json)
        {
            byte[] data = RecordBytes();
            int length = Array.LastIndexOf(data, (byte)10) + 1;
            records.Position = length;
            byte[] line = new UTF8Encoding(false, true).GetBytes(json + "\n");
            records.Write(line, 0, line.Length);
            records.SetLength(length + line.Length);
            records.Flush(true);
        }

        public void Delete()
        {
            // FileDispositionInfo marks the validated handle for deletion on close.
            byte disposition = 1;
            if (!SetFileInformationByHandle(handle, 4, ref disposition, 1))
                throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot delete owned entry");
        }

        public void Dispose()
        {
            if (records != null) records.Dispose();
            handle.Dispose();
        }
    }
}
'@
}

function Test-EntryPresent([string] $Path) {
    try {
        $null = [IO.File]::GetAttributes($Path)
        return $true
    } catch [IO.FileNotFoundException], [IO.DirectoryNotFoundException] {
        return $false
    }
}

function Assert-FAbsent {
    if ([UnitFixtureNative]::DosTarget('F:') -or [UnitFixtureNative]::DosTarget('Global\F:') -or
        [UnitFixtureNative]::HasNetworkDrive('F:') -or @(Get-PSDrive | Where-Object Name -EQ 'F').Count) {
        throw 'F: already exists in the DOS, network or PowerShell namespace.'
    }
    $remembered = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Network\F')
    if ($null -ne $remembered) {
        $remembered.Dispose()
        throw 'F: is a remembered network drive.'
    }
    if (@(Get-Partition | Where-Object { $_.DriveLetter -eq 'F' -or $_.AccessPaths -contains 'F:\' }).Count -or
        @(Get-Volume | Where-Object DriveLetter -EQ 'F').Count) {
        throw 'F: already belongs to a Windows partition or volume.'
    }
}

function Assert-LocalDirectory([string] $Path, [switch] $Ntfs) {
    if ($Path -notmatch '^[A-Za-z]:\\' -or $Path -match '^[Ff]:' -or
        [IO.Path]::GetFullPath($Path) -ine $Path) {
        throw "Expected a canonical local directory outside F: $Path"
    }
    $drive = [IO.DriveInfo]::new([IO.Path]::GetPathRoot($Path))
    if ($drive.DriveType -ne [IO.DriveType]::Fixed -or ($Ntfs -and $drive.DriveFormat -ne 'NTFS') -or
        [UnitFixtureNative]::DosTarget($drive.Name.Substring(0, 2)) -notmatch '^\\Device\\HarddiskVolume\d+$') {
        throw "Expected an ordinary fixed local volume for $Path"
    }
    for ($ancestor = [IO.DirectoryInfo]::new($Path); $null -ne $ancestor; $ancestor = $ancestor.Parent) {
        $entry = [UnitFixtureNative+Entry]::new($ancestor.FullName, $true, $false)
        $entry.Dispose()
    }
    return $drive
}

function Get-JobPaths {
    if ($env:GITHUB_RUN_ID -notmatch '^[0-9]{1,20}$' -or $env:GITHUB_RUN_ATTEMPT -notmatch '^[0-9]{1,10}$' -or
        $env:GITHUB_JOB -notmatch '^[A-Za-z0-9_-]{1,50}$') {
        throw 'Missing or invalid GitHub job identity.'
    }
    $runnerTempDrive = Assert-LocalDirectory $env:RUNNER_TEMP
    $temp = $env:RUNNER_TEMP.TrimEnd('\')
    # Hosted Windows images can put RUNNER_TEMP on a ReFS Dev Drive.
    if ($runnerTempDrive.DriveFormat -eq 'ReFS') {
        $windowsDirectory = [Environment]::GetFolderPath([Environment+SpecialFolder]::Windows)
        $temp = Join-Path $windowsDirectory 'Temp'
    }
    $null = Assert-LocalDirectory $temp -Ntfs
    $null = Assert-LocalDirectory $env:GITHUB_WORKSPACE
    $workspace = $env:GITHUB_WORKSPACE.TrimEnd('\') + '\'
    if (($temp + '\').StartsWith($workspace, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Fixture temp must be outside the workspace.'
    }
    $job = "$env:GITHUB_RUN_ID-$env:GITHUB_RUN_ATTEMPT-$env:GITHUB_JOB"
    return @{
        Job = $job
        Temp = $temp
        Receipt = (Join-Path $temp "ybh-ci-f-$job.receipt.jsonl")
    }
}

function Set-FixturePaths($Paths) {
    # Run, attempt and job already identify the holder path. Keep the random
    # nonce in the ownership records so preflight can validate the exact path.
    $directory = Join-Path $Paths.Temp "ybh-ci-f-$($Paths.Job)"
    $image = Join-Path $directory 'fixture.vhdx'
    if ($image -notmatch '^[A-Za-z]:\\[A-Za-z0-9_ .\\-]+\.vhdx$' -or $image.Length -ge 240) {
        throw 'The VHDX path cannot be represented unambiguously in DiskPart.'
    }
    $Paths.Directory = $directory
    $Paths.Image = $image
    $Paths.Script = Join-Path $directory 'create.txt'
    $Paths.Journal = Join-Path $directory 'owner.jsonl'
}

function Save-Receipt($Receipt, $State, [string] $Phase) {
    $State.Phase = $Phase
    $Receipt.AppendRecord(($State | ConvertTo-Json -Compress -Depth 6))
    Write-Host "Windows unit fixture receipt: $Phase"
}

function Read-Receipt($Paths, $Receipt) {
    $transitions = @{
        start = @('reserved')
        reserved = @('holder', 'cleaned')
        holder = @('journal', 'retiring')
        journal = @('active', 'retiring')
        active = @('retiring')
        retiring = @('cleaned')
        cleaned = @()
    }
    $state = $null
    $phase = 'start'
    foreach ($line in $Receipt.ReadRecords().Split([char[]] @(10), [StringSplitOptions]::RemoveEmptyEntries)) {
        $next = ConvertFrom-Json -InputObject $line -AsHashtable
        if ($next.Job -cne $Paths.Job -or $next.ReceiptId -cne $Receipt.Id -or
            $next.Nonce -cnotmatch '^[0-9a-f]{32}$' -or $next.Phase -cnotin $transitions[$phase] -or
            ($state -and ($next.Nonce -cne $state.Nonce -or
                ($state.DirectoryId -and $next.DirectoryId -cne $state.DirectoryId) -or
                ($state.JournalId -and $next.JournalId -cne $state.JournalId)))) {
            throw 'Job fixture receipt identity or phase is inconsistent.'
        }
        if (($next.Phase -in @('holder', 'journal', 'active', 'retiring') -and -not $next.DirectoryId) -or
            ($next.Phase -in @('journal', 'active') -and -not $next.JournalId) -or
            ($next.Phase -eq 'retiring' -and $phase -eq 'active' -and -not $next.Detached)) {
            throw 'Job fixture receipt lacks the identities required for its phase.'
        }
        $state = $next
        $phase = $next.Phase
    }
    if (-not $state) { throw 'No durable job fixture receipt was committed.' }
    Set-FixturePaths $Paths
    $Paths.Nonce = $state.Nonce
    return $state
}

function Open-FixtureJournal($Paths, $Owner) {
    $journal = [UnitFixtureNative+Entry]::OpenRecords($Paths.Journal, $false, $true)
    if ($journal.Id -cne $Owner.JournalId) {
        $journal.Dispose()
        throw 'The job fixture journal was replaced.'
    }
    return $journal
}

function Save-FixtureState($Journal, $State, [string] $Phase) {
    if ($Journal.Id -cne $State.JournalId) { throw 'Cannot write a replaced fixture journal.' }
    $State.Phase = $Phase
    $Journal.AppendRecord(($State | ConvertTo-Json -Compress -Depth 5))
    Write-Host "Windows unit fixture phase: $Phase"
}

function Read-FixtureState($Paths, $Owner, $Journal) {
    if ($Journal.Id -cne $Owner.JournalId) { throw 'Cannot read a replaced fixture journal.' }
    $state = $null
    $phases = @('owned', 'create', 'command', 'file', 'mount', 'initialize', 'partition',
        'format', 'assign', 'assigned', 'ready', 'detaching', 'detached')
    $previousPhase = -1
    foreach ($line in $Journal.ReadRecords().Split([char[]] @(10), [StringSplitOptions]::RemoveEmptyEntries)) {
        $state = ConvertFrom-Json -InputObject $line -AsHashtable
        $phaseIndex = [array]::IndexOf($phases, $state.Phase)
        if ($state.Job -cne $Paths.Job -or $state.Nonce -cne $Paths.Nonce -or
            $state.DirectoryId -cne $Owner.DirectoryId -or $state.JournalId -cne $Owner.JournalId -or
            $state.ImagePath -ine $Paths.Image -or
            ($previousPhase -eq -1 -and $phaseIndex -ne 0) -or $phaseIndex -le $previousPhase) {
            throw 'The fixture journal has inconsistent ownership or phase evidence.'
        }
        $previousPhase = $phaseIndex
    }
    if ($null -eq $state) { throw 'The fixture journal is empty.' }
    return $state
}

function Get-ExactImage($Paths) {
    $images = @(Get-DiskImage -ImagePath $Paths.Image -StorageType VHDx)
    if ($images.Count -ne 1 -or $images[0].ImagePath -ine $Paths.Image -or $images[0].Size -ne 2GB) {
        throw 'Cannot identify exactly one 2 GiB job-owned VHDX.'
    }
    return $images[0]
}

function Get-ExactDisk($Image, $State) {
    if (-not $Image.Attached -or $Image.DevicePath -notmatch '^\\\\\.\\PhysicalDrive\d+$') {
        throw 'The job-owned VHDX has an invalid attachment.'
    }
    $disks = @($Image | Get-Disk)
    if ($disks.Count -ne 1) { throw 'The image did not resolve to exactly one disk.' }
    $disk = $disks[0]
    if ($Image.DevicePath -ine "\\.\PhysicalDrive$($disk.Number)" -or $disk.IsBoot -or $disk.IsSystem -or
        $disk.Size -ne 2GB -or [string] $disk.BusType -notin @('File Backed Virtual', '15') -or
        [string]::IsNullOrWhiteSpace($disk.Path) -or [string]::IsNullOrWhiteSpace($disk.UniqueId) -or
        $State.PriorDiskPaths -contains $disk.Path -or $State.PriorDiskNumbers -contains $disk.Number -or
        $State.PriorDiskIds -contains $disk.UniqueId) {
        throw 'The image disk is not a new, non-system file-backed virtual disk.'
    }
    if ($State.DiskPath -and ($State.DiskPath -ine $disk.Path -or $State.DiskId -ine $disk.UniqueId -or
        $State.DevicePath -ine $Image.DevicePath -or $State.DiskNumber -ne $disk.Number)) {
        throw 'VHDX disk identity changed.'
    }
    if ($State.GptId -and ($disk.PartitionStyle -ne 'GPT' -or $State.GptId -ine $disk.Guid)) {
        throw 'VHDX GPT disk identity changed.'
    }
    return $disk
}

function Get-DataPartition($Disk, $State) {
    $partitions = @(Get-Partition | Where-Object DiskNumber -EQ $Disk.Number)
    $basicData = '{EBD0A0A2-B9E5-4433-87C0-68B6B72699C7}'
    $reserved = '{E3C9E316-0B5C-4DB8-817D-F92DF00215AE}'
    $data = @($partitions | Where-Object GptType -EQ $basicData)
    if ($data.Count -gt 1 -or @($partitions | Where-Object {
        $_.GptType -notin @($basicData, $reserved) -or $_.IsBoot -or $_.IsSystem
    }).Count) {
        throw 'Unexpected partition layout on the job-owned disk.'
    }
    if ($State.PartitionId -and ($data.Count -ne 1 -or $data[0].Guid -ine $State.PartitionId -or
        $data[0].PartitionNumber -ne $State.PartitionNumber -or $data[0].Offset -ne $State.PartitionOffset)) {
        throw 'VHDX partition identity changed.'
    }
    if ($data.Count) {
        if ([string]::IsNullOrWhiteSpace($data[0].Guid)) { throw 'Missing GPT partition GUID.' }
        return $data[0]
    }
}

function Get-PartitionVolume($Partition) {
    $volumes = @($Partition | Get-Volume)
    if ($volumes.Count -ne 1 -or $volumes[0].Path -notmatch '^\\\\\?\\Volume\{[0-9a-f-]{36}\}\\$') {
        throw 'The job-owned partition has no unique volume GUID path.'
    }
    return $volumes[0]
}

function Get-VolumeTarget([string] $VolumePath) {
    $target = [UnitFixtureNative]::DosTarget($VolumePath.Substring(4).TrimEnd('\'))
    if (-not $target) { throw 'The job-owned volume has no DOS device target.' }
    return $target
}

function Assert-AssignedVolume($State, $Partition) {
    $volume = Get-PartitionVolume $Partition
    $fPartition = @(Get-Partition | Where-Object DriveLetter -EQ 'F')
    $fVolume = @(Get-Volume | Where-Object DriveLetter -EQ 'F')
    if ($Partition.DriveLetter -ne 'F' -or $Partition.AccessPaths -notcontains 'F:\' -or
        $volume.FileSystem -ne 'NTFS' -or $volume.Path -ine $State.VolumePath -or
        (Get-VolumeTarget $volume.Path) -ine $State.VolumeTarget -or
        [UnitFixtureNative]::DosTarget('F:') -ine $State.VolumeTarget -or
        $fPartition.Count -ne 1 -or $fPartition[0].Guid -ine $State.PartitionId -or
        $fVolume.Count -ne 1 -or $fVolume[0].Path -ine $State.VolumePath) {
        throw 'F: does not resolve exclusively to the job-owned NTFS volume.'
    }
}

function Get-CreateCommand($Paths) {
    return ('create vdisk file="{0}" maximum=2048 type=expandable' -f $Paths.Image)
}

function Remove-ExactEntry([string] $Path, [string] $Id, [bool] $Directory) {
    $entry = [UnitFixtureNative+Entry]::new($Path, $Directory, $true)
    try {
        if ($entry.Id -cne $Id) { throw "Refusing to delete a replaced entry: $Path" }
        $entry.Delete()
    } finally {
        $entry.Dispose()
    }
    if (Test-EntryPresent $Path) { throw "Owned entry still exists: $Path" }
}

function Assert-DetachedVolume($State) {
    if ($State.VolumePath -and (@(Get-Volume | Where-Object Path -EQ $State.VolumePath).Count -or
        [UnitFixtureNative]::DosTarget($State.VolumePath.Substring(4).TrimEnd('\')) -or
        [UnitFixtureNative]::DosTarget('F:') -ieq $State.VolumeTarget -or
        [UnitFixtureNative]::DosTarget('Global\F:') -ieq $State.VolumeTarget)) {
        throw 'The job-owned volume or its F: mapping is still present.'
    }
    if ($State.PartitionId -and @(Get-Partition | Where-Object Guid -EQ $State.PartitionId).Count) {
        throw 'The job-owned partition is still present.'
    }
    if ($State.DiskPath -and @(Get-Disk | Where-Object {
        $_.Path -eq $State.DiskPath -or $_.UniqueId -eq $State.DiskId
    }).Count) {
        throw 'The job-owned disk is still present.'
    }
}

function Dismount-OwnedImage($Paths, $State, $Image, $Journal) {
    if (-not $State.MountRequested -or $State.Phase -eq 'detached') {
        throw 'Unexpected attachment of the job-owned VHDX.'
    }
    $disk = Get-ExactDisk $Image $State
    $partition = Get-DataPartition $disk $State
    $State.DiskPath = $disk.Path
    $State.DiskId = $disk.UniqueId
    $State.DiskNumber = $disk.Number
    $State.DevicePath = $Image.DevicePath
    if ($partition) {
        if (-not $State.PartitionRequested -or -not $State.GptId) {
            throw 'Unexpected partition on the attached image.'
        }
        $State.PartitionId = $partition.Guid
        $State.PartitionNumber = $partition.PartitionNumber
        $State.PartitionOffset = $partition.Offset
        if ($State.VolumePath) {
            $volume = Get-PartitionVolume $partition
            $target = Get-VolumeTarget $volume.Path
            if ($State.VolumePath -ine $volume.Path -or $State.VolumeTarget -ine $target) {
                throw 'VHDX volume identity changed.'
            }
        } elseif ($partition.DriveLetter -and $partition.DriveLetter -ne [char] 0) {
            throw 'An unrecorded drive letter appeared on the owned partition.'
        }
    }
    if ($State.Phase -ne 'detaching') { Save-FixtureState $Journal $State 'detaching' }
    # Select the exact owned image by path. Never select a disk by the letter F.
    Dismount-DiskImage -ImagePath $Paths.Image -StorageType VHDx
}

function Clear-OwnedStorage($Paths, $State, $Journal) {
    if (Test-EntryPresent $Paths.Image) {
        $file = [UnitFixtureNative+Entry]::new($Paths.Image, $false, $false)
        try {
            if ($file.Id -cne $State.FileId) { throw 'VHDX file ownership cannot be proved.' }
            $image = Get-ExactImage $Paths
            if ($image.Attached) {
                Dismount-OwnedImage $Paths $State $image $Journal
                if ((Get-ExactImage $Paths).Attached) { throw 'The owned VHDX is still attached.' }
            }
            Assert-DetachedVolume $State
            if ($State.Phase -ne 'detached') { Save-FixtureState $Journal $State 'detached' }
        } finally {
            $file.Dispose()
        }
        Remove-ExactEntry $Paths.Image $State.FileId $false
    } else {
        Assert-DetachedVolume $State
        if ($State.FileId -and $State.Phase -ne 'detached') {
            throw 'The image disappeared without a verified detach record.'
        }
    }
    if (Test-EntryPresent $Paths.Script) {
        $command = [UnitFixtureNative+Entry]::new($Paths.Script, $false, $false)
        try {
            $commandId = $command.Id
            if ($commandId -cne $State.CommandId -or
                [IO.File]::ReadAllText($Paths.Script).TrimEnd() -cne (Get-CreateCommand $Paths)) {
                throw 'DiskPart command file ownership cannot be proved.'
            }
        } finally {
            $command.Dispose()
        }
        Remove-ExactEntry $Paths.Script $commandId $false
    }
}

function Clear-Fixture($Paths, $Receipt) {
    $owner = Read-Receipt $Paths $Receipt
    if ($owner.Detached) { Assert-DetachedVolume $owner.Detached }
    $holderPresent = Test-EntryPresent $Paths.Directory
    if ($owner.Phase -eq 'cleaned') {
        if ($holderPresent) { throw 'A fixture holder appeared after verified cleanup.' }
        return
    }
    if (-not $holderPresent) {
        if ($owner.Phase -notin @('reserved', 'retiring')) {
            throw 'The recorded job holder disappeared before verified retirement.'
        }
        Save-Receipt $Receipt $owner 'cleaned'
        return
    }
    if (-not $owner.DirectoryId) { throw 'The fixture holder was created without a recorded identity.' }
    $directory = [UnitFixtureNative+Entry]::new($Paths.Directory, $true, $false)
    try {
        if ($directory.Id -cne $owner.DirectoryId) { throw 'The job fixture holder was replaced.' }
        $journal = $null
        try {
            if (Test-EntryPresent $Paths.Journal) {
                $journal = Open-FixtureJournal $Paths $owner
            } elseif ($owner.Phase -in @('journal', 'active')) {
                throw 'The recorded job journal disappeared before verified retirement.'
            }
            if ($owner.Phase -eq 'active') {
                $state = Read-FixtureState $Paths $owner $journal
                Clear-OwnedStorage $Paths $state $journal
                # Both the absence before any mount and the detached state after
                # a mount are checked above, before journal retirement.
                $owner.Detached = $state
            }
            $unexpected = @([IO.Directory]::EnumerateFileSystemEntries($Paths.Directory) |
                Where-Object { -not $journal -or $_ -ine $Paths.Journal })
            if ($unexpected.Count) { throw 'Unexpected entries remain in the job-owned directory.' }
            if ($owner.Phase -ne 'retiring') {
                # Durable outside the holder, even after both owned entries are gone.
                Save-Receipt $Receipt $owner 'retiring'
            }
            if ($journal) { $journal.Delete() }
        } finally {
            if ($journal) { $journal.Dispose() }
        }
    } finally {
        $directory.Dispose()
    }
    Remove-ExactEntry $Paths.Directory $owner.DirectoryId $true
    Save-Receipt $Receipt $owner 'cleaned'
    Write-Host 'Windows unit fixture cleaned up.'
}

function New-FixtureHolder($Paths, $Receipt, $Owner) {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    try {
        [UnitFixtureNative]::CreatePrivateDirectory($Paths.Directory, $identity.User.Value)
    } finally {
        $identity.Dispose()
    }
    $directory = [UnitFixtureNative+Entry]::new($Paths.Directory, $true, $false)
    try {
        $Owner.DirectoryId = $directory.Id
        Save-Receipt $Receipt $Owner 'holder'
        $journal = [UnitFixtureNative+Entry]::OpenRecords($Paths.Journal, $true, $false)
        try {
            $Owner.JournalId = $journal.Id
            Save-Receipt $Receipt $Owner 'journal'
            $state = @{
                Job = $Paths.Job; Nonce = $Paths.Nonce; DirectoryId = $directory.Id; ImagePath = $Paths.Image
                JournalId = $journal.Id; CommandId = ''; FileId = ''; MountRequested = $false
                DiskPath = ''; DiskId = ''; DevicePath = ''; DiskNumber = $null; GptId = ''
                PartitionRequested = $false; PartitionId = ''; PartitionNumber = $null; PartitionOffset = $null
                VolumePath = ''; VolumeTarget = ''
            }
            Save-FixtureState $journal $state 'owned'
            Save-Receipt $Receipt $Owner 'active'
        } finally {
            $journal.Dispose()
        }
    } finally {
        $directory.Dispose()
    }
}

function New-Fixture($Paths, [string] $DiskPart, $Receipt) {
    Assert-FAbsent
    $owner = Read-Receipt $Paths $Receipt
    if ($owner.Phase -ne 'reserved') { throw 'The job fixture receipt has already been used.' }
    New-FixtureHolder $Paths $Receipt $owner
    $directory = [UnitFixtureNative+Entry]::new($Paths.Directory, $true, $false)
    $journal = $null
    try {
        if ($directory.Id -cne $owner.DirectoryId) { throw 'The job fixture holder was replaced.' }
        $journal = Open-FixtureJournal $Paths $owner
        $state = Read-FixtureState $Paths $owner $journal
        if ($state.Phase -ne 'owned') { throw 'The job fixture holder has already been used.' }
        $before = @(Get-Disk)
        if ($before.Count -eq 0 -or (Test-EntryPresent $Paths.Image)) {
            throw 'Storage inventory is unavailable or the VHDX path already exists.'
        }
        $state.PriorDiskPaths = @($before.Path)
        $state.PriorDiskNumbers = @($before.Number)
        $state.PriorDiskIds = @($before.UniqueId)
        Save-FixtureState $journal $state 'create'
        $command = [IO.FileStream]::new($Paths.Script, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write)
        try {
            $command.Write([Text.Encoding]::ASCII.GetBytes((Get-CreateCommand $Paths) + [Environment]::NewLine))
        } finally {
            $command.Dispose()
        }
        $commandEntry = [UnitFixtureNative+Entry]::new($Paths.Script, $false, $false)
        try {
            $state.CommandId = $commandEntry.Id
            Save-FixtureState $journal $state 'command'
            & $DiskPart /s $Paths.Script
            if ($LASTEXITCODE -ne 0) { throw "DiskPart create failed with exit $LASTEXITCODE." }
        } finally {
            $commandEntry.Dispose()
        }
        $file = [UnitFixtureNative+Entry]::new($Paths.Image, $false, $false)
        try {
            $state.FileId = $file.Id
            Save-FixtureState $journal $state 'file'
            $image = Get-ExactImage $Paths
            if ($image.Attached -or $image.FileSize -le 0 -or $image.FileSize -ge $image.Size) {
                throw 'The newly created VHDX is not an unattached dynamic image.'
            }
            $state.MountRequested = $true
            Save-FixtureState $journal $state 'mount'
            Mount-DiskImage -ImagePath $Paths.Image -StorageType VHDx -Access ReadWrite -NoDriveLetter | Out-Null
            $image = Get-ExactImage $Paths
            $disk = Get-ExactDisk $image $state
            if ($disk.PartitionStyle -ne 'RAW' -or $disk.IsOffline -or $disk.IsReadOnly -or
                @(Get-Partition | Where-Object DiskNumber -EQ $disk.Number).Count) {
                throw 'The newly attached VHDX is not a writable empty RAW disk.'
            }
            $state.DiskPath = $disk.Path
            $state.DiskId = $disk.UniqueId
            $state.DiskNumber = $disk.Number
            $state.DevicePath = $image.DevicePath
            Save-FixtureState $journal $state 'initialize'
            Initialize-Disk -InputObject $disk -PartitionStyle GPT
            $disk = Get-ExactDisk (Get-ExactImage $Paths) $state
            if ($disk.PartitionStyle -ne 'GPT' -or [string]::IsNullOrWhiteSpace($disk.Guid) -or
                (Get-DataPartition $disk $state)) {
                throw 'The owned disk did not initialize as an empty GPT disk.'
            }
            $state.GptId = $disk.Guid
            $state.PartitionRequested = $true
            Save-FixtureState $journal $state 'partition'
            $created = New-Partition -InputObject $disk -UseMaximumSize
            $partition = Get-DataPartition (Get-ExactDisk (Get-ExactImage $Paths) $state) $state
            if (-not $partition -or $created.Guid -ine $partition.Guid -or
                ($partition.DriveLetter -and $partition.DriveLetter -ne [char] 0)) {
                throw 'The job-owned partition is missing or already has a drive letter.'
            }
            $state.PartitionId = $partition.Guid
            $state.PartitionNumber = $partition.PartitionNumber
            $state.PartitionOffset = $partition.Offset
            Save-FixtureState $journal $state 'format'
            Format-Volume -Partition $partition -FileSystem NTFS -NewFileSystemLabel 'YBH CI fixture' -Confirm:$false | Out-Null
            $partition = Get-DataPartition (Get-ExactDisk (Get-ExactImage $Paths) $state) $state
            $volume = Get-PartitionVolume $partition
            if ($volume.FileSystem -ne 'NTFS' -or ($volume.DriveLetter -and $volume.DriveLetter -ne [char] 0)) {
                throw 'The job-owned volume did not format as unlettered NTFS.'
            }
            $state.VolumePath = $volume.Path
            $state.VolumeTarget = Get-VolumeTarget $volume.Path
            Save-FixtureState $journal $state 'assign'
            Assert-FAbsent
            Add-PartitionAccessPath -InputObject $partition -AccessPath 'F:\'
            $partition = Get-DataPartition (Get-ExactDisk (Get-ExactImage $Paths) $state) $state
            Assert-AssignedVolume $state $partition
            Save-FixtureState $journal $state 'assigned'
            # Write through the proved volume path, even if the DOS letter changes.
            $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
            try {
                [UnitFixtureNative]::CreatePrivateDirectory(($state.VolumePath + 'CodexTemp'), $identity.User.Value)
            } finally {
                $identity.Dispose()
            }
            $parent = [UnitFixtureNative+Entry]::new('F:\CodexTemp', $true, $false)
            $parent.Dispose()
            Assert-AssignedVolume $state $partition
            Save-FixtureState $journal $state 'ready'
        } finally {
            $file.Dispose()
        }
    } finally {
        if ($journal) { $journal.Dispose() }
        $directory.Dispose()
    }
}

function Register-Fixture($Paths) {
    Set-FixturePaths $Paths
    $nonce = [guid]::NewGuid().ToString('N')
    $Paths.Nonce = $nonce
    $receipt = [UnitFixtureNative+Entry]::OpenRecords($Paths.Receipt, $true, $false)
    try {
        $owner = @{
            Job = $Paths.Job; Nonce = $nonce; ReceiptId = $receipt.Id
            DirectoryId = ''; JournalId = ''; Detached = $null
        }
        Save-Receipt $receipt $owner 'reserved'
    } finally {
        $receipt.Dispose()
    }
}

Assert-HostedWindows
Import-FixtureNativeMethods
# Use native CIM objects throughout. Windows PowerShell compatibility would
# create temporary proxy files and return deserialized Storage objects.
Import-Module Storage -SkipEditionCheck
$paths = Get-JobPaths
$tempHandle = [UnitFixtureNative+Entry]::new($paths.Temp, $true, $false)
$receipt = $null
try {
    if ($Mode -eq 'Cleanup') {
        try {
            $receipt = [UnitFixtureNative+Entry]::OpenRecords($paths.Receipt, $false, $false)
            Clear-Fixture $paths $receipt
        } catch {
            Write-Host "::error::Windows unit fixture cleanup failed. Job receipt: $($paths.Receipt)"
            throw
        }
        return
    }

    if ($Mode -eq 'Register') {
        Register-Fixture $paths
        return
    }

    $diskPart = Join-Path ([Environment]::SystemDirectory) 'diskpart.exe'
    $null = Get-Command -CommandType Application -Name $diskPart
    $null = Get-Command -Name Get-Disk, Get-DiskImage, Get-Partition, Get-Volume, Mount-DiskImage,
        Initialize-Disk, New-Partition, Format-Volume, Add-PartitionAccessPath, Dismount-DiskImage
    Assert-FAbsent
    if (([IO.DriveInfo]::new([IO.Path]::GetPathRoot($paths.Temp))).AvailableFreeSpace -lt 4GB) {
        throw 'The VHDX requires 2 GiB of capacity plus 2 GiB of free host reserve.'
    }
    if ($Mode -eq 'Preflight') {
        Set-FixturePaths $paths
        return
    }

    $receipt = [UnitFixtureNative+Entry]::OpenRecords($paths.Receipt, $false, $false)
    $unitExit = $null
    $failure = $null
    try {
        New-Fixture $paths $diskPart $receipt
        yarn test
        $unitExit = $LASTEXITCODE
    } catch {
        $failure = $_
    } finally {
        try {
            Clear-Fixture $paths $receipt
        } catch {
            Write-Host "::error::Windows unit fixture cleanup failed. Job receipt: $($paths.Receipt)"
            if ($failure -or ($null -ne $unitExit -and $unitExit -ne 0)) {
                Write-Error -ErrorRecord $_ -ErrorAction Continue
            } else {
                throw
            }
        }
    }
    if ($failure) { throw $failure }
    exit $unitExit
} finally {
    if ($receipt) { $receipt.Dispose() }
    $tempHandle.Dispose()
}
