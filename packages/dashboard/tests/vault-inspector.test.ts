import { describe, it, expect } from 'vitest';
import type { RestorePreview, VaultSnapshot } from '@nimo-deck/shared';
import {
  buildRestoreMutationEntries,
  computeRestoreRiskSummary,
  computeVaultInventoryStats,
  filterRestoreMutations,
  filterSnapshots,
  formatBytes,
  getRestoreConfirmationPhrase,
  isRestoreConfirmationValid
} from '../src/services/vault-inspector.js';
import { DashboardService } from '../src/services/dashboard-service.js';
import { MockDashboardTransport } from '../src/services/mock-transport.js';

const sampleSnapshots: VaultSnapshot[] = [
  {
    id: 'snap-older',
    projectId: 'proj-1',
    commitSha: '1111111111111111111111111111111111111111',
    patchData: '',
    description: 'Initial Baseline Full Backup',
    snapshotType: 'FULL',
    rootHash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    fileCount: 80,
    sizeBytes: 2 * 1024 * 1024,
    isPinned: false,
    createdAt: new Date('2026-11-01T10:00:00Z')
  },
  {
    id: 'snap-diff',
    projectId: 'proj-1',
    commitSha: '2222222222222222222222222222222222222222',
    patchData: '',
    description: 'Command Palette Differential Save',
    snapshotType: 'DIFFERENTIAL',
    rootHash: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    fileCount: 85,
    sizeBytes: 512 * 1024,
    isPinned: false,
    createdAt: new Date('2026-11-05T12:00:00Z')
  },
  {
    id: 'snap-golden',
    projectId: 'proj-1',
    commitSha: '3333333333333333333333333333333333333333',
    patchData: '',
    description: 'Golden Release Checkpoint',
    snapshotType: 'FULL',
    rootHash: 'cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
    fileCount: 92,
    sizeBytes: 3 * 1024 * 1024,
    isPinned: true,
    createdAt: new Date('2026-11-09T18:00:00Z')
  }
];

describe('Vault Snapshot Inspector Helpers', () => {
  it('formats byte sizes cleanly across units', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(-42)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.50 KB');
    expect(formatBytes(2.5 * 1024 * 1024)).toBe('2.50 MB');
    expect(formatBytes(1.25 * 1024 * 1024 * 1024)).toBe('1.25 GB');
  });

  it('filters snapshots by type, pinned status, and search query sorted newest-first', () => {
    const allSorted = filterSnapshots(sampleSnapshots, { query: '', filter: 'all' });
    expect(allSorted.map((s) => s.id)).toEqual(['snap-golden', 'snap-diff', 'snap-older']);

    const pinnedOnly = filterSnapshots(sampleSnapshots, { query: '', filter: 'pinned' });
    expect(pinnedOnly.map((s) => s.id)).toEqual(['snap-golden']);

    const differentialOnly = filterSnapshots(sampleSnapshots, { query: '', filter: 'DIFFERENTIAL' });
    expect(differentialOnly.map((s) => s.id)).toEqual(['snap-diff']);

    const byCommitSha = filterSnapshots(sampleSnapshots, { query: '2222222', filter: 'all' });
    expect(byCommitSha.map((s) => s.id)).toEqual(['snap-diff']);

    const byHash = filterSnapshots(sampleSnapshots, { query: 'aaaaaaa', filter: 'all' });
    expect(byHash.map((s) => s.id)).toEqual(['snap-older']);

    const byDescriptionCaseInsensitive = filterSnapshots(sampleSnapshots, {
      query: 'GOLDEN',
      filter: 'all'
    });
    expect(byDescriptionCaseInsensitive.map((s) => s.id)).toEqual(['snap-golden']);
  });

  it('computes aggregate vault inventory stats', () => {
    const empty = computeVaultInventoryStats([]);
    expect(empty.totalSnapshots).toBe(0);
    expect(empty.pinnedCount).toBe(0);
    expect(empty.formattedTotalSize).toBe('0 B');
    expect(empty.latestSnapshotAt).toBeNull();

    const stats = computeVaultInventoryStats(sampleSnapshots);
    expect(stats.totalSnapshots).toBe(3);
    expect(stats.pinnedCount).toBe(1);
    expect(stats.totalSizeBytes).toBe(5.5 * 1024 * 1024);
    expect(stats.formattedTotalSize).toBe('5.50 MB');
    expect(stats.latestSnapshotAt?.toISOString()).toBe('2026-11-09T18:00:00.000Z');
  });

  it('builds risk-ordered restore mutation entries and filters them by action and path', () => {
    const preview: RestorePreview = {
      snapshotId: 'snap-3',
      targetPath: '/workspace/nimo-deck',
      filesToCreate: ['src/b.ts', 'src/a.ts'],
      filesToOverwrite: ['packages/core/schema.ts'],
      filesToDelete: ['packages/vault/old.ts'],
      filesUnchanged: ['README.md'],
      isWorkingTreeDirty: true,
      requiresConfirmation: true
    };

    const entries = buildRestoreMutationEntries(preview);
    expect(entries).toEqual([
      { path: 'packages/vault/old.ts', action: 'DELETE', risk: 'HIGH' },
      { path: 'packages/core/schema.ts', action: 'OVERWRITE', risk: 'HIGH' },
      { path: 'src/a.ts', action: 'CREATE', risk: 'MEDIUM' },
      { path: 'src/b.ts', action: 'CREATE', risk: 'MEDIUM' },
      { path: 'README.md', action: 'UNCHANGED', risk: 'LOW' }
    ]);

    expect(filterRestoreMutations(entries, 'MUTATIONS').map((e) => e.action)).toEqual([
      'DELETE',
      'OVERWRITE',
      'CREATE',
      'CREATE'
    ]);
    expect(filterRestoreMutations(entries, 'CREATE', 'b.ts').map((e) => e.path)).toEqual([
      'src/b.ts'
    ]);
    expect(filterRestoreMutations(entries, 'ALL', 'readme').map((e) => e.path)).toEqual([
      'README.md'
    ]);
  });

  it('classifies restore risk levels accurately', () => {
    const lowRisk = computeRestoreRiskSummary({
      snapshotId: 's1',
      targetPath: '/repo',
      filesToCreate: [],
      filesToOverwrite: [],
      filesToDelete: [],
      filesUnchanged: ['README.md'],
      isWorkingTreeDirty: false,
      requiresConfirmation: false
    });
    expect(lowRisk.riskLevel).toBe('LOW');
    expect(lowRisk.totalMutations).toBe(0);
    expect(lowRisk.hasDestructiveChanges).toBe(false);

    const mediumRisk = computeRestoreRiskSummary({
      snapshotId: 's2',
      targetPath: '/repo',
      filesToCreate: ['new.ts'],
      filesToOverwrite: ['app.ts'],
      filesToDelete: [],
      filesUnchanged: [],
      isWorkingTreeDirty: false,
      requiresConfirmation: true
    });
    expect(mediumRisk.riskLevel).toBe('MEDIUM');
    expect(mediumRisk.totalMutations).toBe(2);
    expect(mediumRisk.hasDestructiveChanges).toBe(true);

    const highRisk = computeRestoreRiskSummary({
      snapshotId: 's3',
      targetPath: '/repo',
      filesToCreate: [],
      filesToOverwrite: ['app.ts'],
      filesToDelete: [],
      filesUnchanged: [],
      isWorkingTreeDirty: true,
      requiresConfirmation: true
    });
    expect(highRisk.riskLevel).toBe('HIGH');
    expect(highRisk.requiresTypedConfirmation).toBe(true);
  });

  it('validates deterministic restore confirmation phrases strictly', () => {
    expect(getRestoreConfirmationPhrase('snap-1')).toBe('RESTORE snap-1');
    expect(isRestoreConfirmationValid('RESTORE snap-1', 'snap-1')).toBe(true);
    expect(isRestoreConfirmationValid('  RESTORE snap-1  ', 'snap-1')).toBe(true);
    expect(isRestoreConfirmationValid('restore snap-1', 'snap-1')).toBe(false);
    expect(isRestoreConfirmationValid('RESTORE snap-2', 'snap-1')).toBe(false);
    expect(isRestoreConfirmationValid('', 'snap-1')).toBe(false);
  });
});

describe('Vault Restore Transport Integration', () => {
  it('returns distinct per-snapshot restore previews and filters snapshots by project', async () => {
    const service = new DashboardService(new MockDashboardTransport());

    const proj1Snapshots = await service.listVaultSnapshots('proj-1');
    const proj2Snapshots = await service.listVaultSnapshots('proj-2');
    expect(proj1Snapshots.length).toBeGreaterThanOrEqual(3);
    expect(proj2Snapshots.length).toBe(1);
    expect(proj2Snapshots[0].id).toBe('snap-apollo-1');

    const prev1 = await service.getRestorePreview('snap-1', '/repo');
    const prev2 = await service.getRestorePreview('snap-2', '/repo');
    const prev3 = await service.getRestorePreview('snap-3', '/repo');

    expect(prev1.snapshotId).toBe('snap-1');
    expect(prev2.snapshotId).toBe('snap-2');
    expect(prev3.snapshotId).toBe('snap-3');
    expect(prev1.filesToOverwrite).not.toEqual(prev2.filesToOverwrite);
    expect(prev3.filesToDelete.length).toBeGreaterThan(0);
  });

  it('blocks unconfirmed restore and records a pinned safety snapshot on confirmed restore', async () => {
    const service = new DashboardService(new MockDashboardTransport());

    await expect(
      service.executeRestore({
        snapshotId: 'snap-2',
        projectPath: '/repo',
        confirmRestore: false
      })
    ).rejects.toThrow(/confirmRestore/i);

    const beforeCount = (await service.listVaultSnapshots('proj-1')).length;
    const result = await service.executeRestore({
      snapshotId: 'snap-2',
      projectPath: '/repo',
      confirmRestore: true
    });

    expect(result.restored).toBe(true);
    expect(result.snapshotId).toBe('snap-2');
    expect(result.safetySnapshotId).toMatch(/^snap-safety-/);

    const afterSnapshots = await service.listVaultSnapshots('proj-1');
    expect(afterSnapshots.length).toBe(beforeCount + 1);
    expect(afterSnapshots[0].id).toBe(result.safetySnapshotId);
    expect(afterSnapshots[0].snapshotType).toBe('SAFETY_PRE_RESTORE');
    expect(afterSnapshots[0].isPinned).toBe(true);
  });
});
