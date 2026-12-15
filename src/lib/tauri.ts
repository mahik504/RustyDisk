import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { open as openFolderDialog } from '@tauri-apps/plugin-dialog';
import { openUrl } from '@tauri-apps/plugin-opener';
import type {
  AiModelsReport,
  CleanupScanReport,
  DeletionOutcome,
  DevVaultReport,
  DirectoryTreeSnapshot,
  DuplicateReport,
  GamingHubReport,
  HardwareTelemetry,
  HistoryOverview,
  InstalledAppEntry,
  KeeperRule,
  MaintenanceActionEntry,
  NtfsCapabilityStatus,
  PlatformVolume,
  ScanProgressPayload,
  StartupEntry,
  SystemTuningEntry,
} from './types';

declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown;
  }
}

export function hasDesktopRuntime(): boolean {
  return typeof window !== 'undefined' && typeof window.__TAURI_INTERNALS__ !== 'undefined';
}

function assertDesktop(): void {
  if (!hasDesktopRuntime()) {
    throw new Error(
      'Native Windows Tauri IPC runtime is inactive in browser preview mode. Launch RustyDisk.exe for live disk scans and hardware sensors.',
    );
  }
}

export const desktopApi = {
  getVolumes(): Promise<PlatformVolume[]> {
    assertDesktop();
    return invoke<PlatformVolume[]>('get_volumes');
  },
  getNtfsCapability(path: string): Promise<NtfsCapabilityStatus> {
    assertDesktop();
    return invoke<NtfsCapabilityStatus>('get_ntfs_capability', { path });
  },
  analyzePath(path: string, exclusions: string[]): Promise<DirectoryTreeSnapshot> {
    assertDesktop();
    return invoke<DirectoryTreeSnapshot>('analyze_path', { path, exclusions });
  },
  cancelAnalysis(): Promise<void> {
    if (!hasDesktopRuntime()) return Promise.resolve();
    return invoke<void>('cancel_analysis');
  },
  runDuplicateScan(
    path: string,
    minBytes: number,
    keeperRule: KeeperRule,
    exclusions: string[],
  ): Promise<DuplicateReport> {
    assertDesktop();
    return invoke<DuplicateReport>('run_duplicate_scan', {
      path,
      minBytes,
      keeperRule,
      exclusions,
    });
  },
  cancelDuplicateScan(): Promise<void> {
    if (!hasDesktopRuntime()) return Promise.resolve();
    return invoke<void>('cancel_duplicate_scan');
  },
  scanCleanup(): Promise<CleanupScanReport> {
    assertDesktop();
    return invoke<CleanupScanReport>('scan_cleanup');
  },
  executeCleanup(
    category: string,
    paths: string[],
    clearContentsOnly: boolean,
    permanent: boolean,
  ): Promise<DeletionOutcome> {
    assertDesktop();
    return invoke<DeletionOutcome>('execute_cleanup', {
      category,
      paths,
      clearContentsOnly,
      permanent,
    });
  },
  scanDevVault(customRoots?: string[]): Promise<DevVaultReport> {
    assertDesktop();
    return invoke<DevVaultReport>('scan_dev_vault_cmd', {
      customRoots: customRoots && customRoots.length > 0 ? customRoots : null,
    });
  },
  scanAiModels(): Promise<AiModelsReport> {
    assertDesktop();
    return invoke<AiModelsReport>('scan_ai_models_cmd');
  },
  scanGamingHub(): Promise<GamingHubReport> {
    assertDesktop();
    return invoke<GamingHubReport>('scan_gaming_hub_cmd');
  },
  sampleHardware(): Promise<HardwareTelemetry> {
    assertDesktop();
    return invoke<HardwareTelemetry>('sample_hardware');
  },
  listInstalledApps(): Promise<InstalledAppEntry[]> {
    assertDesktop();
    return invoke<InstalledAppEntry[]>('list_installed_apps_cmd');
  },
  launchAppUninstaller(appId: string): Promise<string> {
    assertDesktop();
    return invoke<string>('launch_app_uninstaller_cmd', { appId });
  },
  listStartupEntries(): Promise<StartupEntry[]> {
    assertDesktop();
    return invoke<StartupEntry[]>('list_startup_entries_cmd');
  },
  listTuningEntries(): Promise<SystemTuningEntry[]> {
    assertDesktop();
    return invoke<SystemTuningEntry[]>('list_tuning_entries_cmd');
  },
  toggleTuningEntry(id: string, enable: boolean): Promise<SystemTuningEntry> {
    assertDesktop();
    return invoke<SystemTuningEntry>('toggle_tuning_entry_cmd', { id, enable });
  },
  listMaintenanceTasks(): Promise<MaintenanceActionEntry[]> {
    assertDesktop();
    return invoke<MaintenanceActionEntry[]>('list_maintenance_tasks_cmd');
  },
  runMaintenanceTask(id: string): Promise<string> {
    assertDesktop();
    return invoke<string>('run_maintenance_task_cmd', { id });
  },
  listHistoryData(): Promise<HistoryOverview> {
    assertDesktop();
    return invoke<HistoryOverview>('list_history_data');
  },
  clearHistoryData(snapshots: boolean, operations: boolean): Promise<void> {
    assertDesktop();
    return invoke<void>('clear_history_data', { snapshots, operations });
  },
  revealPath(path: string): Promise<void> {
    assertDesktop();
    return invoke<void>('reveal_path_cmd', { path });
  },
  async pickDirectory(): Promise<string | null> {
    if (!hasDesktopRuntime()) return null;
    const selected = await openFolderDialog({
      directory: true,
      multiple: false,
      title: 'Select Folder to Inspect',
    });
    return typeof selected === 'string' ? selected : null;
  },
  async openExternal(url: string): Promise<void> {
    if (hasDesktopRuntime()) {
      await openUrl(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  },
  async listenScanProgress(
    handler: (payload: ScanProgressPayload) => void,
  ): Promise<UnlistenFn | undefined> {
    if (!hasDesktopRuntime()) return undefined;
    return listen<ScanProgressPayload>('rustydisk://scan-progress', (event) => {
      handler(event.payload);
    });
  },
  windowControls: {
    async minimize() {
      if (!hasDesktopRuntime()) return;
      await getCurrentWindow().minimize();
    },
    async toggleMaximize() {
      if (!hasDesktopRuntime()) return;
      await getCurrentWindow().toggleMaximize();
    },
    async close() {
      if (!hasDesktopRuntime()) return;
      await getCurrentWindow().close();
    },
  },
};
