import { Minus, Search, Square, X, Menu, Info } from 'lucide-react';
import { desktopApi } from '../../lib/tauri';
import { useAppStore } from '../../store/use-app-store';

export function WindowTitlebar({ onOpenMobileNav }: { onOpenMobileNav?: () => void }) {
  const { setCommandPaletteOpen, setAboutOpen, isDesktop, analyzing, scanProgress } = useAppStore();

  return (
    <header
      data-tauri-drag-region
      className="flex h-[38px] w-full shrink-0 items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/92 px-3 backdrop-blur-md select-none"
    >
      <div className="flex items-center gap-2.5" data-tauri-drag-region>
        {onOpenMobileNav ? (
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open workspace navigation"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] md:hidden cursor-pointer"
          >
            <Menu className="h-4 w-4" />
          </button>
        ) : null}

        <img
          src="/rustydisk-logo.svg"
          alt="RustyDisk"
          className="h-5 w-5 rounded-[5px]"
          draggable={false}
        />
        <span className="font-display text-xs font-semibold tracking-tight text-[var(--text-primary)]">
          RustyDisk
        </span>
        {!isDesktop ? (
          <span className="hidden rounded border border-[var(--accent-telemetry)]/35 bg-[var(--accent-telemetry)]/10 px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent-telemetry)] sm:inline-flex">
            Preview Sample Mode
          </span>
        ) : null}
        {analyzing && scanProgress ? (
          <span className="hidden font-mono-num text-[11px] text-[var(--accent-primary)] md:inline-flex">
            Scanning · {scanProgress.files.toLocaleString()} files
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="hidden h-6 items-center gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-2.5 text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-telemetry)]/50 hover:text-[var(--text-primary)] sm:inline-flex cursor-pointer"
        >
          <Search className="h-3 w-3" />
          <span>Command Palette</span>
          <kbd className="font-mono-num rounded bg-[var(--bg-elevated)] px-1 text-[10px] text-[var(--text-secondary)]">
            Ctrl+K
          </kbd>
        </button>

        <button
          type="button"
          onClick={() => setAboutOpen(true)}
          title="About RustyDisk"
          aria-label="About RustyDisk"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <Info className="h-3.5 w-3.5" />
        </button>

        {isDesktop ? (
          <div className="ml-1 flex items-center">
            <button
              type="button"
              onClick={() => void desktopApi.windowControls.minimize()}
              aria-label="Minimize window"
              className="inline-flex h-7 w-8 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void desktopApi.windowControls.toggleMaximize()}
              aria-label="Maximize window"
              className="inline-flex h-7 w-8 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Square className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => void desktopApi.windowControls.close()}
              aria-label="Close window"
              className="inline-flex h-7 w-8 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--semantic-danger)] hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
