import { create } from 'zustand';
import { desktopApi, hasDesktopRuntime } from '../lib/tauri';
import { buildPreviewFixtures } from '../lib/preview-fixtures';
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
  PlatformVolume,
  ResolvedMode,
  ScanProgressPayload,
  StartupEntry,
  SystemTuningEntry,
  ThemeMode,
  WorkspacePageId,
} from '../lib/types';

export interface TelemetryPoint {
  time: string;
  cpu: number;
  memory: number;
  rxMbps: number;
}

export interface PendingPrunePlan {
  category: string;
  title: string;
  paths: string[];
  estimatedBytes: number;
  clearContentsOnly: boolean;
  warningNote?: string;
}

interface AppState {
  isDesktop: boolean;
  page: WorkspacePageId;
  themeMode: ThemeMode;
  resolvedMode: ResolvedMode;
  sidebarCollapsed: boolean;
  commandPaletteOpen: boolean;
  aboutOpen: boolean;
  statusBanner: string | null;

  volumes: PlatformVolume[];
  selectedRoot: string;
  exclusions: string[];

  analysis: DirectoryTreeSnapshot | null;
  analyzing: boolean;
  scanProgress: ScanProgressPayload | null;
  analysisError: string | null;

  cleanup: CleanupScanReport | null;
  cleanupScanning: boolean;

  duplicates: DuplicateReport | null;
  duplicatesScanning: boolean;

  devVault: DevVaultReport | null;
  devVaultScanning: boolean;

  aiModels: AiModelsReport | null;
  aiModelsScanning: boolean;

  gamingHub: GamingHubReport | null;
  gamingHubScanning: boolean;

  hardware: HardwareTelemetry | null;
  telemetryHistory: TelemetryPoint[];
  telemetryPaused: boolean;
  telemetryIntervalMs: number;

  apps: InstalledAppEntry[];
  startup: StartupEntry[];
  tuning: SystemTuningEntry[];
  maintenance: MaintenanceActionEntry[];
  history: HistoryOverview;

  pendingPrune: PendingPrunePlan | null;
  executingPrune: boolean;
  lastOutcome: DeletionOutcome | null;

  setPage: (page: WorkspacePageId) => void;
  setThemeMode: (mode: ThemeMode) => void;
  toggleSidebar: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setAboutOpen: (open: boolean) => void;
  setSelectedRoot: (root: string) => void;
  addExclusion: (pattern: string) => void;
  removeExclusion: (pattern: string) => void;
  setTelemetryPaused: (paused: boolean) => void;
  setTelemetryIntervalMs: (ms: number) => void;
  setStatusBanner: (msg: string | null) => void;
  requestPrune: (plan: PendingPrunePlan) => void;
  cancelPrune: () => void;

  bootstrap: () => Promise<void>;
  refreshVolumes: () => Promise<void>;
  runAnalyze: (rootPath?: string) => Promise<void>;
  cancelAnalyze: () => Promise<void>;
  runCleanupScan: () => Promise<void>;
  runDuplicateCheck: (path: string, minBytes: number, rule: KeeperRule) => Promise<void>;
  runDevVaultScan: (customRoots?: string[]) => Promise<void>;
  runAiModelsScan: () => Promise<void>;
  runGamingHubScan: () => Promise<void>;
  pollHardware: () => Promise<void>;
  loadAppsAndStartup: () => Promise<void>;
  loadTuningAndMaintenance: () => Promise<void>;
  toggleTuning: (id: string, enable: boolean) => Promise<void>;
  runMaintenance: (id: string) => Promise<string>;
  launchUninstaller: (appId: string) => Promise<string>;
  loadHistory: () => Promise<void>;
  clearHistory: (snapshots: boolean, operations: boolean) => Promise<void>;
  confirmPrune: (permanent: boolean) => Promise<DeletionOutcome | null>;
}

const THEME_STORAGE_KEY = 'rustydisk.theme.mode.v1';
const EXCLUSIONS_STORAGE_KEY = 'rustydisk.exclusions.v1';

function readStoredThemeMode(): ThemeMode {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') {
      return val;
    }
  } catch {
    // Ignore storage errors
  }
  return 'dark';
}

function resolveSystemMode(): ResolvedMode {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'dark';
  }
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function resolveThemeMode(mode: ThemeMode): ResolvedMode {
  return mode === 'system' ? resolveSystemMode() : mode;
}

function applyThemeToDocument(mode: ThemeMode): ResolvedMode {
  const resolved = resolveThemeMode(mode);
  if (typeof document !== 'undefined') {
    const html = document.documentElement;
    html.classList.add('theme-switching');
    html.classList.toggle('dark', resolved === 'dark');
    html.setAttribute('data-mode', resolved);
    html.setAttribute('data-theme', resolved === 'dark' ? 'obsidian' : 'paper');
    void html.offsetHeight;
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => html.classList.remove('theme-switching'));
    } else {
      html.classList.remove('theme-switching');
    }
  }
  return resolved;
}

function readStoredExclusions(): string[] {
  try {
    const raw = localStorage.getItem(EXCLUSIONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((v) => typeof v === 'string');
    }
  } catch {
    // Ignore
  }
  return ['C:\\Windows\\WinSxS'];
}

const initialThemeMode = readStoredThemeMode();
const initialResolvedMode = applyThemeToDocument(initialThemeMode);

if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  const media = window.matchMedia('(prefers-color-scheme: light)');
  const onMediaChange = () => {
    const current = useAppStore.getState().themeMode;
    if (current === 'system') {
      const resolved = applyThemeToDocument('system');
      useAppStore.setState({ resolvedMode: resolved });
    }
  };
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', onMediaChange);
  }
}

const isDesktop = hasDesktopRuntime();
const preview = !isDesktop ? buildPreviewFixtures() : null;

export const useAppStore = create<AppState>((set, get) => ({
  isDesktop,
  page: 'overview',
  themeMode: initialThemeMode,
  resolvedMode: initialResolvedMode,
  sidebarCollapsed: false,
  commandPaletteOpen: false,
  aboutOpen: false,
  statusBanner: null,

  volumes: preview ? preview.volumes : [],
  selectedRoot: 'C:\\',
  exclusions: readStoredExclusions(),

  analysis: preview ? preview.analysis : null,
  analyzing: false,
  scanProgress: null,
  analysisError: null,

  cleanup: preview ? preview.cleanup : null,
  cleanupScanning: false,

  duplicates: preview ? preview.duplicates : null,
  duplicatesScanning: false,

  devVault: preview ? preview.devVault : null,
  devVaultScanning: false,

  aiModels: preview ? preview.aiModels : null,
  aiModelsScanning: false,

  gamingHub: preview ? preview.gamingHub : null,
  gamingHubScanning: false,

  hardware: preview ? preview.hardware : null,
  telemetryHistory: preview
    ? Array.from({ length: 16 }, (_, idx) => ({
        time: `${idx}s`,
        cpu: Number((14 + Math.sin(idx * 0.6) * 6).toFixed(1)),
        memory: 38.7,
        rxMbps: Number((1.2 + Math.cos(idx * 0.5) * 0.8).toFixed(2)),
      }))
    : [],
  telemetryPaused: false,
  telemetryIntervalMs: 2000,

  apps: preview ? preview.apps : [],
  startup: preview ? preview.startup : [],
  tuning: preview ? preview.tuning : [],
  maintenance: preview ? preview.maintenance : [],
  history: preview ? preview.history : { snapshots: [], operations: [] },

  pendingPrune: null,
  executingPrune: false,
  lastOutcome: null,

  setPage: (page) => set({ page }),
  setThemeMode: (themeMode) => {
    const resolvedMode = applyThemeToDocument(themeMode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themeMode);
    } catch {
      // Ignore
    }
    set({ themeMode, resolvedMode });
  },
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setAboutOpen: (aboutOpen) => set({ aboutOpen }),
  setSelectedRoot: (selectedRoot) => set({ selectedRoot }),
  addExclusion: (pattern) => {
    const trimmed = pattern.trim();
    if (!trimmed) return;
    const next = Array.from(new Set([...get().exclusions, trimmed]));
    try {
      localStorage.setItem(EXCLUSIONS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
    set({ exclusions: next });
  },
  removeExclusion: (pattern) => {
    const next = get().exclusions.filter((p) => p !== pattern);
    try {
      localStorage.setItem(EXCLUSIONS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
    set({ exclusions: next });
  },
  setTelemetryPaused: (telemetryPaused) => set({ telemetryPaused }),
  setTelemetryIntervalMs: (telemetryIntervalMs) => set({ telemetryIntervalMs }),
  setStatusBanner: (statusBanner) => set({ statusBanner }),
  requestPrune: (pendingPrune) => set({ pendingPrune }),
  cancelPrune: () => set({ pendingPrune: null }),

  bootstrap: async () => {
    if (!get().isDesktop) return;
    await Promise.allSettled([
      get().refreshVolumes(),
      get().pollHardware(),
      get().runDevVaultScan(),
      get().runAiModelsScan(),
      get().runGamingHubScan(),
      get().loadHistory(),
    ]);
  },

  refreshVolumes: async () => {
    if (!get().isDesktop) return;
    try {
      const volumes = await desktopApi.getVolumes();
      const firstVol = volumes[0];
      set((s) => ({
        volumes,
        selectedRoot:
          volumes.some((v) => v.mountPoint === s.selectedRoot) || !firstVol
            ? s.selectedRoot
            : firstVol.mountPoint,
      }));
    } catch (err) {
      set({ statusBanner: String(err) });
    }
  },

  runAnalyze: async (rootPath) => {
    const target = rootPath ?? get().selectedRoot;
    if (!get().isDesktop) {
      set({ statusBanner: 'Browser preview mode displays sample drive metrics. Open RustyDisk.exe to run NtQuery scans.' });
      return;
    }
    set({ analyzing: true, analysisError: null, scanProgress: { files: 0, bytes: 0, currentPath: target } });
    try {
      const snapshot = await desktopApi.analyzePath(target, get().exclusions);
      set({ analysis: snapshot, analyzing: false, scanProgress: null, selectedRoot: target });
      void get().loadHistory();
    } catch (err) {
      set({ analyzing: false, scanProgress: null, analysisError: String(err) });
    }
  },

  cancelAnalyze: async () => {
    await desktopApi.cancelAnalysis();
    set({ analyzing: false, scanProgress: null });
  },

  runCleanupScan: async () => {
    if (!get().isDesktop) return;
    set({ cleanupScanning: true });
    try {
      const report = await desktopApi.scanCleanup();
      set({ cleanup: report, cleanupScanning: false });
    } catch (err) {
      set({ cleanupScanning: false, statusBanner: String(err) });
    }
  },

  runDuplicateCheck: async (path, minBytes, rule) => {
    if (!get().isDesktop) return;
    set({ duplicatesScanning: true });
    try {
      const report = await desktopApi.runDuplicateScan(path, minBytes, rule, get().exclusions);
      set({ duplicates: report, duplicatesScanning: false });
    } catch (err) {
      set({ duplicatesScanning: false, statusBanner: String(err) });
    }
  },

  runDevVaultScan: async (customRoots) => {
    if (!get().isDesktop) return;
    set({ devVaultScanning: true });
    try {
      const report = await desktopApi.scanDevVault(customRoots);
      set({ devVault: report, devVaultScanning: false });
    } catch (err) {
      set({ devVaultScanning: false, statusBanner: String(err) });
    }
  },

  runAiModelsScan: async () => {
    if (!get().isDesktop) return;
    set({ aiModelsScanning: true });
    try {
      const report = await desktopApi.scanAiModels();
      set({ aiModels: report, aiModelsScanning: false });
    } catch (err) {
      set({ aiModelsScanning: false, statusBanner: String(err) });
    }
  },

  runGamingHubScan: async () => {
    if (!get().isDesktop) return;
    set({ gamingHubScanning: true });
    try {
      const report = await desktopApi.scanGamingHub();
      set({ gamingHub: report, gamingHubScanning: false });
    } catch (err) {
      set({ gamingHubScanning: false, statusBanner: String(err) });
    }
  },

  pollHardware: async () => {
    if (!get().isDesktop || get().telemetryPaused) return;
    try {
      const sample = await desktopApi.sampleHardware();
      const stamp = new Date(sample.observedAtMs).toLocaleTimeString([], {
        hour12: false,
        minute: '2-digit',
        second: '2-digit',
      });
      set((s) => ({
        hardware: sample,
        volumes: sample.volumes.length > 0 ? sample.volumes : s.volumes,
        telemetryHistory: [
          ...s.telemetryHistory.slice(-35),
          {
            time: stamp,
            cpu: Number(sample.cpuUsagePercent.toFixed(1)),
            memory: Number(sample.memoryPercent.toFixed(1)),
            rxMbps: Number(((sample.network.rxBytesPerSec * 8) / 1_000_000).toFixed(2)),
          },
        ],
      }));
    } catch (err) {
      set({ statusBanner: String(err) });
    }
  },

  loadAppsAndStartup: async () => {
    if (!get().isDesktop) return;
    const [appsRes, startupRes] = await Promise.allSettled([
      desktopApi.listInstalledApps(),
      desktopApi.listStartupEntries(),
    ]);
    set({
      apps: appsRes.status === 'fulfilled' ? appsRes.value : get().apps,
      startup: startupRes.status === 'fulfilled' ? startupRes.value : get().startup,
    });
  },

  loadTuningAndMaintenance: async () => {
    if (!get().isDesktop) return;
    const [tuningRes, maintRes] = await Promise.allSettled([
      desktopApi.listTuningEntries(),
      desktopApi.listMaintenanceTasks(),
    ]);
    set({
      tuning: tuningRes.status === 'fulfilled' ? tuningRes.value : get().tuning,
      maintenance: maintRes.status === 'fulfilled' ? maintRes.value : get().maintenance,
    });
  },

  toggleTuning: async (id, enable) => {
    if (!get().isDesktop) {
      set({ statusBanner: 'System tweaks require the native Windows RustyDisk.exe executable.' });
      return;
    }
    try {
      const updated = await desktopApi.toggleTuningEntry(id, enable);
      set((s) => ({
        tuning: s.tuning.map((item) => (item.id === id ? updated : item)),
      }));
    } catch (err) {
      set({ statusBanner: String(err) });
    }
  },

  runMaintenance: async (id) => {
    if (!get().isDesktop) {
      throw new Error('Maintenance tasks run only inside Windows RustyDisk.exe.');
    }
    const msg = await desktopApi.runMaintenanceTask(id);
    void get().loadHistory();
    return msg;
  },

  launchUninstaller: async (appId) => {
    if (!get().isDesktop) {
      throw new Error('Native uninstallers launch only inside Windows RustyDisk.exe.');
    }
    return desktopApi.launchAppUninstaller(appId);
  },

  loadHistory: async () => {
    if (!get().isDesktop) return;
    try {
      const history = await desktopApi.listHistoryData();
      set({ history });
    } catch {
      // Ignore locked SQLite during background startup
    }
  },

  clearHistory: async (snapshots, operations) => {
    if (!get().isDesktop) return;
    await desktopApi.clearHistoryData(snapshots, operations);
    await get().loadHistory();
  },

  confirmPrune: async (permanent) => {
    const plan = get().pendingPrune;
    if (!plan) return null;
    if (!get().isDesktop) {
      set({
        pendingPrune: null,
        statusBanner: `Dry-run simulated in preview (${plan.paths.length} target(s)). No files touched outside Windows desktop app.`,
      });
      return null;
    }
    set({ executingPrune: true });
    try {
      const outcome = await desktopApi.executeCleanup(
        plan.category,
        plan.paths,
        plan.clearContentsOnly,
        permanent,
      );
      const firstErr = outcome.failed[0];
      const banner =
        outcome.removedPaths.length === 0 && firstErr
          ? `Blocked: ${firstErr[1]} (${outcome.failed.length} failed)`
          : outcome.failed.length > 0
            ? `Processed ${outcome.removedPaths.length} target(s); ${outcome.failed.length} failed (${firstErr?.[1] ?? 'see logs'}).`
            : `Recovered ${outcome.removedPaths.length} target(s) (${outcome.usedTrash ? 'moved to Recycle Bin' : 'permanently removed'}).`;
      set({
        executingPrune: false,
        pendingPrune: null,
        lastOutcome: outcome,
        statusBanner: banner,
      });
      void get().loadHistory();
      return outcome;
    } catch (err) {
      set({ executingPrune: false, statusBanner: String(err) });
      return null;
    }
  },
}));
