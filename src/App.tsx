import { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { X } from 'lucide-react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { GlassLighting } from './components/shell/glass-lighting';
import { AppSidebar } from './components/layout/app-sidebar';
import { CommandPalette } from './components/layout/command-palette';
import { ConfirmPruneModal } from './components/layout/confirm-prune-modal';
import { StatusStrip } from './components/layout/status-strip';
import { WindowTitlebar } from './components/layout/window-titlebar';
import { AboutModal } from './components/about-modal';
import { OverviewPage } from './pages/overview-page';
import { ExplorerPage } from './pages/explorer-page';
import { CleanupPrivacyPage } from './pages/cleanup-privacy-page';
import { LargeFilesPage } from './pages/large-files-page';
import { DuplicatesPage } from './pages/duplicates-page';
import { DevVaultPage } from './pages/dev-vault-page';
import { AiModelsPage } from './pages/ai-models-page';
import { GamingHubPage } from './pages/gaming-hub-page';
import { SystemMonitorPage } from './pages/system-monitor-page';
import { AppsStartupPage } from './pages/apps-startup-page';
import { TuningMaintenancePage } from './pages/tuning-maintenance-page';
import { HistoryPage } from './pages/history-page';
import { SettingsPage } from './pages/settings-page';
import { desktopApi } from './lib/tauri';
import { useAppStore } from './store/use-app-store';

export function App() {
  const {
    page,
    setPage,
    isDesktop,
    telemetryPaused,
    telemetryIntervalMs,
    commandPaletteOpen,
    setCommandPaletteOpen,
    statusBanner,
    setStatusBanner,
    bootstrap,
    pollHardware,
  } = useAppStore();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const scrollWrapperRef = useRef<HTMLElement>(null);
  const scrollContentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    scrollWrapperRef.current?.scrollTo({ top: 0 });
  }, [page]);

  useEffect(() => {
    const wrapper = scrollWrapperRef.current;
    const content = scrollContentRef.current;
    if (!wrapper || !content || typeof window === 'undefined') return;
    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    let lenis: Lenis | null = null;
    let rafId = 0;
    try {
      lenis = new Lenis({
        wrapper,
        content,
        duration: 1.05,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        prevent: (node) =>
          Boolean(node.closest('[data-lenis-prevent], [role="dialog"], [role="listbox"]')),
      });
      const raf = (time: number) => {
        lenis?.raf(time);
        rafId = requestAnimationFrame(raf);
      };
      rafId = requestAnimationFrame(raf);
    } catch {
      return;
    }

    return () => {
      cancelAnimationFrame(rafId);
      lenis?.destroy();
    };
  }, []);

  useEffect(() => {
    let active = true;
    let unlisten: (() => void) | undefined;
    void desktopApi
      .listenScanProgress((payload) => {
        useAppStore.setState({ scanProgress: payload });
      })
      .then((fn) => {
        if (!active) {
          fn?.();
        } else {
          unlisten = fn;
        }
      });
    return () => {
      active = false;
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    if (!isDesktop || telemetryPaused) return;
    const timer = window.setInterval(() => {
      void pollHardware();
    }, telemetryIntervalMs);
    return () => window.clearInterval(timer);
  }, [isDesktop, telemetryPaused, telemetryIntervalMs, pollHardware]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        setPage('settings');
      } else if (e.key === 'Escape') {
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen, setPage]);

  function renderWorkspace() {
    switch (page) {
      case 'overview':
        return <OverviewPage />;
      case 'explorer':
        return <ExplorerPage />;
      case 'cleanup':
        return <CleanupPrivacyPage />;
      case 'large-files':
        return <LargeFilesPage />;
      case 'duplicates':
        return <DuplicatesPage />;
      case 'dev-vault':
        return <DevVaultPage />;
      case 'ai-models':
        return <AiModelsPage />;
      case 'gaming-hub':
        return <GamingHubPage />;
      case 'monitor':
        return <SystemMonitorPage />;
      case 'apps-startup':
        return <AppsStartupPage />;
      case 'tuning':
        return <TuningMaintenancePage />;
      case 'history':
        return <HistoryPage />;
      case 'settings':
        return <SettingsPage />;
    }
  }

  return (
    <TooltipProvider delayDuration={160}>
      <div className="relative flex h-screen w-screen flex-col overflow-hidden text-foreground">
        <GlassLighting />
        <WindowTitlebar onOpenMobileNav={() => setMobileNavOpen(true)} />

        <div className="flex min-h-0 flex-1 gap-2 overflow-hidden">
          <AppSidebar mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} />

          <main
            ref={scrollWrapperRef}
            className="min-w-0 flex-1 overflow-y-auto px-4 pt-3 md:px-7 md:pt-4"
          >
            <div ref={scrollContentRef} className="mx-auto max-w-[1380px] pb-8">
              {statusBanner ? (
                <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs text-foreground shadow-xs">
                  <span className="truncate">{statusBanner}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={() => setStatusBanner(null)}
                    aria-label="Dismiss notification"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : null}

              {renderWorkspace()}
            </div>
          </main>
        </div>

        <StatusStrip />
        <CommandPalette />
        <ConfirmPruneModal />
        <AboutModal />
      </div>
    </TooltipProvider>
  );
}

export default App;
