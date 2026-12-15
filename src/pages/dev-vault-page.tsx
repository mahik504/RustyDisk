import { useEffect, useMemo, useRef, useState } from 'react';
import { Code2, FolderPlus, Lock, RefreshCw, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { AllocationCompositionBar } from '../components/charts/storage-treemap';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { GlassCard } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs';
import { formatBytes, formatDurationMs, formatNumber, formatRelativeTime } from '../lib/format';
import { desktopApi } from '../lib/tauri';
import type { SafetyConfidence } from '../lib/types';
import { useAppStore } from '../store/use-app-store';

export function DevVaultPage() {
  const { isDesktop, devVault, devVaultScanning, runDevVaultScan, requestPrune } = useAppStore();
  const [filter, setFilter] = useState<'all' | SafetyConfidence>('all');
  const [query, setQuery] = useState('');
  const [customRoots, setCustomRoots] = useState<string[]>([]);
  const autoScannedRef = useRef(false);

  useEffect(() => {
    if (isDesktop && !devVault && !devVaultScanning && !autoScannedRef.current) {
      autoScannedRef.current = true;
      void runDevVaultScan();
    }
  }, [isDesktop, devVault, devVaultScanning, runDevVaultScan]);

  const projects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (devVault?.projects ?? []).filter((p) => {
      if (filter !== 'all' && p.confidence !== filter) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.ecosystem.toLowerCase().includes(q) &&
        !p.rootPath.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [devVault, filter, query]);

  const safeArtifacts = useMemo(
    () =>
      (devVault?.projects ?? [])
        .filter((p) => p.confidence === 'safeToRegenerate')
        .flatMap((p) => p.artifactPaths),
    [devVault],
  );

  async function handleAddFolder() {
    const picked = await desktopApi.pickDirectory();
    if (picked) {
      const next = Array.from(new Set([...customRoots, picked]));
      setCustomRoots(next);
      void runDevVaultScan(next);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      {/* Header & Visual Footprint Breakdown */}
      <GlassCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Developer Vault
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Isolates regenerable build artifacts (<code className="font-mono-num">target/</code>, <code className="font-mono-num">node_modules/</code>, <code className="font-mono-num">.venv/</code>) while protecting <code className="font-mono-num">.git</code>, <code className="font-mono-num">.env*</code>, lockfiles, and Docker VHDX stores.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => void handleAddFolder()}>
              <FolderPlus className="h-3.5 w-3.5" />
              <span>Add Workspace Root</span>
            </Button>
            <Button
              variant="primary"
              disabled={devVaultScanning}
              onClick={() => void runDevVaultScan(customRoots)}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${devVaultScanning ? 'animate-spin' : ''}`} />
              <span>{devVaultScanning ? 'Scanning...' : 'Scan Workspaces'}</span>
            </Button>
          </div>
        </div>

        <AllocationCompositionBar
          segments={(devVault?.ecosystemBreakdown ?? []).map(([label, bytes]) => ({
            label,
            bytes,
          }))}
        />

        <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/65 p-3">
            <div className="text-[11px] text-[var(--text-secondary)]">Project Build Artifacts</div>
            <div className="mt-1 font-mono-num text-xl font-bold text-[var(--text-primary)]">
              {formatBytes(devVault?.totalProjectBytes ?? 0)}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              {devVault?.projects.length ?? 0} workspaces ({formatDurationMs(devVault?.elapsedMs ?? 0)})
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/65 p-3">
            <div className="text-[11px] text-[var(--text-secondary)]">Safe to Regenerate</div>
            <div className="mt-1 font-mono-num text-xl font-bold text-[var(--semantic-safe)]">
              {formatBytes(devVault?.safeReclaimableBytes ?? 0)}
            </div>
            <div className="mt-1">
              <Button
                size="sm"
                variant="primary"
                disabled={safeArtifacts.length === 0}
                onClick={() =>
                  requestPrune({
                    category: 'Developer Vault',
                    title: `Clean ${safeArtifacts.length} Safe Regenerable Build Output(s)`,
                    paths: safeArtifacts,
                    estimatedBytes: devVault?.safeReclaimableBytes ?? 0,
                    clearContentsOnly: false,
                    warningNote:
                      'Source code, .git directories, .env files, and lockfiles remain completely untouched.',
                  })
                }
              >
                <Trash2 className="h-3 w-3" />
                <span>Prune Safe Builds</span>
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/65 p-3">
            <div className="text-[11px] text-[var(--text-secondary)]">Protected Guards Active</div>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {(devVault?.protectedPatterns ?? ['.git', '.env*', 'lockfiles']).map((pat) => (
                <Badge key={pat} tone="neutral" className="font-mono-num text-[10px]">
                  <Lock className="h-2.5 w-2.5" />
                  {pat}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      </GlassCard>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-[var(--text-secondary)]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter workspaces or ecosystems..."
            className="pl-8"
          />
        </div>
        <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
          <TabsList>
            <TabsTrigger value="all">All ({devVault?.projects.length ?? 0})</TabsTrigger>
            <TabsTrigger value="safeToRegenerate">Safe Builds</TabsTrigger>
            <TabsTrigger value="reviewRequired">Review First</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Detected Projects */}
      <div className="space-y-2.5">
        {projects.map((proj) => (
          <GlassCard key={proj.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Code2 className="h-4 w-4 text-[var(--accent-telemetry)]" />
                <span className="font-semibold text-xs text-[var(--text-primary)]">{proj.name}</span>
                <Badge tone="telemetry">{proj.ecosystem}</Badge>
                {proj.confidence === 'safeToRegenerate' ? (
                  <Badge tone="safe">
                    <ShieldCheck className="h-3 w-3" />
                    Safe to Regenerate
                  </Badge>
                ) : (
                  <Badge tone="warning">Review First</Badge>
                )}
                {proj.hasGit ? <Badge tone="neutral">.git locked</Badge> : null}
                {proj.hasEnv ? <Badge tone="neutral">.env locked</Badge> : null}
              </div>
              <div className="truncate font-mono-num text-[11px] text-[var(--text-secondary)]">
                {proj.rootPath} · {formatRelativeTime(proj.modifiedMs)}
              </div>
              <p className="text-[11px] text-[var(--text-secondary)]">{proj.guidance}</p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="text-right font-mono-num mr-1">
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  {formatBytes(proj.bytes)}
                </div>
                <div className="text-[10px] text-[var(--text-secondary)]">
                  {formatNumber(proj.fileCount)} files
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void desktopApi.revealPath(proj.rootPath)}
              >
                Reveal
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() =>
                  requestPrune({
                    category: 'Developer Vault',
                    title: `Clean ${proj.name} Build Output`,
                    paths: proj.artifactPaths,
                    estimatedBytes: proj.bytes,
                    clearContentsOnly: false,
                    warningNote: `Deletes only build artifact paths (${proj.artifactPaths.length}), preserving source & config.`,
                  })
                }
              >
                <Trash2 className="h-3 w-3" />
                <span>Clean</span>
              </Button>
            </div>
          </GlassCard>
        ))}
      </div>

      {/* Shared Ecosystem Caches & WSL */}
      {(devVault?.caches ?? []).length > 0 ? (
        <GlassCard className="space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
            Shared Ecosystem Caches & Virtual Disks
          </h2>
          {devVault?.caches.map((cache) => (
            <div
              key={cache.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-3 text-xs"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">{cache.name}</span>
                  <Badge tone={cache.deletable ? 'warning' : 'danger'}>{cache.ecosystem}</Badge>
                </div>
                <div className="truncate font-mono-num text-[11px] text-[var(--text-secondary)]">
                  {cache.path}
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">{cache.note}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-num font-bold text-[var(--text-primary)]">
                  {formatBytes(cache.bytes)}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void desktopApi.revealPath(cache.path)}
                >
                  Reveal
                </Button>
                {cache.deletable ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      requestPrune({
                        category: 'Ecosystem Cache',
                        title: `Clear ${cache.name}`,
                        paths: [cache.path],
                        estimatedBytes: cache.bytes,
                        clearContentsOnly: true,
                      })
                    }
                  >
                    Purge Cache
                  </Button>
                ) : (
                  <Badge tone="neutral">Inspect Only</Badge>
                )}
              </div>
            </div>
          ))}
        </GlassCard>
      ) : null}
    </div>
  );
}
