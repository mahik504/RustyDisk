import { Menu, Minus, Search, Square, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatBytes } from '@/lib/format';
import { desktopApi } from '@/lib/tauri';
import { useAppStore } from '@/store/use-app-store';

export function WindowTitlebar({ onOpenMobileNav }: { onOpenMobileNav?: () => void }) {
  const {
    isDesktop,
    selectedRoot,
    analyzing,
    scanProgress,
    hardware,
    volumes,
    setCommandPaletteOpen,
    setPage,
  } = useAppStore();

  const activeVolume = volumes.find((v) => v.mountPoint === selectedRoot) ?? volumes[0];

  return (
    <header
      data-tauri-drag-region
      className="flex h-[42px] w-full shrink-0 items-center justify-between gap-3 border-b border-border bg-background-subtle px-3 select-none"
    >
      {/* Left: Brand rig signature + mobile drawer toggle */}
      <div className="flex min-w-0 items-center gap-2.5" data-tauri-drag-region>
        {onOpenMobileNav ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            onClick={onOpenMobileNav}
            aria-label="Open workspace navigation"
            className="md:hidden"
          >
            <Menu className="h-4 w-4" />
          </Button>
        ) : null}

        <button
          type="button"
          onClick={() => setPage('overview')}
          className="flex items-center gap-2 rounded-sm pr-1 transition-opacity hover:opacity-85"
        >
          <img
            src="/rustydisk-logo.svg"
            alt="RustyDisk"
            className="h-5 w-5 rounded-[4px]"
            draggable={false}
          />
          <span className="font-display text-[13px] font-semibold tracking-tight text-foreground">
            RUSTYDISK
          </span>
          <span className="font-mono-num hidden text-[10px] tracking-wider text-primary sm:inline">
            // RIG-01
          </span>
        </button>

        <span
          className="font-mono-num hidden items-center gap-1.5 rounded border border-border bg-card px-2 py-0.5 text-[10px] text-muted-foreground lg:inline-flex"
          data-tauri-drag-region
        >
          <span className="text-foreground">{selectedRoot}</span>
          {!isDesktop ? <span>PREVIEW</span> : null}
        </span>
      </div>

      {/* Center: Command search trigger */}
      <div className="hidden flex-1 justify-center md:flex" data-tauri-drag-region>
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="rig-well flex h-7 w-full max-w-md items-center justify-between gap-2 px-2.5 text-[11px] text-muted-foreground transition-colors hover:border-primary/45 hover:text-foreground"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="truncate">
              {analyzing && scanProgress
                ? `Scanning ${selectedRoot} · ${scanProgress.files.toLocaleString()} files indexed`
                : 'Jump to workspace, NtQuery volume scan, or cleanup command...'}
            </span>
          </span>
          <kbd className="font-mono-num shrink-0 rounded border border-border bg-card px-1.5 py-0.5 text-[10px] text-muted-foreground">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Right: Live hardware ticker + native Win32 frame buttons */}
      <div className="flex shrink-0 items-center gap-2">
        <div className="font-mono-num hidden items-center gap-2.5 text-[11px] text-muted-foreground sm:flex">
          {hardware ? (
            <>
              <span className="inline-flex items-center gap-1">
                <span className="text-[10px] uppercase">CPU</span>
                <span className="text-foreground">{hardware.cpuUsagePercent.toFixed(0)}%</span>
              </span>
              <span className="text-border">|</span>
              <span className="inline-flex items-center gap-1">
                <span className="text-[10px] uppercase">RAM</span>
                <span className="text-foreground">{hardware.memoryPercent.toFixed(0)}%</span>
              </span>
            </>
          ) : null}
          {activeVolume ? (
            <>
              <span className="text-border">|</span>
              <span className="text-foreground">{formatBytes(activeVolume.availableBytes)} free</span>
            </>
          ) : null}
        </div>

        {isDesktop ? (
          <div className="ml-1 flex items-center gap-0.5 border-l border-border pl-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => void desktopApi.windowControls.minimize()}
              aria-label="Minimize window"
              className="h-7 w-7 rounded-sm text-muted-foreground hover:text-foreground"
            >
              <Minus className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => void desktopApi.windowControls.toggleMaximize()}
              aria-label="Maximize window"
              className="h-7 w-7 rounded-sm text-muted-foreground hover:text-foreground"
            >
              <Square className="h-3 w-3" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => void desktopApi.windowControls.close()}
              aria-label="Close window"
              className="h-7 w-7 rounded-sm text-muted-foreground hover:bg-destructive hover:text-destructive-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
