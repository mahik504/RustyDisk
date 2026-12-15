import { Activity, BatteryCharging, Cpu, HardDrive, Network, Pause, Play, RefreshCw } from 'lucide-react';
import { TelemetryAreaChart } from '@/components/charts/telemetry-sparkline';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { formatBytes, formatBytesPerSec } from '@/lib/format';
import { useAppStore } from '@/store/use-app-store';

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
    <div className="space-y-5 pb-8">
      <Card className="glass-panel border-border py-5">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0 pb-3">
          <div>
            <CardTitle className="font-editorial text-2xl font-normal tracking-tight">
              System Monitor & DXGI Telemetry
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Live CPU, memory, per-adapter DXGI 1.4 dedicated VRAM budget, network I/O, power
              status, and top resource consumers.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={String(telemetryIntervalMs)}
              onValueChange={(v) => setTelemetryIntervalMs(Number(v))}
            >
              <SelectTrigger className="font-mono-num h-9 w-[150px] rounded-xl text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="glass-popover">
                <SelectItem value="1000" className="font-mono-num text-xs">
                  1s High Rate
                </SelectItem>
                <SelectItem value="2000" className="font-mono-num text-xs">
                  2s Balanced
                </SelectItem>
                <SelectItem value="5000" className="font-mono-num text-xs">
                  5s Eco Poll
                </SelectItem>
              </SelectContent>
            </Select>

            <Button
              type="button"
              variant="outline"
              onClick={() => setTelemetryPaused(!telemetryPaused)}
            >
              {telemetryPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              <span>{telemetryPaused ? 'Resume' : 'Pause'}</span>
            </Button>

            <Button type="button" variant="default" onClick={() => void pollHardware()}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Sample Now</span>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <TelemetryAreaChart
            data={cpuRamData}
            primaryLabel="CPU Utilization %"
            secondaryLabel="Physical Memory %"
            height={172}
          />
        </CardContent>
      </Card>

      {/* Hairline Sensor Grid */}
      <div className="os-window grid grid-cols-1 gap-px bg-border md:grid-cols-2 xl:grid-cols-4">
        <div className="space-y-2 bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Cpu className="h-4 w-4" />
              <span>Processor</span>
            </span>
            <Badge variant="default" className="font-mono-num">
              {hardware ? `${hardware.cpuUsagePercent.toFixed(1)}%` : '--'}
            </Badge>
          </div>
          <div
            className="truncate text-xs font-medium text-foreground"
            title={hardware?.cpuBrand}
          >
            {hardware?.cpuBrand ?? 'Unavailable'}
          </div>
          <div className="font-mono-num text-[11px] text-muted-foreground">
            {hardware ? `${hardware.cpuCores} logical cores · ${hardware.cpuFrequencyMhz} MHz` : '--'}
          </div>
        </div>

        <div className="space-y-2 bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Activity className="h-4 w-4" />
              <span>Memory</span>
            </span>
            <Badge variant="secondary" className="font-mono-num">
              {hardware ? `${hardware.memoryPercent.toFixed(1)}%` : '--'}
            </Badge>
          </div>
          <div className="font-mono-num text-sm font-semibold text-foreground">
            {hardware
              ? `${formatBytes(hardware.memoryUsedBytes)} / ${formatBytes(hardware.memoryTotalBytes)}`
              : '--'}
          </div>
          <div className="font-mono-num text-[11px] text-muted-foreground">
            Swap:{' '}
            {hardware
              ? `${formatBytes(hardware.swapUsedBytes)} / ${formatBytes(hardware.swapTotalBytes)}`
              : '--'}
          </div>
        </div>

        <div className="space-y-2 bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <HardDrive className="h-4 w-4" />
              <span>GPU & VRAM</span>
            </span>
            <Badge variant="outline">{gpu?.vendor ?? 'N/A'}</Badge>
          </div>
          <div className="truncate text-xs font-medium text-foreground" title={gpu?.adapterName}>
            {gpu?.adapterName ?? 'Not supported'}
          </div>
          <div className="font-mono-num whitespace-nowrap text-xs text-foreground">
            Dedicated: {vramString}
          </div>
          <div className="font-mono-num text-[11px] text-muted-foreground">
            Shared: {sharedVramString}
          </div>
        </div>

        <div className="space-y-2 bg-card p-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Network className="h-4 w-4" />
              <span>Net & Power</span>
            </span>
            <Badge variant="outline">
              <BatteryCharging className="h-3 w-3" />
              <span>{hardware?.power.statusLabel ?? 'N/A'}</span>
            </Badge>
          </div>
          <div className="font-mono-num text-xs text-foreground">
            Down: {hardware ? formatBytesPerSec(hardware.network.rxBytesPerSec) : '--'}
          </div>
          <div className="font-mono-num text-xs text-muted-foreground">
            Up: {hardware ? formatBytesPerSec(hardware.network.txBytesPerSec) : '--'} ·{' '}
            {hardware?.network.interfaceName ?? '--'}
          </div>
        </div>
      </div>

      {/* Top Process Consumers */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="glass-panel border-border py-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Top CPU Consumers</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {(hardware?.topCpuProcesses ?? []).map((proc) => (
              <div
                key={`cpu-${proc.pid}`}
                className="flex items-center justify-between rounded-xl border border-border/70 bg-background/60 px-3.5 py-2 text-xs"
              >
                <div className="min-w-0 truncate font-medium text-foreground">
                  {proc.name}{' '}
                  <span className="font-mono-num text-[10px] text-muted-foreground">
                    #{proc.pid}
                  </span>
                </div>
                <div className="font-mono-num flex shrink-0 items-center gap-3">
                  <span className="text-muted-foreground">{formatBytes(proc.memoryBytes)}</span>
                  <span className="w-12 text-right font-semibold text-foreground">
                    {proc.cpuPercent.toFixed(1)}%
                  </span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="glass-panel border-border py-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Top Memory Consumers</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {(hardware?.topMemoryProcesses ?? []).map((proc) => (
              <div
                key={`mem-${proc.pid}`}
                className="flex items-center justify-between rounded-xl border border-border/70 bg-background/60 px-3.5 py-2 text-xs"
              >
                <div className="min-w-0 truncate font-medium text-foreground">
                  {proc.name}{' '}
                  <span className="font-mono-num text-[10px] text-muted-foreground">
                    #{proc.pid}
                  </span>
                </div>
                <div className="font-mono-num flex shrink-0 items-center gap-3">
                  <span className="text-muted-foreground">{proc.cpuPercent.toFixed(1)}%</span>
                  <span className="w-20 text-right font-semibold text-foreground">
                    {formatBytes(proc.memoryBytes)}
                  </span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
