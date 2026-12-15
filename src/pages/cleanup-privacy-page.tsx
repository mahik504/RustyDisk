import { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import { AllocationCompositionBar } from '../components/charts/storage-treemap';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { GlassCard } from '../components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '../components/ui/tabs';
import { formatBytes, formatNumber } from '../lib/format';
import { desktopApi } from '../lib/tauri';
import { useAppStore } from '../store/use-app-store';

export function CleanupPrivacyPage() {
  const { isDesktop, cleanup, cleanupScanning, runCleanupScan, requestPrune } = useAppStore();
  const [filter, setFilter] = useState<'all' | 'system' | 'privacy'>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const autoScannedRef = useRef(false);

  useEffect(() => {
    if (isDesktop && !cleanup && !cleanupScanning && !autoScannedRef.current) {
      autoScannedRef.current = true;
      void runCleanupScan();
    }
  }, [isDesktop, cleanup, cleanupScanning, runCleanupScan]);

  const filtered = useMemo(() => {
    const list = cleanup?.candidates ?? [];
    if (filter === 'privacy') return list.filter((c) => c.privacyRelated);
    if (filter === 'system') return list.filter((c) => !c.privacyRelated);
    return list;
  }, [cleanup, filter]);

  const selectedItems = useMemo(
    () => filtered.filter((c) => selectedIds.has(c.id)),
    [filtered, selectedIds],
  );

  const selectedBytes = useMemo(
    () => selectedItems.reduce((acc, c) => acc + c.bytes, 0),
    [selectedItems],
  );

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of cleanup?.candidates ?? []) {
      map.set(c.category, (map.get(c.category) ?? 0) + c.bytes);
    }
    return Array.from(map.entries()).map(([label, bytes]) => ({ label, bytes }));
  }, [cleanup]);

  function selectSafeRecommended() {
    setSelectedIds(new Set(filtered.filter((c) => c.recommended).map((c) => c.id)));
  }

  return (
    <div className="space-y-4 pb-6">
      <GlassCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Deep Cleanup & Browser Hygiene
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Declarative Windows cache discovery. Cleans container contents safely via Recycle Bin — preserves credentials, bookmarks, and lockfiles.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={selectSafeRecommended}>
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--semantic-safe)]" />
              <span>Select Recommended</span>
            </Button>
            <Button
              variant="primary"
              disabled={cleanupScanning}
              onClick={() => void runCleanupScan()}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${cleanupScanning ? 'animate-spin' : ''}`} />
              <span>{cleanupScanning ? 'Scanning...' : 'Rescan Caches'}</span>
            </Button>
          </div>
        </div>

        <AllocationCompositionBar segments={categoryBreakdown} />
      </GlassCard>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
          <TabsList>
            <TabsTrigger value="all">All ({cleanup?.candidates.length ?? 0})</TabsTrigger>
            <TabsTrigger value="system">System & GPU Shaders</TabsTrigger>
            <TabsTrigger value="privacy">Privacy & Browsers</TabsTrigger>
          </TabsList>
        </Tabs>

        <Button
          variant={selectedItems.length > 0 ? 'primary' : 'secondary'}
          disabled={selectedItems.length === 0}
          onClick={() =>
            requestPrune({
              category: filter === 'privacy' ? 'Privacy Cleanup' : 'Deep Cleanup',
              title: `Clean ${selectedItems.length} Cache Container(s)`,
              paths: selectedItems.map((i) => i.path),
              estimatedBytes: selectedBytes,
              clearContentsOnly: true,
              warningNote:
                'Only direct children inside verified cache directories are trashed; parent Windows container directories remain intact.',
            })
          }
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Review Dry-Run Clean ({formatBytes(selectedBytes)})</span>
        </Button>
      </div>

      <div className="space-y-2.5">
        {filtered.map((item) => {
          const checked = selectedIds.has(item.id);
          return (
            <GlassCard
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 p-3.5"
            >
              <label className="flex min-w-0 flex-1 items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => {
                    const next = new Set(selectedIds);
                    if (checked) next.delete(item.id);
                    else next.add(item.id);
                    setSelectedIds(next);
                  }}
                  className="mt-1 accent-[var(--accent-primary)]"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-xs text-[var(--text-primary)]">
                      {item.title}
                    </span>
                    <Badge tone={item.risk === 'Safe' ? 'safe' : 'warning'}>{item.risk}</Badge>
                    {item.privacyRelated ? <Badge tone="telemetry">Privacy</Badge> : null}
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">{item.description}</p>
                  <div className="truncate font-mono-num text-[11px] text-[var(--text-secondary)]">
                    {item.path}
                  </div>
                </div>
              </label>

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right font-mono-num">
                  <div className="text-sm font-bold text-[var(--text-primary)]">
                    {formatBytes(item.bytes)}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    {formatNumber(item.fileCount)} files
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void desktopApi.revealPath(item.path)}
                >
                  Reveal
                </Button>
              </div>
            </GlassCard>
          );
        })}

        {filtered.length === 0 ? (
          <GlassCard className="py-10 text-center text-xs text-[var(--text-secondary)]">
            <Sparkles className="mx-auto mb-2 h-5 w-5 text-[var(--accent-telemetry)]" />
            No cache candidates matched in this filter.
          </GlassCard>
        ) : null}
      </div>
    </div>
  );
}
