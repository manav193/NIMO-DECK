<#
.SYNOPSIS
    Packages the NIMO-DECK Electron desktop application into an MSIX package using Microsoft's official winapp CLI.

.DESCRIPTION
    Supports two packaging workflows:
    1. -Target Store: Unsigned MSIX package for Microsoft Partner Center ingestion, certification, and Microsoft signing.
    2. -Target LocalDev: Locally signed MSIX package using a development test certificate for internal test validation.

.PARAMETER Target
    Packaging target: 'Store' (default) or 'LocalDev'.

.PARAMETER PackageName
    MSIX package identity name. Defaults to $env:STORE_PACKAGE_NAME or 'NIMODECK'.

.PARAMETER Publisher
    Publisher distinguished name (DN). Defaults to $env:STORE_PUBLISHER_ID or 'CN=NIMO-DECK-Dev'.

.PARAMETER PublisherDisplayName
    Human-readable publisher name. Defaults to $env:STORE_PUBLISHER_DISPLAY_NAME or 'NIMO-DECK Team'.

.PARAMETER Version
    Four-part MSIX package version (Major.Minor.Build.Revision). Defaults to '0.1.0.0'.

.PARAMETER SkipBuild
    Skip building desktop artifacts if apps/desktop/release/win-unpacked already exists.

.PARAMETER Install
    Automatically install the generated LocalDev MSIX using Add-AppxPackage (requires local certificate trust).
#>

[CmdletBinding()]
param(
    [ValidateSet('Store', 'LocalDev')]
    [string]$Target = 'Store',

    [string]$PackageName = $(if ($env:STORE_PACKAGE_NAME) { $env:STORE_PACKAGE_NAME } else { 'NIMODECK' }),
    [string]$Publisher = $(if ($env:STORE_PUBLISHER_ID) { $env:STORE_PUBLISHER_ID } else { 'CN=NIMO-DECK-Dev' }),
    [string]$PublisherDisplayName = $(if ($env:STORE_PUBLISHER_DISPLAY_NAME) { $env:STORE_PUBLISHER_DISPLAY_NAME } else { 'NIMO-DECK Team' }),
    [string]$Version = '0.1.0.0',
    [switch]$SkipBuild,
    [switch]$Install
)

$ErrorActionPreference = 'Stop'

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " NIMO-DECK - Microsoft Store MSIX Packaging Pipeline" -ForegroundColor Cyan
Write-Host " Mode: $Target | Package: $PackageName | Version: $Version" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$DesktopDir = Join-Path $RepoRoot "apps/desktop"
$ReleaseDir = Join-Path $DesktopDir "release"
$WinUnpackedDir = Join-Path $ReleaseDir "win-unpacked"
$MsixTemplateDir = Join-Path $DesktopDir "msix"
$StagingDir = Join-Path $ReleaseDir "msix-layout"

# 1. Ensure unpacked desktop build is present
if (-not $SkipBuild -or -not (Test-Path $WinUnpackedDir)) {
    Write-Host "`n[Step 1/5] Building desktop binaries and unpacked directory..." -ForegroundColor Yellow
    Push-Location $RepoRoot
    try {
        npm run build:desktop
        npm run package:dir --workspace=@nimo-deck/desktop
    } finally {
        Pop-Location
    }
} else {
    Write-Host "`n[Step 1/5] Reusing existing win-unpacked directory: $WinUnpackedDir" -ForegroundColor Green
}

if (-not (Test-Path (Join-Path $WinUnpackedDir "NIMO-DECK.exe"))) {
    throw "Fatal: NIMO-DECK.exe not found in $WinUnpackedDir"
}

# 2. Stage layout directory
Write-Host "`n[Step 2/5] Preparing MSIX package layout in: $StagingDir" -ForegroundColor Yellow
if (Test-Path $StagingDir) {
    Remove-Item -Path $StagingDir -Recurse -Force
}
New-Item -ItemType Directory -Path $StagingDir -Force | Out-Null

# Copy unpacked electron distribution
Copy-Item -Path "$WinUnpackedDir\*" -Destination $StagingDir -Recurse -Force

# Copy visual assets
$StagingAssetsDir = Join-Path $StagingDir "Assets"
New-Item -ItemType Directory -Path $StagingAssetsDir -Force | Out-Null
Copy-Item -Path "$MsixTemplateDir\Assets\*" -Destination $StagingAssetsDir -Recurse -Force

# Generate / transform AppxManifest.xml
$ManifestTemplatePath = Join-Path $MsixTemplateDir "Package.appxmanifest"
$StagedManifestPath = Join-Path $StagingDir "AppxManifest.xml"

[xml]$ManifestXml = Get-Content -Path $ManifestTemplatePath -Raw
$ManifestXml.Package.Identity.Name = $PackageName
$ManifestXml.Package.Identity.Publisher = $Publisher
$ManifestXml.Package.Identity.Version = $Version
$ManifestXml.Package.Identity.ProcessorArchitecture = "x64"
$ManifestXml.Package.Properties.PublisherDisplayName = $PublisherDisplayName

$ManifestXml.Save($StagedManifestPath)
Write-Host "  -> Created valid AppxManifest.xml (Identity: $PackageName, Arch: x64, Publisher: $Publisher)" -ForegroundColor Green

# 3. Determine target output path
$OutputFileName = if ($Target -eq 'Store') {
    "NIMO-DECK-$Version-store.msix"
} else {
    "NIMO-DECK-$Version-dev.msix"
}
$OutputFile = Join-Path $ReleaseDir $OutputFileName

if (Test-Path $OutputFile) {
    Remove-Item -Path $OutputFile -Force
}

# 4. Packaging with winapp CLI
Write-Host "`n[Step 3/5] Executing Microsoft winapp CLI packaging..." -ForegroundColor Yellow

if ($Target -eq 'Store') {
    Write-Host "  -> Packaging in Store mode (Unsigned / --no-sign) for Microsoft certification and signing..." -ForegroundColor Cyan
    & npx @microsoft/winappcli package $StagingDir --manifest $StagedManifestPath --no-sign --output $OutputFile

    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $OutputFile)) {
        throw "Failed to create Store MSIX package with winapp CLI"
    }

    Write-Host "  [OK] Unsigned Store MSIX generated: $OutputFile" -ForegroundColor Green
    Write-Host "  [NOTE] This package is ready for direct upload to Microsoft Partner Center." -ForegroundColor DarkCyan
    Write-Host "         Microsoft signs the package with their trusted root certificate during Store certification." -ForegroundColor DarkCyan
} else {
    Write-Host "  -> Packaging in LocalDev mode with local development certificate..." -ForegroundColor Cyan
    $DevCertPath = Join-Path $ReleaseDir "devcert.pfx"
    $DevCertPassword = "password"

    if (-not (Test-Path $DevCertPath)) {
        Write-Host "  -> Generating local development certificate ($DevCertPath)..." -ForegroundColor Yellow
        & npx @microsoft/winappcli cert generate --publisher $Publisher --manifest $StagedManifestPath --output $DevCertPath --password $DevCertPassword --export-cer
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to generate development certificate"
        }
    }

    & npx @microsoft/winappcli package $StagingDir --manifest $StagedManifestPath --cert $DevCertPath --cert-password $DevCertPassword --output $OutputFile

    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $OutputFile)) {
        throw "Failed to create development MSIX package with winapp CLI"
    }

    Write-Host "  [OK] Development MSIX generated: $OutputFile" -ForegroundColor Green

    # Optional local installation testing
    if ($Install) {
        Write-Host "`n[Step 4/5] Installing development MSIX package via Add-AppxPackage..." -ForegroundColor Yellow
        try {
            Add-AppxPackage -Path $OutputFile -ForceApplicationShutdown
            Write-Host "  [OK] Application installed successfully into Windows!" -ForegroundColor Green
        } catch {
            Write-Warning "Failed to install package: $_. If untrusted, trust devcert.cer in Cert:\LocalMachine\Root or Cert:\CurrentUser\TrustedPeople."
        }
    }
}

# 5. Output Summary
$FileInfo = Get-Item $OutputFile
$SizeMB = [math]::Round($FileInfo.Length / 1MB, 2)
Write-Host "`n============================================================" -ForegroundColor Cyan
Write-Host " MSIX Packaging Completed Successfully!" -ForegroundColor Green
Write-Host " Output File: $($FileInfo.FullName)" -ForegroundColor White
Write-Host (" File Size:   " + $FileInfo.Length + " bytes (" + $SizeMB + " MB)") -ForegroundColor White
Write-Host " Architecture: x64" -ForegroundColor White
Write-Host " Target Mode:  $Target" -ForegroundColor White
Write-Host "============================================================" -ForegroundColor Cyan
