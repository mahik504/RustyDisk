import { useEffect, useRef } from 'react';
import { Gamepad2, RefreshCw, ShieldCheck, Trash2, Zap } from 'lucide-react';
import { AllocationCompositionBar } from '@/components/charts/storage-treemap';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatBytes, formatDurationMs, formatNumber } from '@/lib/format';
import { desktopApi } from '@/lib/tauri';
import { useAppStore } from '@/store/use-app-store';

export function GamingHubPage() {
  const { isDesktop, gamingHub, gamingHubScanning, runGamingHubScan, requestPrune } =
    useAppStore();
  const autoScannedRef = useRef(false);

  useEffect(() => {
    if (isDesktop && !gamingHub && !gamingHubScanning && !autoScannedRef.current) {
      autoScannedRef.current = true;
      void runGamingHubScan();
    }
  }, [isDesktop, gamingHub, gamingHubScanning, runGamingHubScan]);

  const shaderPaths = (gamingHub?.shaderCaches ?? []).map((s) => s.path);

  return (
    <div className="space-y-5 pb-8">
      <Card className="rig-panel border-border py-5">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0 pb-3">
          <div>
            <CardTitle className="font-display text-2xl font-semibold tracking-tight">
              Gaming Storage Hub
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Maps Steam, Xbox / Game Pass, Epic Games, Riot, and Battle.net footprints alongside
              regenerable DirectX & NVIDIA shader caches. Saves and anti-cheat stay read-only.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="default"
            disabled={gamingHubScanning}
            onClick={() => void runGamingHubScan()}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${gamingHubScanning ? 'animate-spin' : ''}`} />
            <span>{gamingHubScanning ? 'Scanning...' : 'Scan Game Libraries'}</span>
          </Button>
        </CardHeader>

        <CardContent className="space-y-5">
          <AllocationCompositionBar
            segments={(gamingHub?.platformBreakdown ?? []).map(([label, bytes]) => ({
              label,
              bytes,
            }))}
          />

          <div className="rig-well grid grid-cols-1 gap-px overflow-hidden bg-border sm:grid-cols-2">
            <div className="bg-card p-4">
              <div className="text-xs text-muted-foreground">Store Installs & Leftovers</div>
              <div className="font-mono-num mt-1 text-2xl font-semibold text-foreground">
                {formatBytes(gamingHub?.totalInstallBytes ?? 0)}
              </div>
              <div className="font-mono-num mt-1 text-[11px] text-muted-foreground">
                {gamingHub?.installs.length ?? 0} titles indexed (
                {formatDurationMs(gamingHub?.elapsedMs ?? 0)})
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 bg-card p-4">
              <div>
                <div className="text-xs text-muted-foreground">GPU Shader Caches</div>
                <div className="font-mono-num mt-1 text-2xl font-semibold text-foreground">
                  {formatBytes(gamingHub?.totalShaderBytes ?? 0)}
                </div>
                <div className="mt-1 text-[11px] text-muted-foreground">
                  Safe to purge; rebuilds automatically
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="default"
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
        </CardContent>
      </Card>

      {(gamingHub?.shaderCaches ?? []).length > 0 ? (
        <Card className="rig-panel border-border py-5">
          <CardHeader className="pb-3">
            <CardTitle className="font-display flex items-center gap-2 text-sm font-semibold">
              <Zap className="h-4 w-4 text-primary" />
              <span>Detected Shader Pipeline Caches</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {gamingHub?.shaderCaches.map((sc) => (
              <div
                key={sc.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-foreground">{sc.name}</span>
                    <Badge variant="outline">{sc.vendor}</Badge>
                  </div>
                  <div className="font-mono-num truncate text-[11px] text-muted-foreground">
                    {sc.path}
                  </div>
                </div>
                <div className="font-mono-num flex shrink-0 items-center gap-2.5">
                  <span className="font-semibold text-foreground">{formatBytes(sc.bytes)}</span>
                  <span className="text-[11px] text-muted-foreground">
                    ({formatNumber(sc.fileCount)} files)
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void desktopApi.revealPath(sc.path)}
                  >
                    Reveal
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card className="rig-panel overflow-hidden border-border py-0">
        <div className="divide-y divide-border">
          {(gamingHub?.installs ?? []).map((game) => (
            <div
              key={game.id}
              className="flex flex-wrap items-center justify-between gap-4 bg-card px-5 py-4 transition-colors hover:bg-secondary/40"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Gamepad2 className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-foreground">{game.title}</span>
                  <Badge variant="outline">{game.platform}</Badge>
                  <Badge
                    variant={
                      game.status.toLowerCase().includes('leftover') ? 'destructive' : 'secondary'
                    }
                  >
                    <ShieldCheck className="h-3 w-3" />
                    <span>{game.status}</span>
                  </Badge>
                </div>
                <div className="font-mono-num truncate text-[11px] text-muted-foreground">
                  {game.path}
                </div>
                <p className="text-[11px] text-muted-foreground">{game.note}</p>
              </div>

              <div className="font-mono-num flex shrink-0 items-center gap-3">
                <span className="text-sm font-semibold text-foreground">
                  {formatBytes(game.bytes)}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void desktopApi.revealPath(game.path)}
                >
                  Reveal
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
