[CmdletBinding()]
param([Parameter(Mandatory)][ValidateSet('Preflight', 'Run', 'Cleanup')][string] $Mode)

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
        public string Id { get; private set; }

        public Entry(string path, bool directory, bool delete)
        {
            const uint readAttributes = 0x80, deleteAccess = 0x10000, shareReadWrite = 3;
            const uint openExisting = 3, openReparsePoint = 0x200000, backupSemantics = 0x2000000;
            handle = CreateFile(path, readAttributes | (delete ? deleteAccess : 0), shareReadWrite,
                IntPtr.Zero, openExisting, openReparsePoint | backupSemantics, IntPtr.Zero);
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
            } catch {
                handle.Dispose();
                throw;
            }
        }

        public void Delete()
        {
            // FileDispositionInfo marks the validated handle for deletion on close.
            byte disposition = 1;
            if (!SetFileInformationByHandle(handle, 4, ref disposition, 1))
                throw new Win32Exception(Marshal.GetLastWin32Error(), "Cannot delete owned entry");
        }

        public void Dispose() { handle.Dispose(); }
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
    $null = Assert-LocalDirectory $env:RUNNER_TEMP -Ntfs
    $null = Assert-LocalDirectory $env:GITHUB_WORKSPACE
    $temp = $env:RUNNER_TEMP.TrimEnd('\')
    $workspace = $env:GITHUB_WORKSPACE.TrimEnd('\') + '\'
    if (($temp + '\').StartsWith($workspace, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Runner temp must be outside the workspace.'
    }
    $job = "$env:GITHUB_RUN_ID-$env:GITHUB_RUN_ATTEMPT-$env:GITHUB_JOB"
    if ($Mode -eq 'Preflight') {
        $nonce = [guid]::NewGuid().ToString('N')
    } elseif ($env:CI_F_FIXTURE_NONCE -cmatch '^[0-9a-f]{32}$') {
        $nonce = $env:CI_F_FIXTURE_NONCE
    } else {
        throw 'The preflight nonce is missing or invalid.'
    }
    $directory = Join-Path $temp "ybh-ci-f-$job-$nonce"
    $image = Join-Path $directory 'fixture.vhdx'
    if ($image -notmatch '^[A-Za-z]:\\[A-Za-z0-9_ .\\-]+\.vhdx$' -or $image.Length -ge 240) {
        throw 'The VHDX path cannot be represented unambiguously in DiskPart.'
    }
    return @{
        Job = $job
        Nonce = $nonce
        Temp = $temp
        Directory = $directory
        Image = $image
        Script = (Join-Path $directory 'create.txt')
        Journal = (Join-Path $directory 'owner.jsonl')
    }
}

function Save-FixtureState($Paths, $State, [string] $Phase) {
    $State.Phase = $Phase
    $line = ($State | ConvertTo-Json -Compress -Depth 5) + [Environment]::NewLine
    $fileMode = if ($Phase -eq 'owned') { [IO.FileMode]::CreateNew } else { [IO.FileMode]::Append }
    $stream = [IO.FileStream]::new($Paths.Journal, $fileMode, [IO.FileAccess]::Write,
        [IO.FileShare]::Read, 4096, [IO.FileOptions]::WriteThrough)
    try {
        $stream.Write([Text.Encoding]::UTF8.GetBytes($line))
        $stream.Flush($true)
    } finally {
        $stream.Dispose()
    }
    Write-Host "Windows unit fixture phase: $Phase"
}

function Read-FixtureState($Paths, [string] $DirectoryId) {
    $journal = [UnitFixtureNative+Entry]::new($Paths.Journal, $false, $false)
    try {
        $state = $null
        $phases = @('owned', 'create', 'command', 'file', 'mount', 'initialize', 'partition',
            'format', 'assign', 'assigned', 'ready', 'detaching', 'detached')
        $previousPhase = -1
        foreach ($line in [IO.File]::ReadLines($Paths.Journal)) {
            $state = ConvertFrom-Json -InputObject $line -AsHashtable
            $phaseIndex = [array]::IndexOf($phases, $state.Phase)
            if ($state.Job -cne $Paths.Job -or $state.Nonce -cne $Paths.Nonce -or
                $state.DirectoryId -cne $DirectoryId -or $state.ImagePath -ine $Paths.Image -or
                ($previousPhase -eq -1 -and $phaseIndex -ne 0) -or $phaseIndex -le $previousPhase) {
                throw 'The fixture journal has inconsistent ownership or phase evidence.'
            }
            $previousPhase = $phaseIndex
        }
        if ($null -eq $state) { throw 'The fixture journal is empty.' }
        return $state
    } finally {
        $journal.Dispose()
    }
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

function Dismount-OwnedImage($Paths, $State, $Image) {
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
    if ($State.Phase -ne 'detaching') { Save-FixtureState $Paths $State 'detaching' }
    # Select the exact owned image by path. Never select a disk by the letter F.
    Dismount-DiskImage -ImagePath $Paths.Image -StorageType VHDx
}

function Clear-Fixture($Paths) {
    if (-not (Test-EntryPresent $Paths.Directory)) {
        throw 'The registered fixture holder disappeared before cleanup was verified.'
    }
    $directory = [UnitFixtureNative+Entry]::new($Paths.Directory, $true, $false)
    try {
        $state = Read-FixtureState $Paths $directory.Id
        if (Test-EntryPresent $Paths.Image) {
            $file = [UnitFixtureNative+Entry]::new($Paths.Image, $false, $false)
            try {
                if ($file.Id -cne $state.FileId) { throw 'VHDX file ownership cannot be proved.' }
                $image = Get-ExactImage $Paths
                if ($image.Attached) {
                    Dismount-OwnedImage $Paths $state $image
                    if ((Get-ExactImage $Paths).Attached) { throw 'The owned VHDX is still attached.' }
                }
                Assert-DetachedVolume $state
                if ($state.Phase -ne 'detached') { Save-FixtureState $Paths $state 'detached' }
            } finally {
                $file.Dispose()
            }
            Remove-ExactEntry $Paths.Image $state.FileId $false
        } else {
            Assert-DetachedVolume $state
            if ($state.FileId -and $state.Phase -ne 'detached') {
                throw 'The image disappeared without a verified detach record.'
            }
        }
        if (Test-EntryPresent $Paths.Script) {
            $command = [UnitFixtureNative+Entry]::new($Paths.Script, $false, $false)
            try {
                $commandId = $command.Id
                if ($commandId -cne $state.CommandId -or
                    [IO.File]::ReadAllText($Paths.Script).TrimEnd() -cne (Get-CreateCommand $Paths)) {
                    throw 'DiskPart command file ownership cannot be proved.'
                }
            } finally {
                $command.Dispose()
            }
            Remove-ExactEntry $Paths.Script $commandId $false
        }
        $entries = @([IO.Directory]::EnumerateFileSystemEntries($Paths.Directory))
        if ($entries.Count -ne 1 -or $entries[0] -ine $Paths.Journal) {
            throw 'Unexpected entries remain in the job-owned directory.'
        }
        $journal = [UnitFixtureNative+Entry]::new($Paths.Journal, $false, $false)
        $journalId = $journal.Id
        $journal.Dispose()
        Remove-ExactEntry $Paths.Journal $journalId $false
    } finally {
        $directory.Dispose()
    }
    Remove-ExactEntry $Paths.Directory $state.DirectoryId $true
    Write-Host 'Windows unit fixture cleaned up.'
}

function New-FixtureHolder($Paths) {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    try {
        $sid = $identity.User.Value
        [UnitFixtureNative]::CreatePrivateDirectory($Paths.Directory, $sid)
    } finally {
        $identity.Dispose()
    }
    $directory = [UnitFixtureNative+Entry]::new($Paths.Directory, $true, $false)
    try {
        $state = @{
            Job = $Paths.Job; Nonce = $Paths.Nonce; DirectoryId = $directory.Id; ImagePath = $Paths.Image
            CommandId = ''; FileId = ''; MountRequested = $false; DiskPath = ''; DiskId = ''; DevicePath = ''
            DiskNumber = $null; GptId = ''; PartitionRequested = $false; PartitionId = ''
            PartitionNumber = $null; PartitionOffset = $null
            VolumePath = ''; VolumeTarget = ''
        }
        Save-FixtureState $Paths $state 'owned'
    } finally {
        $directory.Dispose()
    }
}

function New-Fixture($Paths, [string] $DiskPart) {
    Assert-FAbsent
    $directory = [UnitFixtureNative+Entry]::new($Paths.Directory, $true, $false)
    try {
        $state = Read-FixtureState $Paths $directory.Id
        if ($state.Phase -ne 'owned') { throw 'The job fixture holder has already been used.' }
        $before = @(Get-Disk)
        if ($before.Count -eq 0 -or (Test-EntryPresent $Paths.Image)) {
            throw 'Storage inventory is unavailable or the VHDX path already exists.'
        }
        $state.PriorDiskPaths = @($before.Path)
        $state.PriorDiskNumbers = @($before.Number)
        $state.PriorDiskIds = @($before.UniqueId)
        Save-FixtureState $Paths $state 'create'
        $command = [IO.FileStream]::new($Paths.Script, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write)
        try {
            $command.Write([Text.Encoding]::ASCII.GetBytes((Get-CreateCommand $Paths) + [Environment]::NewLine))
        } finally {
            $command.Dispose()
        }
        $commandEntry = [UnitFixtureNative+Entry]::new($Paths.Script, $false, $false)
        try {
            $state.CommandId = $commandEntry.Id
            Save-FixtureState $Paths $state 'command'
            & $DiskPart /s $Paths.Script
            if ($LASTEXITCODE -ne 0) { throw "DiskPart create failed with exit $LASTEXITCODE." }
        } finally {
            $commandEntry.Dispose()
        }
        $file = [UnitFixtureNative+Entry]::new($Paths.Image, $false, $false)
        try {
            $state.FileId = $file.Id
            Save-FixtureState $Paths $state 'file'
            $image = Get-ExactImage $Paths
            if ($image.Attached -or $image.FileSize -le 0 -or $image.FileSize -ge $image.Size) {
                throw 'The newly created VHDX is not an unattached dynamic image.'
            }
            $state.MountRequested = $true
            Save-FixtureState $Paths $state 'mount'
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
            Save-FixtureState $Paths $state 'initialize'
            Initialize-Disk -InputObject $disk -PartitionStyle GPT
            $disk = Get-ExactDisk (Get-ExactImage $Paths) $state
            if ($disk.PartitionStyle -ne 'GPT' -or [string]::IsNullOrWhiteSpace($disk.Guid) -or
                (Get-DataPartition $disk $state)) {
                throw 'The owned disk did not initialize as an empty GPT disk.'
            }
            $state.GptId = $disk.Guid
            $state.PartitionRequested = $true
            Save-FixtureState $Paths $state 'partition'
            $created = New-Partition -InputObject $disk -UseMaximumSize
            $partition = Get-DataPartition (Get-ExactDisk (Get-ExactImage $Paths) $state) $state
            if (-not $partition -or $created.Guid -ine $partition.Guid -or
                ($partition.DriveLetter -and $partition.DriveLetter -ne [char] 0)) {
                throw 'The job-owned partition is missing or already has a drive letter.'
            }
            $state.PartitionId = $partition.Guid
            $state.PartitionNumber = $partition.PartitionNumber
            $state.PartitionOffset = $partition.Offset
            Save-FixtureState $Paths $state 'format'
            Format-Volume -Partition $partition -FileSystem NTFS -NewFileSystemLabel 'YBH CI fixture' -Confirm:$false | Out-Null
            $partition = Get-DataPartition (Get-ExactDisk (Get-ExactImage $Paths) $state) $state
            $volume = Get-PartitionVolume $partition
            if ($volume.FileSystem -ne 'NTFS' -or ($volume.DriveLetter -and $volume.DriveLetter -ne [char] 0)) {
                throw 'The job-owned volume did not format as unlettered NTFS.'
            }
            $state.VolumePath = $volume.Path
            $state.VolumeTarget = Get-VolumeTarget $volume.Path
            Save-FixtureState $Paths $state 'assign'
            Assert-FAbsent
            Add-PartitionAccessPath -InputObject $partition -AccessPath 'F:\'
            $partition = Get-DataPartition (Get-ExactDisk (Get-ExactImage $Paths) $state) $state
            Assert-AssignedVolume $state $partition
            Save-FixtureState $Paths $state 'assigned'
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
            Save-FixtureState $Paths $state 'ready'
        } finally {
            $file.Dispose()
        }
    } finally {
        $directory.Dispose()
    }
}

function Set-FixtureStepOutput($Paths, [string] $Value) {
    $outputPath = $env:GITHUB_OUTPUT
    $outputRoot = Join-Path $Paths.Temp '_runner_file_commands'
    if ([IO.Path]::GetDirectoryName($outputPath) -ine $outputRoot) {
        throw 'The GitHub step output file is outside its runner temp directory.'
    }
    $output = [UnitFixtureNative+Entry]::new($outputPath, $false, $false)
    try {
        Add-Content -LiteralPath $outputPath -Value $Value -Encoding utf8
    } finally {
        $output.Dispose()
    }
}

Assert-HostedWindows
Import-FixtureNativeMethods
# Use native CIM objects throughout. Windows PowerShell compatibility would
# create temporary proxy files and return deserialized Storage objects.
Import-Module Storage -SkipEditionCheck
$paths = Get-JobPaths
$tempHandle = [UnitFixtureNative+Entry]::new($paths.Temp, $true, $false)
try {
    if ($Mode -eq 'Cleanup') {
        try {
            Clear-Fixture $paths
        } catch {
            Write-Host "::error::Windows unit fixture cleanup failed. Owned directory: $($paths.Directory)"
            throw
        }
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
        Assert-FAbsent
        New-FixtureHolder $paths
        Set-FixtureStepOutput $paths "nonce=$($paths.Nonce)"
        return
    }

    $unitExit = $null
    $failure = $null
    try {
        New-Fixture $paths $diskPart
        yarn test
        $unitExit = $LASTEXITCODE
    } catch {
        $failure = $_
    } finally {
        try {
            Clear-Fixture $paths
            Set-FixtureStepOutput $paths 'cleaned=true'
        } catch {
            Write-Host "::error::Windows unit fixture cleanup failed. Owned directory: $($paths.Directory)"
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
    $tempHandle.Dispose()
}
