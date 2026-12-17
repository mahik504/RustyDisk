import { cn } from '@/lib/utils';

interface CircularGaugeProps {
  max?: number;
  min?: number;
  value?: number;
  label?: string;
  primaryColor?: string;
  secondaryColor?: string;
  className?: string;
}

export function CircularGauge({
  max = 100,
  min = 0,
  value = 0,
  label,
  primaryColor = 'rgb(var(--primary))',
  secondaryColor = 'rgb(var(--border))',
  className,
}: CircularGaugeProps) {
  const circumference = 2 * Math.PI * 44;
  const clamped = Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
  const pct = Math.round(((clamped - min) / Math.max(1, max - min)) * 100);
  const dash = (pct / 100) * circumference;

  return (
    <div className={cn('relative inline-flex size-24 items-center justify-center', className)}>
      <svg fill="none" viewBox="0 0 100 100" className="size-full -rotate-90">
        <circle
          cx="50"
          cy="50"
          r="44"
          stroke={secondaryColor}
          strokeWidth="7"
        />
        <circle
          cx="50"
          cy="50"
          r="44"
          stroke={primaryColor}
          strokeWidth="7"
          strokeDasharray={`${dash} ${circumference}`}
          strokeLinecap="butt"
          style={{ transition: 'stroke-dasharray 380ms cubic-bezier(0.23, 1, 0.32, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono-num text-base font-semibold text-foreground">{pct}%</span>
        {label ? (
          <span className="font-mono-num text-[9.5px] uppercase tracking-wider text-muted-foreground">
            {label}
          </span>
        ) : null}
      </div>
    </div>
  );
}
