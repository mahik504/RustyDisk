import { useEffect, useRef } from 'react';
import { Gamepad2, RefreshCw, ShieldCheck, Trash2, Zap } from 'lucide-react';
import { AllocationCompositionBar } from '../components/charts/storage-treemap';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { GlassCard } from '../components/ui/card';
import { formatBytes, formatDurationMs, formatNumber } from '../lib/format';
import { desktopApi } from '../lib/tauri';
import { useAppStore } from '../store/use-app-store';

export function GamingHubPage() {
  const { isDesktop, gamingHub, gamingHubScanning, runGamingHubScan, requestPrune } = useAppStore();
  const autoScannedRef = useRef(false);

  useEffect(() => {
    if (isDesktop && !gamingHub && !gamingHubScanning && !autoScannedRef.current) {
      autoScannedRef.current = true;
      void runGamingHubScan();
    }
  }, [isDesktop, gamingHub, gamingHubScanning, runGamingHubScan]);

  const shaderPaths = (gamingHub?.shaderCaches ?? []).map((s) => s.path);

  return (
    <div className="space-y-4 pb-6">
      <GlassCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Gaming Storage Hub
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Maps Steam, Xbox / Game Pass, Epic Games, Riot, and Battle.net footprints alongside regenerable DirectX & NVIDIA shader caches. Saves and anti-cheat stay read-only.
            </p>
          </div>
          <Button
            variant="primary"
            disabled={gamingHubScanning}
            onClick={() => void runGamingHubScan()}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${gamingHubScanning ? 'animate-spin' : ''}`} />
            <span>{gamingHubScanning ? 'Scanning...' : 'Scan Game Libraries'}</span>
          </Button>
        </div>

        <AllocationCompositionBar
          segments={(gamingHub?.platformBreakdown ?? []).map(([label, bytes]) => ({
            label,
            bytes,
          }))}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/65 p-3">
            <div className="text-[11px] text-[var(--text-secondary)]">Store Installs & Leftovers</div>
            <div className="mt-1 font-mono-num text-xl font-bold text-[var(--text-primary)]">
              {formatBytes(gamingHub?.totalInstallBytes ?? 0)}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              {gamingHub?.installs.length ?? 0} titles indexed ({formatDurationMs(gamingHub?.elapsedMs ?? 0)})
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/65 p-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] text-[var(--text-secondary)]">GPU Shader Caches</div>
              <div className="mt-1 font-mono-num text-xl font-bold text-[var(--accent-telemetry)]">
                {formatBytes(gamingHub?.totalShaderBytes ?? 0)}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">Safe to purge; rebuilds automatically</div>
            </div>
            <Button
              size="sm"
              variant="primary"
              disabled={shaderPaths.length === 0}
              onClick={() =>
                requestPrune({
                  category: 'GPU Shader Cache',
                  title: `Clear ${shaderPaths.length} Shader Cache Folder(s)`,
                  paths: shaderPaths,
                  estimatedBytes: gamingHub?.totalShaderBytes ?? 0,
                  clearContentsOnly: true,
                })
              }
            >
              <Trash2 className="h-3 w-3" />
              <span>Purge Shaders</span>
            </Button>
          </div>
        </div>
      </GlassCard>

      {/* GPU Shader Caches */}
      {(gamingHub?.shaderCaches ?? []).length > 0 ? (
        <GlassCard className="space-y-2">
          <div className="flex items-center gap-2 font-display text-sm font-semibold text-[var(--text-primary)]">
            <Zap className="h-4 w-4 text-[var(--accent-telemetry)]" />
            <span>Detected Shader Pipeline Caches</span>
          </div>
          {gamingHub?.shaderCaches.map((sc) => (
            <div
              key={sc.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-3 text-xs"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">{sc.name}</span>
                  <Badge tone="telemetry">{sc.vendor}</Badge>
                </div>
                <div className="truncate font-mono-num text-[11px] text-[var(--text-secondary)]">
                  {sc.path}
                </div>
              </div>
              <div className="flex items-center gap-2 font-mono-num shrink-0">
                <span className="font-bold text-[var(--text-primary)]">{formatBytes(sc.bytes)}</span>
                <span className="text-[11px] text-[var(--text-secondary)]">
                  ({formatNumber(sc.fileCount)} files)
                </span>
                <Button size="sm" variant="outline" onClick={() => void desktopApi.revealPath(sc.path)}>
                  Reveal
                </Button>
              </div>
            </div>
          ))}
        </GlassCard>
      ) : null}

      {/* Game Libraries */}
      <div className="space-y-2">
        {(gamingHub?.installs ?? []).map((game) => (
          <GlassCard key={game.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Gamepad2 className="h-4 w-4 text-[var(--accent-primary)]" />
                <span className="font-semibold text-xs text-[var(--text-primary)]">{game.title}</span>
                <Badge tone="accent">{game.platform}</Badge>
                <Badge tone={game.status.toLowerCase().includes('leftover') ? 'warning' : 'safe'}>
                  <ShieldCheck className="h-3 w-3" />
                  {game.status}
                </Badge>
              </div>
              <div className="truncate font-mono-num text-[11px] text-[var(--text-secondary)]">
                {game.path}
              </div>
              <p className="text-[11px] text-[var(--text-secondary)]">{game.note}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0 font-mono-num">
              <span className="text-sm font-bold text-[var(--text-primary)] mr-2">
                {formatBytes(game.bytes)}
              </span>
              <Button size="sm" variant="outline" onClick={() => void desktopApi.revealPath(game.path)}>
                Reveal
              </Button>
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
