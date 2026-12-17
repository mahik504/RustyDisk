import { useId, useMemo, useState } from 'react';
import type { AnalysisNode } from '@/lib/types';
import { formatBytes } from '@/lib/format';

export interface TreemapItem {
  path: string;
  name: string;
  value: number;
  fileCount: number;
  isDir: boolean;
  regenerable: boolean;
}

interface LayoutRect {
  item: TreemapItem;
  x: number;
  y: number;
  w: number;
  h: number;
  shadeIdx: number;
}

const SLATE_FILL_OPACITIES = [0.22, 0.16, 0.11, 0.27, 0.14, 0.09, 0.19, 0.13];
const COMPOSITION_PALETTE = [
  'rgb(var(--primary))',
  'rgb(var(--telemetry))',
  'rgb(var(--warning))',
  'rgb(var(--safe))',
  'rgb(var(--muted))',
  'rgb(var(--foreground) / 0.4)',
];
const REGEN_NAME_PATTERN =
  /(^|[\\/._-])(node_modules|target|\.venv|__pycache__|cache|temp|shaders|dist|\.next|cargo|pip|shader|shadercache)($|[\\/._-])/i;

function defaultIsRegenerable(node: AnalysisNode): boolean {
  return REGEN_NAME_PATTERN.test(node.name) || REGEN_NAME_PATTERN.test(node.path);
}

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
  isRegenerable,
}: {
  nodes: AnalysisNode[];
  onDrill: (path: string) => void;
  onSelect: (node: AnalysisNode) => void;
  selectedPath: string | null;
  isRegenerable?: (node: AnalysisNode) => boolean;
}) {
  const [hovered, setHovered] = useState<LayoutRect | null>(null);
  const hatchId = useId().replace(/:/g, '');
  const width = 920;
  const height = 276;

  const { items, totalBytes, nodeMap } = useMemo(() => {
    const checker = isRegenerable ?? defaultIsRegenerable;
    const sorted = [...nodes].sort((a, b) => b.allocatedBytes - a.allocatedBytes);
    const top = sorted.slice(0, 26);
    const restBytes = sorted.slice(26).reduce((acc, n) => acc + n.allocatedBytes, 0);
    const list: TreemapItem[] = top.map((n) => ({
      path: n.path,
      name: n.name,
      value: Math.max(n.allocatedBytes, 1),
      fileCount: n.fileCount,
      isDir: n.isDir,
      regenerable: checker(n),
    }));
    if (restBytes > 0) {
      list.push({
        path: '__other__',
        name: `Remaining ${sorted.length - 26} entries`,
        value: restBytes,
        fileCount: sorted.slice(26).reduce((acc, n) => acc + n.fileCount, 0),
        isDir: false,
        regenerable: false,
      });
    }
    const map = new Map<string, AnalysisNode>(top.map((n) => [n.path, n]));
    const sum = list.reduce((acc, n) => acc + n.value, 0);
    return { items: list, totalBytes: sum, nodeMap: map };
  }, [nodes, isRegenerable]);

  const rects = useMemo(() => computeTreemap(items, width, height), [items]);

  if (rects.length === 0) {
    return (
      <div className="rig-well flex h-[250px] items-center justify-center border-dashed text-xs text-muted-foreground">
        Select a volume or directory scan to populate CAD allocation geometry.
      </div>
    );
  }

  return (
    <div className="rig-well relative overflow-hidden p-1">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-[276px] w-full select-none"
        role="img"
        aria-label="Disk space allocation CAD treemap"
      >
        <defs>
          <pattern
            id={`hatch-${hatchId}`}
            width="8"
            height="8"
            patternTransform="rotate(45)"
            patternUnits="userSpaceOnUse"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="8"
              stroke="rgb(var(--primary))"
              strokeOpacity="0.34"
              strokeWidth="2"
            />
          </pattern>
        </defs>

        {rects.map((rect) => {
          const isSelected = selectedPath === rect.item.path;
          const isHovered = hovered?.item.path === rect.item.path;
          const active = isSelected || isHovered;
          const canLabel = rect.w > 78 && rect.h > 28;
          const showSize = rect.w > 98 && rect.h > 46;
          const fillOp =
            SLATE_FILL_OPACITIES[rect.shadeIdx % SLATE_FILL_OPACITIES.length] ?? 0.16;

          const rx = rect.x + 1.5;
          const ry = rect.y + 1.5;
          const rw = Math.max(1, rect.w - 3);
          const rh = Math.max(1, rect.h - 3);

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
                x={rx}
                y={ry}
                width={rw}
                height={rh}
                rx={3}
                fill={rect.item.regenerable ? 'rgb(var(--primary))' : 'rgb(var(--foreground))'}
                fillOpacity={
                  rect.item.regenerable
                    ? active
                      ? 0.28
                      : 0.14
                    : isSelected
                      ? Math.min(0.4, fillOp + 0.16)
                      : isHovered
                        ? fillOp + 0.08
                        : fillOp
                }
                stroke={
                  isSelected
                    ? 'rgb(var(--primary))'
                    : isHovered
                      ? 'rgb(var(--telemetry))'
                      : 'rgb(var(--border))'
                }
                strokeWidth={isSelected ? 1.75 : isHovered ? 1.25 : 1}
              />

              {rect.item.regenerable ? (
                <rect
                  x={rx}
                  y={ry}
                  width={rw}
                  height={rh}
                  rx={3}
                  fill={`url(#hatch-${hatchId})`}
                  pointerEvents="none"
                />
              ) : null}

              {isSelected && rw > 18 && rh > 18 ? (
                <path
                  d={`M ${rx + 4} ${ry + 10} V ${ry + 4} H ${rx + 10} M ${rx + rw - 10} ${ry + rh - 4} H ${rx + rw - 4} V ${ry + rh - 10}`}
                  fill="none"
                  stroke="rgb(var(--primary))"
                  strokeWidth="1.5"
                />
              ) : null}

              {canLabel ? (
                <text
                  x={rect.x + 9}
                  y={rect.y + 19}
                  fill="rgb(var(--foreground))"
                  fontSize="11"
                  fontWeight="600"
                >
                  {rect.item.name.slice(0, Math.floor((rect.w - 18) / 6.7))}
                </text>
              ) : null}
              {showSize ? (
                <text
                  x={rect.x + 9}
                  y={rect.y + 35}
                  fill="rgb(var(--muted))"
                  fontSize="10"
                  fontFamily="JetBrains Mono Variable, IBM Plex Mono, monospace"
                >
                  {formatBytes(rect.item.value)}
                  {rect.item.regenerable && rect.w > 148 ? ' · CACHE' : ''}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>

      {hovered ? (
        <div className="rig-modal pointer-events-none absolute bottom-3 left-3 px-3 py-2 text-[11px]">
          <div className="flex items-center gap-2">
            <span className="font-medium text-foreground">{hovered.item.name}</span>
            {hovered.item.regenerable ? (
              <span className="font-mono-num rounded bg-primary/15 px-1.5 py-0.5 text-[9px] text-primary">
                CAD HATCH · BUILD/CACHE
              </span>
            ) : null}
          </div>
          <div className="font-mono-num mt-0.5 text-muted-foreground">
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
      <div className="rig-well h-2.5 w-full" />
    );
  }
  return (
    <div className="space-y-2.5">
      <div className="rig-well flex h-3 w-full overflow-hidden p-0.5">
        {segments.map((seg, idx) => {
          const pct = (seg.bytes / total) * 100;
          if (pct <= 0.3) return null;
          const segColor =
            seg.color ?? COMPOSITION_PALETTE[idx % COMPOSITION_PALETTE.length] ?? 'rgb(var(--primary))';
          return (
            <div
              key={`${seg.label}-${idx}`}
              style={{
                width: `${pct}%`,
                backgroundColor: segColor,
              }}
              title={`${seg.label}: ${formatBytes(seg.bytes)} (${pct.toFixed(1)}%)`}
              className="h-full border-r border-background first:rounded-l-[2px] last:rounded-r-[2px] last:border-r-0 transition-[width] duration-300"
            />
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[11px] text-muted-foreground">
        {segments.slice(0, 6).map((seg, idx) => {
          const segColor =
            seg.color ?? COMPOSITION_PALETTE[idx % COMPOSITION_PALETTE.length] ?? 'rgb(var(--primary))';
          return (
            <div key={`${seg.label}-leg-${idx}`} className="flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-2 rounded-[2px]"
                style={{
                  backgroundColor: segColor,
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
