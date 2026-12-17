import { useEffect, useRef, useState } from 'react';
import { BrainCircuit, Link2, Lock, RefreshCw, Search, Trash2 } from 'lucide-react';
import { AllocationCompositionBar } from '@/components/charts/storage-treemap';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatBytes, formatDurationMs, formatNumber } from '@/lib/format';
import { desktopApi } from '@/lib/tauri';
import { useAppStore } from '@/store/use-app-store';

export function AiModelsPage() {
  const { isDesktop, aiModels, aiModelsScanning, runAiModelsScan, requestPrune } = useAppStore();
  const [query, setQuery] = useState('');
  const autoScannedRef = useRef(false);

  useEffect(() => {
    if (isDesktop && !aiModels && !aiModelsScanning && !autoScannedRef.current) {
      autoScannedRef.current = true;
      void runAiModelsScan();
    }
  }, [isDesktop, aiModels, aiModelsScanning, runAiModelsScan]);

  const filteredModels = (aiModels?.models ?? []).filter((m) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      m.displayName.toLowerCase().includes(q) ||
      m.providerName.toLowerCase().includes(q) ||
      m.path.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5 pb-8">
      <Card className="rig-panel border-border py-5">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0 pb-3">
          <div>
            <CardTitle className="font-display text-2xl font-semibold tracking-tight">
              AI Models & Agent Storage
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Detects local Hugging Face snapshots, Ollama stores (with shared-blob reference
              protection), LM Studio weights, PyTorch caches, and coding-agent state.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="default"
            disabled={aiModelsScanning}
            onClick={() => void runAiModelsScan()}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${aiModelsScanning ? 'animate-spin' : ''}`} />
            <span>{aiModelsScanning ? 'Scanning...' : 'Scan AI Storage'}</span>
          </Button>
        </CardHeader>

        <CardContent className="space-y-5">
          <AllocationCompositionBar
            segments={(aiModels?.providerBreakdown ?? []).map(([label, bytes]) => ({
              label,
              bytes,
            }))}
          />

          <div className="rig-well grid grid-cols-1 gap-px overflow-hidden bg-border sm:grid-cols-3">
            <div className="bg-card p-4">
              <div className="text-xs text-muted-foreground">Local Model Weights</div>
              <div className="font-mono-num mt-1 text-2xl font-semibold text-foreground">
                {formatBytes(aiModels?.totalModelBytes ?? 0)}
              </div>
              <div className="font-mono-num mt-1 text-[11px] text-muted-foreground">
                {aiModels?.models.length ?? 0} repositories (
                {formatDurationMs(aiModels?.elapsedMs ?? 0)})
              </div>
            </div>

            <div className="bg-card p-4">
              <div className="text-xs text-muted-foreground">Dispersed Agent Cache</div>
              <div className="font-mono-num mt-1 text-2xl font-semibold text-foreground">
                {formatBytes(aiModels?.totalAgentCacheBytes ?? 0)}
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                Temp & snapshot cache only
              </div>
            </div>

            <div className="bg-card p-4">
              <div className="text-xs text-muted-foreground">Guarded Agent Memory</div>
              <div className="font-mono-num mt-1 text-2xl font-semibold text-foreground">
                {formatBytes(aiModels?.totalAgentProtectedBytes ?? 0)}
              </div>
              <div className="mt-1 text-[11px] text-muted-foreground">
                Auth tokens, logs & MCP configs stay read-only
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search model family or provider..."
          className="rounded-md pl-9"
        />
      </div>

      <Card className="rig-panel overflow-hidden border-border py-0">
        <div className="divide-y divide-border">
          {filteredModels.map((model) => (
            <div
              key={model.id}
              className="flex flex-wrap items-center justify-between gap-4 bg-card px-5 py-4 transition-colors hover:bg-secondary/40"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <BrainCircuit className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-foreground">{model.displayName}</span>
                  <Badge variant="outline">{model.providerName}</Badge>
                  <Badge variant="secondary">{model.family}</Badge>
                  {model.sharedBlobWarning ? (
                    <Badge variant="outline">
                      <Link2 className="h-3 w-3" />
                      <span>Shared Blobs ({model.sharedBlobRefs})</span>
                    </Badge>
                  ) : null}
                </div>
                <div className="font-mono-num truncate text-[11px] text-muted-foreground">
                  {model.path}
                </div>
                <p className="text-[11px] text-muted-foreground">{model.note}</p>
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                <div className="font-mono-num mr-1 text-right">
                  <div className="text-sm font-semibold text-foreground">
                    {formatBytes(model.bytes)}
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    {formatNumber(model.fileCount)} files
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void desktopApi.revealPath(model.path)}
                >
                  Reveal
                </Button>
                {model.removableCache && !model.sharedBlobWarning ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() =>
                      requestPrune({
                        category: 'AI Model Cache',
                        title: `Recycle ${model.displayName}`,
                        paths: [model.path],
                        estimatedBytes: model.bytes,
                        clearContentsOnly: false,
                      })
                    }
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Recycle</span>
                  </Button>
                ) : (
                  <Badge variant="outline">Protected Ref</Badge>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {(aiModels?.agents ?? []).length > 0 ? (
        <Card className="rig-panel border-border py-5">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">
              AI Coding Agents (Credentials & History Guarded)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {aiModels?.agents.map((agent) => (
              <div
                key={agent.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background/60 p-3.5 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-foreground">{agent.name}</span>
                    <Badge variant="secondary">
                      <Lock className="h-3 w-3" />
                      <span>Read-Only Guard</span>
                    </Badge>
                  </div>
                  <div className="font-mono-num truncate text-[11px] text-muted-foreground">
                    {agent.path}
                  </div>
                  <p className="text-[11px] text-muted-foreground">{agent.note}</p>
                </div>
                <div className="font-mono-num flex shrink-0 items-center gap-3">
                  <div className="text-right">
                    <div className="font-semibold text-foreground">
                      {formatBytes(agent.totalBytes)}
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      {formatBytes(agent.cacheBytes)} cache
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void desktopApi.revealPath(agent.path)}
                  >
                    Reveal
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
