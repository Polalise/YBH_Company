[CmdletBinding()]
param(
 [ValidateSet('Plan','Install')][string]$Mode='Plan',
 [string]$SdkRoot,
 [string]$EvidenceRoot,
 [string]$PlanFile,
 [string]$PlanSha256,
 [string]$ApprovedLicenseSha256
)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
Add-Type -AssemblyName System.IO.Compression.FileSystem
function Assert-ExternalF([string]$Target,[bool]$MustBeNew=$false){
 if(!$Target -or ![IO.Path]::IsPathFullyQualified($Target)){throw 'Absolute F path required'}
 $full=[IO.Path]::GetFullPath($Target)
 if($full -notmatch '^F:\\' -or $full.TrimEnd('\') -eq 'F:'){throw 'Dedicated F directory required'}
 if($MustBeNew -and (Test-Path -LiteralPath $full)){throw 'Destination must be new; existing data is preserved'}
 $current=$full
 while($current){
  if(Test-Path -LiteralPath $current){$item=Get-Item -LiteralPath $current -Force;if($item.Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Linked path refused'}}
  if(Test-Path -LiteralPath (Join-Path $current '.git')){throw 'Android installation and evidence must stay outside Git'}
  $parent=[IO.Directory]::GetParent($current);if(!$parent){break};$current=$parent.FullName
 }
 return $full
}
function Write-NewJson([string]$Target,$Value){$text=($Value|ConvertTo-Json -Depth 12)+"`n";[IO.File]::WriteAllText($Target,$text,[Text.UTF8Encoding]::new($false))}
function Sha-Bytes([byte[]]$Bytes,[string]$Algorithm='SHA256'){$h=[Security.Cryptography.HashAlgorithm]::Create($Algorithm);try{return [Convert]::ToHexString($h.ComputeHash($Bytes)).ToLowerInvariant()}finally{$h.Dispose()}}
function Read-Package($Xml,[string]$Id,[string]$Base,[string]$Target){
 $node=@($Xml.SelectNodes('//*[local-name()="remotePackage"]')|Where-Object {$_.path -eq $Id -and $_.SelectSingleNode('*[local-name()="channelRef"]').GetAttribute('ref') -eq 'channel-0'})
 if($node.Count -ne 1){throw 'Exactly one stable package required'};$node=$node[0]
 $license=$node.SelectSingleNode('*[local-name()="uses-license"]').GetAttribute('ref');if($license -ne 'android-sdk-license'){throw 'Unapproved package license'}
 $archives=@($node.SelectNodes('*[local-name()="archives"]/*[local-name()="archive"]')|Where-Object {$os=$_.SelectSingleNode('*[local-name()="host-os"]');!$os -or $os.InnerText -eq 'windows'})
 if($archives.Count -ne 1){throw 'Exactly one Windows archive required'}
 $complete=$archives[0].SelectSingleNode('*[local-name()="complete"]');$url=$complete.SelectSingleNode('*[local-name()="url"]').InnerText
 if($url -notmatch '^[a-zA-Z0-9_.-]+\.zip$'){throw 'Unexpected official archive path'}
 $checksum=$complete.SelectSingleNode('*[local-name()="checksum"]');if($checksum.GetAttribute('type') -ne 'sha1' -or $checksum.InnerText -notmatch '^[a-f0-9]{40}$'){throw 'Official SHA1 checksum required'}
 $revision=$node.SelectSingleNode('*[local-name()="revision"]');$version=(@($revision.ChildNodes|ForEach-Object {$_.InnerText}) -join '.')
 return [ordered]@{id=$Id;revision=$version;license=$license;url=$Base+$url;bytes=[long]$complete.SelectSingleNode('*[local-name()="size"]').InnerText;sha1=$checksum.InnerText;extractTo=$Target}
}
function Expand-BoundedArchive([string]$Zip,[string]$Destination,[long]$RemainingBytes){
 $archive=[IO.Compression.ZipFile]::OpenRead($Zip);$total=[long]0
 try{
  if($archive.Entries.Count -gt 100000){throw 'Archive entry budget exceeded'}
  foreach($entry in $archive.Entries){
   if($entry.FullName -match '(^[\\/]|(^|[\\/])\.\.([\\/]|$)|:)'){throw 'Archive path refused'}
   if((($entry.ExternalAttributes -shr 16) -band 0xF000) -eq 0xA000){throw 'Archive symlink refused'}
   $total+=$entry.Length;if($entry.Length -gt 8GB -or $total -gt $RemainingBytes){throw 'Expanded byte budget exceeded'}
   $target=[IO.Path]::GetFullPath((Join-Path $Destination $entry.FullName));if(!$target.StartsWith($Destination.TrimEnd('\')+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'Archive escaped destination'}
   if($entry.FullName.EndsWith('/')){[IO.Directory]::CreateDirectory($target)|Out-Null;continue}
   [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($target))|Out-Null
   if(Test-Path -LiteralPath $target){throw 'Archive overwrite refused'}
   $inputStream=$entry.Open();$outputStream=[IO.File]::Open($target,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
   try{$buffer=[byte[]]::new(65536);$copied=[long]0;while(($read=$inputStream.Read($buffer,0,$buffer.Length)) -gt 0){$copied+=$read;if($copied -gt $entry.Length -or $copied -gt 8GB){throw 'Actual expanded entry budget exceeded'};$outputStream.Write($buffer,0,$read)};if($copied -ne $entry.Length){throw 'Archive entry length mismatch'}}finally{$outputStream.Dispose();$inputStream.Dispose()}
  }
 }finally{$archive.Dispose()}
 return $total
}
try{
 if($Mode -eq 'Plan'){
  $SdkRoot=Assert-ExternalF $SdkRoot $true;$EvidenceRoot=Assert-ExternalF $EvidenceRoot $true
  if($SdkRoot.StartsWith($EvidenceRoot+'\',[StringComparison]::OrdinalIgnoreCase) -or $EvidenceRoot.StartsWith($SdkRoot+'\',[StringComparison]::OrdinalIgnoreCase) -or $SdkRoot -eq $EvidenceRoot){throw 'Separate SDK/evidence directories required'}
  [IO.Directory]::CreateDirectory($EvidenceRoot)|Out-Null;$owner=[guid]::NewGuid().ToString();[IO.File]::WriteAllText((Join-Path $EvidenceRoot '.ybh-android-owner'),$owner)
  $repos=@(@{name='repository.xml';url='https://dl.google.com/android/repository/repository2-3.xml'},@{name='google-apis.xml';url='https://dl.google.com/android/repository/sys-img/google_apis/sys-img2-3.xml'})
  $sources=@();$xmls=@()
  foreach($repo in $repos){$file=Join-Path $EvidenceRoot $repo.name;Invoke-WebRequest -Uri $repo.url -OutFile $file;[byte[]]$bytes=[IO.File]::ReadAllBytes($file);if($bytes.Length -gt 16MB){throw 'Repository budget exceeded'};$sources+=@{url=$repo.url;file=$repo.name;sha256=(Sha-Bytes $bytes)};$xmls+=,[xml][Text.Encoding]::UTF8.GetString($bytes)}
  $license=$xmls[0].SelectSingleNode('//*[local-name()="license" and @id="android-sdk-license"]').InnerText
  $imageLicense=$xmls[1].SelectSingleNode('//*[local-name()="license" and @id="android-sdk-license"]').InnerText
  if($license.Trim() -ne $imageLicense.Trim()){throw 'Package terms differ; user review required'}
  [byte[]]$licenseBytes=[Text.Encoding]::UTF8.GetBytes($license);[IO.File]::WriteAllBytes((Join-Path $EvidenceRoot 'android-sdk-license.txt'),$licenseBytes)
  $packages=@((Read-Package $xmls[0] 'emulator' 'https://dl.google.com/android/repository/' ''),(Read-Package $xmls[0] 'platform-tools' 'https://dl.google.com/android/repository/' ''),(Read-Package $xmls[1] 'system-images;android-35;google_apis;x86_64' 'https://dl.google.com/android/repository/sys-img/google_apis/' 'system-images/android-35/google_apis'))
  $archiveBytes=[long]0;foreach($package in $packages){$archiveBytes+=[long]$package['bytes']}
  $plan=[ordered]@{schema='ybh-android-sdk-install-plan/v1';owner=$owner;createdAt=[DateTime]::UtcNow.ToString('o');sdkRoot=$SdkRoot;evidenceRoot=$EvidenceRoot;sources=$sources;license=@{id='android-sdk-license';file='android-sdk-license.txt';sha256=(Sha-Bytes $licenseBytes);sdkmanagerSha1=(Sha-Bytes ([Text.Encoding]::UTF8.GetBytes($license.Trim())) 'SHA1')};packages=$packages;archiveBytes=$archiveBytes;scope='new isolated SDK only; no Java/Studio/AVD/daemon/virtualization/power changes; no license accepted by planning'}
  $file=Join-Path $EvidenceRoot 'install-plan.json';Write-NewJson $file $plan
  [pscustomobject]@{status='plan-only';plan=$file;planSha256=(Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLowerInvariant();licenseSha256=$plan.license.sha256;archiveBytes=$plan.archiveBytes}|ConvertTo-Json
 }else{
  $PlanFile=Assert-ExternalF $PlanFile
  if($PlanSha256 -notmatch '^[a-f0-9]{64}$' -or $ApprovedLicenseSha256 -notmatch '^[a-f0-9]{64}$' -or (Get-Item -LiteralPath $PlanFile).Length -gt 1MB -or (Get-FileHash -LiteralPath $PlanFile -Algorithm SHA256).Hash.ToLowerInvariant() -ne $PlanSha256){throw 'Exact immutable plan SHA256 required'}
  $plan=Get-Content -LiteralPath $PlanFile -Raw|ConvertFrom-Json
  if($plan.schema -ne 'ybh-android-sdk-install-plan/v1' -or $plan.license.id -ne 'android-sdk-license' -or $plan.license.sha256 -ne $ApprovedLicenseSha256){throw 'Explicit approval of exact Android SDK terms required'}
  $SdkRoot=Assert-ExternalF $plan.sdkRoot $true;$EvidenceRoot=Assert-ExternalF $plan.evidenceRoot
  if((Get-Content -LiteralPath (Join-Path $EvidenceRoot '.ybh-android-owner') -Raw) -ne $plan.owner -or [IO.Path]::GetDirectoryName($PlanFile) -ne $EvidenceRoot){throw 'Evidence ownership mismatch'}
  if((Get-FileHash -LiteralPath (Join-Path $EvidenceRoot 'android-sdk-license.txt') -Algorithm SHA256).Hash.ToLowerInvariant() -ne $ApprovedLicenseSha256){throw 'Terms changed after approval'}
  if(@($plan.packages).Count -ne 3 -or ($plan.packages.id -join '|') -ne 'emulator|platform-tools|system-images;android-35;google_apis;x86_64'){throw 'Fixed three package scope required'}
  foreach($package in $plan.packages){if($package.license -ne 'android-sdk-license' -or $package.sha1 -notmatch '^[a-f0-9]{40}$' -or $package.url -notmatch '^https://dl\.google\.com/android/repository/(sys-img/google_apis/)?[a-zA-Z0-9_.-]+\.zip$' -or $package.bytes -le 0 -or $package.bytes -gt 3GB -or $package.extractTo -notin @('','system-images/android-35/google_apis')){throw 'Package plan refused'}}
  [IO.Directory]::CreateDirectory($SdkRoot)|Out-Null;[IO.File]::WriteAllText((Join-Path $SdkRoot '.ybh-android-owner'),$plan.owner)
  $receipt=[ordered]@{schema='ybh-android-sdk-install/v1';owner=$plan.owner;planSha256=$PlanSha256;approvedLicenseSha256=$ApprovedLicenseSha256;status='partial';packages=@();avdCreated=$false;daemonStarted=$false}
  $receiptFile=Join-Path $EvidenceRoot 'installation.json';Write-NewJson $receiptFile $receipt
  $expandedTotal=[long]0
  foreach($package in $plan.packages){$zip=Join-Path $EvidenceRoot ([IO.Path]::GetFileName($package.url));if(Test-Path -LiteralPath $zip){throw 'Existing archive refused; preserve partial run and inspect it'};Invoke-WebRequest -Uri $package.url -OutFile $zip;if((Get-Item -LiteralPath $zip).Length -ne $package.bytes -or (Get-FileHash -LiteralPath $zip -Algorithm SHA1).Hash.ToLowerInvariant() -ne $package.sha1){throw 'Official archive byte/checksum mismatch'};$destination=if($package.extractTo){Join-Path $SdkRoot $package.extractTo}else{$SdkRoot};[IO.Directory]::CreateDirectory($destination)|Out-Null;$expanded=Expand-BoundedArchive $zip $destination (10GB-$expandedTotal);$expandedTotal+=$expanded;$receipt.packages+=@{id=$package.id;revision=$package.revision;sha1=$package.sha1;sha256=(Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant();archiveBytes=$package.bytes;expandedBytes=$expanded};Write-NewJson $receiptFile $receipt}
  foreach($required in @('emulator/emulator.exe','platform-tools/adb.exe','system-images/android-35/google_apis/x86_64/system.img')){if(!(Test-Path -LiteralPath (Join-Path $SdkRoot $required) -PathType Leaf)){throw 'Installed SDK layout mismatch'}}
  [IO.Directory]::CreateDirectory((Join-Path $SdkRoot 'licenses'))|Out-Null;[IO.File]::WriteAllText((Join-Path $SdkRoot 'licenses/android-sdk-license'),"`n"+$plan.license.sdkmanagerSha1+"`n",[Text.UTF8Encoding]::new($false));$receipt.status='installed-not-executed';Write-NewJson $receiptFile $receipt;$receipt|ConvertTo-Json -Depth 8
 }
}catch{[Console]::Error.WriteLine('{"error":"android-sdk-preparation-refused","status":"preserve-existing-and-partial-data"}');exit 1}
