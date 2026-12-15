import { Menu, Minus, Square, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { desktopApi } from '@/lib/tauri';
import { useAppStore } from '@/store/use-app-store';

export function WindowTitlebar({ onOpenMobileNav }: { onOpenMobileNav?: () => void }) {
  const { isDesktop, selectedRoot, analyzing, scanProgress } = useAppStore();

  return (
    <header
      data-tauri-drag-region
      className="flex h-9 w-full shrink-0 items-center justify-between px-3 select-none"
    >
      <div className="flex items-center gap-2" data-tauri-drag-region>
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

        <span
          className="font-mono-num hidden items-center gap-2 text-[11px] tracking-wide text-muted-foreground sm:inline-flex"
          data-tauri-drag-region
        >
          <span>{selectedRoot}</span>
          {!isDesktop ? <span className="text-foreground/70">· Preview Mode</span> : null}
          {analyzing && scanProgress ? (
            <span className="text-foreground">
              · Indexing {scanProgress.files.toLocaleString()} files
            </span>
          ) : null}
        </span>
      </div>

      <div className="flex items-center gap-1">
        {isDesktop ? (
          <div className="flex items-center gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => void desktopApi.windowControls.minimize()}
              aria-label="Minimize window"
              className="h-7 w-8 rounded-md text-muted-foreground hover:text-foreground"
            >
              <Minus className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => void desktopApi.windowControls.toggleMaximize()}
              aria-label="Maximize window"
              className="h-7 w-8 rounded-md text-muted-foreground hover:text-foreground"
            >
              <Square className="h-3 w-3" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => void desktopApi.windowControls.close()}
              aria-label="Close window"
              className="h-7 w-8 rounded-md text-muted-foreground hover:bg-destructive hover:text-destructive-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
