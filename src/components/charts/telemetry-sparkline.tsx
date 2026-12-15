import { useId } from 'react';

export interface SparkSeriesPoint {
  label: string;
  primary: number;
  secondary?: number;
}

export function TelemetryAreaChart({
  data,
  primaryLabel = 'CPU %',
  secondaryLabel = 'RAM %',
  primaryColor = '#ff6b35',
  secondaryColor = '#38bdf8',
  maxValue = 100,
  height = 140,
}: {
  data: SparkSeriesPoint[];
  primaryLabel?: string;
  secondaryLabel?: string;
  primaryColor?: string;
  secondaryColor?: string;
  maxValue?: number;
  height?: number;
}) {
  const gradId = useId().replace(/:/g, '');
  const width = 480;

  if (data.length < 2) {
    return (
      <div
        style={{ height }}
        className="flex items-center justify-center rounded-xl border border-dashed border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]"
      >
        Collecting live hardware waveform samples...
      </div>
    );
  }

  const mapY = (v: number) => {
    const clamped = Math.max(0, Math.min(maxValue, v));
    return height - 16 - ((height - 28) * clamped) / Math.max(1, maxValue);
  };

  const stepX = (width - 24) / Math.max(1, data.length - 1);
  const primaryPts = data.map((d, i) => `${12 + i * stepX},${mapY(d.primary).toFixed(1)}`);
  const secondaryPts = data
    .filter((d) => typeof d.secondary === 'number')
    .map((d, i) => `${12 + i * stepX},${mapY(d.secondary ?? 0).toFixed(1)}`);

  const areaPath = `M 12,${height - 16} L ${primaryPts.join(' L ')} L ${12 + (data.length - 1) * stepX},${height - 16} Z`;
  const linePath = `M ${primaryPts.join(' L ')}`;
  const secondPath = secondaryPts.length >= 2 ? `M ${secondaryPts.join(' L ')}` : null;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: primaryColor }} />
            <span>{primaryLabel}</span>
          </span>
          {secondPath ? (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: secondaryColor }} />
              <span>{secondaryLabel}</span>
            </span>
          ) : null}
        </div>
        <span className="font-mono-num text-[var(--text-primary)] whitespace-nowrap shrink-0">
          {data[data.length - 1]?.primary.toFixed(1)}%
          {typeof data[data.length - 1]?.secondary === 'number'
            ? ` · ${data[data.length - 1]?.secondary?.toFixed(1)}%`
            : ''}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="w-full overflow-hidden rounded-lg bg-[var(--bg-canvas)]/60 border border-[var(--border-hairline)]"
        style={{ height }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={primaryColor} stopOpacity="0.34" />
            <stop offset="100%" stopColor={primaryColor} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((pct) => {
          const y = height - 16 - (height - 28) * pct;
          return (
            <line
              key={pct}
              x1={10}
              x2={width - 10}
              y1={y}
              y2={y}
              stroke="var(--border-hairline)"
              strokeDasharray="3 4"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
        <path d={areaPath} fill={`url(#${gradId})`} />
        {secondPath ? (
          <path
            d={secondPath}
            fill="none"
            stroke={secondaryColor}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ) : null}
        <path
          d={linePath}
          fill="none"
          stroke={primaryColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
