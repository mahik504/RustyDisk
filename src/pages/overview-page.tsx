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
import { TelemetryAreaChart } from '@/components/charts/telemetry-sparkline';
import { UsageMeter, type UsageSegment } from '@/components/charts/usage-meter';
import { DitherField } from '@/components/fx/dither-field';
import { GlyphMatrix } from '@/components/fx/glyph-matrix';
import { NoiseTexture } from '@/components/fx/noise-texture';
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
    resolvedMode,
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
          y: 8,
          opacity: 0,
          duration: 0.22,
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
  const volUsedBytes = primaryVol?.usedBytes ?? analysis?.totalAllocatedBytes ?? 0;
  const volTotalBytes = primaryVol?.totalBytes ?? Math.max(volUsedBytes, 1);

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

  const devBytes = (devVault?.totalProjectBytes ?? 0) + (devVault?.totalCacheBytes ?? 0);
  const gameBytes = (gamingHub?.totalInstallBytes ?? 0) + (gamingHub?.totalShaderBytes ?? 0);
  const aiBytes =
    (aiModels?.totalModelBytes ?? 0) +
    (aiModels?.totalAgentCacheBytes ?? 0) +
    (aiModels?.totalAgentProtectedBytes ?? 0);
  const cleanupBytes = cleanup?.totalReclaimableBytes ?? 0;
  const knownMapped = devBytes + gameBytes + aiBytes + cleanupBytes;
  const osOtherBytes = Math.max(0, volUsedBytes - knownMapped);

  const usageSegments: UsageSegment[] = [
    {
      id: 'dev',
      label: 'Dev Artifacts',
      bytes: devBytes,
      color: 'rgb(var(--primary))',
      hatched: true,
    },
    {
      id: 'games',
      label: 'Games & Shaders',
      bytes: gameBytes,
      color: 'rgb(var(--telemetry))',
    },
    {
      id: 'ai',
      label: 'AI Models & Agents',
      bytes: aiBytes,
      color: 'rgb(var(--warning))',
    },
    {
      id: 'cache',
      label: 'Recoverable Cache',
      bytes: cleanupBytes,
      color: 'rgb(var(--safe))',
      hatched: true,
    },
    {
      id: 'other',
      label: 'OS, Apps & Other',
      bytes: osOtherBytes,
      color: 'rgb(var(--muted) / 0.42)',
    },
  ];

  const triageCells = [
    {
      index: '01',
      title: 'Disk Explorer',
      metric: formatBytes(analysis?.totalAllocatedBytes ?? primaryVol?.usedBytes ?? 0),
      subtitle: analysis
        ? `${formatNumber(analysis.totalFiles)} files indexed in ${formatDurationMs(analysis.elapsedMs)}`
        : 'Interactive NTFS allocation & hatched treemap',
      onClick: () => setPage('explorer'),
    },
    {
      index: '02',
      title: 'Developer Vault',
      metric: formatBytes(devBytes),
      subtitle: devVault
        ? `${devVault.projects.length} workspaces mapped`
        : 'Build outputs & ecosystem caches',
      onClick: () => setPage('dev-vault'),
    },
    {
      index: '03',
      title: 'AI Models & Agents',
      metric: formatBytes(aiBytes),
      subtitle: aiModels
        ? `${aiModels.models.length} local model repositories`
        : 'Ollama, Hugging Face & coding agents',
      onClick: () => setPage('ai-models'),
    },
    {
      index: '04',
      title: 'Gaming Hub',
      metric: formatBytes(gameBytes),
      subtitle: gamingHub
        ? `${gamingHub.installs.length} libraries & shader caches`
        : 'Steam, Xbox, Epic & GPU caches',
      onClick: () => setPage('gaming-hub'),
    },
  ];

  const ditherColors =
    resolvedMode === 'dark'
      ? (['#141820', '#232A35', '#E06D3B'] as const)
      : (['#E3E9F1', '#CBD5E1', '#1D5FD6'] as const);
  const glyphColor = resolvedMode === 'dark' ? '#E06D3B' : '#1D5FD6';

  return (
    <div ref={containerRef} className="space-y-5 pb-8">
      {/* Silicon Metrology Rig Hero */}
      <section className="overview-stagger rig-hero relative grid grid-cols-1 gap-5 p-5 lg:grid-cols-12 lg:items-stretch lg:p-6">
        <DitherField
          pattern="contour"
          colors={ditherColors}
          matrix={4}
          dotSize={2}
          intensity={0.42}
          speed={0.28}
          interactive
          className="pointer-events-none opacity-40"
        />
        <NoiseTexture noiseOpacity={0.14} className="opacity-25" />
        {analyzing ? (
          <GlyphMatrix
            active={analyzing}
            color={glyphColor}
            cellSize={14}
            fadeBottom={0.5}
            className="pointer-events-none opacity-35"
          />
        ) : null}

        {/* CAD Corner Crosshairs */}
        <span
          aria-hidden="true"
          className="font-mono-num pointer-events-none absolute top-1.5 left-2 z-10 text-[10px] text-border"
        >
          +
        </span>
        <span
          aria-hidden="true"
          className="font-mono-num pointer-events-none absolute top-1.5 right-2 z-10 text-[10px] text-border"
        >
          +
        </span>
        <span
          aria-hidden="true"
          className="font-mono-num pointer-events-none absolute bottom-1.5 left-2 z-10 text-[10px] text-border"
        >
          +
        </span>
        <span
          aria-hidden="true"
          className="font-mono-num pointer-events-none absolute right-2 bottom-1.5 z-10 text-[10px] text-border"
        >
          +
        </span>

        {/* Left 7 Cols: Title, Volume Picker, Actions, Live Telemetry Strip */}
        <div className="relative z-10 flex flex-col justify-between gap-5 lg:col-span-7">
          <div className="space-y-3">
            <div className="font-mono-num flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-primary">
              <span>RIG-01 TELEMETRY</span>
              <span className="text-muted-foreground/60">//</span>
              <span className="text-muted-foreground">
                {isDesktop
                  ? `${history.operations.length} Logged Operations`
                  : 'Offline Sample Dataset'}
              </span>
            </div>

            <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Storage & Compute Cockpit
            </h1>

            <p className="max-w-xl text-[13.5px] leading-relaxed text-muted-foreground">
              Read-only Windows NTFS indexing, developer artifact triage, and Recycle-Bin-first
              storage instrumentation engineered in Rust.
            </p>
          </div>

          <div className="space-y-3.5">
            {/* Volume Target Chips */}
            <div className="flex flex-wrap items-center gap-2">
              {volumes.map((vol) => {
                const selected = vol.mountPoint === selectedRoot;
                return (
                  <button
                    key={vol.mountPoint}
                    type="button"
                    onClick={() => setSelectedRoot(vol.mountPoint)}
                    className={cn(
                      'font-mono-num inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs transition-colors',
                      selected
                        ? 'border-primary bg-primary/15 font-medium text-foreground'
                        : 'border-border bg-background-subtle text-muted-foreground hover:border-foreground/30 hover:text-foreground',
                    )}
                  >
                    <HardDrive
                      className={cn('h-3.5 w-3.5', selected ? 'text-primary' : 'text-muted-foreground')}
                    />
                    <span>{vol.mountPoint}</span>
                    <span className="opacity-75">{formatBytes(vol.availableBytes)} free</span>
                  </button>
                );
              })}
            </div>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              {analyzing ? (
                <Button
                  type="button"
                  variant="destructive"
                  size="default"
                  onClick={() => void cancelAnalyze()}
                  className="rounded-md px-5"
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
                  className="rounded-md px-5 font-medium"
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
                className="rounded-md px-4"
              >
                <FolderSearch className="h-3.5 w-3.5" />
                <span>Open Explorer</span>
              </Button>
            </div>

            {analyzing && scanProgress ? (
              <div className="rig-well space-y-2 p-3">
                <div className="font-mono-num flex items-center justify-between gap-2 text-[11px] text-foreground">
                  <span>
                    INDEXING · {formatNumber(scanProgress.files)} files ·{' '}
                    {formatBytes(scanProgress.bytes)}
                  </span>
                  <span className="text-primary">ACTIVE</span>
                </div>
                <Progress value={68} className="h-1.5" />
                <div className="font-mono-num truncate text-[10px] text-muted-foreground">
                  {scanProgress.currentPath}
                </div>
              </div>
            ) : (
              <div className="rig-well grid grid-cols-3 gap-px overflow-hidden bg-border">
                <div className="flex flex-col justify-between bg-background-subtle px-3 py-2">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Recoverable Builds
                  </div>
                  <div className="font-mono-num text-sm font-semibold text-primary">
                    {formatBytes(devVault?.safeReclaimableBytes ?? 0)}
                  </div>
                </div>
                <div className="flex flex-col justify-between bg-background-subtle px-3 py-2">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Safe Caches
                  </div>
                  <div className="font-mono-num text-sm font-semibold text-foreground">
                    {formatBytes(cleanupBytes)}
                  </div>
                </div>
                <div className="flex flex-col justify-between bg-background-subtle px-3 py-2">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                    Guarded AI Core
                  </div>
                  <div className="font-mono-num text-sm font-semibold text-foreground">
                    {formatBytes(aiModels?.totalAgentProtectedBytes ?? 0)}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right 5 Cols: Scoped 3D Sector Platter Rig */}
        <button
          type="button"
          onClick={() => setPage('explorer')}
          className="rig-well group relative z-10 flex min-h-[256px] flex-col justify-between p-4 text-left transition-colors hover:border-primary/45 lg:col-span-5"
        >
          <div className="flex w-full items-center justify-between">
            <span className="font-mono-num text-[11px] tracking-[0.12em] text-muted-foreground uppercase">
              Sector Platter // {primaryVol?.mountPoint ?? selectedRoot}
            </span>
            <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
          </div>

          <div className="my-1 flex w-full items-center justify-center">
            <Suspense
              fallback={
                <img
                  src="/rustydisk-logo.svg"
                  alt=""
                  className="h-[172px] w-[172px] object-contain"
                />
              }
            >
              <LazyLiquidApertureCanvas
                size={180}
                scanning={analyzing}
                utilizationRatio={utilRatio}
              />
            </Suspense>
          </div>

          <div className="flex w-full items-end justify-between gap-4 border-t border-border pt-2.5">
            <div>
              <div className="font-mono-num text-xl font-semibold tracking-tight text-foreground">
                {(utilRatio * 100).toFixed(1)}% Allocated
              </div>
              <div className="font-mono-num text-[11px] text-muted-foreground">
                {primaryVol
                  ? `${formatBytes(primaryVol.availableBytes)} free · ${primaryVol.fileSystem}`
                  : 'Inspect volume geometry'}
              </div>
            </div>
            <span className="font-mono-num rounded border border-primary/35 bg-primary/10 px-2.5 py-1 text-[10px] font-medium text-primary">
              {analyzing ? 'INDEXING' : 'INSPECT'}
            </span>
          </div>
        </button>
      </section>

      {/* Interactive Volume Allocation + 48-Cell ASCII Density Track */}
      <section className="overview-stagger">
        <UsageMeter
          title={`Volume Allocation Telemetry — ${primaryVol?.mountPoint ?? selectedRoot} (${primaryVol?.fileSystem ?? 'NTFS'})`}
          usedBytes={volUsedBytes}
          totalBytes={volTotalBytes}
          segments={usageSegments}
        />
      </section>

      {/* 01-04 Metrology Triage Strip */}
      <section className="overview-stagger rig-panel overflow-hidden">
        <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2 xl:grid-cols-4">
          {triageCells.map((cell) => (
            <button
              key={cell.index}
              type="button"
              onClick={cell.onClick}
              className="group flex flex-col justify-between gap-3 border-t-2 border-t-transparent bg-card p-4 text-left transition-colors hover:border-t-primary hover:bg-secondary/45"
            >
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-mono-num">
                  {cell.index} · {cell.title}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary group-hover:opacity-100" />
              </div>
              <div>
                <div className="font-mono-num text-2xl font-semibold tracking-tight text-foreground">
                  {cell.metric}
                </div>
                <p className="mt-1 truncate text-xs text-muted-foreground">{cell.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Asymmetric Lower Split: 5-col Quick Workspaces / 7-col Live Stepped Oscilloscope */}
      <section className="overview-stagger grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="rig-panel border-border py-5 lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="font-display text-sm font-semibold">
              Storage Reclaim Launchpad
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="rig-well grid grid-cols-1 gap-px overflow-hidden bg-border">
              {[
                {
                  label: 'Deep Cleanup & Privacy',
                  desc: cleanup
                    ? `${formatBytes(cleanup.totalReclaimableBytes)} recoverable OS & browser caches`
                    : 'Inspect OS & browser caches',
                  icon: Sparkles,
                  target: 'cleanup' as const,
                },
                {
                  label: 'Large Files',
                  desc: 'Surface heaviest binaries, VHDs, and checkpoints',
                  icon: FileBox,
                  target: 'large-files' as const,
                },
                {
                  label: 'Duplicate Files',
                  desc: 'Hard-link aware staged BLAKE3 verification',
                  icon: CopyCheck,
                  target: 'duplicates' as const,
                },
                {
                  label: 'History & Audit',
                  desc: `${history.snapshots.length} volume snapshots · ${history.operations.length} audit logs`,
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
                    className="group flex items-center justify-between gap-3 bg-card p-3.5 text-left transition-colors hover:bg-secondary/50"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-foreground">{item.label}</div>
                        <div className="truncate text-[11px] text-muted-foreground">{item.desc}</div>
                      </div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-primary" />
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card className="rig-panel border-border py-5 lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="font-display flex items-center gap-2 text-sm font-semibold">
              <Activity className="h-4 w-4 text-primary" />
              <span>Hardware Telemetry Oscilloscope</span>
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
            <TelemetryAreaChart data={sparkData} height={134} />

            <div className="rig-well grid grid-cols-3 gap-px overflow-hidden bg-border text-xs">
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
