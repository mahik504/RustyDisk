import { useEffect, useRef, useState } from 'react';
import { BrainCircuit, Link2, Lock, RefreshCw, Search, Trash2 } from 'lucide-react';
import { AllocationCompositionBar } from '../components/charts/storage-treemap';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { GlassCard } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { formatBytes, formatDurationMs, formatNumber } from '../lib/format';
import { desktopApi } from '../lib/tauri';
import { useAppStore } from '../store/use-app-store';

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
    <div className="space-y-4 pb-6">
      <GlassCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-bold text-[var(--text-primary)]">
              AI Models & Agent Storage
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Detects local Hugging Face snapshots, Ollama stores (with shared-blob reference protection), LM Studio weights, PyTorch caches, and coding-agent state.
            </p>
          </div>
          <Button
            variant="primary"
            disabled={aiModelsScanning}
            onClick={() => void runAiModelsScan()}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${aiModelsScanning ? 'animate-spin' : ''}`} />
            <span>{aiModelsScanning ? 'Scanning...' : 'Scan AI Storage'}</span>
          </Button>
        </div>

        <AllocationCompositionBar
          segments={(aiModels?.providerBreakdown ?? []).map(([label, bytes]) => ({ label, bytes }))}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/65 p-3">
            <div className="text-[11px] text-[var(--text-secondary)]">Local Model Weights</div>
            <div className="mt-1 font-mono-num text-xl font-bold text-[var(--text-primary)]">
              {formatBytes(aiModels?.totalModelBytes ?? 0)}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              {aiModels?.models.length ?? 0} repositories ({formatDurationMs(aiModels?.elapsedMs ?? 0)})
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/65 p-3">
            <div className="text-[11px] text-[var(--text-secondary)]">Dispersed Agent Cache</div>
            <div className="mt-1 font-mono-num text-xl font-bold text-[var(--accent-telemetry)]">
              {formatBytes(aiModels?.totalAgentCacheBytes ?? 0)}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">Temp & snapshot cache only</div>
          </div>

          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/65 p-3">
            <div className="text-[11px] text-[var(--text-secondary)]">Guarded Agent Memory</div>
            <div className="mt-1 font-mono-num text-xl font-bold text-[var(--semantic-safe)]">
              {formatBytes(aiModels?.totalAgentProtectedBytes ?? 0)}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              Auth tokens, logs & MCP configs stay read-only
            </div>
          </div>
        </div>
      </GlassCard>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-[var(--text-secondary)]" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search model family or provider..."
          className="pl-8"
        />
      </div>

      <div className="space-y-2.5">
        {filteredModels.map((model) => (
          <GlassCard key={model.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <BrainCircuit className="h-4 w-4 text-[var(--accent-primary)]" />
                <span className="font-semibold text-xs text-[var(--text-primary)]">
                  {model.displayName}
                </span>
                <Badge tone="telemetry">{model.providerName}</Badge>
                <Badge tone="neutral">{model.family}</Badge>
                {model.sharedBlobWarning ? (
                  <Badge tone="warning">
                    <Link2 className="h-3 w-3" />
                    Shared Blobs ({model.sharedBlobRefs})
                  </Badge>
                ) : null}
              </div>
              <div className="truncate font-mono-num text-[11px] text-[var(--text-secondary)]">
                {model.path}
              </div>
              <p className="text-[11px] text-[var(--text-secondary)]">{model.note}</p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="text-right font-mono-num mr-1">
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  {formatBytes(model.bytes)}
                </div>
                <div className="text-[10px] text-[var(--text-secondary)]">
                  {formatNumber(model.fileCount)} files
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void desktopApi.revealPath(model.path)}
              >
                Reveal
              </Button>
              {model.removableCache && !model.sharedBlobWarning ? (
                <Button
                  size="sm"
                  variant="danger"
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
                <Badge tone="neutral">Protected Ref</Badge>
              )}
            </div>
          </GlassCard>
        ))}
      </div>

      {/* Coding Agents */}
      {(aiModels?.agents ?? []).length > 0 ? (
        <GlassCard className="space-y-2.5">
          <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
            AI Coding Agents (Credentials & History Guarded)
          </h2>
          {aiModels?.agents.map((agent) => (
            <div
              key={agent.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-3 text-xs"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">{agent.name}</span>
                  <Badge tone="safe">
                    <Lock className="h-3 w-3" />
                    Read-Only Guard
                  </Badge>
                </div>
                <div className="truncate font-mono-num text-[11px] text-[var(--text-secondary)]">
                  {agent.path}
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">{agent.note}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0 font-mono-num">
                <div className="text-right">
                  <div className="font-bold text-[var(--text-primary)]">
                    {formatBytes(agent.totalBytes)}
                  </div>
                  <div className="text-[10px] text-[var(--text-secondary)]">
                    {formatBytes(agent.cacheBytes)} cache
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void desktopApi.revealPath(agent.path)}
                >
                  Reveal
                </Button>
              </div>
            </div>
          ))}
        </GlassCard>
      ) : null}
    </div>
  );
}
