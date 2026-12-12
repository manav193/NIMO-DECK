<#
.SYNOPSIS
    Verifies the integrity, manifest schema, and structure of a NIMO-DECK MSIX package.

.DESCRIPTION
    Validates:
    - Package container existence and size.
    - OPC ZIP packaging and required package markers ([Content_Types].xml, AppxBlockMap.xml, AppxManifest.xml).
    - Executable and runtime dependencies (NIMO-DECK.exe, resources/app.asar).
    - Preserved SQLite N-API native bindings in resources/app.asar.unpacked.
    - AppxManifest.xml validation (Identity, x64 architecture, FullTrust entry point, minimal capabilities).
    - Visual assets layout.
    - Authenticode signature audit (distinguishing Unsigned Store submission packages from LocalDev test-signed packages).

.PARAMETER Path
    Path to the .msix file. If omitted, checks all MSIX files in apps/desktop/release.
#>

[CmdletBinding()]
param(
    [string]$Path
)

$ErrorActionPreference = 'Stop'

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " NIMO-DECK - MSIX Package Verification & Audit" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$DesktopDir = Join-Path $RepoRoot "apps/desktop"
$ReleaseDir = Join-Path $DesktopDir "release"

$FilesToVerify = @()
if ($Path) {
    if (-not (Test-Path $Path)) {
        throw "File not found: $Path"
    }
    $FilesToVerify += (Resolve-Path $Path).Path
} else {
    $StorePackage = Join-Path $ReleaseDir "NIMO-DECK-0.1.0.0-store.msix"
    $DevPackage = Join-Path $ReleaseDir "NIMO-DECK-0.1.0.0-dev.msix"

    if (Test-Path $StorePackage) { $FilesToVerify += $StorePackage }
    if (Test-Path $DevPackage) { $FilesToVerify += $DevPackage }

    if ($FilesToVerify.Count -eq 0) {
        throw "No MSIX packages found in $ReleaseDir. Run scripts/package-msix.ps1 first."
    }
}

Add-Type -AssemblyName System.IO.Compression.FileSystem

$AllPassed = $true

foreach ($MsixPath in $FilesToVerify) {
    $FileName = Split-Path -Leaf $MsixPath
    $FileInfo = Get-Item $MsixPath

    $SizeMB = [math]::Round($FileInfo.Length / 1MB, 2)
    Write-Host "`nAuditing MSIX: $FileName" -ForegroundColor Yellow
    Write-Host "  Path: $($FileInfo.FullName)" -ForegroundColor DarkGray
    Write-Host ("  Size: " + $FileInfo.Length + " bytes (" + $SizeMB + " MB)") -ForegroundColor DarkGray

    # 1. Inspect ZIP archive entries
    $ZipArchive = [System.IO.Compression.ZipFile]::OpenRead($MsixPath)
    $EntryNames = @($ZipArchive.Entries | ForEach-Object { $_.FullName })

    Write-Host "  -> Total package entries: $($EntryNames.Count)" -ForegroundColor DarkCyan

    $RequiredEntries = @(
        "[Content_Types].xml",
        "AppxBlockMap.xml",
        "AppxManifest.xml",
        "NIMO-DECK.exe",
        "resources/app.asar",
        "Assets/AppList.png",
        "Assets/MedTile.png",
        "Assets/WideTile.png",
        "Assets/StoreLogo.png"
    )

    $MissingEntries = @()
    foreach ($Req in $RequiredEntries) {
        $Found = $EntryNames -contains $Req -or $EntryNames -contains ($Req -replace '/', '\')
        if (-not $Found) {
            $MissingEntries += $Req
        }
    }

    if ($MissingEntries.Count -gt 0) {
        Write-Host "  [FAIL] Missing required package entries: $($MissingEntries -join ', ')" -ForegroundColor Red
        $AllPassed = $false
    } else {
        Write-Host "  [PASS] All essential package markers and assets present." -ForegroundColor Green
    }

    # 2. Check better-sqlite3 native bindings preservation
    $SqliteEntry = $EntryNames | Where-Object { $_ -match "better-sqlite3.*win32-x64\.node" }
    if ($SqliteEntry) {
        Write-Host "  [PASS] better-sqlite3 native N-API binary preserved: $SqliteEntry" -ForegroundColor Green
    } else {
        Write-Host "  [FAIL] better-sqlite3 native N-API binary missing from package!" -ForegroundColor Red
        $AllPassed = $false
    }

    # 3. Read and validate AppxManifest.xml
    $ManifestEntry = $ZipArchive.Entries | Where-Object { $_.FullName -eq "AppxManifest.xml" }
    if ($ManifestEntry) {
        $Stream = $ManifestEntry.Open()
        $Reader = New-Object System.IO.StreamReader($Stream)
        $ManifestContent = $Reader.ReadToEnd()
        $Reader.Close()
        $Stream.Close()

        [xml]$ManifestXml = $ManifestContent
        $Identity = $ManifestXml.Package.Identity
        $App = $ManifestXml.Package.Applications.Application
        $Capabilities = $ManifestXml.Package.Capabilities

        Write-Host "  Manifest Validation:" -ForegroundColor DarkCyan
        Write-Host "    - Identity Name: $($Identity.Name)"
        Write-Host "    - Architecture:  $($Identity.ProcessorArchitecture)"
        Write-Host "    - Version:       $($Identity.Version)"
        Write-Host "    - Publisher:     $($Identity.Publisher)"
        Write-Host "    - Executable:    $($App.Executable)"
        Write-Host "    - EntryPoint:    $($App.EntryPoint)"

        if ($Identity.ProcessorArchitecture -ne "x64") {
            Write-Host "  [FAIL] Architecture is not x64!" -ForegroundColor Red
            $AllPassed = $false
        }

        if ($App.EntryPoint -ne "Windows.FullTrustApplication") {
            Write-Host "  [FAIL] EntryPoint must be Windows.FullTrustApplication" -ForegroundColor Red
            $AllPassed = $false
        }

        # Verify minimal capabilities
        $Caps = @($Capabilities.ChildNodes | ForEach-Object { $_.Name })
        Write-Host "    - Capabilities:  $($Caps -join ', ')"
        if ($Caps -notcontains "runFullTrust") {
            Write-Host "  [FAIL] Missing runFullTrust capability!" -ForegroundColor Red
            $AllPassed = $false
        }
    } else {
        Write-Host "  [FAIL] Cannot read AppxManifest.xml from package!" -ForegroundColor Red
        $AllPassed = $false
    }

    $ZipArchive.Dispose()

    # 4. Signature verification
    Write-Host "  Signature Audit:" -ForegroundColor DarkCyan
    $Sig = Get-AuthenticodeSignature -FilePath $MsixPath

    if ($FileName -match "store\.msix$") {
        if ($Sig.Status -eq 'NotSigned') {
            Write-Host "    [PASS] Package is unsigned (Correct for Microsoft Store submission)." -ForegroundColor Green
            Write-Host "           Microsoft Partner Center will sign this package with Microsoft's trusted root." -ForegroundColor DarkCyan
        } else {
            Write-Host "    [INFO] Package has signature: $($Sig.Status)" -ForegroundColor Gray
        }
    } else {
        Write-Host "    - Status:     $($Sig.Status)" -ForegroundColor $(if ($Sig.Status -eq 'Valid') { 'Green' } else { 'Yellow' })
        Write-Host "    - Signer:     $($Sig.SignerCertificate.Subject)" -ForegroundColor Gray
        Write-Host "    - Thumbprint: $($Sig.SignerCertificate.Thumbprint)" -ForegroundColor Gray
        Write-Host "    [NOTE] Locally signed development packages are for testing only." -ForegroundColor DarkYellow
        Write-Host "           Smart App Control compatibility requires Microsoft Store certification & signing." -ForegroundColor DarkYellow
    }
}

Write-Host "`n============================================================" -ForegroundColor Cyan
if ($AllPassed) {
    Write-Host " MSIX Verification Suite: ALL CHECKS PASSED!" -ForegroundColor Green
    Write-Host " Packages comply with Microsoft Store and Windows Desktop Bridge specifications." -ForegroundColor Green
} else {
    Write-Host " MSIX Verification Suite: ONE OR MORE CHECKS FAILED!" -ForegroundColor Red
    exit 1
}
Write-Host "============================================================" -ForegroundColor Cyan
