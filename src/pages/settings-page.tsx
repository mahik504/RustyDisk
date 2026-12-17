import { useState } from 'react';
import { Monitor, Moon, Plus, ShieldCheck, Sun, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { ThemeMode } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/use-app-store';

const APPEARANCES: Array<{
  id: ThemeMode;
  title: string;
  desc: string;
  bgSwatch: string;
  accentSwatch: string;
  icon: typeof Sun;
}> = [
  {
    id: 'dark',
    title: 'Silicon Rig (Dark)',
    desc: 'Anodized slate steel canvas (#101318) with Oxidized Rust Copper primary markers and high-contrast tabular numerals.',
    bgSwatch: '#101318',
    accentSwatch: '#E06D3B',
    icon: Moon,
  },
  {
    id: 'light',
    title: 'Cyanotype Vellum (Light)',
    desc: 'Drafting paper canvas (#EEF2F6) with crisp ledger surfaces and Blueprint Cobalt accents.',
    bgSwatch: '#EEF2F6',
    accentSwatch: '#1D5FD6',
    icon: Sun,
  },
  {
    id: 'system',
    title: 'System Preference',
    desc: 'Automatically follows your Windows OS light or dark mode setting.',
    bgSwatch: '#475569',
    accentSwatch: '#4EA8DE',
    icon: Monitor,
  },
];

export function SettingsPage() {
  const {
    themeMode,
    setThemeMode,
    exclusions,
    addExclusion,
    removeExclusion,
    telemetryIntervalMs,
    setTelemetryIntervalMs,
    setAboutOpen,
  } = useAppStore();
  const [newRule, setNewRule] = useState('');

  return (
    <div className="space-y-5 pb-8">
      <Card className="rig-panel border-border py-5">
        <CardHeader className="pb-3">
          <CardTitle className="font-display text-2xl font-semibold tracking-tight">
            Appearance & Metrology Theme
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground">
            Switch between Silicon Rig (Dark) and Cyanotype Vellum (Light) workbench skins.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rig-well grid grid-cols-1 gap-px overflow-hidden bg-border md:grid-cols-3">
            {APPEARANCES.map((mode) => {
              const Icon = mode.icon;
              const active = themeMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setThemeMode(mode.id)}
                  className={cn(
                    'flex flex-col justify-between gap-3 border-t-2 bg-card p-4 text-left transition-colors',
                    active
                      ? 'border-t-primary bg-secondary/80'
                      : 'border-t-transparent hover:bg-secondary/45',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                      <Icon className={cn('h-4 w-4', active ? 'text-primary' : 'text-muted-foreground')} />
                      <span>{mode.title}</span>
                    </span>
                    <span className="flex items-center -space-x-1">
                      <span
                        style={{ backgroundColor: mode.bgSwatch }}
                        className="h-4 w-4 rounded-full border border-border"
                      />
                      <span
                        style={{ backgroundColor: mode.accentSwatch }}
                        className="h-4 w-4 rounded-full border border-border"
                      />
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">{mode.desc}</p>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card className="rig-panel border-border py-5">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle className="font-display text-sm font-semibold">
              Scan Path Exclusions
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Paths ignored by Explorer and Duplicate scans. Critical system directories remain
              enforced read-only by Rust path policy.
            </CardDescription>
          </div>
          <Badge variant="outline">
            <ShieldCheck className="h-3 w-3 text-primary" />
            <span>Protected Core Active</span>
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addExclusion(newRule);
              setNewRule('');
            }}
            className="flex gap-2"
          >
            <Input
              value={newRule}
              onChange={(e) => setNewRule(e.target.value)}
              placeholder="e.g. C:\Windows\WinSxS or node_modules"
              className="rounded-md"
            />
            <Button type="submit" variant="default">
              <Plus className="h-3.5 w-3.5" />
              <span>Add Rule</span>
            </Button>
          </form>

          <div className="flex flex-wrap gap-2">
            {exclusions.map((rule) => (
              <span
                key={rule}
                className="font-mono-num rig-well inline-flex items-center gap-2 px-3 py-1 text-xs text-foreground"
              >
                <span>{rule}</span>
                <button
                  type="button"
                  aria-label={`Remove ${rule}`}
                  onClick={() => removeExclusion(rule)}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="rig-panel border-border py-5">
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-foreground">
              Telemetry Polling & Diagnostics
            </h2>
            <p className="text-xs text-muted-foreground">
              All hardware counters sample strictly in-memory on device. Zero network egress.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={String(telemetryIntervalMs)}
              onValueChange={(value) => setTelemetryIntervalMs(Number(value))}
            >
              <SelectTrigger className="font-mono-num h-9 w-[195px] rounded-md text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1000" className="font-mono-num text-xs">
                  1,000 ms (Responsive)
                </SelectItem>
                <SelectItem value="2000" className="font-mono-num text-xs">
                  2,000 ms (Default)
                </SelectItem>
                <SelectItem value="5000" className="font-mono-num text-xs">
                  5,000 ms (Low Overhead)
                </SelectItem>
              </SelectContent>
            </Select>
            <Button type="button" variant="outline" onClick={() => setAboutOpen(true)}>
              About RustyDisk
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
