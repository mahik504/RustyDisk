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
  primaryColor = 'currentColor',
  secondaryColor = 'rgb(var(--telemetry))',
  maxValue = 100,
  height = 148,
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
        className="flex items-center justify-center rounded-xl border border-dashed border-border text-xs text-muted-foreground"
      >
        Collecting live hardware telemetry samples...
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
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: primaryColor }}
            />
            <span>{primaryLabel}</span>
          </span>
          {secondPath ? (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: secondaryColor }}
              />
              <span>{secondaryLabel}</span>
            </span>
          ) : null}
        </div>
        <span className="font-mono-num shrink-0 whitespace-nowrap text-foreground">
          {data[data.length - 1]?.primary.toFixed(1)}%
          {typeof data[data.length - 1]?.secondary === 'number'
            ? ` · ${data[data.length - 1]?.secondary?.toFixed(1)}%`
            : ''}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="w-full overflow-hidden rounded-xl border border-border bg-background/70 text-foreground"
        style={{ height }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={primaryColor} stopOpacity="0.22" />
            <stop offset="100%" stopColor={primaryColor} stopOpacity="0.01" />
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
              stroke="rgb(var(--border))"
              strokeDasharray="3 5"
              strokeWidth="1"
            />
          );
        })}
        <path d={areaPath} fill={`url(#${gradId})`} />
        {secondPath ? (
          <path
            d={secondPath}
            fill="none"
            stroke={secondaryColor}
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.88"
          />
        ) : null}
        <path
          d={linePath}
          fill="none"
          stroke={primaryColor}
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
