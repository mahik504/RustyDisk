import { useMemo, useState } from 'react';
import type { AnalysisNode } from '@/lib/types';
import { formatBytes } from '@/lib/format';

export interface TreemapItem {
  path: string;
  name: string;
  value: number;
  fileCount: number;
  isDir: boolean;
}

interface LayoutRect {
  item: TreemapItem;
  x: number;
  y: number;
  w: number;
  h: number;
  shadeIdx: number;
}

const MONOCHROME_FILL_OPACITIES = [0.24, 0.17, 0.12, 0.29, 0.14, 0.09, 0.21, 0.15];
const BAR_OPACITIES = [0.92, 0.68, 0.48, 0.34, 0.22, 0.14];

function computeTreemap(
  items: TreemapItem[],
  width: number,
  height: number,
): LayoutRect[] {
  const positive = items.filter((i) => i.value > 0);
  if (positive.length === 0 || width <= 0 || height <= 0) return [];

  const rects: LayoutRect[] = [];

  function partition(
    slice: TreemapItem[],
    x: number,
    y: number,
    w: number,
    h: number,
    colorOffset: number,
  ) {
    if (slice.length === 0 || w < 2 || h < 2) return;
    if (slice.length === 1) {
      const only = slice[0];
      if (!only) return;
      rects.push({
        item: only,
        x,
        y,
        w,
        h,
        shadeIdx: colorOffset,
      });
      return;
    }

    const total = slice.reduce((acc, s) => acc + s.value, 0);
    if (total <= 0) return;

    let running = 0;
    let splitIdx = 1;
    const half = total / 2;
    for (let i = 0; i < slice.length - 1; i += 1) {
      running += slice[i]?.value ?? 0;
      splitIdx = i + 1;
      if (running >= half) break;
    }

    const left = slice.slice(0, splitIdx);
    const right = slice.slice(splitIdx);
    const leftRatio = left.reduce((acc, s) => acc + s.value, 0) / total;

    if (w >= h) {
      const leftW = w * leftRatio;
      partition(left, x, y, leftW, h, colorOffset);
      partition(right, x + leftW, y, w - leftW, h, colorOffset + splitIdx);
    } else {
      const leftH = h * leftRatio;
      partition(left, x, y, w, leftH, colorOffset);
      partition(right, x, y + leftH, w, h - leftH, colorOffset + splitIdx);
    }
  }

  partition(positive, 0, 0, width, height, 0);
  return rects;
}

export function StorageTreemap({
  nodes,
  onDrill,
  onSelect,
  selectedPath,
}: {
  nodes: AnalysisNode[];
  onDrill: (path: string) => void;
  onSelect: (node: AnalysisNode) => void;
  selectedPath: string | null;
}) {
  const [hovered, setHovered] = useState<LayoutRect | null>(null);
  const width = 920;
  const height = 276;

  const { items, totalBytes, nodeMap } = useMemo(() => {
    const sorted = [...nodes].sort((a, b) => b.allocatedBytes - a.allocatedBytes);
    const top = sorted.slice(0, 26);
    const restBytes = sorted.slice(26).reduce((acc, n) => acc + n.allocatedBytes, 0);
    const list: TreemapItem[] = top.map((n) => ({
      path: n.path,
      name: n.name,
      value: Math.max(n.allocatedBytes, 1),
      fileCount: n.fileCount,
      isDir: n.isDir,
    }));
    if (restBytes > 0) {
      list.push({
        path: '__other__',
        name: `Remaining ${sorted.length - 26} entries`,
        value: restBytes,
        fileCount: sorted.slice(26).reduce((acc, n) => acc + n.fileCount, 0),
        isDir: false,
      });
    }
    const map = new Map<string, AnalysisNode>(top.map((n) => [n.path, n]));
    const sum = list.reduce((acc, n) => acc + n.value, 0);
    return { items: list, totalBytes: sum, nodeMap: map };
  }, [nodes]);

  const rects = useMemo(() => computeTreemap(items, width, height), [items]);

  if (rects.length === 0) {
    return (
      <div className="flex h-[250px] items-center justify-center rounded-xl border border-dashed border-border text-xs text-muted-foreground">
        Select a volume or directory scan to populate interactive allocation geometry.
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-background/70">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-[276px] w-full select-none"
        role="img"
        aria-label="Disk space allocation treemap"
      >
        {rects.map((rect) => {
          const isSelected = selectedPath === rect.item.path;
          const isHovered = hovered?.item.path === rect.item.path;
          const canLabel = rect.w > 78 && rect.h > 28;
          const showSize = rect.w > 98 && rect.h > 46;
          const fillOp =
            MONOCHROME_FILL_OPACITIES[rect.shadeIdx % MONOCHROME_FILL_OPACITIES.length] ?? 0.16;

          return (
            <g
              key={rect.item.path}
              className="cursor-pointer"
              onMouseEnter={() => setHovered(rect)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => {
                const target = nodeMap.get(rect.item.path);
                if (target) onSelect(target);
              }}
              onDoubleClick={() => {
                if (rect.item.isDir && rect.item.path !== '__other__') {
                  onDrill(rect.item.path);
                }
              }}
            >
              <rect
                x={rect.x + 1.5}
                y={rect.y + 1.5}
                width={Math.max(1, rect.w - 3)}
                height={Math.max(1, rect.h - 3)}
                rx={6}
                fill="rgb(var(--foreground))"
                fillOpacity={isSelected ? Math.min(0.42, fillOp + 0.18) : isHovered ? fillOp + 0.08 : fillOp}
                stroke={isSelected ? 'rgb(var(--telemetry))' : 'rgb(var(--foreground))'}
                strokeWidth={isSelected ? 1.75 : 1}
                strokeOpacity={isSelected ? 0.95 : 0.24}
              />
              {canLabel ? (
                <text
                  x={rect.x + 10}
                  y={rect.y + 20}
                  fill="rgb(var(--foreground))"
                  fontSize="11"
                  fontWeight="500"
                >
                  {rect.item.name.slice(0, Math.floor((rect.w - 18) / 6.6))}
                </text>
              ) : null}
              {showSize ? (
                <text
                  x={rect.x + 10}
                  y={rect.y + 36}
                  fill="rgb(var(--muted))"
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {formatBytes(rect.item.value)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>

      {hovered ? (
        <div className="glass-popover pointer-events-none absolute bottom-3 left-3 px-3 py-2 text-[11px]">
          <div className="font-medium text-foreground">{hovered.item.name}</div>
          <div className="font-mono-num text-muted-foreground">
            {formatBytes(hovered.item.value)} (
            {((hovered.item.value / Math.max(totalBytes, 1)) * 100).toFixed(1)}%) ·{' '}
            {hovered.item.fileCount.toLocaleString()} files
            {hovered.item.isDir ? ' · Double-click to open' : ''}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function AllocationCompositionBar({
  segments,
}: {
  segments: { label: string; bytes: number; color?: string }[];
}) {
  const total = segments.reduce((acc, s) => acc + Math.max(0, s.bytes), 0);
  if (total <= 0) {
    return (
      <div className="h-2.5 w-full rounded-full border border-border bg-background/70" />
    );
  }
  return (
    <div className="space-y-2.5">
      <div className="flex h-2.5 w-full overflow-hidden rounded-full border border-border bg-background/80">
        {segments.map((seg, idx) => {
          const pct = (seg.bytes / total) * 100;
          if (pct <= 0.3) return null;
          const opacity = BAR_OPACITIES[idx % BAR_OPACITIES.length] ?? 0.25;
          return (
            <div
              key={`${seg.label}-${idx}`}
              style={{
                width: `${pct}%`,
                backgroundColor: seg.color ?? `rgb(var(--foreground) / ${opacity})`,
              }}
              title={`${seg.label}: ${formatBytes(seg.bytes)} (${pct.toFixed(1)}%)`}
              className="h-full border-r border-background/50 last:border-r-0 transition-[width] duration-300"
            />
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[11px] text-muted-foreground">
        {segments.slice(0, 6).map((seg, idx) => {
          const opacity = BAR_OPACITIES[idx % BAR_OPACITIES.length] ?? 0.25;
          return (
            <div key={`${seg.label}-leg-${idx}`} className="flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-2 rounded-[3px]"
                style={{
                  backgroundColor: seg.color ?? `rgb(var(--foreground) / ${opacity})`,
                }}
              />
              <span>{seg.label}</span>
              <span className="font-mono-num text-foreground">{formatBytes(seg.bytes)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
