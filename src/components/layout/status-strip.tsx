import { Button } from '@/components/ui/button';
import { formatBytes } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/use-app-store';

export function StatusStrip() {
  const {
    volumes,
    selectedRoot,
    hardware,
    analyzing,
    scanProgress,
    setCommandPaletteOpen,
    resolvedMode,
  } = useAppStore();

  const activeVolume = volumes.find((v) => v.mountPoint === selectedRoot) ?? volumes[0];

  return (
    <footer className="flex h-7 w-full shrink-0 items-center justify-between border-t border-border bg-background-subtle px-3 text-[11px] text-muted-foreground select-none">
      <div className="font-mono-num flex items-center gap-2.5 overflow-hidden">
        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
          <span
            className={cn(
              'inline-block h-1.5 w-1.5 rounded-full',
              analyzing ? 'animate-pulse bg-primary' : 'bg-safe',
            )}
          />
          <span>RIG-01</span>
        </span>
        <span className="text-border">|</span>
        <span className="truncate">
          {analyzing && scanProgress
            ? `Scanning ${selectedRoot} · ${scanProgress.files.toLocaleString()} files · ${formatBytes(scanProgress.bytes)}`
            : activeVolume
              ? `${activeVolume.mountPoint} ${formatBytes(activeVolume.availableBytes)} free / ${formatBytes(activeVolume.totalBytes)}`
              : 'Ready'}
        </span>
      </div>

      <div className="font-mono-num hidden items-center gap-3 sm:flex">
        {hardware ? (
          <span>
            CPU {hardware.cpuUsagePercent.toFixed(0)}% · RAM {hardware.memoryPercent.toFixed(0)}%
          </span>
        ) : null}
        <span>Trash Default · Readonly Preflight</span>
        <span className="text-foreground uppercase">
          {resolvedMode === 'dark' ? 'Silicon Rig' : 'Cyanotype'}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => setCommandPaletteOpen(true)}
          className="h-5 rounded px-1.5 font-mono-num text-[10px] text-muted-foreground hover:text-foreground"
        >
          Ctrl+K
        </Button>
      </div>
    </footer>
  );
}
