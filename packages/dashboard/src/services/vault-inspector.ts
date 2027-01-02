import type { RestorePreview, SnapshotType, VaultSnapshot } from '@nimo-deck/shared';

export type SnapshotFilterKind = 'all' | 'pinned' | SnapshotType;

export interface SnapshotFilterOptions {
  query: string;
  filter: SnapshotFilterKind;
}

export interface VaultInventoryStats {
  totalSnapshots: number;
  pinnedCount: number;
  totalSizeBytes: number;
  formattedTotalSize: string;
  latestSnapshotAt: Date | null;
}

export type RestoreMutationAction = 'DELETE' | 'OVERWRITE' | 'CREATE' | 'UNCHANGED';
export type RestoreMutationFilter = 'ALL' | 'MUTATIONS' | RestoreMutationAction;
export type RestoreRiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export interface RestoreMutationEntry {
  path: string;
  action: RestoreMutationAction;
  risk: RestoreRiskLevel;
}

export interface RestoreRiskSummary {
  totalMutations: number;
  overwriteCount: number;
  createCount: number;
  deleteCount: number;
  unchangedCount: number;
  hasDestructiveChanges: boolean;
  riskLevel: RestoreRiskLevel;
  requiresTypedConfirmation: boolean;
}

export interface RestoreExecutionSummary {
  restored: boolean;
  snapshotId: string;
  safetySnapshotId: string;
  filesRestored: number;
  timestamp: string;
}

/**
 * Formats a byte count into a concise human-readable unit string.
 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return unitIndex === 0 ? `${Math.round(value)} B` : `${value.toFixed(2)} ${units[unitIndex]}`;
}

/**
 * Filters and sorts vault snapshots newest-first by query and filter kind.
 */
export function filterSnapshots(
  snapshots: VaultSnapshot[],
  options: SnapshotFilterOptions
): VaultSnapshot[] {
  const query = options.query.trim().toLowerCase();

  return snapshots
    .filter((snapshot) => {
      if (options.filter === 'pinned' && !snapshot.isPinned) {
        return false;
      }
      if (
        options.filter !== 'all' &&
        options.filter !== 'pinned' &&
        snapshot.snapshotType !== options.filter
      ) {
        return false;
      }

      if (!query) return true;

      const haystack = [
        snapshot.description,
        snapshot.id,
        snapshot.commitSha ?? '',
        snapshot.rootHash ?? '',
        snapshot.snapshotType
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/**
 * Aggregates inventory metrics across a project's vault snapshots.
 */
export function computeVaultInventoryStats(snapshots: VaultSnapshot[]): VaultInventoryStats {
  let pinnedCount = 0;
  let totalSizeBytes = 0;
  let latestTimestamp = -Infinity;

  for (const snapshot of snapshots) {
    if (snapshot.isPinned) pinnedCount += 1;
    totalSizeBytes += Math.max(0, snapshot.sizeBytes || 0);
    const ts = new Date(snapshot.createdAt).getTime();
    if (!Number.isNaN(ts) && ts > latestTimestamp) {
      latestTimestamp = ts;
    }
  }

  return {
    totalSnapshots: snapshots.length,
    pinnedCount,
    totalSizeBytes,
    formattedTotalSize: formatBytes(totalSizeBytes),
    latestSnapshotAt: Number.isFinite(latestTimestamp) ? new Date(latestTimestamp) : null
  };
}

/**
 * Flattens a RestorePreview into risk-ordered file mutation entries.
 */
export function buildRestoreMutationEntries(preview: RestorePreview): RestoreMutationEntry[] {
  const sortAlpha = (items: string[]) => [...items].sort((a, b) => a.localeCompare(b));

  const deletions: RestoreMutationEntry[] = sortAlpha(preview.filesToDelete).map((path) => ({
    path,
    action: 'DELETE',
    risk: 'HIGH'
  }));

  const overwrites: RestoreMutationEntry[] = sortAlpha(preview.filesToOverwrite).map((path) => ({
    path,
    action: 'OVERWRITE',
    risk: 'HIGH'
  }));

  const creations: RestoreMutationEntry[] = sortAlpha(preview.filesToCreate).map((path) => ({
    path,
    action: 'CREATE',
    risk: 'MEDIUM'
  }));

  const unchanged: RestoreMutationEntry[] = sortAlpha(preview.filesUnchanged).map((path) => ({
    path,
    action: 'UNCHANGED',
    risk: 'LOW'
  }));

  return [...deletions, ...overwrites, ...creations, ...unchanged];
}

/**
 * Filters restore mutation entries by action group and optional path search query.
 */
export function filterRestoreMutations(
  entries: RestoreMutationEntry[],
  filter: RestoreMutationFilter,
  query = ''
): RestoreMutationEntry[] {
  const normalizedQuery = query.trim().toLowerCase();

  return entries.filter((entry) => {
    if (filter === 'MUTATIONS' && entry.action === 'UNCHANGED') {
      return false;
    }
    if (filter !== 'ALL' && filter !== 'MUTATIONS' && entry.action !== filter) {
      return false;
    }
    if (normalizedQuery && !entry.path.toLowerCase().includes(normalizedQuery)) {
      return false;
    }
    return true;
  });
}

/**
 * Evaluates mutation counts and risk classification for a restore dry-run preview.
 */
export function computeRestoreRiskSummary(preview: RestorePreview): RestoreRiskSummary {
  const overwriteCount = preview.filesToOverwrite.length;
  const createCount = preview.filesToCreate.length;
  const deleteCount = preview.filesToDelete.length;
  const unchangedCount = preview.filesUnchanged.length;
  const totalMutations = overwriteCount + createCount + deleteCount;

  const hasDestructiveChanges =
    deleteCount > 0 || overwriteCount > 0 || preview.isWorkingTreeDirty;

  let riskLevel: RestoreRiskLevel = 'LOW';
  if (deleteCount > 0 || (overwriteCount > 0 && preview.isWorkingTreeDirty)) {
    riskLevel = 'HIGH';
  } else if (overwriteCount > 0 || createCount > 0 || preview.isWorkingTreeDirty) {
    riskLevel = 'MEDIUM';
  }

  return {
    totalMutations,
    overwriteCount,
    createCount,
    deleteCount,
    unchangedCount,
    hasDestructiveChanges,
    riskLevel,
    requiresTypedConfirmation:
      preview.requiresConfirmation || hasDestructiveChanges || totalMutations > 0
  };
}

/**
 * Builds the deterministic typed confirmation phrase required before executing restore.
 */
export function getRestoreConfirmationPhrase(snapshotId: string): string {
  return `RESTORE ${snapshotId.trim()}`;
}

/**
 * Validates user-entered confirmation text against the required restore phrase.
 */
export function isRestoreConfirmationValid(input: string, snapshotId: string): boolean {
  const expected = getRestoreConfirmationPhrase(snapshotId);
  return input.trim() === expected;
}
