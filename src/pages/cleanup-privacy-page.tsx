import { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import { AllocationCompositionBar } from '@/components/charts/storage-treemap';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatBytes, formatNumber } from '@/lib/format';
import { desktopApi } from '@/lib/tauri';
import { useAppStore } from '@/store/use-app-store';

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
    <div className="space-y-5 pb-8">
      <Card className="glass-panel border-border py-5">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0 pb-3">
          <div>
            <CardTitle className="font-editorial text-2xl font-normal tracking-tight">
              Deep Cleanup & Browser Hygiene
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Declarative Windows cache discovery. Cleans container contents safely via Recycle
              Bin — preserves credentials, bookmarks, and lockfiles.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={selectSafeRecommended}>
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Select Recommended</span>
            </Button>
            <Button
              type="button"
              variant="default"
              disabled={cleanupScanning}
              onClick={() => void runCleanupScan()}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${cleanupScanning ? 'animate-spin' : ''}`} />
              <span>{cleanupScanning ? 'Scanning...' : 'Rescan Caches'}</span>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <AllocationCompositionBar segments={categoryBreakdown} />
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
          <TabsList>
            <TabsTrigger value="all">All ({cleanup?.candidates.length ?? 0})</TabsTrigger>
            <TabsTrigger value="system">System & GPU Shaders</TabsTrigger>
            <TabsTrigger value="privacy">Privacy & Browsers</TabsTrigger>
          </TabsList>
        </Tabs>

        <Button
          type="button"
          variant={selectedItems.length > 0 ? 'default' : 'outline'}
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

      <Card className="os-window overflow-hidden border-border py-0">
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-xs text-muted-foreground">
            <Sparkles className="mx-auto mb-2 h-5 w-5 text-muted-foreground" />
            No cache candidates matched in this filter.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filtered.map((item) => {
              const checked = selectedIds.has(item.id);
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 bg-card px-5 py-4 transition-colors hover:bg-secondary/40"
                >
                  <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const next = new Set(selectedIds);
                        if (checked) next.delete(item.id);
                        else next.add(item.id);
                        setSelectedIds(next);
                      }}
                      className="mt-1 h-4 w-4 accent-foreground"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-foreground">{item.title}</span>
                        <Badge variant={item.risk === 'Safe' ? 'secondary' : 'outline'}>
                          {item.risk}
                        </Badge>
                        {item.privacyRelated ? <Badge variant="outline">Privacy</Badge> : null}
                      </div>
                      <p className="text-xs text-muted-foreground">{item.description}</p>
                      <div className="font-mono-num truncate text-[11px] text-muted-foreground">
                        {item.path}
                      </div>
                    </div>
                  </label>

                  <div className="flex shrink-0 items-center gap-3">
                    <div className="font-mono-num text-right">
                      <div className="text-sm font-semibold text-foreground">
                        {formatBytes(item.bytes)}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {formatNumber(item.fileCount)} files
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void desktopApi.revealPath(item.path)}
                    >
                      Reveal
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
