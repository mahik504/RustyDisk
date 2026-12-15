import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  Activity,
  ArrowUpRight,
  BrainCircuit,
  Code2,
  FolderSearch,
  Gamepad2,
  HardDrive,
  Play,
  Sparkles,
  Square,
} from 'lucide-react';
import { LiquidApertureCanvas } from '../components/three/liquid-aperture-canvas';
import { AllocationCompositionBar } from '../components/charts/storage-treemap';
import { TelemetryAreaChart } from '../components/charts/telemetry-sparkline';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { GlassCard, CardHeader, CardTitle } from '../components/ui/card';
import { formatBytes, formatDurationMs, formatNumber } from '../lib/format';
import { useAppStore } from '../store/use-app-store';

gsap.registerPlugin(useGSAP);

export function OverviewPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const {
    isDesktop,
    volumes,
    selectedRoot,
    analysis,
    analyzing,
    scanProgress,
    cleanup,
    devVault,
    aiModels,
    gamingHub,
    hardware,
    telemetryHistory,
    history,
    setPage,
    setSelectedRoot,
    runAnalyze,
    cancelAnalyze,
    runCleanupScan,
    runDevVaultScan,
    runAiModelsScan,
    runGamingHubScan,
  } = useAppStore();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.overview-stagger', {
          y: 8,
          opacity: 0,
          duration: 0.2,
          stagger: 0.02,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        });
      });
      return () => mm.revert();
    },
    { scope: containerRef },
  );

  const primaryVol = volumes.find((v) => v.mountPoint === selectedRoot) ?? volumes[0];
  const utilRatio = primaryVol && primaryVol.totalBytes > 0 ? primaryVol.usedBytes / primaryVol.totalBytes : 0.68;

  const gpu = hardware?.primaryGpu;
  const vramText =
    gpu && gpu.dedicatedUsedBytes !== null && gpu.dedicatedTotalBytes !== null
      ? `${(gpu.dedicatedUsedBytes / 1024 ** 3).toFixed(1)} / ${(gpu.dedicatedTotalBytes / 1024 ** 3).toFixed(1)} GB`
      : gpu?.statusNote || 'Not supported';

  const sparkData = telemetryHistory.map((p) => ({
    label: p.time,
    primary: p.cpu,
    secondary: p.memory,
  }));

  const compositionSegments = [
    {
      label: 'Developer Workspaces',
      bytes: (devVault?.totalProjectBytes ?? 0) + (devVault?.totalCacheBytes ?? 0),
      color: '#ff6b35',
    },
    {
      label: 'Games & Shaders',
      bytes: (gamingHub?.totalInstallBytes ?? 0) + (gamingHub?.totalShaderBytes ?? 0),
      color: '#38bdf8',
    },
    {
      label: 'AI Models & Agents',
      bytes:
        (aiModels?.totalModelBytes ?? 0) +
        (aiModels?.totalAgentCacheBytes ?? 0) +
        (aiModels?.totalAgentProtectedBytes ?? 0),
      color: '#22c55e',
    },
    {
      label: 'Reclaimable Caches',
      bytes: cleanup?.totalReclaimableBytes ?? 0,
      color: '#f59e0b',
    },
  ];

  return (
    <div ref={containerRef} className="space-y-4 pb-6">
      {!isDesktop ? (
        <div className="overview-stagger flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent-telemetry)]/35 bg-[var(--accent-telemetry)]/10 px-3.5 py-2 text-xs text-[var(--text-primary)]">
          <span>
            Showing deterministic preview sample metrics. Launch native <strong className="font-mono-num">RustyDisk.exe</strong> for real Win32 NTFS & DXGI telemetry.
          </span>
          <Badge tone="telemetry">Preview Mode</Badge>
        </div>
      ) : null}

      {/* Top Asymmetric Cockpit */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <GlassCard className="overview-stagger xl:col-span-7 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <LiquidApertureCanvas
              scanning={analyzing}
              utilizationRatio={utilRatio}
              size={112}
            />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="accent">Read-Only Engine Ready</Badge>
                {analysis ? (
                  <Badge tone="telemetry" className="font-mono-num max-w-full truncate">
                    {analysis.engine.split(' (')[0]} · {formatDurationMs(analysis.elapsedMs)}
                  </Badge>
                ) : null}
              </div>

              <h1 className="font-display text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
                Storage & Compute Cockpit
              </h1>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Batched <code className="font-mono-num text-[var(--text-primary)]">NtQueryDirectoryFile</code> traversal,
                hardlink-aware BLAKE3 deduplication, and Trash-first workspace recovery for developers and creators.
              </p>
            </div>
          </div>

          {analyzing && scanProgress ? (
            <div className="rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--bg-canvas)]/75 px-3 py-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono-num text-[var(--text-primary)]">
                  {formatNumber(scanProgress.files)} files · {formatBytes(scanProgress.bytes)}
                </span>
                <Button size="sm" variant="danger" onClick={() => void cancelAnalyze()}>
                  <Square className="h-3 w-3" />
                  <span>Cancel</span>
                </Button>
              </div>
              <div className="mt-1 truncate font-mono-num text-[11px] text-[var(--text-secondary)]">
                {scanProgress.currentPath}
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3">
            <Button
              variant="primary"
              disabled={analyzing}
              onClick={() => {
                setPage('explorer');
                void runAnalyze(selectedRoot);
              }}
            >
              <Play className="h-3.5 w-3.5" />
              <span>Analyze {selectedRoot}</span>
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                void runCleanupScan();
                void runDevVaultScan();
                void runAiModelsScan();
                void runGamingHubScan();
              }}
            >
              <FolderSearch className="h-3.5 w-3.5" />
              <span>Refresh All Hubs</span>
            </Button>
            <Button variant="ghost" onClick={() => setPage('explorer')}>
              <span>Open Explorer</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </GlassCard>

        {/* Live Telemetry Waveform & Hardware Readout */}
        <GlassCard className="overview-stagger xl:col-span-5 flex flex-col justify-between gap-3">
          <CardHeader className="mb-0">
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--accent-telemetry)]" />
              <span>Live Hardware Pulse</span>
            </CardTitle>
            <Badge tone="safe" className="font-mono-num">
              {hardware ? `${hardware.cpuCores} Threads` : 'Waiting'}
            </Badge>
          </CardHeader>

          <TelemetryAreaChart
            data={sparkData}
            primaryLabel="CPU Load"
            secondaryLabel="Memory"
            height={118}
          />

          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/65 p-2">
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                CPU
              </div>
              <div className="font-mono-num text-sm font-semibold text-[var(--text-primary)] whitespace-nowrap">
                {hardware ? `${hardware.cpuUsagePercent.toFixed(1)}%` : '--'}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/65 p-2">
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                RAM Used
              </div>
              <div className="font-mono-num text-sm font-semibold text-[var(--text-primary)] whitespace-nowrap">
                {hardware ? `${formatBytes(hardware.memoryUsedBytes)}` : '--'}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/65 p-2">
              <div className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                VRAM
              </div>
              <div
                className="font-mono-num text-xs font-semibold text-[var(--accent-telemetry)] whitespace-nowrap truncate"
                title={vramText}
              >
                {vramText}
              </div>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Connected Storage Volumes & Segmented Footprint */}
      <GlassCard className="overview-stagger space-y-4">
        <CardHeader className="mb-0">
          <CardTitle className="flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-[var(--accent-primary)]" />
            <span>Connected Drives & Tracked Workloads</span>
          </CardTitle>
          <span className="font-mono-num text-xs text-[var(--text-secondary)]">
            {volumes.length} volume(s) detected
          </span>
        </CardHeader>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {volumes.map((vol) => {
            const pct = vol.totalBytes > 0 ? (vol.usedBytes / vol.totalBytes) * 100 : 0;
            const active = vol.mountPoint === selectedRoot;
            return (
              <div
                key={vol.mountPoint}
                onClick={() => setSelectedRoot(vol.mountPoint)}
                className={`rounded-xl border p-3 transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--accent-primary)]/60 bg-[var(--bg-elevated)]/60'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 hover:border-[var(--accent-telemetry)]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-num font-bold text-[var(--text-primary)]">
                      {vol.mountPoint}
                    </span>
                    <span className="truncate font-medium text-[var(--text-secondary)]">
                      {vol.label || 'Local Volume'} · {vol.fileSystem}
                    </span>
                  </div>
                  <span className="font-mono-num text-[var(--text-primary)] whitespace-nowrap">
                    {formatBytes(vol.availableBytes)} free
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, pct).toFixed(1)}%`,
                      background: pct > 85 ? 'var(--semantic-danger)' : 'var(--accent-primary)',
                    }}
                  />
                </div>
                <div className="mt-1.5 flex justify-between font-mono-num text-[11px] text-[var(--text-secondary)]">
                  <span>{formatBytes(vol.usedBytes)} used</span>
                  <span>{pct.toFixed(1)}% of {formatBytes(vol.totalBytes)}</span>
                </div>
              </div>
            );
          })}
        </div>

        <AllocationCompositionBar segments={compositionSegments} />
      </GlassCard>

      {/* Specialized Intelligence Hubs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <GlassCard
          onClick={() => setPage('cleanup')}
          className="overview-stagger cursor-pointer transition-colors hover:border-[var(--accent-primary)]/60"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Safe Cache Pool</span>
            <Sparkles className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
          <div className="mt-2 font-mono-num text-xl font-bold text-[var(--text-primary)]">
            {cleanup ? formatBytes(cleanup.totalReclaimableBytes) : 'Tap to scan'}
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
            {cleanup ? `${cleanup.candidates.length} verified categories` : 'Temp, shader & browser caches'}
          </div>
        </GlassCard>

        <GlassCard
          onClick={() => setPage('dev-vault')}
          className="overview-stagger cursor-pointer transition-colors hover:border-[var(--accent-primary)]/60"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Developer Vault</span>
            <Code2 className="h-4 w-4 text-[var(--accent-telemetry)]" />
          </div>
          <div className="mt-2 font-mono-num text-xl font-bold text-[var(--text-primary)]">
            {devVault
              ? formatBytes(devVault.totalProjectBytes + devVault.totalCacheBytes)
              : '--'}
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
            {devVault
              ? `${devVault.projects.length} builds · ${formatBytes(devVault.safeReclaimableBytes)} safe`
              : 'Cargo, Node, Python & Docker'}
          </div>
        </GlassCard>

        <GlassCard
          onClick={() => setPage('ai-models')}
          className="overview-stagger cursor-pointer transition-colors hover:border-[var(--accent-primary)]/60"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">AI Storage</span>
            <BrainCircuit className="h-4 w-4 text-[var(--semantic-safe)]" />
          </div>
          <div className="mt-2 font-mono-num text-xl font-bold text-[var(--text-primary)]">
            {aiModels ? formatBytes(aiModels.totalModelBytes) : '--'}
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
            {aiModels
              ? `${aiModels.models.length} models · ${aiModels.agents.length} guarded agents`
              : 'Ollama, Hugging Face & Agents'}
          </div>
        </GlassCard>

        <GlassCard
          onClick={() => setPage('gaming-hub')}
          className="overview-stagger cursor-pointer transition-colors hover:border-[var(--accent-primary)]/60"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Gaming & Audit</span>
            <Gamepad2 className="h-4 w-4 text-[var(--semantic-warning)]" />
          </div>
          <div className="mt-2 font-mono-num text-xl font-bold text-[var(--text-primary)]">
            {gamingHub ? formatBytes(gamingHub.totalInstallBytes) : '--'}
          </div>
          <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
            {history.operations.length} audit entries · {history.snapshots.length} snapshots
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
