import { Activity, BatteryCharging, Cpu, HardDrive, Network, Pause, Play, RefreshCw } from 'lucide-react';
import { TelemetryAreaChart } from '../components/charts/telemetry-sparkline';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { GlassCard, CardHeader, CardTitle } from '../components/ui/card';
import { formatBytes, formatBytesPerSec } from '../lib/format';
import { useAppStore } from '../store/use-app-store';

export function SystemMonitorPage() {
  const {
    hardware,
    telemetryHistory,
    telemetryPaused,
    telemetryIntervalMs,
    setTelemetryPaused,
    setTelemetryIntervalMs,
    pollHardware,
  } = useAppStore();

  const cpuRamData = telemetryHistory.map((p) => ({
    label: p.time,
    primary: p.cpu,
    secondary: p.memory,
  }));

  const gpu = hardware?.primaryGpu;
  const vramString =
    gpu && gpu.dedicatedUsedBytes !== null && gpu.dedicatedTotalBytes !== null
      ? `${formatBytes(gpu.dedicatedUsedBytes)} / ${formatBytes(gpu.dedicatedTotalBytes)}`
      : gpu?.statusNote || 'Not supported';

  const sharedVramString =
    gpu && gpu.sharedUsedBytes !== null && gpu.sharedTotalBytes !== null
      ? `${formatBytes(gpu.sharedUsedBytes)} / ${formatBytes(gpu.sharedTotalBytes)}`
      : 'Not supported';

  return (
    <div className="space-y-4 pb-6">
      <GlassCard className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-lg font-bold text-[var(--text-primary)]">
            System Monitor & DXGI Telemetry
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Live CPU, Memory, per-adapter DXGI 1.4 Dedicated VRAM budget, network I/O, power status, and top CPU & memory consumers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={telemetryIntervalMs}
            onChange={(e) => setTelemetryIntervalMs(Number(e.target.value))}
            className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-mono-num text-[var(--text-primary)]"
          >
            <option value={1000}>1s High Rate</option>
            <option value={2000}>2s Balanced</option>
            <option value={5000}>5s Eco Poll</option>
          </select>

          <Button variant="secondary" onClick={() => setTelemetryPaused(!telemetryPaused)}>
            {telemetryPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            <span>{telemetryPaused ? 'Resume' : 'Pause'}</span>
          </Button>

          <Button variant="primary" onClick={() => void pollHardware()}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Sample Now</span>
          </Button>
        </div>
      </GlassCard>

      <GlassCard>
        <TelemetryAreaChart
          data={cpuRamData}
          primaryLabel="CPU Utilization %"
          secondaryLabel="Physical Memory %"
          height={165}
        />
      </GlassCard>

      {/* Sensor Cards */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        <GlassCard className="space-y-2">
          <CardHeader className="mb-1">
            <CardTitle className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-[var(--accent-primary)]" />
              <span>Processor</span>
            </CardTitle>
            <Badge tone="accent" className="font-mono-num">
              {hardware ? `${hardware.cpuUsagePercent.toFixed(1)}%` : '--'}
            </Badge>
          </CardHeader>
          <div className="text-xs font-medium text-[var(--text-primary)] truncate" title={hardware?.cpuBrand}>
            {hardware?.cpuBrand ?? 'Unavailable'}
          </div>
          <div className="font-mono-num text-[11px] text-[var(--text-secondary)]">
            {hardware ? `${hardware.cpuCores} logical cores · ${hardware.cpuFrequencyMhz} MHz` : '--'}
          </div>
        </GlassCard>

        <GlassCard className="space-y-2">
          <CardHeader className="mb-1">
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--accent-telemetry)]" />
              <span>Memory</span>
            </CardTitle>
            <Badge tone="telemetry" className="font-mono-num">
              {hardware ? `${hardware.memoryPercent.toFixed(1)}%` : '--'}
            </Badge>
          </CardHeader>
          <div className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
            {hardware
              ? `${formatBytes(hardware.memoryUsedBytes)} / ${formatBytes(hardware.memoryTotalBytes)}`
              : '--'}
          </div>
          <div className="font-mono-num text-[11px] text-[var(--text-secondary)]">
            Swap: {hardware ? `${formatBytes(hardware.swapUsedBytes)} / ${formatBytes(hardware.swapTotalBytes)}` : '--'}
          </div>
        </GlassCard>

        <GlassCard className="space-y-2">
          <CardHeader className="mb-1">
            <CardTitle className="flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-[var(--semantic-safe)]" />
              <span>GPU & VRAM</span>
            </CardTitle>
            <Badge tone={gpu?.available ? 'safe' : 'warning'}>{gpu?.vendor ?? 'N/A'}</Badge>
          </CardHeader>
          <div className="text-xs font-medium text-[var(--text-primary)] truncate" title={gpu?.adapterName}>
            {gpu?.adapterName ?? 'Not supported'}
          </div>
          <div className="font-mono-num text-xs text-[var(--accent-telemetry)] whitespace-nowrap">
            Dedicated: {vramString}
          </div>
          <div className="font-mono-num text-[11px] text-[var(--text-secondary)]">
            Shared: {sharedVramString}
          </div>
        </GlassCard>

        <GlassCard className="space-y-2">
          <CardHeader className="mb-1">
            <CardTitle className="flex items-center gap-2">
              <Network className="h-4 w-4 text-[var(--semantic-warning)]" />
              <span>Net & Power</span>
            </CardTitle>
            <Badge tone="neutral">
              <BatteryCharging className="h-3 w-3" />
              {hardware?.power.statusLabel ?? 'N/A'}
            </Badge>
          </CardHeader>
          <div className="font-mono-num text-xs text-[var(--text-primary)]">
            Down: {hardware ? formatBytesPerSec(hardware.network.rxBytesPerSec) : '--'}
          </div>
          <div className="font-mono-num text-xs text-[var(--text-secondary)]">
            Up: {hardware ? formatBytesPerSec(hardware.network.txBytesPerSec) : '--'} ·{' '}
            {hardware?.network.interfaceName ?? '--'}
          </div>
        </GlassCard>
      </div>

      {/* Top Consumers Split */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <GlassCard className="space-y-2.5">
          <CardTitle>Top CPU Consumers</CardTitle>
          {(hardware?.topCpuProcesses ?? []).map((proc) => (
            <div
              key={`cpu-${proc.pid}`}
              className="flex items-center justify-between rounded-lg border border-[var(--border-hairline)]/60 bg-[var(--bg-canvas)]/60 px-3 py-2 text-xs"
            >
              <div className="min-w-0 truncate font-medium text-[var(--text-primary)]">
                {proc.name}{' '}
                <span className="font-mono-num text-[10px] text-[var(--text-secondary)]">
                  #{proc.pid}
                </span>
              </div>
              <div className="font-mono-num flex items-center gap-3 shrink-0">
                <span className="text-[var(--text-secondary)]">{formatBytes(proc.memoryBytes)}</span>
                <span className="font-bold text-[var(--accent-primary)] w-12 text-right">
                  {proc.cpuPercent.toFixed(1)}%
                </span>
              </div>
            </div>
          ))}
        </GlassCard>

        <GlassCard className="space-y-2.5">
          <CardTitle>Top Memory Consumers</CardTitle>
          {(hardware?.topMemoryProcesses ?? []).map((proc) => (
            <div
              key={`mem-${proc.pid}`}
              className="flex items-center justify-between rounded-lg border border-[var(--border-hairline)]/60 bg-[var(--bg-canvas)]/60 px-3 py-2 text-xs"
            >
              <div className="min-w-0 truncate font-medium text-[var(--text-primary)]">
                {proc.name}{' '}
                <span className="font-mono-num text-[10px] text-[var(--text-secondary)]">
                  #{proc.pid}
                </span>
              </div>
              <div className="font-mono-num flex items-center gap-3 shrink-0">
                <span className="text-[var(--text-secondary)]">{proc.cpuPercent.toFixed(1)}%</span>
                <span className="font-bold text-[var(--accent-telemetry)] w-20 text-right">
                  {formatBytes(proc.memoryBytes)}
                </span>
              </div>
            </div>
          ))}
        </GlassCard>
      </div>
    </div>
  );
}
