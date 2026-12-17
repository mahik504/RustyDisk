import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

interface GlyphMatrixProps extends React.HTMLAttributes<HTMLCanvasElement> {
  glyphs?: string;
  cellSize?: number;
  mutationRate?: number;
  interval?: number;
  active?: boolean;
  fadeBottom?: number;
  color?: string;
}

export function GlyphMatrix({
  glyphs = '01·+*/<>=[]',
  cellSize = 14,
  mutationRate = 0.05,
  interval = 90,
  active = false,
  className,
  fadeBottom = 0.45,
  color = '#8694A8',
  style,
  ...props
}: GlyphMatrixProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rgbaRef = useRef({ r: 134, g: 148, b: 168, a: 1 });

  useEffect(() => {
    try {
      const probe = document.createElement('canvas');
      probe.width = 1;
      probe.height = 1;
      const ctx = probe.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#8694A8';
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const [r = 134, g = 148, b = 168, a = 255] = ctx.getImageData(0, 0, 1, 1).data;
      rgbaRef.current = { r, g, b, a: a / 255 };
    } catch {
      // Ignore in non-canvas environments
    }
  }, [color]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    const reduce =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let cols = 0;
    let rows = 0;
    let cells: string[] = [];
    let alphas: number[] = [];
    let raf = 0;
    let last = 0;
    let stopped = false;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth || 180;
      const h = canvas.clientHeight || 120;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(w / cellSize);
      rows = Math.ceil(h / cellSize);
      cells = new Array(cols * rows)
        .fill(0)
        .map((_, idx) => glyphs[(idx * 7 + (idx % 5)) % glyphs.length] ?? '0');
      alphas = new Array(cols * rows)
        .fill(0)
        .map((_, idx) => 0.08 + ((idx * 13) % 10) * 0.032);
    };

    const draw = () => {
      const w = canvas.clientWidth || 180;
      const h = canvas.clientHeight || 120;
      ctx.clearRect(0, 0, w, h);
      ctx.font = `${cellSize - 3}px 'JetBrains Mono Variable', monospace`;
      ctx.textBaseline = 'top';
      const { r, g, b, a: colorAlpha } = rgbaRef.current;
      for (let y = 0; y < rows; y += 1) {
        const fade = fadeBottom > 0 ? 1 - (y / Math.max(rows, 1)) * fadeBottom : 1;
        for (let x = 0; x < cols; x += 1) {
          const i = y * cols + x;
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(alphas[i] ?? 0.2) * fade * colorAlpha})`;
          ctx.fillText(cells[i] ?? '0', x * cellSize, y * cellSize);
        }
      }
    };

    const tick = (t: number) => {
      if (stopped || !active || reduce || document.hidden) return;
      if (t - last >= interval) {
        last = t;
        const total = cols * rows;
        const mutations = Math.max(1, Math.floor(total * mutationRate));
        for (let n = 0; n < mutations; n += 1) {
          const i = Math.floor(Math.random() * total);
          cells[i] = glyphs[Math.floor(Math.random() * glyphs.length)] ?? '0';
          alphas[i] = 0.08 + Math.random() * 0.42;
        }
        draw();
      }
      raf = requestAnimationFrame(tick);
    };

    resize();
    draw();
    if (active && !reduce) {
      raf = requestAnimationFrame(tick);
    }

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { resize(); draw(); }) : null;
    ro?.observe(canvas);

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [glyphs, cellSize, mutationRate, interval, active, fadeBottom]);

  return (
    <canvas
      ref={canvasRef}
      className={cn('pointer-events-none block h-full w-full', className)}
      style={style}
      aria-hidden="true"
      {...props}
    />
  );
}
