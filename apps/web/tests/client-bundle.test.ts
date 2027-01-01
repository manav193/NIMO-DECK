import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Web Static Client Bundle & Vercel Deployment Configuration', () => {
  const repoRoot = path.resolve(__dirname, '../../..');
  const webRoot = path.resolve(__dirname, '..');
  const clientDistPath = path.join(webRoot, 'dist', 'client');

  it('configures vercel.json to build and publish apps/web/dist/client', () => {
    const vercelConfigPath = path.join(repoRoot, 'vercel.json');
    expect(fs.existsSync(vercelConfigPath)).toBe(true);

    const config = JSON.parse(fs.readFileSync(vercelConfigPath, 'utf-8')) as {
      buildCommand?: string;
      outputDirectory?: string;
      rewrites?: Array<{ source: string; destination: string }>;
    };

    expect(config.buildCommand).toBe('npm run build:web');
    expect(config.outputDirectory).toBe('apps/web/dist/client');
    expect(config.rewrites?.some((r) => r.destination === '/index.html')).toBe(true);
  });

  it('generates production bundled client index.html with JS and CSS assets', () => {
    const indexPath = path.join(clientDistPath, 'index.html');
    expect(fs.existsSync(indexPath)).toBe(true);

    const html = fs.readFileSync(indexPath, 'utf-8');
    expect(html).toContain('id="root"');
    expect(html).toContain('<script type="module" crossorigin src="/assets/');
    expect(html).toContain('<link rel="stylesheet" crossorigin href="/assets/');
  });

  it('bundles React dashboard JS and theme CSS with desktop-first web preview notice', () => {
    const assetsDir = path.join(clientDistPath, 'assets');
    expect(fs.existsSync(assetsDir)).toBe(true);

    const assetFiles = fs.readdirSync(assetsDir);
    const jsAsset = assetFiles.find((f) => f.endsWith('.js'));
    const cssAsset = assetFiles.find((f) => f.endsWith('.css'));

    expect(jsAsset).toBeDefined();
    expect(cssAsset).toBeDefined();

    const jsContent = fs.readFileSync(path.join(assetsDir, jsAsset!), 'utf-8');
    expect(jsContent).toContain('Desktop-First Web Preview');
    expect(jsContent.length).toBeGreaterThan(100000);

    const cssContent = fs.readFileSync(path.join(assetsDir, cssAsset!), 'utf-8');
    expect(cssContent).toContain('--deck-bg-navy');
    expect(cssContent).toContain('--deck-accent-blue');
  });
});
