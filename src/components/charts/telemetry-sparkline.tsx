import { useId } from 'react';

export interface SparkSeriesPoint {
  label: string;
  primary: number;
  secondary?: number;
}

const BRAILLE_RAMP = [' ', '⡀', '⣀', '⣄', '⣤', '⣦', '⣶', '⣷', '⣿'];

function toBrailleSpark(values: number[], maxValue: number): string {
  const safeMax = Math.max(1, maxValue);
  return values
    .slice(-14)
    .map((v) => {
      const idx = Math.max(
        1,
        Math.min(BRAILLE_RAMP.length - 1, Math.round((Math.max(0, v) / safeMax) * 8)),
      );
      return BRAILLE_RAMP[idx] ?? '⡀';
    })
    .join('');
}

function buildSteppedPolyline(points: Array<{ x: number; y: number }>): {
  linePath: string;
  areaPath: (baselineY: number) => string;
} {
  if (points.length === 0) {
    return { linePath: '', areaPath: () => '' };
  }
  const first = points[0];
  if (!first) return { linePath: '', areaPath: () => '' };

  let line = `M ${first.x.toFixed(1)},${first.y.toFixed(1)}`;
  for (let i = 1; i < points.length; i += 1) {
    const pt = points[i];
    if (!pt) continue;
    line += ` H ${pt.x.toFixed(1)} V ${pt.y.toFixed(1)}`;
  }

  return {
    linePath: line,
    areaPath: (baselineY: number) =>
      `${line} V ${baselineY.toFixed(1)} H ${first.x.toFixed(1)} Z`,
  };
}

export function TelemetryAreaChart({
  data,
  primaryLabel = 'CPU %',
  secondaryLabel = 'RAM %',
  primaryColor = 'rgb(var(--primary))',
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
        className="rig-well flex items-center justify-center border-dashed text-xs text-muted-foreground"
      >
        Sampling oscilloscope buffer...
      </div>
    );
  }

  const padX = 12;
  const baselineY = height - 14;
  const mapY = (v: number) => {
    const clamped = Math.max(0, Math.min(maxValue, v));
    return baselineY - ((height - 26) * clamped) / Math.max(1, maxValue);
  };

  const stepX = (width - padX * 2) / Math.max(1, data.length - 1);
  const primaryPts = data.map((d, i) => ({
    x: padX + i * stepX,
    y: mapY(d.primary),
  }));
  const secondaryPts = data
    .map((d, i) =>
      typeof d.secondary === 'number' ? { x: padX + i * stepX, y: mapY(d.secondary) } : null,
    )
    .filter((p): p is { x: number; y: number } => p !== null);

  const primaryPaths = buildSteppedPolyline(primaryPts);
  const secondaryPaths = buildSteppedPolyline(secondaryPts);
  const lastPrimary = primaryPts[primaryPts.length - 1];
  const lastPoint = data[data.length - 1];
  const brailleStrip = toBrailleSpark(
    data.map((d) => d.primary),
    maxValue,
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="h-2 w-2 shrink-0 rounded-[2px]"
              style={{ backgroundColor: primaryColor }}
            />
            <span>{primaryLabel}</span>
          </span>
          {secondaryPts.length >= 2 ? (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="h-2 w-2 shrink-0 rounded-[2px]"
                style={{ backgroundColor: secondaryColor }}
              />
              <span>{secondaryLabel}</span>
            </span>
          ) : null}
          <span
            className="font-mono-num hidden tracking-tighter text-primary/80 sm:inline"
            aria-hidden="true"
            title="Live step waveform buffer"
          >
            {brailleStrip}
          </span>
        </div>

        <span className="font-mono-num shrink-0 whitespace-nowrap text-foreground">
          {lastPoint?.primary.toFixed(1)}%
          {typeof lastPoint?.secondary === 'number'
            ? ` · ${lastPoint.secondary.toFixed(1)}%`
            : ''}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="rig-well w-full overflow-hidden text-foreground"
        style={{ height }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={primaryColor} stopOpacity="0.22" />
            <stop offset="100%" stopColor={primaryColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75].map((pct) => {
          const y = baselineY - (height - 26) * pct;
          return (
            <g key={pct}>
              <line
                x1={padX}
                x2={width - padX}
                y1={y}
                y2={y}
                stroke="rgb(var(--border))"
                strokeDasharray="2 4"
                strokeWidth="1"
              />
              <text
                x={width - padX - 2}
                y={y - 3}
                textAnchor="end"
                fill="rgb(var(--muted))"
                fontSize="8.5"
                fontFamily="JetBrains Mono Variable, IBM Plex Mono, monospace"
              >
                {Math.round(pct * maxValue)}
              </text>
            </g>
          );
        })}

        <path d={primaryPaths.areaPath(baselineY)} fill={`url(#${gradId})`} />

        {secondaryPts.length >= 2 ? (
          <path
            d={secondaryPaths.linePath}
            fill="none"
            stroke={secondaryColor}
            strokeWidth="1.5"
            strokeOpacity="0.88"
          />
        ) : null}

        <path
          d={primaryPaths.linePath}
          fill="none"
          stroke={primaryColor}
          strokeWidth="1.85"
        />

        {lastPrimary ? (
          <circle
            cx={lastPrimary.x}
            cy={lastPrimary.y}
            r="3.2"
            fill={primaryColor}
            stroke="rgb(var(--card))"
            strokeWidth="1.5"
          />
        ) : null}
      </svg>
    </div>
  );
}
