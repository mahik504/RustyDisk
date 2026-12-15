import { useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { FileBox, Play, Search, Trash2 } from 'lucide-react';
import { AllocationCompositionBar } from '../components/charts/storage-treemap';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { GlassCard } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { formatBytes, formatRelativeTime } from '../lib/format';
import { desktopApi } from '../lib/tauri';
import { useAppStore } from '../store/use-app-store';

export function LargeFilesPage() {
  const { analysis, analyzing, runAnalyze, selectedRoot, requestPrune } = useAppStore();
  const [query, setQuery] = useState('');
  const [minMb, setMinMb] = useState(50);
  const parentRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const minBytes = minMb * 1024 * 1024;
    return (analysis?.topFiles ?? []).filter(
      (f) =>
        f.allocatedBytes >= minBytes &&
        (!q || f.name.toLowerCase().includes(q) || f.path.toLowerCase().includes(q)),
    );
  }, [analysis, query, minMb]);

  const extSegments = useMemo(() => {
    const grouped = new Map<string, number>();
    for (const f of filtered) {
      const ext = f.extension ? `.${f.extension}` : 'other';
      grouped.set(ext, (grouped.get(ext) ?? 0) + f.allocatedBytes);
    }
    return Array.from(grouped.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, bytes]) => ({ label, bytes }));
  }, [filtered]);

  const rowVirtualizer = useVirtualizer({
    count: filtered.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 56,
    overscan: 8,
  });

  return (
    <div className="space-y-4 pb-6">
      <GlassCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Large Files Radar
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Top {analysis?.topFiles.length ?? 0} heaviest binaries, virtual disks, checkpoints, and archives indexed on {analysis?.root ?? selectedRoot}.
            </p>
          </div>
          <Button variant="primary" disabled={analyzing} onClick={() => void runAnalyze(selectedRoot)}>
            <Play className="h-3.5 w-3.5" />
            <span>{analyzing ? 'Scanning...' : `Rescan ${selectedRoot}`}</span>
          </Button>
        </div>

        <AllocationCompositionBar segments={extSegments} />

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-[var(--text-secondary)]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter filename or full path..."
              className="pl-8"
            />
          </div>
          <select
            value={minMb}
            onChange={(e) => setMinMb(Number(e.target.value))}
            className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-mono-num text-[var(--text-primary)]"
          >
            <option value={10}>&gt;= 10 MB</option>
            <option value={50}>&gt;= 50 MB</option>
            <option value={250}>&gt;= 250 MB</option>
            <option value={1024}>&gt;= 1 GB</option>
          </select>
        </div>
      </GlassCard>

      <GlassCard className="p-0 overflow-hidden">
        <div ref={parentRef} className="h-[440px] overflow-auto">
          {filtered.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-[var(--text-secondary)]">
              <FileBox className="h-6 w-6 text-[var(--accent-telemetry)]" />
              <span>Run a drive scan in Explorer or adjust threshold filter to display large binaries.</span>
            </div>
          ) : (
            <div style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: 'relative' }}>
              {rowVirtualizer.getVirtualItems().map((vRow) => {
                const file = filtered[vRow.index];
                if (!file) return null;
                return (
                  <div
                    key={file.path}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: `${vRow.size}px`,
                      transform: `translateY(${vRow.start}px)`,
                    }}
                    className="flex items-center justify-between gap-3 border-b border-[var(--border-hairline)]/60 px-4 hover:bg-[var(--bg-elevated)]/40"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                          {file.name}
                        </span>
                        <Badge tone="neutral" className="font-mono-num">
                          .{file.extension || 'bin'}
                        </Badge>
                      </div>
                      <div className="truncate font-mono-num text-[11px] text-[var(--text-secondary)]">
                        {file.path}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right font-mono-num">
                        <div className="text-xs font-bold text-[var(--text-primary)]">
                          {formatBytes(file.allocatedBytes)}
                        </div>
                        <div className="text-[10px] text-[var(--text-secondary)]">
                          {formatRelativeTime(file.modifiedMs)}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void desktopApi.revealPath(file.path)}
                      >
                        Reveal
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() =>
                          requestPrune({
                            category: 'Large Files',
                            title: `Move ${file.name} to Recycle Bin`,
                            paths: [file.path],
                            estimatedBytes: file.allocatedBytes,
                            clearContentsOnly: false,
                          })
                        }
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </GlassCard>
    </div>
  );
}
