import { useAppStore } from '../../store/use-app-store';
import { formatBytes } from '../../lib/format';
import { ShieldCheck } from 'lucide-react';

export function StatusStrip() {
  const { page, volumes, selectedRoot, hardware, setCommandPaletteOpen } = useAppStore();
  const activeVolume = volumes.find((v) => v.mountPoint === selectedRoot) ?? volumes[0];

  return (
    <footer className="flex h-[28px] w-full shrink-0 items-center justify-between border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-[11px] text-[var(--text-secondary)] select-none">
      <div className="flex items-center gap-3 overflow-hidden">
        <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)] whitespace-nowrap">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--semantic-safe)]" />
          <span>Safe Mode · Recycle Bin Default</span>
        </span>
        <span className="hidden text-[var(--border-hairline)] sm:inline">|</span>
        <span className="hidden truncate capitalize sm:inline">Workspace: {page.replace('-', ' ')}</span>
      </div>

      <div className="flex items-center gap-3 font-mono-num whitespace-nowrap">
        {hardware ? (
          <span className="hidden md:inline">
            CPU {hardware.cpuUsagePercent.toFixed(0)}% · RAM {hardware.memoryPercent.toFixed(0)}%
          </span>
        ) : null}
        {activeVolume ? (
          <span>
            {activeVolume.mountPoint} {formatBytes(activeVolume.availableBytes)} free
          </span>
        ) : null}
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="hidden rounded border border-[var(--border-hairline)] px-1.5 py-0.5 text-[10px] hover:border-[var(--accent-telemetry)] hover:text-[var(--text-primary)] sm:inline-flex cursor-pointer"
        >
          Ctrl+K
        </button>
      </div>
    </footer>
  );
}
