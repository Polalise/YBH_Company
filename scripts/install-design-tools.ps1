param(
  [ValidateSet('all','blender','krita','tiled','lessmsi')][string]$Tool = 'all',
  [string]$InstallRoot = (Join-Path $env:LOCALAPPDATA 'YBH-DesignTools')
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$toolLock = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'design-tools.lock.json') | ConvertFrom-Json
$InstallRoot = [IO.Path]::GetFullPath($InstallRoot)
New-Item -ItemType Directory -Path $InstallRoot -Force | Out-Null
$downloads = Join-Path $InstallRoot 'downloads'
New-Item -ItemType Directory -Path $downloads -Force | Out-Null
foreach ($entry in $toolLock.tools) {
  if ($Tool -ne 'all' -and $Tool -ne $entry.id -and -not ($Tool -eq 'tiled' -and $entry.id -eq 'lessmsi')) { continue }
  $archive = Join-Path $downloads $entry.file
  $target = Join-Path $InstallRoot ($entry.id + '-' + $entry.version)
  $receipt = Join-Path $InstallRoot ($entry.id + '.json')
  if (Test-Path -LiteralPath $receipt) {
    $existing = Get-Content -Raw -LiteralPath $receipt | ConvertFrom-Json
    if ($existing.version -eq $entry.version -and $existing.sha256 -eq $entry.sha256 -and (Test-Path -LiteralPath $existing.executable)) {
      Write-Output ("Already installed: " + $existing.executable)
      continue
    }
    throw ("Existing receipt differs; inspect before changing: " + $receipt)
  }
  if (-not (Test-Path -LiteralPath $archive)) {
    Write-Output ("Downloading " + $entry.id + " " + $entry.version)
    & curl.exe --fail --location --silent --show-error --max-time 600 --output $archive $entry.url
    if ($LASTEXITCODE -ne 0) { throw ("Download failed: " + $entry.url) }
  }
  $actual = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($actual -ne $entry.sha256) { throw ("SHA256 mismatch, archive not executed: " + $archive) }
  if (Test-Path -LiteralPath $target) {
    if (@(Get-ChildItem -LiteralPath $target -Force).Count -ne 0) { throw ("Non-empty target without receipt; inspect partial installation: " + $target) }
  } else { New-Item -ItemType Directory -Path $target | Out-Null }
  if ($entry.type -eq 'zip') {
    Expand-Archive -LiteralPath $archive -DestinationPath $target
  } elseif ($entry.type -eq 'msi-extract') {
    # Read/extract the MSI with lessmsi; never invoke the Windows Installer service.
    $extractor = Get-Content -Raw -LiteralPath (Join-Path $InstallRoot 'lessmsi.json') | ConvertFrom-Json
    # lessmsi treats an output path without trailing backslash as a file-name filter.
    $extractPath = $target.TrimEnd('\') + '\'
    & $extractor.executable x $archive $extractPath
    if ($LASTEXITCODE -ne 0) { throw ("MSI file extraction failed: " + $LASTEXITCODE) }
  } else { throw 'Unsupported package type' }
  $executables = @(Get-ChildItem -LiteralPath $target -Recurse -File -Filter $entry.executable)
  if ($executables.Count -ne 1) { throw ("Expected one executable, found " + $executables.Count + " under " + $target) }
  $exePath = $executables[0].FullName
  $record = [ordered]@{id=$entry.id;version=$entry.version;sha256=$actual;source=$entry.url;hashSource=$entry.hashSource;executable=$exePath;installation='user-local portable';installedAt=[DateTime]::UtcNow.ToString('o')}
  $record | ConvertTo-Json | Set-Content -LiteralPath $receipt -Encoding UTF8
  Write-Output ("Installed: " + $exePath)
}

