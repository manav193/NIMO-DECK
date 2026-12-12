import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import AdmZip from 'adm-zip';

describe('Microsoft Store MSIX Packaging Pipeline', () => {
  const rootDir = path.resolve(__dirname, '..');
  const desktopDir = path.join(rootDir, 'apps/desktop');
  const msixDir = path.join(desktopDir, 'msix');
  const releaseDir = path.join(desktopDir, 'release');

  it('preserves existing distribution and packaging configurations', () => {
    const desktopPkg = JSON.parse(fs.readFileSync(path.join(desktopDir, 'package.json'), 'utf-8'));
    const rootPkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'));

    // Existing build commands preserved
    expect(desktopPkg.scripts['package:win']).toBe('electron-builder --win');
    expect(desktopPkg.scripts['package:dir']).toBe('electron-builder --win --dir');
    expect(desktopPkg.scripts['sign:binaries']).toBeDefined();
    expect(desktopPkg.scripts['verify:signatures']).toBeDefined();

    // New MSIX commands added
    expect(desktopPkg.scripts['package:msix']).toContain('package-msix.ps1');
    expect(desktopPkg.scripts['package:msix:dev']).toContain('package-msix.ps1');
    expect(desktopPkg.scripts['verify:msix']).toContain('verify-msix.ps1');

    // Root package scripts preserved and forwarded
    expect(rootPkg.scripts['package:win']).toBeDefined();
    expect(rootPkg.scripts['package:msix']).toBeDefined();
    expect(rootPkg.scripts['package:msix:dev']).toBeDefined();
    expect(rootPkg.scripts['verify:msix']).toBeDefined();

    // Target configuration preserved (NSIS + Portable)
    const targets = desktopPkg.build?.win?.target?.map((t: { target: string }) => t.target);
    expect(targets).toContain('nsis');
    expect(targets).toContain('portable');
    expect(desktopPkg.build?.electronVersion).toBe('45.2.3');
    expect(desktopPkg.build?.npmRebuild).toBe(false);
    expect(desktopPkg.build?.asarUnpack).toContain('**/node_modules/better-sqlite3/**');
  });

  it('validates Package.appxmanifest template schema and desktop bridge constraints', () => {
    const manifestPath = path.join(msixDir, 'Package.appxmanifest');
    expect(fs.existsSync(manifestPath)).toBe(true);

    const content = fs.readFileSync(manifestPath, 'utf-8');

    // Required namespaces
    expect(content).toContain('http://schemas.microsoft.com/appx/manifest/foundation/windows10');
    expect(content).toContain('http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities');

    // Identity and architecture
    expect(content).toContain('ProcessorArchitecture="x64"');
    expect(content).toContain('Version="0.1.0.0"');

    // Entry point and executable
    expect(content).toContain('EntryPoint="Windows.FullTrustApplication"');
    expect(content).toContain('Executable="NIMO-DECK.exe"');

    // Minimal capabilities: only runFullTrust
    expect(content).toContain('<rescap:Capability Name="runFullTrust" />');
    expect(content).not.toContain('<Capability Name="internetClientClientServer" />');

    // Visual assets referenced
    expect(content).toContain('Square150x150Logo="Assets\\MedTile.png"');
    expect(content).toContain('Square44x44Logo="Assets\\AppList.png"');
    expect(content).toContain('Wide310x150Logo="Assets\\WideTile.png"');
    expect(content).toContain('<Logo>Assets\\StoreLogo.png</Logo>');
  });

  it('verifies required visual assets exist for MSIX packaging', () => {
    const assetsDir = path.join(msixDir, 'Assets');
    expect(fs.existsSync(assetsDir)).toBe(true);

    const requiredAssets = [
      'AppList.png',
      'AppList.scale-200.png',
      'MedTile.png',
      'MedTile.scale-200.png',
      'WideTile.png',
      'WideTile.scale-200.png',
      'StoreLogo.png',
    ];

    for (const asset of requiredAssets) {
      const assetPath = path.join(assetsDir, asset);
      expect(fs.existsSync(assetPath)).toBe(true);
      expect(fs.statSync(assetPath).size).toBeGreaterThan(0);
    }
  });

  it('verifies generated Store submission MSIX structure and SQLite preservation', () => {
    const storeMsixPath = path.join(releaseDir, 'NIMO-DECK-0.1.0.0-store.msix');
    expect(fs.existsSync(storeMsixPath)).toBe(true);

    const zip = new AdmZip(storeMsixPath);
    const entries = zip.getEntries().map((e) => e.entryName);

    // Essential packaging markers
    expect(entries).toContain('AppxManifest.xml');
    expect(entries).toContain('[Content_Types].xml');
    expect(entries).toContain('AppxBlockMap.xml');

    // Executable and Electron assets
    expect(entries).toContain('NIMO-DECK.exe');
    expect(entries).toContain('resources/app.asar');

    // Preserved unpacked better-sqlite3 native N-API binary
    const sqliteBinding = entries.find((e) =>
      e.includes('better-sqlite3') && e.endsWith('win32-x64.node')
    );
    expect(sqliteBinding).toBeDefined();

    // Verify manifest contents inside ZIP
    const manifestXml = zip.readAsText('AppxManifest.xml');
    expect(manifestXml).toContain('ProcessorArchitecture="x64"');
    expect(manifestXml).toContain('EntryPoint="Windows.FullTrustApplication"');
    expect(manifestXml).toContain('runFullTrust');
  });

  it('verifies generated LocalDev MSIX structure and test signature', () => {
    const devMsixPath = path.join(releaseDir, 'NIMO-DECK-0.1.0.0-dev.msix');
    expect(fs.existsSync(devMsixPath)).toBe(true);

    const zip = new AdmZip(devMsixPath);
    const entries = zip.getEntries().map((e) => e.entryName);

    // Signed package markers
    expect(entries).toContain('AppxManifest.xml');
    expect(entries).toContain('AppxSignature.p7x');
    expect(entries).toContain('NIMO-DECK.exe');
  });
});
