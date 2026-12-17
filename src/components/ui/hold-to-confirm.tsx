import { useEffect, useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface HoldToConfirmProps {
  label: string;
  holdingLabel?: string;
  onConfirm: () => void;
  disabled?: boolean;
  durationMs?: number;
  className?: string;
}

/**
 * Deliberate asymmetric safety gate for irreversible permanent deletion.
 * Requires holding pointer, Space, or Enter for `durationMs` (default 1400ms);
 * releasing early aborts safely.
 */
export function HoldToConfirm({
  label,
  holdingLabel = 'Keep holding to permanently delete...',
  onConfirm,
  disabled = false,
  durationMs = 1400,
  className,
}: HoldToConfirmProps) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number>(0);
  const startRef = useRef<number>(0);
  const firedRef = useRef(false);

  function stopHold() {
    cancelAnimationFrame(rafRef.current);
    setHolding(false);
    setProgress(0);
    firedRef.current = false;
  }

  function startHold() {
    if (disabled || holding) return;
    firedRef.current = false;
    setHolding(true);
    startRef.current = performance.now();

    const step = (now: number) => {
      const ratio = Math.min(1, (now - startRef.current) / Math.max(200, durationMs));
      setProgress(ratio);
      if (ratio >= 1 && !firedRef.current) {
        firedRef.current = true;
        setHolding(false);
        setProgress(0);
        onConfirm();
        return;
      }
      if (ratio < 1) {
        rafRef.current = requestAnimationFrame(step);
      }
    };
    rafRef.current = requestAnimationFrame(step);
  }

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={() => startHold()}
      onPointerUp={() => stopHold()}
      onPointerLeave={() => stopHold()}
      onPointerCancel={() => stopHold()}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          stopHold();
        }
      }}
      className={cn(
        'relative inline-flex h-9 select-none items-center justify-center gap-2 overflow-hidden rounded-md border border-destructive/60 bg-destructive/15 px-4 text-xs font-medium text-destructive transition-colors hover:bg-destructive/20 disabled:opacity-50',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 bg-destructive"
        style={{ width: `${(progress * 100).toFixed(1)}%` }}
      />
      <span
        className={cn(
          'relative z-10 inline-flex items-center gap-2',
          progress > 0.45 ? 'text-white' : '',
        )}
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span>{holding ? holdingLabel : label}</span>
      </span>
    </button>
  );
}
