$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$MinNodeMajor = 20
$PortableVersion = if ($env:LOGCATAPULT_PORTABLE_NODE_VERSION) { $env:LOGCATAPULT_PORTABLE_NODE_VERSION.Trim() } else { 'v24.24.0' }
if (-not $PortableVersion.StartsWith('v')) {
  $PortableVersion = 'v' + $PortableVersion
}

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir = (Resolve-Path (Join-Path $ScriptDir '..')).Path

$Arch = 'x64'
if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'ARM64') {
  $Arch = 'arm64'
}

function Get-NodeMajor {
  param(
    [Parameter(Mandatory = $true)][string]$NodePath,
    [Parameter(Mandatory = $true)][bool]$StripEnv
  )
  try {
    $savedOpts = $env:NODE_OPTIONS
    $savedPath = $env:NODE_PATH
    if ($StripEnv) {
      Remove-Item Env:NODE_OPTIONS -ErrorAction SilentlyContinue
      Remove-Item Env:NODE_PATH -ErrorAction SilentlyContinue
    }
    try {
      $out = & $NodePath -v 2>$null
    } finally {
      if ($StripEnv) {
        if ($null -ne $savedOpts) { $env:NODE_OPTIONS = $savedOpts }
        if ($null -ne $savedPath) { $env:NODE_PATH = $savedPath }
      }
    }
    if ($LASTEXITCODE -ne 0 -or -not $out) {
      return 0
    }
    $text = ($out | Out-String).Trim()
    if ($text -match '^v?(\d+)\.\d+') {
      return [int]$Matches[1]
    }
    return 0
  } catch {
    return 0
  }
}

# 1. Explicit LOGCATAPULT_NODE override
if ($env:LOGCATAPULT_NODE) {
  if (-not (Test-Path -LiteralPath $env:LOGCATAPULT_NODE -PathType Leaf)) {
    [Console]::Error.WriteLine("[start] ERROR: LOGCATAPULT_NODE file not found: $($env:LOGCATAPULT_NODE)")
    exit 1
  }
  $envMajor = Get-NodeMajor -NodePath $env:LOGCATAPULT_NODE -StripEnv $false
  if ($envMajor -lt $MinNodeMajor) {
    [Console]::Error.WriteLine("[start] ERROR: LOGCATAPULT_NODE version is below v$MinNodeMajor ($($env:LOGCATAPULT_NODE)).")
    exit 1
  }
  Write-Output "SYSTEM|env:LOGCATAPULT_NODE|$($env:LOGCATAPULT_NODE)"
  exit 0
}

# 2. Bundled portable Node.js candidates
$Candidates = @(
  @{ Path = (Join-Path $RootDir "dev\libs\windows-$Arch\node.exe"); Source = "bundled:dev/libs/windows-$Arch" },
  @{ Path = (Join-Path $RootDir "libs\windows-$Arch\node.exe"); Source = "bundled:libs/windows-$Arch" },
  @{ Path = (Join-Path $RootDir 'dev\libs\node.exe'); Source = 'bundled:dev/libs' },
  @{ Path = (Join-Path $RootDir 'libs\node.exe'); Source = 'bundled:libs' }
)

foreach ($cand in $Candidates) {
  if (Test-Path -LiteralPath $cand.Path -PathType Leaf) {
    $major = Get-NodeMajor -NodePath $cand.Path -StripEnv $true
    if ($major -ge $MinNodeMajor) {
      Write-Output "BUNDLED|$($cand.Source)|$($cand.Path)"
      exit 0
    }
    [Console]::Error.WriteLine("[start] WARN: Bundled Node at $($cand.Path) failed check or is below v$MinNodeMajor, skipping.")
  }
}

# 3. System PATH node (unless forced to use bundled)
if ($env:LOGCATAPULT_FORCE_BUNDLED_NODE -ne '1') {
  $sysCmd = Get-Command node -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($sysCmd -and $sysCmd.Source) {
    $sysMajor = Get-NodeMajor -NodePath $sysCmd.Source -StripEnv $false
    if ($sysMajor -ge $MinNodeMajor) {
      Write-Output "SYSTEM|system:PATH|$($sysCmd.Source)"
      exit 0
    }
  }
}

# 4. Auto-download official portable Node.js zip and extract only node.exe
try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
} catch {
  # Ignore on newer runtimes where TLS 1.2+ is already default
}

$Mirrors = @()
if ($env:LOGCATAPULT_NODE_MIRROR) {
  $Mirrors += $env:LOGCATAPULT_NODE_MIRROR.Trim().TrimEnd('/')
} else {
  $Mirrors += 'https://nodejs.org/dist'
  $Mirrors += 'https://npmmirror.com/mirrors/node'
}

$TargetDir = Join-Path $RootDir "dev\libs\windows-$Arch"
$TargetBin = Join-Path $TargetDir 'node.exe'
$BaseName = "node-$PortableVersion-win-$Arch"
$ZipEntryName = "$BaseName/node.exe"
$ZipPath = Join-Path ([System.IO.Path]::GetTempPath()) ("logcatapult-$PID-$BaseName.zip")
$TmpBin = Join-Path $TargetDir (".node.$PID.tmp")

New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
Add-Type -AssemblyName System.IO.Compression.FileSystem

$CurlCmd = Get-Command curl.exe -ErrorAction SilentlyContinue | Select-Object -First 1
$Downloaded = $false

try {
  foreach ($mirror in $Mirrors) {
    $url = "$mirror/$PortableVersion/$BaseName.zip"
    [Console]::Error.WriteLine("[start] Downloading portable Node.js ($PortableVersion, windows-$Arch): $url")
    if (Test-Path -LiteralPath $ZipPath) { Remove-Item -LiteralPath $ZipPath -Force -ErrorAction SilentlyContinue }
    if (Test-Path -LiteralPath $TmpBin) { Remove-Item -LiteralPath $TmpBin -Force -ErrorAction SilentlyContinue }

    try {
      if ($CurlCmd) {
        & $CurlCmd.Source -fL --connect-timeout 15 --retry 2 -o $ZipPath $url
        if ($LASTEXITCODE -ne 0) {
          throw "curl.exe exited with code $LASTEXITCODE"
        }
      } else {
        Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $ZipPath
      }

      $zip = [System.IO.Compression.ZipFile]::OpenRead($ZipPath)
      try {
        $entry = $zip.Entries | Where-Object { $_.FullName.Replace('\', '/') -eq $ZipEntryName } | Select-Object -First 1
        if (-not $entry) {
          throw "Missing entry $ZipEntryName in archive"
        }
        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $TmpBin, $true)
      } finally {
        $zip.Dispose()
      }

      $major = Get-NodeMajor -NodePath $TmpBin -StripEnv $true
      if ($major -ge $MinNodeMajor) {
        Move-Item -LiteralPath $TmpBin -Destination $TargetBin -Force
        $Downloaded = $true
        break
      }
      [Console]::Error.WriteLine("[start] WARN: Downloaded node.exe failed version check (need >= v$MinNodeMajor).")
    } catch {
      [Console]::Error.WriteLine("[start] WARN: Failed using mirror $mirror : $($_.Exception.Message)")
    }
  }
} finally {
  if (Test-Path -LiteralPath $ZipPath) { Remove-Item -LiteralPath $ZipPath -Force -ErrorAction SilentlyContinue }
  if (Test-Path -LiteralPath $TmpBin) { Remove-Item -LiteralPath $TmpBin -Force -ErrorAction SilentlyContinue }
}

if (-not $Downloaded) {
  [Console]::Error.WriteLine("[start] ERROR: Unable to download portable Node.js. Please check your network or install Node.js >= v$MinNodeMajor.0.0.")
  exit 1
}

[Console]::Error.WriteLine("[start] Portable Node.js ready: $TargetBin")
Write-Output "BUNDLED|bundled:dev/libs/windows-$Arch|$TargetBin"
exit 0
