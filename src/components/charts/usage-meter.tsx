import { useId, useState } from 'react';
import { formatBytes } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface UsageSegment {
  id: string;
  label: string;
  bytes: number;
  color: string;
  hatched?: boolean;
}

export function UsageMeter({
  title,
  usedBytes,
  totalBytes,
  segments,
}: {
  title: string;
  usedBytes: number;
  totalBytes: number;
  segments: UsageSegment[];
}) {
  const hatchId = useId().replace(/:/g, '');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const activeId = pinnedId ?? hoveredId;

  const safeTotal = Math.max(totalBytes, usedBytes, 1);
  const allocatedPct = Math.min(100, (usedBytes / safeTotal) * 100);
  const freeBytes = Math.max(0, safeTotal - usedBytes);

  // Build 48-cell ASCII density matrix representing volume breakdown proportions
  const cellTotal = 48;
  const asciiCells = segments.map((seg) => ({
    ...seg,
    count: Math.max(seg.bytes > 0 ? 1 : 0, Math.round((seg.bytes / safeTotal) * cellTotal)),
  }));
  const usedCells = asciiCells.reduce((acc, s) => acc + s.count, 0);
  const freeCells = Math.max(0, cellTotal - usedCells);

  return (
    <div className="rig-panel space-y-3 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-semibold tracking-tight text-foreground">{title}</span>
        <span className="font-mono-num text-xs text-muted-foreground">
          <strong className="font-medium text-foreground">{formatBytes(usedBytes)}</strong> /{' '}
          {formatBytes(totalBytes)} ({allocatedPct.toFixed(1)}%)
        </span>
      </div>

      {/* Multi-segment allocation bar with SVG diagonal hatch overlay for regenerable caches */}
      <div className="relative h-3.5 w-full overflow-hidden rounded-[4px] border border-border bg-background-subtle">
        <svg className="sr-only" aria-hidden="true">
          <defs>
            <pattern
              id={hatchId}
              width="6"
              height="6"
              patternTransform="rotate(-45)"
              patternUnits="userSpaceOnUse"
            >
              <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(255,255,255,0.45)" strokeWidth="2" />
            </pattern>
          </defs>
        </svg>

        <div className="flex h-full w-full">
          {segments.map((seg) => {
            const widthPct = Math.max(0, (seg.bytes / safeTotal) * 100);
            if (widthPct < 0.25) return null;
            const dimmed = Boolean(activeId && activeId !== seg.id);
            return (
              <div
                key={seg.id}
                onMouseEnter={() => setHoveredId(seg.id)}
                onMouseLeave={() => setHoveredId(null)}
                style={{
                  width: `${widthPct}%`,
                  backgroundColor: seg.color,
                  backgroundImage: seg.hatched
                    ? 'repeating-linear-gradient(-45deg, transparent, transparent 3px, rgba(0,0,0,0.22) 3px, rgba(0,0,0,0.22) 5px)'
                    : undefined,
                }}
                className={cn(
                  'h-full border-r border-background/50 transition-opacity duration-150',
                  dimmed ? 'opacity-25' : 'opacity-100',
                )}
                title={`${seg.label}: ${formatBytes(seg.bytes)}`}
              />
            );
          })}
        </div>
      </div>

      {/* Interactive keyboard-navigable legend spotlight */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
        {segments.map((seg) => {
          const isActive = activeId === seg.id;
          const dimmed = Boolean(activeId && !isActive);
          return (
            <button
              key={seg.id}
              type="button"
              aria-pressed={pinnedId === seg.id}
              onMouseEnter={() => setHoveredId(seg.id)}
              onMouseLeave={() => setHoveredId(null)}
              onFocus={() => setHoveredId(seg.id)}
              onBlur={() => setHoveredId(null)}
              onClick={() => setPinnedId((cur) => (cur === seg.id ? null : seg.id))}
              className={cn(
                'flex flex-col rounded-[4px] border px-2.5 py-1.5 text-left transition-colors',
                isActive
                  ? 'border-foreground bg-secondary'
                  : 'border-border/70 bg-background-subtle/70 hover:bg-secondary/60',
                dimmed ? 'opacity-45' : 'opacity-100',
              )}
            >
              <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span
                  className={cn('h-2.5 w-2.5 shrink-0 rounded-[2px]', seg.hatched ? 'cad-hatch' : '')}
                  style={{ backgroundColor: seg.color }}
                />
                <span className="truncate">{seg.label}</span>
              </span>
              <span className="font-mono-num mt-0.5 text-xs font-semibold text-foreground">
                {formatBytes(seg.bytes)}
              </span>
            </button>
          );
        })}

        <div className="flex flex-col rounded-[4px] border border-border/60 bg-background-subtle/40 px-2.5 py-1.5 text-left">
          <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="h-2.5 w-2.5 shrink-0 rounded-[2px] border border-border bg-background" />
            <span>Free / Unalloc</span>
          </span>
          <span className="font-mono-num mt-0.5 text-xs font-semibold text-foreground">
            {formatBytes(freeBytes)}
          </span>
        </div>
      </div>

      {/* Compact 48-block Unicode density strip */}
      <div
        className="font-mono-num flex items-center justify-between gap-2 overflow-hidden border-t border-border/70 pt-2 text-[11px] text-muted-foreground"
        aria-hidden="true"
      >
        <div className="truncate tracking-[1.5px]">
          {asciiCells.map((seg) => (
            <span key={seg.id} style={{ color: seg.color }}>
              {(seg.hatched ? '▓' : '█').repeat(seg.count)}
            </span>
          ))}
          <span className="opacity-35">{'░'.repeat(freeCells)}</span>
        </div>
        <span className="shrink-0 text-[10px]">BLOCK DENSITY 1:{Math.round(safeTotal / cellTotal / 1024 ** 3)}GB</span>
      </div>
    </div>
  );
}
