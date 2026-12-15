import { Button } from '@/components/ui/button';
import { formatBytes } from '@/lib/format';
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
    <footer className="flex h-7 w-full shrink-0 items-center justify-between border-t border-border/80 bg-background/85 px-4 text-[11px] text-muted-foreground select-none">
      <div className="font-mono-num flex items-center gap-3 overflow-hidden">
        <span className="font-medium text-foreground">RustyDisk</span>
        <span className="truncate">
          {analyzing && scanProgress
            ? `Scanning ${selectedRoot} · ${scanProgress.files.toLocaleString()} files`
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
        <span>Trash Default · Safe Mode</span>
        <span className="capitalize">{resolvedMode}</span>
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
