import { useEffect, useState } from 'react';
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

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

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
    <div className="cockpit-backdrop flex h-screen w-screen flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <WindowTitlebar onOpenMobileNav={() => setMobileNavOpen(true)} />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <AppSidebar mobileOpen={mobileNavOpen} onCloseMobile={() => setMobileNavOpen(false)} />

        <main className="min-w-0 flex-1 overflow-y-auto px-4 pt-4 md:px-5">
          {statusBanner ? (
            <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-[var(--accent-telemetry)]/35 bg-[var(--bg-surface)] px-3.5 py-2 text-xs text-[var(--text-primary)]">
              <span className="truncate">{statusBanner}</span>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                className="text-[11px] font-medium text-[var(--accent-telemetry)] hover:underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          ) : null}

          {renderWorkspace()}
        </main>
      </div>

      <StatusStrip />
      <CommandPalette />
      <ConfirmPruneModal />
      <AboutModal />
    </div>
  );
}

export default App;
