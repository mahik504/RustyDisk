import { useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ChevronRight,
  Copy,
  Folder,
  FolderOpen,
  File as FileIcon,
  Play,
  Square,
  Trash2,
} from 'lucide-react';
import { StorageTreemap, AllocationCompositionBar } from '../components/charts/storage-treemap';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { GlassCard, CardHeader, CardTitle } from '../components/ui/card';
import { formatBytes, formatDurationMs, formatNumber, formatRelativeTime } from '../lib/format';
import { desktopApi } from '../lib/tauri';
import type { AnalysisNode } from '../lib/types';
import { useAppStore } from '../store/use-app-store';

export function ExplorerPage() {
  const {
    volumes,
    selectedRoot,
    setSelectedRoot,
    analysis,
    analyzing,
    scanProgress,
    analysisError,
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
    <div className="space-y-4 pb-6">
      {/* Control Header */}
      <GlassCard className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedRoot}
            onChange={(e) => {
              setSelectedRoot(e.target.value);
              setCurrentDir(null);
            }}
            className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-mono-num text-[var(--text-primary)]"
          >
            {volumes.map((v) => (
              <option key={v.mountPoint} value={v.mountPoint}>
                {v.mountPoint} ({formatBytes(v.usedBytes)} used)
              </option>
            ))}
            {!volumes.some((v) => v.mountPoint === selectedRoot) ? (
              <option value={selectedRoot}>{selectedRoot}</option>
            ) : null}
          </select>

          <Button variant="secondary" onClick={() => void handleChooseFolder()}>
            <FolderOpen className="h-3.5 w-3.5" />
            <span>Choose Folder</span>
          </Button>

          {analyzing ? (
            <Button variant="danger" onClick={() => void cancelAnalyze()}>
              <Square className="h-3.5 w-3.5" />
              <span>Stop Scan</span>
            </Button>
          ) : (
            <Button
              variant="primary"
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
          <div className="flex flex-wrap items-center gap-2 font-mono-num text-[11px]">
            <Badge tone="telemetry">{analysis.engine}</Badge>
            <Badge tone="neutral">{formatDurationMs(analysis.elapsedMs)}</Badge>
            <Badge tone="neutral">{formatNumber(analysis.totalFiles)} files</Badge>
            <Badge tone="accent">{formatBytes(analysis.totalAllocatedBytes)} on disk</Badge>
          </div>
        ) : null}
      </GlassCard>

      {analyzing && scanProgress ? (
        <GlassCard className="border-[var(--accent-primary)]/50 py-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono-num text-[var(--accent-primary)]">
              Enumerating · {formatNumber(scanProgress.files)} files · {formatBytes(scanProgress.bytes)}
            </span>
            <span className="truncate max-w-[55%] font-mono-num text-[var(--text-secondary)]">
              {scanProgress.currentPath}
            </span>
          </div>
        </GlassCard>
      ) : null}

      {analysisError ? (
        <div className="rounded-xl border border-[var(--semantic-danger)]/50 bg-[var(--semantic-danger)]/10 p-3 text-xs text-[var(--semantic-danger)]">
          {analysisError}
        </div>
      ) : null}

      {/* Breadcrumbs & Visual Treemap */}
      <GlassCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <nav aria-label="Folder breadcrumbs" className="flex flex-wrap items-center gap-1 text-xs">
            {breadcrumbs.map((crumb, idx) => (
              <span key={crumb.path} className="inline-flex items-center gap-1">
                {idx > 0 ? <ChevronRight className="h-3 w-3 text-[var(--text-secondary)]" /> : null}
                <button
                  type="button"
                  onClick={() => {
                    setCurrentDir(crumb.path);
                    setSelectedNode(null);
                  }}
                  className="rounded px-1.5 py-0.5 font-mono-num hover:bg-[var(--bg-elevated)] text-[var(--text-primary)] cursor-pointer"
                >
                  {crumb.label}
                </button>
              </span>
            ))}
          </nav>

          <span className="font-mono-num text-xs text-[var(--text-secondary)]">
            Slice total: <strong className="text-[var(--text-primary)]">{formatBytes(activeDirTotal)}</strong>
          </span>
        </div>

        <StorageTreemap
          nodes={currentChildren}
          selectedPath={selectedNode?.path ?? null}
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
      </GlassCard>

      {/* Bottom Split: Virtualized Tree Table + Inspector */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <GlassCard className="lg:col-span-8 p-0 overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-2.5 text-xs">
            <span className="font-display font-semibold text-[var(--text-primary)]">
              Directory Contents ({currentChildren.length})
            </span>
            <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
              Allocated vs Logical
            </span>
          </div>

          <div ref={parentRef} className="h-[340px] overflow-auto">
            {currentChildren.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[var(--text-secondary)]">
                Empty or unindexed subtree.
              </div>
            ) : (
              <div
                style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: 'relative' }}
              >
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
                      className={`flex items-center justify-between border-b border-[var(--border-hairline)]/60 px-4 text-xs transition-colors cursor-pointer ${
                        active ? 'bg-[var(--bg-elevated)]/85' : 'hover:bg-[var(--bg-elevated)]/45'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 pr-3">
                        {node.isDir ? (
                          <Folder className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                        ) : (
                          <FileIcon className="h-4 w-4 shrink-0 text-[var(--accent-telemetry)]" />
                        )}
                        <span className="truncate font-medium text-[var(--text-primary)]">
                          {node.name}
                        </span>
                        {node.isDir ? (
                          <span className="hidden font-mono-num text-[10px] text-[var(--text-secondary)] sm:inline">
                            {formatNumber(node.fileCount)} files
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-3 shrink-0 font-mono-num">
                        <div className="hidden w-20 overflow-hidden rounded-full bg-[var(--bg-canvas)] h-1.5 sm:block">
                          <div
                            className="h-full bg-[var(--accent-telemetry)]"
                            style={{ width: `${Math.min(100, pct).toFixed(1)}%` }}
                          />
                        </div>
                        <span className="w-12 text-right text-[11px] text-[var(--text-secondary)]">
                          {pct.toFixed(1)}%
                        </span>
                        <span className="w-20 text-right font-semibold text-[var(--text-primary)]">
                          {formatBytes(node.allocatedBytes)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </GlassCard>

        <GlassCard className="lg:col-span-4 flex flex-col justify-between gap-3">
          <div>
            <CardHeader>
              <CardTitle>Target Inspector</CardTitle>
              {selectedNode ? (
                <Badge tone={selectedNode.isDir ? 'accent' : 'telemetry'}>
                  {selectedNode.isDir ? 'Directory' : 'File'}
                </Badge>
              ) : null}
            </CardHeader>

            {selectedNode ? (
              <div className="space-y-3 text-xs">
                <div>
                  <div className="font-semibold text-[var(--text-primary)] break-all">
                    {selectedNode.name}
                  </div>
                  <div className="mt-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2 font-mono-num text-[11px] text-[var(--text-secondary)] break-all">
                    {selectedNode.path}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 font-mono-num">
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-2">
                    <div className="text-[10px] text-[var(--text-secondary)]">Allocated Size</div>
                    <div className="font-semibold text-[var(--text-primary)]">
                      {formatBytes(selectedNode.allocatedBytes)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-2">
                    <div className="text-[10px] text-[var(--text-secondary)]">Logical Size</div>
                    <div className="font-semibold text-[var(--text-primary)]">
                      {formatBytes(selectedNode.logicalBytes)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-2">
                    <div className="text-[10px] text-[var(--text-secondary)]">Files</div>
                    <div className="font-semibold text-[var(--text-primary)]">
                      {formatNumber(selectedNode.fileCount)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-2">
                    <div className="text-[10px] text-[var(--text-secondary)]">Modified</div>
                    <div className="font-semibold text-[var(--text-primary)]">
                      {formatRelativeTime(selectedNode.modifiedMs)}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Select any item in the treemap or list to inspect cluster allocation vs logical file bytes, reveal in Explorer, or stage Recycle Bin cleanup.
              </p>
            )}
          </div>

          {selectedNode ? (
            <div className="flex flex-wrap gap-2 border-t border-[var(--border-hairline)] pt-3">
              {selectedNode.isDir && analysis?.allDirs[selectedNode.path] ? (
                <Button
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
                size="sm"
                variant="outline"
                onClick={() => void desktopApi.revealPath(selectedNode.path)}
              >
                Reveal
              </Button>
              <Button
                size="sm"
                variant="danger"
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
        </GlassCard>
      </div>
    </div>
  );
}
