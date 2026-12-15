import { useMemo, useState } from 'react';
import type { AnalysisNode } from '../../lib/types';
import { formatBytes } from '../../lib/format';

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
  color: string;
}

const PALETTE = [
  '#ff6b35',
  '#38bdf8',
  '#22c55e',
  '#f59e0b',
  '#0ea5e9',
  '#fb7185',
  '#14b8a6',
  '#eab308',
];

function computeTreemap(
  items: TreemapItem[],
  width: number,
  height: number,
): LayoutRect[] {
  const positive = items.filter((i) => i.value > 0);
  if (positive.length === 0 || width <= 0 || height <= 0) return [];

  // Build balanced recursive binary space partition (slice-and-dice along longest axis)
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
        color: PALETTE[colorOffset % PALETTE.length] ?? '#ff6b35',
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
  onDrill?: (path: string) => void;
  onSelect?: (node: AnalysisNode) => void;
  selectedPath?: string | null;
}) {
  const [hovered, setHovered] = useState<LayoutRect | null>(null);
  const width = 960;
  const height = 270;

  const trimmed = useMemo(() => {
    const sorted = [...nodes]
      .filter((n) => n.allocatedBytes > 0)
      .sort((a, b) => b.allocatedBytes - a.allocatedBytes);
    const head = sorted.slice(0, 22).map((n) => ({
      path: n.path,
      name: n.name,
      value: n.allocatedBytes,
      fileCount: n.fileCount,
      isDir: n.isDir,
    }));
    const tail = sorted.slice(22);
    if (tail.length > 0) {
      head.push({
        path: '__tail__',
        name: `+${tail.length} smaller items`,
        value: tail.reduce((acc, item) => acc + item.allocatedBytes, 0),
        fileCount: tail.reduce((acc, item) => acc + item.fileCount, 0),
        isDir: false,
      });
    }
    return head;
  }, [nodes]);

  const rects = useMemo(() => computeTreemap(trimmed, width, height), [trimmed]);
  const totalBytes = useMemo(
    () => trimmed.reduce((acc, item) => acc + item.value, 0),
    [trimmed],
  );

  if (rects.length === 0) {
    return (
      <div className="flex h-[270px] items-center justify-center rounded-xl border border-dashed border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]">
        Run a folder or drive scan to generate the interactive allocation treemap.
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-[270px] w-full select-none"
        role="img"
        aria-label="Disk space squarified allocation treemap"
      >
        {rects.map((rect) => {
          const isSelected = selectedPath === rect.item.path;
          const canLabel = rect.w >= 72 && rect.h >= 34;
          const showSize = rect.w >= 86 && rect.h >= 48;
          const origNode = nodes.find((n) => n.path === rect.item.path);
          return (
            <g
              key={rect.item.path}
              className="cursor-pointer transition-opacity hover:opacity-90"
              onMouseEnter={() => setHovered(rect)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => {
                if (origNode) onSelect?.(origNode);
                if (rect.item.isDir && rect.item.path !== '__tail__') {
                  onDrill?.(rect.item.path);
                }
              }}
            >
              <rect
                x={rect.x + 1.5}
                y={rect.y + 1.5}
                width={Math.max(1, rect.w - 3)}
                height={Math.max(1, rect.h - 3)}
                rx={6}
                fill={rect.color}
                fillOpacity={isSelected ? 0.42 : 0.24}
                stroke={isSelected ? '#ffffff' : rect.color}
                strokeWidth={isSelected ? 2 : 1}
                strokeOpacity={isSelected ? 0.9 : 0.65}
              />
              {canLabel ? (
                <text
                  x={rect.x + 10}
                  y={rect.y + 20}
                  fill="var(--text-primary)"
                  fontSize="11"
                  fontWeight="600"
                >
                  {rect.item.name.slice(0, Math.floor((rect.w - 16) / 6.5))}
                </text>
              ) : null}
              {showSize ? (
                <text
                  x={rect.x + 10}
                  y={rect.y + 36}
                  fill="var(--text-secondary)"
                  fontSize="10"
                  fontFamily="Geist Mono Variable, monospace"
                >
                  {formatBytes(rect.item.value)}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>

      {hovered ? (
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)]/95 px-2.5 py-1.5 text-[11px] shadow-lg backdrop-blur">
          <div className="font-semibold text-[var(--text-primary)]">{hovered.item.name}</div>
          <div className="font-mono-num text-[var(--text-secondary)]">
            {formatBytes(hovered.item.value)} ({((hovered.item.value / Math.max(totalBytes, 1)) * 100).toFixed(1)}%) ·{' '}
            {hovered.item.fileCount.toLocaleString()} files
            {hovered.item.isDir ? ' · Click to drill down' : ''}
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
      <div className="h-2.5 w-full rounded-full bg-[var(--bg-canvas)]/70 border border-[var(--border-hairline)]" />
    );
  }
  return (
    <div className="space-y-2">
      <div className="flex h-3 w-full overflow-hidden rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
        {segments.map((seg, idx) => {
          const pct = (seg.bytes / total) * 100;
          if (pct <= 0.3) return null;
          return (
            <div
              key={`${seg.label}-${idx}`}
              style={{
                width: `${pct}%`,
                backgroundColor: seg.color ?? PALETTE[idx % PALETTE.length],
              }}
              title={`${seg.label}: ${formatBytes(seg.bytes)} (${pct.toFixed(1)}%)`}
              className="h-full transition-[width] duration-300"
            />
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--text-secondary)]">
        {segments.slice(0, 6).map((seg, idx) => (
          <div key={`${seg.label}-leg-${idx}`} className="flex items-center gap-1.5">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: seg.color ?? PALETTE[idx % PALETTE.length] }}
            />
            <span>{seg.label}</span>
            <span className="font-mono-num text-[var(--text-primary)]">{formatBytes(seg.bytes)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
