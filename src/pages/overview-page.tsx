import { lazy, Suspense, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import {
  Activity,
  ArrowUpRight,
  CopyCheck,
  FileBox,
  FolderSearch,
  HardDrive,
  History as HistoryIcon,
  Play,
  Sparkles,
  Square,
} from 'lucide-react';
import { AllocationCompositionBar } from '@/components/charts/storage-treemap';
import { TelemetryAreaChart } from '@/components/charts/telemetry-sparkline';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { formatBytes, formatDurationMs, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/use-app-store';

gsap.registerPlugin(useGSAP);

const LazyLiquidApertureCanvas = lazy(
  () => import('@/components/three/liquid-aperture-canvas'),
);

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
  } = useAppStore();

  useGSAP(
    () => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.overview-stagger', {
          y: 10,
          opacity: 0,
          duration: 0.24,
          stagger: 0.025,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        });
      });
      return () => mm.revert();
    },
    { scope: containerRef },
  );

  const primaryVol = volumes.find((v) => v.mountPoint === selectedRoot) ?? volumes[0];
  const utilRatio =
    primaryVol && primaryVol.totalBytes > 0 ? primaryVol.usedBytes / primaryVol.totalBytes : 0.72;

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
      label: 'Developer Vault',
      bytes: (devVault?.totalProjectBytes ?? 0) + (devVault?.totalCacheBytes ?? 0),
    },
    {
      label: 'Games & Shaders',
      bytes: (gamingHub?.totalInstallBytes ?? 0) + (gamingHub?.totalShaderBytes ?? 0),
    },
    {
      label: 'AI Models & Agents',
      bytes:
        (aiModels?.totalModelBytes ?? 0) +
        (aiModels?.totalAgentCacheBytes ?? 0) +
        (aiModels?.totalAgentProtectedBytes ?? 0),
    },
    {
      label: 'Cleanable Caches',
      bytes: cleanup?.totalReclaimableBytes ?? 0,
      color: 'rgb(var(--telemetry))',
    },
  ];

  const triageCells = [
    {
      index: '01',
      title: 'Disk Explorer',
      metric: formatBytes(analysis?.totalAllocatedBytes ?? primaryVol?.usedBytes ?? 0),
      subtitle: analysis
        ? `${formatNumber(analysis.totalFiles)} files indexed in ${formatDurationMs(analysis.elapsedMs)}`
        : 'Interactive NTFS allocation & treemap view',
      onClick: () => setPage('explorer'),
    },
    {
      index: '02',
      title: 'Developer Vault',
      metric: formatBytes(
        (devVault?.totalProjectBytes ?? 0) + (devVault?.totalCacheBytes ?? 0),
      ),
      subtitle: devVault
        ? `${devVault.projects.length} project workspaces inspected`
        : 'Build outputs & ecosystem caches',
      onClick: () => setPage('dev-vault'),
    },
    {
      index: '03',
      title: 'AI Models & Agents',
      metric: formatBytes(
        (aiModels?.totalModelBytes ?? 0) +
          (aiModels?.totalAgentCacheBytes ?? 0) +
          (aiModels?.totalAgentProtectedBytes ?? 0),
      ),
      subtitle: aiModels
        ? `${aiModels.models.length} local model repositories`
        : 'Ollama, Hugging Face & coding agents',
      onClick: () => setPage('ai-models'),
    },
    {
      index: '04',
      title: 'Gaming Hub',
      metric: formatBytes(
        (gamingHub?.totalInstallBytes ?? 0) + (gamingHub?.totalShaderBytes ?? 0),
      ),
      subtitle: gamingHub
        ? `${gamingHub.installs.length} libraries & shader caches`
        : 'Steam, Xbox, Epic & GPU caches',
      onClick: () => setPage('gaming-hub'),
    },
  ];

  return (
    <div ref={containerRef} className="space-y-6 pb-8">
      {/* Utility-Style Editorial Cockpit Header + 3D Apple Liquid Glass Vault */}
      <section className="overview-stagger grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        <div className="flex flex-col justify-between gap-6 py-2 lg:col-span-7">
          <div className="space-y-4">
            <div className="font-mono-num text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              {isDesktop
                ? `RustyDisk Engine · ${history.operations.length} Logged Operations`
                : 'RustyDisk Preview · Offline Sample Dataset'}
            </div>

            <h1 className="font-editorial text-4xl font-normal tracking-tight text-foreground sm:text-5xl">
              Storage & Compute Cockpit
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
              Read-only Windows NTFS indexing, developer artifact triage, and Recycle-Bin-first
              storage hygiene engineered in Rust.
            </p>
          </div>

          <div className="space-y-3.5">
            {/* Connected Volumes Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {volumes.map((vol) => {
                const selected = vol.mountPoint === selectedRoot;
                return (
                  <button
                    key={vol.mountPoint}
                    type="button"
                    onClick={() => setSelectedRoot(vol.mountPoint)}
                    className={cn(
                      'font-mono-num inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs transition-colors',
                      selected
                        ? 'border-foreground bg-primary text-primary-foreground font-medium'
                        : 'border-border bg-card/80 text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <HardDrive className="h-3.5 w-3.5" />
                    <span>{vol.mountPoint}</span>
                    <span className="opacity-75">{formatBytes(vol.availableBytes)} free</span>
                  </button>
                );
              })}
            </div>

            {/* Primary Cockpit Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              {analyzing ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="default"
                  onClick={() => void cancelAnalyze()}
                  className="rounded-full px-5"
                >
                  <Square className="h-3.5 w-3.5" />
                  <span>Stop Scan</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="default"
                  size="default"
                  onClick={() => {
                    setPage('explorer');
                    void runAnalyze(selectedRoot);
                  }}
                  className="rounded-full px-5 font-medium"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Analyze {selectedRoot}</span>
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setPage('explorer')}
                className="rounded-full px-4"
              >
                <FolderSearch className="h-3.5 w-3.5" />
                <span>Open Explorer</span>
              </Button>
            </div>

            {/* Volume Allocation Bar */}
            {primaryVol ? (
              <div className="rounded-2xl border border-border bg-card/85 p-4 shadow-xs">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">
                    {primaryVol.label || 'System Volume'} ({primaryVol.mountPoint}) ·{' '}
                    {primaryVol.fileSystem}
                  </span>
                  <span className="font-mono-num text-muted-foreground">
                    {formatBytes(primaryVol.usedBytes)} used / {formatBytes(primaryVol.totalBytes)}
                  </span>
                </div>
                <Progress value={Math.min(100, Math.max(0, utilRatio * 100))} className="h-2" />
                {analyzing && scanProgress ? (
                  <div className="font-mono-num mt-2 truncate text-[11px] text-muted-foreground">
                    Indexing · {formatNumber(scanProgress.files)} files ·{' '}
                    {scanProgress.currentPath}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {/* Right Optical Aperture Stage (Single Scoped 3D Apple Liquid Glass Canvas) */}
        <button
          type="button"
          onClick={() => setPage('explorer')}
          className="reading-cover group flex min-h-[268px] flex-col justify-between p-6 text-left transition-transform duration-300 lg:col-span-5"
        >
          <div className="flex w-full items-center justify-between">
            <span className="font-mono-num text-[11px] tracking-[0.12em] text-zinc-400 uppercase">
              Optical Platter · {primaryVol?.mountPoint ?? selectedRoot}
            </span>
            <ArrowUpRight className="h-4 w-4 text-zinc-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
          </div>

          <div className="my-2 flex w-full items-center justify-center">
            <Suspense
              fallback={
                <img
                  src="/rustydisk-logo.svg"
                  alt=""
                  className="h-[176px] w-[176px] object-contain"
                />
              }
            >
              <LazyLiquidApertureCanvas
                size={188}
                scanning={analyzing}
                utilizationRatio={utilRatio}
              />
            </Suspense>
          </div>

          <div className="flex w-full items-end justify-between gap-4">
            <div>
              <div className="font-mono-num text-2xl font-semibold tracking-tight text-white">
                {(utilRatio * 100).toFixed(1)}% Allocated
              </div>
              <div className="text-xs text-zinc-400">
                {primaryVol
                  ? `${formatBytes(primaryVol.availableBytes)} free · Ready to inspect`
                  : 'Click to inspect volume geometry'}
              </div>
            </div>
            <span className="font-mono-num rounded-full border border-white/20 px-3 py-1 text-[11px] text-white/90">
              {analyzing ? 'Scanning' : 'Inspect'}
            </span>
          </div>
        </button>
      </section>

      {/* Utility Hairline-Divided 01-04 Storage Triage Strip */}
      <section className="overview-stagger os-window grid grid-cols-1 gap-px bg-border sm:grid-cols-2 xl:grid-cols-4">
        {triageCells.map((cell) => (
          <button
            key={cell.index}
            type="button"
            onClick={cell.onClick}
            className="group flex flex-col justify-between gap-4 bg-card p-5 text-left transition-colors hover:bg-secondary/60"
          >
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-mono-num">{cell.index} · {cell.title}</span>
              <ArrowUpRight className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
            </div>
            <div>
              <div className="font-mono-num text-2xl font-semibold tracking-tight text-foreground">
                {cell.metric}
              </div>
              <p className="mt-1 truncate text-xs text-muted-foreground">{cell.subtitle}</p>
            </div>
          </button>
        ))}
      </section>

      {/* Lower Composition & Telemetry Bento Grid */}
      <section className="overview-stagger grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="glass-panel border-border py-5 lg:col-span-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Storage Triage Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <AllocationCompositionBar segments={compositionSegments} />

            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2">
              {[
                {
                  label: 'Deep Cleanup & Privacy',
                  desc: cleanup
                    ? `${formatBytes(cleanup.totalReclaimableBytes)} recoverable caches`
                    : 'Inspect OS & browser caches',
                  icon: Sparkles,
                  target: 'cleanup' as const,
                },
                {
                  label: 'Large Files',
                  desc: 'Surface heaviest binaries on disk',
                  icon: FileBox,
                  target: 'large-files' as const,
                },
                {
                  label: 'Duplicate Files',
                  desc: 'Hard-link aware BLAKE3 hashing',
                  icon: CopyCheck,
                  target: 'duplicates' as const,
                },
                {
                  label: 'History & Audit',
                  desc: `${history.snapshots.length} snapshots · ${history.operations.length} logs`,
                  icon: HistoryIcon,
                  target: 'history' as const,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.target}
                    type="button"
                    onClick={() => setPage(item.target)}
                    className="flex items-start gap-3 bg-card p-3.5 text-left transition-colors hover:bg-secondary/60"
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-foreground">{item.label}</div>
                      <div className="truncate text-[11px] text-muted-foreground">{item.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="glass-panel border-border py-5 lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Activity className="h-4 w-4 text-muted-foreground" />
              <span>Live System Telemetry</span>
            </CardTitle>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => setPage('monitor')}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              <span>Full Monitor</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <TelemetryAreaChart data={sparkData} height={116} />

            <div className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-border bg-border text-xs">
              <div className="bg-card p-3">
                <div className="text-[11px] text-muted-foreground">CPU Load</div>
                <div className="font-mono-num mt-0.5 font-semibold text-foreground">
                  {hardware ? `${hardware.cpuUsagePercent.toFixed(1)}%` : 'Sampling...'}
                </div>
              </div>
              <div className="bg-card p-3">
                <div className="text-[11px] text-muted-foreground">Physical RAM</div>
                <div className="font-mono-num mt-0.5 font-semibold text-foreground">
                  {hardware ? `${hardware.memoryPercent.toFixed(1)}%` : 'Sampling...'}
                </div>
              </div>
              <div className="bg-card p-3">
                <div className="text-[11px] text-muted-foreground">GPU VRAM</div>
                <div className="font-mono-num mt-0.5 truncate font-semibold text-foreground">
                  {vramText}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
