import { useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  Copy,
  File as FileIcon,
  Folder,
  FolderOpen,
  Play,
  Square,
  Trash2,
} from 'lucide-react';
import { AllocationCompositionBar, StorageTreemap } from '@/components/charts/storage-treemap';
import { Badge } from '@/components/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatBytes, formatDurationMs, formatNumber, formatRelativeTime } from '@/lib/format';
import { desktopApi } from '@/lib/tauri';
import type { AnalysisNode } from '@/lib/types';
import { useAppStore } from '@/store/use-app-store';

export function ExplorerPage() {
  const {
    volumes,
    selectedRoot,
    setSelectedRoot,
    analysis,
    analyzing,
    scanProgress,
    analysisError,
    devVault,
    runAnalyze,
    cancelAnalyze,
    requestPrune,
    setStatusBanner,
  } = useAppStore();

  const [currentDir, setCurrentDir] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<AnalysisNode | null>(null);
  const parentRef = useRef<HTMLDivElement>(null);

  const activeDir = useMemo(() => {
    if (!analysis) return selectedRoot;
    if (currentDir && (currentDir === analysis.root || analysis.allDirs[currentDir])) {
      return currentDir;
    }
    return analysis.root;
  }, [analysis, currentDir, selectedRoot]);

  const currentChildren = useMemo<AnalysisNode[]>(() => {
    if (!analysis) return [];
    if (activeDir === analysis.root) {
      return analysis.rootChildren;
    }
    return analysis.allDirs[activeDir] ?? [];
  }, [analysis, activeDir]);

  const activeDirTotal = useMemo(() => {
    if (!analysis) return 0;
    return (
      analysis.dirTotals[activeDir]?.allocatedBytes ??
      (activeDir === analysis.root ? analysis.totalAllocatedBytes : 0)
    );
  }, [analysis, activeDir]);

  const breadcrumbs = useMemo(() => {
    if (!analysis) return [];
    const rootNorm = analysis.root.replace(/[\\/]+$/, '');
    const curNorm = activeDir.replace(/[\\/]+$/, '');
    if (curNorm === rootNorm || !curNorm.startsWith(rootNorm)) {
      return [{ label: analysis.root, path: analysis.root }];
    }
    const rel = curNorm.slice(rootNorm.length).replace(/^[\\/]+/, '');
    if (!rel) return [{ label: analysis.root, path: analysis.root }];
    const parts = rel.split(/[\\/]/).filter(Boolean);
    const crumbs = [{ label: analysis.root, path: analysis.root }];
    let acc = rootNorm;
    for (const part of parts) {
      acc = `${acc}\\${part}`;
      crumbs.push({ label: part, path: acc });
    }
    return crumbs;
  }, [analysis, activeDir]);

  const rowVirtualizer = useVirtualizer({
    count: currentChildren.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 44,
    overscan: 10,
  });

  async function handleChooseFolder() {
    const picked = await desktopApi.pickDirectory();
    if (picked) {
      setSelectedRoot(picked);
      setCurrentDir(null);
      setSelectedNode(null);
      void runAnalyze(picked);
    }
  }

  return (
    <div className="space-y-5 pb-8">
      {/* Toolbar Control Header */}
      <Card className="rig-panel border-border py-4">
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={selectedRoot}
              onValueChange={(value) => {
                setSelectedRoot(value);
                setCurrentDir(null);
                setSelectedNode(null);
              }}
            >
              <SelectTrigger className="font-mono-num h-9 w-[220px] rounded-md text-xs">
                <SelectValue placeholder="Select volume" />
              </SelectTrigger>
              <SelectContent>
                {volumes.map((v) => (
                  <SelectItem key={v.mountPoint} value={v.mountPoint} className="font-mono-num text-xs">
                    {v.mountPoint} ({formatBytes(v.usedBytes)} used)
                  </SelectItem>
                ))}
                {!volumes.some((v) => v.mountPoint === selectedRoot) ? (
                  <SelectItem value={selectedRoot} className="font-mono-num text-xs">
                    {selectedRoot}
                  </SelectItem>
                ) : null}
              </SelectContent>
            </Select>

            <Button type="button" variant="outline" onClick={() => void handleChooseFolder()}>
              <FolderOpen className="h-3.5 w-3.5" />
              <span>Choose Folder</span>
            </Button>

            {analyzing ? (
              <Button type="button" variant="destructive" onClick={() => void cancelAnalyze()}>
                <Square className="h-3.5 w-3.5" />
                <span>Stop Scan</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="default"
                onClick={() => {
                  setCurrentDir(null);
                  setSelectedNode(null);
                  void runAnalyze(selectedRoot);
                }}
              >
                <Play className="h-3.5 w-3.5" />
                <span>Run Scan</span>
              </Button>
            )}
          </div>

          {analysis ? (
            <div className="font-mono-num flex flex-wrap items-center gap-1.5 text-[11px]">
              <Badge variant="outline">{analysis.engine}</Badge>
              <Badge variant="secondary">{formatDurationMs(analysis.elapsedMs)}</Badge>
              <Badge variant="secondary">{formatNumber(analysis.totalFiles)} files</Badge>
              <Badge variant="default">{formatBytes(analysis.totalAllocatedBytes)} allocated</Badge>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {analyzing && scanProgress ? (
        <Card className="rig-panel border-border py-3.5">
          <CardContent className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono-num font-medium text-foreground">
                Enumerating · {formatNumber(scanProgress.files)} files ·{' '}
                {formatBytes(scanProgress.bytes)}
              </span>
              <span className="font-mono-num max-w-[55%] truncate text-muted-foreground">
                {scanProgress.currentPath}
              </span>
            </div>
            <Progress value={66} className="h-1.5 animate-pulse" />
          </CardContent>
        </Card>
      ) : null}

      {analysisError ? (
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive">
          {analysisError}
        </div>
      ) : null}

      {/* Breadcrumbs + CAD Hatched Treemap */}
      <Card className="rig-panel border-border py-5">
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Breadcrumb>
              <BreadcrumbList>
                {breadcrumbs.map((crumb, idx) => {
                  const isLast = idx === breadcrumbs.length - 1;
                  return (
                    <span key={crumb.path} className="inline-flex items-center gap-1.5">
                      {idx > 0 ? <BreadcrumbSeparator /> : null}
                      <BreadcrumbItem>
                        {isLast ? (
                          <BreadcrumbPage className="font-mono-num text-xs font-medium">
                            {crumb.label}
                          </BreadcrumbPage>
                        ) : (
                          <BreadcrumbLink
                            href={`#${crumb.path}`}
                            onClick={(e) => {
                              e.preventDefault();
                              setCurrentDir(crumb.path);
                              setSelectedNode(null);
                            }}
                            className="font-mono-num cursor-pointer text-xs"
                          >
                            {crumb.label}
                          </BreadcrumbLink>
                        )}
                      </BreadcrumbItem>
                    </span>
                  );
                })}
              </BreadcrumbList>
            </Breadcrumb>

            <span className="font-mono-num text-xs text-muted-foreground">
              Slice total:{' '}
              <strong className="font-medium text-foreground">
                {formatBytes(activeDirTotal)}
              </strong>
            </span>
          </div>

          <StorageTreemap
            nodes={currentChildren}
            selectedPath={selectedNode?.path ?? null}
            isRegenerable={(node) => {
              const lower = node.name.toLowerCase();
              if (
                /(node_modules|target|\.venv|__pycache__|cache|temp|shaders|dist|\.next)/.test(
                  lower,
                )
              ) {
                return true;
              }
              return (devVault?.projects ?? []).some((proj) =>
                proj.artifactPaths.some(
                  (art) => art.startsWith(node.path) || node.path.startsWith(art),
                ),
              );
            }}
            onSelect={(node) => setSelectedNode(node)}
            onDrill={(path) => {
              if (analysis?.allDirs[path]) {
                setCurrentDir(path);
                setSelectedNode(null);
              }
            }}
          />

          {analysis && analysis.extensions.length > 0 ? (
            <AllocationCompositionBar
              segments={analysis.extensions.slice(0, 6).map((e) => ({
                label: e.extension,
                bytes: e.allocatedBytes,
              }))}
            />
          ) : null}
        </CardContent>
      </Card>

      {/* Bottom Split: Virtualized Directory Contents + Inspector */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="rig-panel overflow-hidden border-border py-0 lg:col-span-8">
          <div className="flex items-center justify-between border-b border-border px-5 py-3 text-xs">
            <span className="font-medium text-foreground">
              Directory Contents ({currentChildren.length})
            </span>
            <span className="font-mono-num text-[11px] text-muted-foreground">
              Allocated Share & Size
            </span>
          </div>

          <div ref={parentRef} data-lenis-prevent className="h-[348px] overflow-auto">
            {currentChildren.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                Empty or unindexed subtree.
              </div>
            ) : (
              <div style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: 'relative' }}>
                {rowVirtualizer.getVirtualItems().map((vRow) => {
                  const node = currentChildren[vRow.index];
                  if (!node) return null;
                  const pct =
                    activeDirTotal > 0 ? (node.allocatedBytes / activeDirTotal) * 100 : 0;
                  const active = selectedNode?.path === node.path;
                  return (
                    <div
                      key={node.path}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: `${vRow.size}px`,
                        transform: `translateY(${vRow.start}px)`,
                      }}
                      onClick={() => setSelectedNode(node)}
                      onDoubleClick={() => {
                        if (node.isDir && analysis?.allDirs[node.path]) {
                          setCurrentDir(node.path);
                          setSelectedNode(null);
                        }
                      }}
                      className={`flex cursor-pointer items-center justify-between border-b border-border/60 px-5 text-xs transition-colors ${
                        active ? 'bg-secondary/90' : 'hover:bg-secondary/45'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5 pr-3">
                        {node.isDir ? (
                          <Folder className="h-4 w-4 shrink-0 text-foreground" />
                        ) : (
                          <FileIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                        <span className="truncate font-medium text-foreground">{node.name}</span>
                        {node.isDir ? (
                          <span className="font-mono-num hidden text-[10px] text-muted-foreground sm:inline">
                            {formatNumber(node.fileCount)} files
                          </span>
                        ) : null}
                      </div>

                      <div className="font-mono-num flex shrink-0 items-center gap-3">
                        <div className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-border sm:block">
                          <div
                            className="h-full bg-foreground/85"
                            style={{ width: `${Math.min(100, pct).toFixed(1)}%` }}
                          />
                        </div>
                        <span className="w-12 text-right text-[11px] text-muted-foreground">
                          {pct.toFixed(1)}%
                        </span>
                        <span className="w-20 text-right font-semibold text-foreground">
                          {formatBytes(node.allocatedBytes)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>

        <Card className="rig-panel flex flex-col justify-between border-border py-5 lg:col-span-4">
          <div className="space-y-4">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-0">
              <CardTitle className="text-sm font-semibold">Target Inspector</CardTitle>
              {selectedNode ? (
                <Badge variant="outline">{selectedNode.isDir ? 'Directory' : 'File'}</Badge>
              ) : null}
            </CardHeader>

            <CardContent className="space-y-3 pt-0 text-xs">
              {selectedNode ? (
                <>
                  <div>
                    <div className="break-all font-medium text-foreground">{selectedNode.name}</div>
                    <div className="font-mono-num mt-1.5 break-all rounded-xl border border-border bg-background/70 p-2.5 text-[11px] text-muted-foreground">
                      {selectedNode.path}
                    </div>
                  </div>

                  <div className="font-mono-num grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border">
                    <div className="bg-card p-2.5">
                      <div className="text-[10px] text-muted-foreground">Allocated</div>
                      <div className="font-semibold text-foreground">
                        {formatBytes(selectedNode.allocatedBytes)}
                      </div>
                    </div>
                    <div className="bg-card p-2.5">
                      <div className="text-[10px] text-muted-foreground">Logical</div>
                      <div className="font-semibold text-foreground">
                        {formatBytes(selectedNode.logicalBytes)}
                      </div>
                    </div>
                    <div className="bg-card p-2.5">
                      <div className="text-[10px] text-muted-foreground">Files</div>
                      <div className="font-semibold text-foreground">
                        {formatNumber(selectedNode.fileCount)}
                      </div>
                    </div>
                    <div className="bg-card p-2.5">
                      <div className="text-[10px] text-muted-foreground">Modified</div>
                      <div className="font-semibold text-foreground">
                        {formatRelativeTime(selectedNode.modifiedMs)}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <p className="leading-relaxed text-muted-foreground">
                  Select an entry in the treemap or directory list to compare allocated vs logical
                  size, reveal in Explorer, or stage Recycle Bin removal.
                </p>
              )}
            </CardContent>
          </div>

          {selectedNode ? (
            <div className="mx-6 flex flex-wrap gap-2 border-t border-border pt-4">
              {selectedNode.isDir && analysis?.allDirs[selectedNode.path] ? (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setCurrentDir(selectedNode.path);
                    setSelectedNode(null);
                  }}
                >
                  Open Subtree
                </Button>
              ) : null}
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  void navigator.clipboard?.writeText(selectedNode.path);
                  setStatusBanner(`Copied path: ${selectedNode.path}`);
                }}
              >
                <Copy className="h-3 w-3" />
                <span>Copy</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void desktopApi.revealPath(selectedNode.path)}
              >
                Reveal
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() =>
                  requestPrune({
                    category: 'Disk Explorer',
                    title: `Remove ${selectedNode.name}`,
                    paths: [selectedNode.path],
                    estimatedBytes: selectedNode.allocatedBytes,
                    clearContentsOnly: false,
                    warningNote:
                      'Backend safety guards block critical Windows, .git, .env, and lockfile locations automatically.',
                  })
                }
              >
                <Trash2 className="h-3 w-3" />
                <span>Recycle</span>
              </Button>
            </div>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
