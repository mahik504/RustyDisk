import { useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { FileBox, Play, Search, Trash2 } from 'lucide-react';
import { AllocationCompositionBar } from '@/components/charts/storage-treemap';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatBytes, formatRelativeTime } from '@/lib/format';
import { desktopApi } from '@/lib/tauri';
import { useAppStore } from '@/store/use-app-store';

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
    <div className="space-y-5 pb-8">
      <Card className="glass-panel border-border py-5">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0 pb-3">
          <div>
            <CardTitle className="font-editorial text-2xl font-normal tracking-tight">
              Large Files Radar
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Top {analysis?.topFiles.length ?? 0} heaviest binaries, virtual disks, checkpoints,
              and archives indexed on {analysis?.root ?? selectedRoot}.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="default"
            disabled={analyzing}
            onClick={() => void runAnalyze(selectedRoot)}
          >
            <Play className="h-3.5 w-3.5" />
            <span>{analyzing ? 'Scanning...' : `Rescan ${selectedRoot}`}</span>
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          <AllocationCompositionBar segments={extSegments} />

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter filename or full path..."
                className="rounded-xl pl-9"
              />
            </div>

            <Select value={String(minMb)} onValueChange={(v) => setMinMb(Number(v))}>
              <SelectTrigger className="font-mono-num h-9 w-[140px] rounded-xl text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="glass-popover">
                <SelectItem value="10" className="font-mono-num text-xs">
                  &gt;= 10 MB
                </SelectItem>
                <SelectItem value="50" className="font-mono-num text-xs">
                  &gt;= 50 MB
                </SelectItem>
                <SelectItem value="250" className="font-mono-num text-xs">
                  &gt;= 250 MB
                </SelectItem>
                <SelectItem value="1024" className="font-mono-num text-xs">
                  &gt;= 1 GB
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card className="glass-panel overflow-hidden border-border py-0">
        <div ref={parentRef} data-lenis-prevent className="h-[460px] overflow-auto">
          {filtered.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
              <FileBox className="h-6 w-6 text-muted-foreground" />
              <span>
                Run a drive scan in Explorer or lower the threshold to surface large files.
              </span>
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
                    className="flex items-center justify-between gap-3 border-b border-border/60 px-5 hover:bg-secondary/45"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-xs font-medium text-foreground">
                          {file.name}
                        </span>
                        <Badge variant="outline" className="font-mono-num">
                          .{file.extension || 'bin'}
                        </Badge>
                      </div>
                      <div className="font-mono-num truncate text-[11px] text-muted-foreground">
                        {file.path}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      <div className="font-mono-num mr-1 text-right">
                        <div className="text-xs font-semibold text-foreground">
                          {formatBytes(file.allocatedBytes)}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {formatRelativeTime(file.modifiedMs)}
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void desktopApi.revealPath(file.path)}
                      >
                        Reveal
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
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
      </Card>
    </div>
  );
}
