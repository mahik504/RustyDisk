import { useEffect, useMemo, useRef, useState } from 'react';
import { Code2, FolderPlus, Lock, RefreshCw, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { AllocationCompositionBar } from '@/components/charts/storage-treemap';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatBytes, formatDurationMs, formatNumber, formatRelativeTime } from '@/lib/format';
import { desktopApi } from '@/lib/tauri';
import type { SafetyConfidence } from '@/lib/types';
import { useAppStore } from '@/store/use-app-store';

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
    <div className="space-y-5 pb-8">
      <Card className="rig-panel border-border py-5">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0 pb-3">
          <div>
            <CardTitle className="font-display text-2xl font-semibold tracking-tight">
              Developer Vault
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Isolates regenerable build outputs (<code className="font-mono-num">target/</code>,{' '}
              <code className="font-mono-num">node_modules/</code>,{' '}
              <code className="font-mono-num">.venv/</code>) while protecting{' '}
              <code className="font-mono-num">.git</code>,{' '}
              <code className="font-mono-num">.env*</code>, lockfiles, and Docker VHDX stores.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={() => void handleAddFolder()}>
              <FolderPlus className="h-3.5 w-3.5" />
              <span>Add Workspace Root</span>
            </Button>
            <Button
              type="button"
              variant="default"
              disabled={devVaultScanning}
              onClick={() => void runDevVaultScan(customRoots)}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${devVaultScanning ? 'animate-spin' : ''}`} />
              <span>{devVaultScanning ? 'Scanning...' : 'Scan Workspaces'}</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <AllocationCompositionBar
            segments={(devVault?.ecosystemBreakdown ?? []).map(([label, bytes]) => ({
              label,
              bytes,
            }))}
          />

          <div className="rig-well grid grid-cols-1 gap-px overflow-hidden bg-border sm:grid-cols-3">
            <div className="bg-card p-4">
              <div className="text-xs text-muted-foreground">Project Build Artifacts</div>
              <div className="font-mono-num mt-1 text-2xl font-semibold text-foreground">
                {formatBytes(devVault?.totalProjectBytes ?? 0)}
              </div>
              <div className="font-mono-num mt-1 text-[11px] text-muted-foreground">
                {devVault?.projects.length ?? 0} workspaces (
                {formatDurationMs(devVault?.elapsedMs ?? 0)})
              </div>
            </div>

            <div className="flex flex-col justify-between gap-2 bg-card p-4">
              <div>
                <div className="text-xs text-muted-foreground">Safe to Regenerate</div>
                <div className="font-mono-num mt-1 text-2xl font-semibold text-foreground">
                  {formatBytes(devVault?.safeReclaimableBytes ?? 0)}
                </div>
              </div>
              <div>
                <Button
                  type="button"
                  size="sm"
                  variant="default"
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

            <div className="bg-card p-4">
              <div className="text-xs text-muted-foreground">Protected Guards Active</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(devVault?.protectedPatterns ?? ['.git', '.env*', 'lockfiles']).map((pat) => (
                  <Badge key={pat} variant="outline" className="font-mono-num text-[10px]">
                    <Lock className="h-2.5 w-2.5" />
                    <span>{pat}</span>
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative max-w-sm min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter workspaces or ecosystems..."
            className="rounded-xl pl-9"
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

      <Card className="rig-panel overflow-hidden border-border py-0">
        <div className="divide-y divide-border">
          {projects.map((proj) => (
            <div
              key={proj.id}
              className="flex flex-wrap items-center justify-between gap-4 bg-card px-5 py-4 transition-colors hover:bg-secondary/40"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Code2 className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-foreground">{proj.name}</span>
                  <Badge variant="outline">{proj.ecosystem}</Badge>
                  {proj.confidence === 'safeToRegenerate' ? (
                    <Badge variant="secondary">
                      <ShieldCheck className="h-3 w-3" />
                      <span>Safe to Regenerate</span>
                    </Badge>
                  ) : (
                    <Badge variant="outline">Review First</Badge>
                  )}
                  {proj.hasGit ? <Badge variant="outline">.git locked</Badge> : null}
                  {proj.hasEnv ? <Badge variant="outline">.env locked</Badge> : null}
                </div>
                <div className="font-mono-num truncate text-[11px] text-muted-foreground">
                  {proj.rootPath} · {formatRelativeTime(proj.modifiedMs)}
                </div>
                <p className="text-[11px] text-muted-foreground">{proj.guidance}</p>
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                <div className="font-mono-num mr-1 text-right">
                  <div className="text-sm font-semibold text-foreground">
                    {formatBytes(proj.bytes)}
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    {formatNumber(proj.fileCount)} files
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void desktopApi.revealPath(proj.rootPath)}
                >
                  Reveal
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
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
            </div>
          ))}
        </div>
      </Card>

      {(devVault?.caches ?? []).length > 0 ? (
        <Card className="rig-panel border-border py-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">
              Shared Ecosystem Caches & Virtual Disks
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {devVault?.caches.map((cache) => (
              <div
                key={cache.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-foreground">{cache.name}</span>
                    <Badge variant="outline">{cache.ecosystem}</Badge>
                  </div>
                  <div className="font-mono-num truncate text-[11px] text-muted-foreground">
                    {cache.path}
                  </div>
                  <p className="text-[11px] text-muted-foreground">{cache.note}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono-num font-semibold text-foreground">
                    {formatBytes(cache.bytes)}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void desktopApi.revealPath(cache.path)}
                  >
                    Reveal
                  </Button>
                  {cache.deletable ? (
                    <Button
                      type="button"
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
                    <Badge variant="outline">Inspect Only</Badge>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
