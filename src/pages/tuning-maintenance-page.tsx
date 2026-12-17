import { useEffect, useState } from 'react';
import { ShieldAlert, Sliders, Terminal, Wrench } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { useAppStore } from '@/store/use-app-store';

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
    <div className="space-y-6 pb-8">
      <Card className="rig-panel border-border py-5">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="font-display text-2xl font-semibold tracking-tight">
              Windows Optimization & System Maintenance
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Transparent, reversible Windows developer/storage/privacy tweaks and allowlisted
              native maintenance utilities. Zero fake registry or RAM snake oil.
            </CardDescription>
          </div>
          <Button type="button" variant="outline" onClick={() => void loadTuningAndMaintenance()}>
            Refresh State
          </Button>
        </CardHeader>
      </Card>

      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Sliders className="h-4 w-4 text-muted-foreground" />
          <span>Verifiable Windows Tweaks</span>
        </div>

        <div className="rig-well grid grid-cols-1 gap-px overflow-hidden bg-border lg:grid-cols-2">
          {tuning.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-4 bg-card p-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-foreground">{item.title}</span>
                  <Badge variant="outline">{item.category}</Badge>
                  <Badge variant={item.risk === 'Safe' ? 'secondary' : 'outline'}>
                    {item.risk}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">{item.description}</p>
                <div className="text-[11px] text-muted-foreground">Impact: {item.impact}</div>
              </div>
              <Switch
                checked={item.applied}
                disabled={!item.supported}
                onCheckedChange={(checked) => void toggleTuning(item.id, checked)}
                aria-label={item.title}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Wrench className="h-4 w-4 text-muted-foreground" />
          <span>Allowlisted System Maintenance</span>
        </div>

        {maintOutput ? (
          <Card className="rig-panel border-border p-4 font-mono-num text-xs whitespace-pre-wrap text-foreground">
            {maintOutput}
          </Card>
        ) : null}

        <div className="rig-well grid grid-cols-1 gap-px overflow-hidden bg-border md:grid-cols-2">
          {maintenance.map((task) => (
            <div key={task.id} className="flex flex-col justify-between gap-4 bg-card p-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-foreground">{task.title}</span>
                  <Badge variant="outline">{task.category}</Badge>
                  {task.requiresElevation ? (
                    <Badge variant="outline">
                      <ShieldAlert className="h-3 w-3" />
                      <span>Admin Helper</span>
                    </Badge>
                  ) : null}
                </div>
                <p className="text-xs text-muted-foreground">{task.description}</p>
                <div className="font-mono-num flex items-center gap-2 rounded-xl border border-border bg-background/70 px-3 py-1.5 text-[11px] text-foreground">
                  <Terminal className="h-3.5 w-3.5 text-muted-foreground" />
                  <span>{task.commandPreview}</span>
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant={task.requiresElevation ? 'outline' : 'default'}
                  disabled={runningId === task.id}
                  onClick={() => void handleRunMaint(task.id)}
                >
                  {runningId === task.id ? 'Running...' : 'Run Task'}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
