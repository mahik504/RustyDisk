import { useEffect, useState } from 'react';
import { ShieldAlert, Sliders, Terminal, Wrench } from 'lucide-react';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { GlassCard } from '../components/ui/card';
import { Switch } from '../components/ui/switch';
import { useAppStore } from '../store/use-app-store';

export function TuningMaintenancePage() {
  const {
    isDesktop,
    tuning,
    maintenance,
    loadTuningAndMaintenance,
    toggleTuning,
    runMaintenance,
    setStatusBanner,
  } = useAppStore();
  const [maintOutput, setMaintOutput] = useState<string | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);

  useEffect(() => {
    if (isDesktop && tuning.length === 0) {
      void loadTuningAndMaintenance();
    }
  }, [isDesktop, tuning.length, loadTuningAndMaintenance]);

  async function handleRunMaint(id: string) {
    setRunningId(id);
    setMaintOutput(null);
    try {
      const msg = await runMaintenance(id);
      setMaintOutput(msg);
      setStatusBanner(msg);
    } catch (err) {
      setMaintOutput(String(err));
      setStatusBanner(String(err));
    } finally {
      setRunningId(null);
    }
  }

  return (
    <div className="space-y-4 pb-6">
      <GlassCard className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Windows Optimization & System Maintenance
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Transparent, reversible Windows developer/storage/privacy tweaks and allowlisted native maintenance tools. Zero fake RAM/registry snake oil.
          </p>
        </div>
        <Button variant="secondary" onClick={() => void loadTuningAndMaintenance()}>
          Refresh State
        </Button>
      </GlassCard>

      {/* Tweaks */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2 font-display text-sm font-semibold text-[var(--text-primary)]">
          <Sliders className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>Verifiable Windows Tweaks</span>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {tuning.map((item) => (
            <GlassCard key={item.id} className="flex items-start justify-between gap-3 p-3.5">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-xs text-[var(--text-primary)]">
                    {item.title}
                  </span>
                  <Badge tone="telemetry">{item.category}</Badge>
                  <Badge tone={item.risk === 'Safe' ? 'safe' : 'warning'}>{item.risk}</Badge>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{item.description}</p>
                <div className="text-[11px] text-[var(--accent-telemetry)]">
                  Impact: {item.impact}
                </div>
              </div>
              <Switch
                checked={item.applied}
                disabled={!item.supported}
                onCheckedChange={(checked) => void toggleTuning(item.id, checked)}
                aria-label={item.title}
              />
            </GlassCard>
          ))}
        </div>
      </div>

      {/* Maintenance Tasks */}
      <div className="space-y-2.5 pt-2">
        <div className="flex items-center gap-2 font-display text-sm font-semibold text-[var(--text-primary)]">
          <Wrench className="h-4 w-4 text-[var(--accent-telemetry)]" />
          <span>Allowlisted System Maintenance</span>
        </div>

        {maintOutput ? (
          <GlassCard className="border-[var(--accent-telemetry)]/40 font-mono-num text-xs text-[var(--text-primary)] whitespace-pre-wrap">
            {maintOutput}
          </GlassCard>
        ) : null}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {maintenance.map((task) => (
            <GlassCard key={task.id} className="flex flex-col justify-between gap-3 p-3.5">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-xs text-[var(--text-primary)]">
                    {task.title}
                  </span>
                  <Badge tone="neutral">{task.category}</Badge>
                  {task.requiresElevation ? (
                    <Badge tone="warning">
                      <ShieldAlert className="h-3 w-3" />
                      Admin Helper
                    </Badge>
                  ) : null}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{task.description}</p>
                <div className="flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono-num text-[11px] text-[var(--text-primary)]">
                  <Terminal className="h-3 w-3 text-[var(--accent-telemetry)]" />
                  <span>{task.commandPreview}</span>
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant={task.requiresElevation ? 'outline' : 'primary'}
                  disabled={runningId === task.id}
                  onClick={() => void handleRunMaint(task.id)}
                >
                  {runningId === task.id ? 'Running...' : 'Run Task'}
                </Button>
              </div>
            </GlassCard>
          ))}
        </div>
      </div>
    </div>
  );
}
