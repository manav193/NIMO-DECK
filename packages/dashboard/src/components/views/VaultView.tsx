import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  RotateCcw,
  RefreshCw,
  Lock,
  Layers,
  CheckCircle2,
  Search,
  Pin,
  FolderGit2,
  FileText
} from 'lucide-react';
import { Card } from '../common/Card.js';
import { Badge, type BadgeVariant } from '../common/Badge.js';
import { Button } from '../common/Button.js';
import { Tabs } from '../common/Tabs.js';
import { Modal } from '../common/Modal.js';
import { LoadingSkeleton, ErrorBanner, EmptyState } from '../common/FeedbackStates.js';
import { useDashboard } from '../../context/DashboardContext.js';
import {
  buildRestoreMutationEntries,
  computeRestoreRiskSummary,
  computeVaultInventoryStats,
  filterRestoreMutations,
  filterSnapshots,
  formatBytes,
  getRestoreConfirmationPhrase,
  isRestoreConfirmationValid,
  type RestoreExecutionSummary,
  type RestoreMutationAction,
  type RestoreMutationFilter,
  type RestoreRiskLevel,
  type SnapshotFilterKind
} from '../../services/vault-inspector.js';
import type { Project, RestorePreview, VaultSnapshot } from '@nimo-deck/shared';

const SNAPSHOT_FILTERS: Array<{ id: SnapshotFilterKind; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pinned', label: 'Pinned' },
  { id: 'FULL', label: 'Full' },
  { id: 'DIFFERENTIAL', label: 'Differential' },
  { id: 'SAFETY_PRE_RESTORE', label: 'Safety' }
];

const MUTATION_FILTERS: Array<{ id: RestoreMutationFilter; label: string }> = [
  { id: 'MUTATIONS', label: 'Changed Only' },
  { id: 'ALL', label: 'All Files' },
  { id: 'OVERWRITE', label: 'Overwrite' },
  { id: 'CREATE', label: 'Create' },
  { id: 'DELETE', label: 'Delete' },
  { id: 'UNCHANGED', label: 'Unchanged' }
];

function getMutationBadgeVariant(action: RestoreMutationAction): BadgeVariant {
  switch (action) {
    case 'DELETE':
      return 'red';
    case 'OVERWRITE':
      return 'amber';
    case 'CREATE':
      return 'green';
    default:
      return 'neutral';
  }
}

function getRiskBadgeVariant(risk: RestoreRiskLevel): BadgeVariant {
  switch (risk) {
    case 'HIGH':
      return 'red';
    case 'MEDIUM':
      return 'amber';
    default:
      return 'green';
  }
}

export const VaultView: React.FC = () => {
  const { service, selectedProjectId } = useDashboard();
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>(selectedProjectId || '');
  const [snapshots, setSnapshots] = useState<VaultSnapshot[]>([]);
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string>('');
  const [auditReport, setAuditReport] = useState<{
    isValid: boolean;
    totalVerified: number;
    tamperEvidentGuarantee: string;
  } | null>(null);
  const [preview, setPreview] = useState<RestorePreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'snapshots' | 'audit' | 'restore'>('snapshots');

  // Snapshot inventory filters
  const [snapshotQuery, setSnapshotQuery] = useState('');
  const [snapshotFilter, setSnapshotFilter] = useState<SnapshotFilterKind>('all');

  // Restore preview file mutation filters
  const [mutationFilter, setMutationFilter] = useState<RestoreMutationFilter>('MUTATIONS');
  const [mutationQuery, setMutationQuery] = useState('');

  // Safe restore confirmation modal state
  const [isConfirmModalOpen, setConfirmModalOpen] = useState(false);
  const [confirmationInput, setConfirmationInput] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreResult, setRestoreResult] = useState<RestoreExecutionSummary | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const loadPreviewForSnapshot = async (snapshotId: string, projectPath: string) => {
    try {
      setPreviewLoading(true);
      setRestoreError(null);
      const nextPreview = await service.getRestorePreview(snapshotId, projectPath);
      setSelectedSnapshotId(snapshotId);
      setPreview(nextPreview);
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : String(err));
    } finally {
      setPreviewLoading(false);
    }
  };

  const loadData = async (overrideProjectId?: string) => {
    try {
      setLoading(true);
      setError(null);

      const projectList = await service.listProjects();
      setProjects(projectList);

      const targetId =
        overrideProjectId ||
        selectedProjectId ||
        activeProjectId ||
        (projectList.length > 0 ? projectList[0].id : 'proj-1');
      setActiveProjectId(targetId);

      const activeProject = projectList.find((p) => p.id === targetId);
      const targetPath = activeProject?.localPath || 'C:\\Users\\manav\\OneDrive\\NIMO-DECK';

      const [snaps, audit] = await Promise.all([
        service.listVaultSnapshots(targetId),
        service.verifyAuditChain(targetId)
      ]);
      setSnapshots(snaps);
      setAuditReport(audit);

      if (snaps.length > 0) {
        const nextSnapId = snaps.some((s) => s.id === selectedSnapshotId)
          ? selectedSnapshotId
          : snaps[0].id;
        setSelectedSnapshotId(nextSnapId);
        const prev = await service.getRestorePreview(nextSnapId, targetPath);
        setPreview(prev);
      } else {
        setSelectedSnapshotId('');
        setPreview(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(selectedProjectId || undefined);
  }, [selectedProjectId]);

  const activeProject = projects.find((p) => p.id === activeProjectId);
  const activeProjectPath = activeProject?.localPath || 'C:\\Users\\manav\\OneDrive\\NIMO-DECK';

  const inventoryStats = useMemo(() => computeVaultInventoryStats(snapshots), [snapshots]);

  const filteredSnapshots = useMemo(
    () => filterSnapshots(snapshots, { query: snapshotQuery, filter: snapshotFilter }),
    [snapshots, snapshotQuery, snapshotFilter]
  );

  const selectedSnapshot = useMemo(
    () => snapshots.find((s) => s.id === selectedSnapshotId) || null,
    [snapshots, selectedSnapshotId]
  );

  const mutationEntries = useMemo(
    () => (preview ? buildRestoreMutationEntries(preview) : []),
    [preview]
  );

  const filteredMutations = useMemo(
    () => filterRestoreMutations(mutationEntries, mutationFilter, mutationQuery),
    [mutationEntries, mutationFilter, mutationQuery]
  );

  const riskSummary = useMemo(
    () => (preview ? computeRestoreRiskSummary(preview) : null),
    [preview]
  );

  const handleOpenRestorePreview = async (snapshot: VaultSnapshot) => {
    setRestoreResult(null);
    setTab('restore');
    await loadPreviewForSnapshot(snapshot.id, activeProjectPath);
  };

  const handleOpenConfirmModal = () => {
    setConfirmationInput('');
    setRestoreError(null);
    setConfirmModalOpen(true);
  };

  const handleExecuteRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview || !isRestoreConfirmationValid(confirmationInput, preview.snapshotId)) {
      return;
    }

    try {
      setIsRestoring(true);
      setRestoreError(null);
      const summary = await service.executeRestore({
        snapshotId: preview.snapshotId,
        projectPath: preview.targetPath,
        confirmRestore: true
      });
      setRestoreResult(summary);
      setConfirmModalOpen(false);
      setConfirmationInput('');
      await loadData(activeProjectId);
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsRestoring(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={5} height={40} />;
  if (error) return <ErrorBanner message={error} onRetry={() => loadData(activeProjectId)} />;

  const requiredPhrase = preview ? getRestoreConfirmationPhrase(preview.snapshotId) : '';
  const canConfirmRestore = Boolean(
    preview && isRestoreConfirmationValid(confirmationInput, preview.snapshotId)
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: 'var(--deck-bg-surface)',
          padding: '16px 20px',
          borderRadius: 'var(--deck-radius-lg)',
          border: '1px solid var(--deck-border)',
          flexWrap: 'wrap',
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <ShieldCheck size={24} color="var(--deck-warning)" />
          <div>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 600 }}>
              DECK VAULT & Disaster Recovery
            </h3>
            <span style={{ fontSize: '12px', color: 'var(--deck-text-muted)' }}>
              Content-Addressed Snapshots (CAS) & Cryptographic Audit Verification
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {projects.length > 0 && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                backgroundColor: 'var(--deck-bg-navy)',
                padding: '6px 10px',
                borderRadius: 'var(--deck-radius-md)',
                border: '1px solid var(--deck-border)'
              }}
            >
              <FolderGit2 size={14} color="var(--deck-accent-blue-light)" />
              <select
                aria-label="Select vault project"
                value={activeProjectId}
                onChange={(e) => {
                  setRestoreResult(null);
                  loadData(e.target.value);
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: 'var(--deck-text-primary)',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id} style={{ backgroundColor: 'var(--deck-bg-navy)' }}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <Button
            variant="secondary"
            icon={<RefreshCw size={14} />}
            onClick={() => loadData(activeProjectId)}
          >
            Verify Chain & Refresh
          </Button>
        </div>
      </div>

      {/* Vault Inventory Summary Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '12px'
        }}
      >
        <Card>
          <span style={{ fontSize: '12px', color: 'var(--deck-text-muted)' }}>Total Snapshots</span>
          <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '4px' }}>
            {inventoryStats.totalSnapshots}
          </div>
        </Card>
        <Card>
          <span style={{ fontSize: '12px', color: 'var(--deck-text-muted)' }}>
            Pinned Golden Points
          </span>
          <div
            style={{
              fontSize: '22px',
              fontWeight: 700,
              color: 'var(--deck-warning)',
              marginTop: '4px'
            }}
          >
            {inventoryStats.pinnedCount}
          </div>
        </Card>
        <Card>
          <span style={{ fontSize: '12px', color: 'var(--deck-text-muted)' }}>CAS Footprint</span>
          <div style={{ fontSize: '22px', fontWeight: 700, marginTop: '4px' }}>
            {inventoryStats.formattedTotalSize}
          </div>
        </Card>
        <Card>
          <span style={{ fontSize: '12px', color: 'var(--deck-text-muted)' }}>Audit Chain</span>
          <div style={{ marginTop: '8px' }}>
            <Badge variant={auditReport?.isValid ? 'green' : 'red'} size="sm" dot>
              {auditReport?.isValid
                ? `Valid (${auditReport.totalVerified} records)`
                : 'Integrity Warning'}
            </Badge>
          </div>
        </Card>
      </div>

      {restoreResult && (
        <div
          style={{
            padding: '12px 16px',
            backgroundColor: 'var(--deck-success-subtle)',
            borderRadius: 'var(--deck-radius-md)',
            border: '1px solid rgba(16, 185, 129, 0.25)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <CheckCircle2 size={18} color="var(--deck-success)" />
            <span style={{ fontSize: '13px', color: 'var(--deck-text-primary)' }}>
              Restored snapshot <code>{restoreResult.snapshotId}</code> ({restoreResult.filesRestored}{' '}
              files). Pre-restore safety snapshot <code>{restoreResult.safetySnapshotId}</code> was
              pinned automatically.
            </span>
          </div>
          <Button size="sm" variant="ghost" onClick={() => setRestoreResult(null)}>
            Dismiss
          </Button>
        </div>
      )}

      <Tabs
        activeTab={tab}
        onTabChange={(id) => setTab(id as typeof tab)}
        tabs={[
          {
            id: 'snapshots',
            label: 'Differential Snapshots',
            icon: <Layers size={15} />,
            badge: snapshots.length
          },
          { id: 'audit', label: 'Cryptographic Audit Verification', icon: <Lock size={15} /> },
          {
            id: 'restore',
            label: 'Disaster Recovery Preview',
            icon: <RotateCcw size={15} />,
            badge: riskSummary?.totalMutations
          }
        ]}
      />

      {/* Snapshots Tab */}
      {tab === 'snapshots' && (
        <Card
          title="Snapshot Inventory"
          subtitle="Non-destructive content-addressed snapshots with deduplicated CAS blobs"
        >
          {/* Search & Filter Controls */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '12px',
              marginBottom: '14px',
              flexWrap: 'wrap'
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '7px 12px',
                backgroundColor: 'var(--deck-bg-navy)',
                border: '1px solid var(--deck-border)',
                borderRadius: 'var(--deck-radius-md)',
                flex: '1 1 260px',
                maxWidth: '420px'
              }}
            >
              <Search size={15} color="var(--deck-text-muted)" />
              <input
                type="text"
                placeholder="Filter by description, snapshot ID, commit SHA, or hash..."
                value={snapshotQuery}
                onChange={(e) => setSnapshotQuery(e.target.value)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: 'var(--deck-text-primary)',
                  fontSize: '12px',
                  width: '100%',
                  fontFamily: 'inherit'
                }}
              />
            </div>

            <div
              style={{
                display: 'flex',
                gap: '4px',
                backgroundColor: 'var(--deck-bg-navy)',
                padding: '4px',
                borderRadius: 'var(--deck-radius-md)',
                border: '1px solid var(--deck-border)',
                flexWrap: 'wrap'
              }}
            >
              {SNAPSHOT_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSnapshotFilter(f.id)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: 'var(--deck-radius-sm)',
                    border: 'none',
                    backgroundColor:
                      snapshotFilter === f.id ? 'var(--deck-accent-blue)' : 'transparent',
                    color: snapshotFilter === f.id ? '#ffffff' : 'var(--deck-text-secondary)',
                    fontSize: '12px',
                    fontWeight: snapshotFilter === f.id ? 600 : 500,
                    cursor: 'pointer'
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filteredSnapshots.length === 0 ? (
            <EmptyState
              icon={<Layers size={36} color="var(--deck-text-muted)" />}
              title="No Matching Snapshots"
              description={
                snapshotQuery || snapshotFilter !== 'all'
                  ? 'Adjust your snapshot search query or filter pill to see available recovery points.'
                  : 'Snapshots captured for this project will appear here.'
              }
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {filteredSnapshots.map((s) => {
                const isSelected = s.id === selectedSnapshotId;
                return (
                  <div
                    key={s.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 14px',
                      backgroundColor: 'var(--deck-bg-navy)',
                      borderRadius: 'var(--deck-radius-md)',
                      border: `1px solid ${isSelected ? 'var(--deck-accent-blue)' : 'var(--deck-border)'}`,
                      gap: '12px',
                      flexWrap: 'wrap'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 600, fontSize: '14px' }}>{s.description}</span>
                        {s.isPinned && (
                          <Badge variant="amber" size="sm">
                            <Pin size={10} /> Pinned
                          </Badge>
                        )}
                        <Badge
                          variant={
                            s.snapshotType === 'SAFETY_PRE_RESTORE'
                              ? 'green'
                              : s.snapshotType === 'DIFFERENTIAL'
                                ? 'blue'
                                : 'neutral'
                          }
                          size="sm"
                        >
                          {s.snapshotType}
                        </Badge>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          gap: '12px',
                          marginTop: '6px',
                          fontSize: '11px',
                          color: 'var(--deck-text-muted)',
                          fontFamily: 'var(--deck-font-mono)',
                          flexWrap: 'wrap'
                        }}
                      >
                        <span>ID: {s.id}</span>
                        <span>Root: {s.rootHash ? s.rootHash.slice(0, 14) : 'genesis'}...</span>
                        {s.commitSha && <span>Commit: {s.commitSha.slice(0, 7)}</span>}
                        <span>Files: {s.fileCount}</span>
                        <span>Size: {formatBytes(s.sizeBytes)}</span>
                        <span>{new Date(s.createdAt).toLocaleString()}</span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <Button
                        size="sm"
                        variant={isSelected ? 'primary' : 'secondary'}
                        onClick={() => handleOpenRestorePreview(s)}
                      >
                        Preview Restore
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* Audit Verification Tab */}
      {tab === 'audit' && auditReport && (
        <Card
          title="Audit Chain Verification Report"
          subtitle="Full cryptographic check from genesis hash to head"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '16px',
                backgroundColor: auditReport.isValid
                  ? 'var(--deck-success-subtle)'
                  : 'var(--deck-danger-subtle)',
                borderRadius: 'var(--deck-radius-md)',
                border: `1px solid ${auditReport.isValid ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)'}`
              }}
            >
              <CheckCircle2
                size={24}
                color={auditReport.isValid ? 'var(--deck-success)' : 'var(--deck-danger)'}
              />
              <div>
                <h4
                  style={{
                    margin: 0,
                    fontSize: '15px',
                    fontWeight: 600,
                    color: auditReport.isValid ? 'var(--deck-success)' : 'var(--deck-danger)'
                  }}
                >
                  {auditReport.isValid
                    ? 'Audit Chain Cryptographically Valid'
                    : 'Tamper Detected in Chain'}
                </h4>
                <p
                  style={{
                    margin: '4px 0 0 0',
                    fontSize: '12px',
                    color: 'var(--deck-text-secondary)'
                  }}
                >
                  Successfully verified {auditReport.totalVerified} chained records linking to
                  genesis hash.
                </p>
              </div>
            </div>

            <div
              style={{
                padding: '14px',
                backgroundColor: 'var(--deck-bg-navy)',
                borderRadius: 'var(--deck-radius-md)',
                border: '1px solid var(--deck-border)',
                fontSize: '13px',
                color: 'var(--deck-text-secondary)',
                lineHeight: 1.5
              }}
            >
              <strong style={{ color: 'var(--deck-text-primary)' }}>
                Tamper-Evident Security Model:{' '}
              </strong>
              {auditReport.tamperEvidentGuarantee}
            </div>
          </div>
        </Card>
      )}

      {/* Restore Tab */}
      {tab === 'restore' && (
        <Card
          title="Safe Restore Dry-Run Preview"
          subtitle="Inspect exact proposed file mutations prior to executing disk writes"
          action={
            snapshots.length > 0 ? (
              <select
                aria-label="Select snapshot to preview"
                value={selectedSnapshotId}
                onChange={(e) => loadPreviewForSnapshot(e.target.value, activeProjectPath)}
                style={{
                  background: 'var(--deck-bg-navy)',
                  border: '1px solid var(--deck-border)',
                  color: 'var(--deck-text-primary)',
                  fontSize: '12px',
                  fontWeight: 600,
                  padding: '6px 10px',
                  borderRadius: 'var(--deck-radius-md)',
                  cursor: 'pointer'
                }}
              >
                {snapshots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} — {s.description}
                  </option>
                ))}
              </select>
            ) : undefined
          }
        >
          {previewLoading ? (
            <LoadingSkeleton rows={4} height={36} />
          ) : !preview || !riskSummary ? (
            <EmptyState
              icon={<RotateCcw size={36} color="var(--deck-text-muted)" />}
              title="No Snapshot Selected"
              description="Select a recovery snapshot to inspect its dry-run file mutation plan."
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Safety Gate Banner */}
              <div
                style={{
                  padding: '12px 16px',
                  backgroundColor: 'var(--deck-warning-subtle)',
                  borderRadius: 'var(--deck-radius-md)',
                  border: '1px solid rgba(245, 158, 11, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                  <AlertTriangle size={18} color="var(--deck-warning)" />
                  <span style={{ fontSize: '13px', color: 'var(--deck-text-secondary)' }}>
                    <strong>Zero-Data-Loss Safety Gate: </strong>
                    Restoring <code>{preview.snapshotId}</code>
                    {selectedSnapshot ? ` (${selectedSnapshot.description})` : ''} automatically
                    captures a pinned pre-restore safety snapshot before any disk write.
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <Badge variant={getRiskBadgeVariant(riskSummary.riskLevel)} size="sm">
                    Risk: {riskSummary.riskLevel}
                  </Badge>
                  {preview.isWorkingTreeDirty && (
                    <Badge variant="red" size="sm">
                      Working Tree Dirty
                    </Badge>
                  )}
                </div>
              </div>

              {restoreError && <ErrorBanner message={restoreError} />}

              {/* Mutation Counters */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '12px'
                }}
              >
                <div
                  style={{
                    padding: '12px',
                    backgroundColor: 'var(--deck-bg-navy)',
                    borderRadius: 'var(--deck-radius-md)',
                    border: '1px solid var(--deck-border)'
                  }}
                >
                  <span style={{ fontSize: '12px', color: 'var(--deck-text-muted)' }}>
                    Files to Overwrite
                  </span>
                  <div
                    style={{
                      fontSize: '20px',
                      fontWeight: 600,
                      color: 'var(--deck-warning)',
                      marginTop: '4px'
                    }}
                  >
                    {riskSummary.overwriteCount}
                  </div>
                </div>

                <div
                  style={{
                    padding: '12px',
                    backgroundColor: 'var(--deck-bg-navy)',
                    borderRadius: 'var(--deck-radius-md)',
                    border: '1px solid var(--deck-border)'
                  }}
                >
                  <span style={{ fontSize: '12px', color: 'var(--deck-text-muted)' }}>
                    Files to Create
                  </span>
                  <div
                    style={{
                      fontSize: '20px',
                      fontWeight: 600,
                      color: 'var(--deck-success)',
                      marginTop: '4px'
                    }}
                  >
                    {riskSummary.createCount}
                  </div>
                </div>

                <div
                  style={{
                    padding: '12px',
                    backgroundColor: 'var(--deck-bg-navy)',
                    borderRadius: 'var(--deck-radius-md)',
                    border: '1px solid var(--deck-border)'
                  }}
                >
                  <span style={{ fontSize: '12px', color: 'var(--deck-text-muted)' }}>
                    Files to Delete
                  </span>
                  <div
                    style={{
                      fontSize: '20px',
                      fontWeight: 600,
                      color: 'var(--deck-danger)',
                      marginTop: '4px'
                    }}
                  >
                    {riskSummary.deleteCount}
                  </div>
                </div>

                <div
                  style={{
                    padding: '12px',
                    backgroundColor: 'var(--deck-bg-navy)',
                    borderRadius: 'var(--deck-radius-md)',
                    border: '1px solid var(--deck-border)'
                  }}
                >
                  <span style={{ fontSize: '12px', color: 'var(--deck-text-muted)' }}>
                    Unchanged Files
                  </span>
                  <div
                    style={{
                      fontSize: '20px',
                      fontWeight: 600,
                      color: 'var(--deck-text-secondary)',
                      marginTop: '4px'
                    }}
                  >
                    {riskSummary.unchangedCount}
                  </div>
                </div>
              </div>

              {/* File-Level Mutation Inspector */}
              <div
                style={{
                  backgroundColor: 'var(--deck-bg-navy)',
                  borderRadius: 'var(--deck-radius-md)',
                  border: '1px solid var(--deck-border)',
                  padding: '14px'
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    marginBottom: '12px',
                    flexWrap: 'wrap'
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '6px 10px',
                      backgroundColor: 'var(--deck-bg-surface)',
                      border: '1px solid var(--deck-border)',
                      borderRadius: 'var(--deck-radius-sm)',
                      flex: '1 1 220px',
                      maxWidth: '340px'
                    }}
                  >
                    <Search size={14} color="var(--deck-text-muted)" />
                    <input
                      type="text"
                      placeholder="Filter file paths..."
                      value={mutationQuery}
                      onChange={(e) => setMutationQuery(e.target.value)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        outline: 'none',
                        color: 'var(--deck-text-primary)',
                        fontSize: '12px',
                        width: '100%',
                        fontFamily: 'var(--deck-font-mono)'
                      }}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                    {MUTATION_FILTERS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setMutationFilter(f.id)}
                        style={{
                          padding: '4px 8px',
                          borderRadius: 'var(--deck-radius-sm)',
                          border: '1px solid var(--deck-border)',
                          backgroundColor:
                            mutationFilter === f.id
                              ? 'var(--deck-accent-blue)'
                              : 'var(--deck-bg-surface)',
                          color:
                            mutationFilter === f.id ? '#ffffff' : 'var(--deck-text-secondary)',
                          fontSize: '11px',
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredMutations.length === 0 ? (
                  <div
                    style={{
                      padding: '18px',
                      textAlign: 'center',
                      fontSize: '12px',
                      color: 'var(--deck-text-muted)'
                    }}
                  >
                    No files match the current mutation filter.
                  </div>
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                      maxHeight: '260px',
                      overflowY: 'auto'
                    }}
                  >
                    {filteredMutations.map((entry) => (
                      <div
                        key={`${entry.action}-${entry.path}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px',
                          padding: '8px 10px',
                          backgroundColor: 'var(--deck-bg-surface)',
                          borderRadius: 'var(--deck-radius-sm)',
                          border: '1px solid var(--deck-border)'
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            minWidth: 0
                          }}
                        >
                          <FileText size={14} color="var(--deck-text-muted)" />
                          <span
                            style={{
                              fontSize: '12px',
                              fontFamily: 'var(--deck-font-mono)',
                              color: 'var(--deck-text-primary)',
                              wordBreak: 'break-all'
                            }}
                          >
                            {entry.path}
                          </span>
                        </div>
                        <Badge variant={getMutationBadgeVariant(entry.action)} size="sm">
                          {entry.action}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap'
                }}
              >
                <span
                  style={{
                    fontSize: '11px',
                    color: 'var(--deck-text-muted)',
                    fontFamily: 'var(--deck-font-mono)'
                  }}
                >
                  Target: {preview.targetPath}
                </span>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <Button variant="secondary" onClick={() => setTab('snapshots')}>
                    Back to Snapshots
                  </Button>
                  <Button
                    variant="danger"
                    icon={<RotateCcw size={14} />}
                    onClick={handleOpenConfirmModal}
                  >
                    Execute Safe Restore
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Typed Confirmation Safety Modal */}
      <Modal
        isOpen={isConfirmModalOpen}
        onClose={() => setConfirmModalOpen(false)}
        title="Confirm Safe Snapshot Restore"
      >
        {preview && riskSummary && (
          <form
            onSubmit={handleExecuteRestore}
            style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
          >
            <div
              style={{
                padding: '12px',
                backgroundColor: 'var(--deck-danger-subtle)',
                borderRadius: 'var(--deck-radius-md)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                fontSize: '13px',
                color: 'var(--deck-text-secondary)',
                lineHeight: 1.5
              }}
            >
              This operation will apply{' '}
              <strong style={{ color: 'var(--deck-text-primary)' }}>
                {riskSummary.totalMutations} file mutation(s)
              </strong>{' '}
              ({riskSummary.overwriteCount} overwrite, {riskSummary.createCount} create,{' '}
              {riskSummary.deleteCount} delete) to <code>{preview.targetPath}</code>. A pinned{' '}
              <code>SAFETY_PRE_RESTORE</code> snapshot will be recorded first.
            </div>

            <div>
              <label
                htmlFor="restore-confirm-input"
                style={{ display: 'block', fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}
              >
                Type{' '}
                <code style={{ color: 'var(--deck-warning)' }}>{requiredPhrase}</code> to unlock
                restore:
              </label>
              <input
                id="restore-confirm-input"
                type="text"
                autoComplete="off"
                placeholder={requiredPhrase}
                value={confirmationInput}
                onChange={(e) => setConfirmationInput(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  backgroundColor: 'var(--deck-bg-navy)',
                  border: '1px solid var(--deck-border)',
                  borderRadius: 'var(--deck-radius-md)',
                  color: 'var(--deck-text-primary)',
                  fontFamily: 'var(--deck-font-mono)',
                  fontSize: '13px'
                }}
              />
            </div>

            {restoreError && <ErrorBanner message={restoreError} />}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setConfirmModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="danger"
                loading={isRestoring}
                disabled={!canConfirmRestore}
                icon={<RotateCcw size={14} />}
              >
                Confirm & Restore
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
