export type RustyThemeId =
  | 'ferrous-obsidian'
  | 'porcelain-glass'
  | 'liquid-cobalt'
  | 'titanium-graphite';

export type WorkspacePageId =
  | 'overview'
  | 'explorer'
  | 'cleanup'
  | 'large-files'
  | 'duplicates'
  | 'dev-vault'
  | 'ai-models'
  | 'gaming-hub'
  | 'monitor'
  | 'apps-startup'
  | 'tuning'
  | 'history'
  | 'settings';

export interface PlatformVolume {
  mountPoint: string;
  label: string;
  fileSystem: string;
  totalBytes: number;
  availableBytes: number;
  usedBytes: number;
  isSystem: boolean;
  isRemovable: boolean;
}

export interface NtfsCapabilityStatus {
  volumeRoot: string;
  elevatedMftAvailable: boolean;
  usnJournalId: number | null;
  nextUsn: number | null;
  reason: string;
}

export interface ScannedEntry {
  path: string;
  parentPath: string;
  name: string;
  extension: string;
  logicalBytes: number;
  allocatedBytes: number;
  modifiedMs: number;
  fileId: number;
  isDir: boolean;
}

export interface ExtensionStat {
  extension: string;
  allocatedBytes: number;
  logicalBytes: number;
  fileCount: number;
}

export interface AnalysisNode {
  path: string;
  name: string;
  allocatedBytes: number;
  logicalBytes: number;
  fileCount: number;
  dirCount: number;
  modifiedMs: number;
  isDir: boolean;
  childrenCount: number;
}

export interface DirectoryTreeSnapshot {
  root: string;
  engine: string;
  ntfsCapability: NtfsCapabilityStatus;
  elapsedMs: number;
  scannedAtMs: number;
  totalFiles: number;
  totalDirs: number;
  totalAllocatedBytes: number;
  totalLogicalBytes: number;
  skippedReparse: number;
  skippedDenied: number;
  rootChildren: AnalysisNode[];
  allDirs: Record<string, AnalysisNode[]>;
  dirTotals: Record<string, AnalysisNode>;
  topFiles: ScannedEntry[];
  extensions: ExtensionStat[];
}

export interface StorageSnapshotRecord {
  id: number;
  root: string;
  scannedAtMs: number;
  allocatedBytes: number;
  logicalBytes: number;
  totalFiles: number;
  deltaBytes: number;
  engine: string;
}

export interface OperationAuditRecord {
  id: number;
  executedAtMs: number;
  category: string;
  action: string;
  targetCount: number;
  freedBytes: number;
  usedTrash: boolean;
  failedCount: number;
  summary: string;
}

export interface HistoryOverview {
  snapshots: StorageSnapshotRecord[];
  operations: OperationAuditRecord[];
}

export interface ScanProgressPayload {
  files: number;
  bytes: number;
  currentPath: string;
}

export type KeeperRule = 'oldest' | 'newest' | 'shortestPath';

export interface DuplicateFileMember {
  path: string;
  name: string;
  modifiedMs: number;
  fileId: number;
  isHardlinkAlias: boolean;
  recommendedKeep: boolean;
}

export interface DuplicateGroup {
  hash: string;
  sizeBytes: number;
  reclaimableBytes: number;
  uniqueInodeCount: number;
  files: DuplicateFileMember[];
}

export interface DuplicateReport {
  root: string;
  elapsedMs: number;
  totalFilesScanned: number;
  totalReclaimableBytes: number;
  totalDuplicateGroups: number;
  groups: DuplicateGroup[];
}

export interface CleanupRuleCandidate {
  id: string;
  category: string;
  title: string;
  description: string;
  path: string;
  bytes: number;
  fileCount: number;
  risk: string;
  recommended: boolean;
  privacyRelated: boolean;
}

export interface CleanupScanReport {
  elapsedMs: number;
  totalReclaimableBytes: number;
  candidates: CleanupRuleCandidate[];
}

export interface DeletionOutcome {
  removedPaths: string[];
  failed: [string, string][];
  freedBytes: number;
  usedTrash: boolean;
}

export type SafetyConfidence = 'safeToRegenerate' | 'reviewRequired' | 'highRisk';

export interface DevProjectItem {
  id: string;
  name: string;
  rootPath: string;
  ecosystem: string;
  artifactPaths: string[];
  bytes: number;
  fileCount: number;
  modifiedMs: number;
  hasGit: boolean;
  hasEnv: boolean;
  confidence: SafetyConfidence;
  guidance: string;
}

export interface EcosystemCacheItem {
  id: string;
  name: string;
  ecosystem: string;
  path: string;
  bytes: number;
  fileCount: number;
  deletable: boolean;
  confidence: SafetyConfidence;
  note: string;
}

export interface DevVaultReport {
  observedAtMs: number;
  elapsedMs: number;
  scannedRoots: string[];
  totalProjectBytes: number;
  totalCacheBytes: number;
  safeReclaimableBytes: number;
  ecosystemBreakdown: [string, number][];
  projects: DevProjectItem[];
  caches: EcosystemCacheItem[];
  protectedPatterns: string[];
}

export interface AiModelItem {
  id: string;
  providerId: string;
  providerName: string;
  displayName: string;
  family: string;
  path: string;
  bytes: number;
  fileCount: number;
  sharedBlobRefs: number;
  sharedBlobWarning: boolean;
  removableCache: boolean;
  note: string;
}

export interface AiAgentItem {
  id: string;
  name: string;
  path: string;
  cacheBytes: number;
  protectedBytes: number;
  totalBytes: number;
  note: string;
}

export interface AiModelsReport {
  observedAtMs: number;
  elapsedMs: number;
  totalModelBytes: number;
  totalAgentCacheBytes: number;
  totalAgentProtectedBytes: number;
  providerBreakdown: [string, number][];
  models: AiModelItem[];
  agents: AiAgentItem[];
}

export interface GameLibraryItem {
  id: string;
  platform: string;
  title: string;
  path: string;
  bytes: number;
  status: string;
  note: string;
}

export interface ShaderCacheItem {
  id: string;
  vendor: string;
  name: string;
  path: string;
  bytes: number;
  fileCount: number;
  note: string;
}

export interface GamingHubReport {
  observedAtMs: number;
  elapsedMs: number;
  platformSupported: boolean;
  totalInstallBytes: number;
  totalShaderBytes: number;
  platformBreakdown: [string, number][];
  installs: GameLibraryItem[];
  shaderCaches: ShaderCacheItem[];
  safetyNotes: string[];
}

export interface ProcessConsumer {
  pid: number;
  name: string;
  cpuPercent: number;
  memoryBytes: number;
}

export interface GpuTelemetry {
  available: boolean;
  adapterName: string;
  vendor: string;
  dedicatedUsedBytes: number | null;
  dedicatedTotalBytes: number | null;
  sharedUsedBytes: number | null;
  sharedTotalBytes: number | null;
  statusNote: string;
}

export interface NetworkTelemetry {
  interfaceName: string;
  rxBytesPerSec: number;
  txBytesPerSec: number;
}

export interface PowerTelemetry {
  onAcPower: boolean | null;
  batteryPercent: number | null;
  statusLabel: string;
}

export interface HardwareTelemetry {
  observedAtMs: number;
  cpuBrand: string;
  cpuCores: number;
  cpuUsagePercent: number;
  cpuFrequencyMhz: number;
  memoryUsedBytes: number;
  memoryTotalBytes: number;
  memoryPercent: number;
  swapUsedBytes: number;
  swapTotalBytes: number;
  gpus: GpuTelemetry[];
  primaryGpu: GpuTelemetry | null;
  network: NetworkTelemetry;
  power: PowerTelemetry;
  topCpuProcesses: ProcessConsumer[];
  topMemoryProcesses: ProcessConsumer[];
  volumes: PlatformVolume[];
}

export interface InstalledAppEntry {
  id: string;
  name: string;
  publisher: string;
  version: string;
  installLocation: string;
  uninstallString: string;
  estimatedBytes: number;
  source: string;
}

export interface StartupEntry {
  id: string;
  name: string;
  command: string;
  scope: string;
  enabled: boolean;
}

export interface SystemTuningEntry {
  id: string;
  title: string;
  category: string;
  description: string;
  impact: string;
  risk: string;
  applied: boolean;
  supported: boolean;
}

export interface MaintenanceActionEntry {
  id: string;
  title: string;
  category: string;
  description: string;
  commandPreview: string;
  requiresElevation: boolean;
}
