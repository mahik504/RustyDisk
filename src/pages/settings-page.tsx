import { useState } from 'react';
import { Palette, Plus, ShieldCheck, X } from 'lucide-react';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { GlassCard } from '../components/ui/card';
import { Input } from '../components/ui/input';
import type { RustyThemeId } from '../lib/types';
import { useAppStore } from '../store/use-app-store';

const THEMES: {
  id: RustyThemeId;
  name: string;
  desc: string;
  swatch: [string, string, string];
}[] = [
  {
    id: 'ferrous-obsidian',
    name: 'Ferrous Obsidian',
    desc: 'Brushed dark titanium canvas with molten copper CTA and mercury cyan accents.',
    swatch: ['#0a0d12', '#ff6b35', '#38bdf8'],
  },
  {
    id: 'porcelain-glass',
    name: 'Porcelain Glass (Light)',
    desc: 'High-contrast daylight lab canvas with frosted white panels and burnt forge orange.',
    swatch: ['#f3f5f8', '#d9480f', '#0284c7'],
  },
  {
    id: 'liquid-cobalt',
    name: 'Liquid Cobalt',
    desc: 'Deep navy sapphire slate tuned for long GPU and telemetry sessions.',
    swatch: ['#070b14', '#38bdf8', '#22d3ee'],
  },
  {
    id: 'titanium-graphite',
    name: 'Titanium Graphite',
    desc: 'Muted monochrome tungsten surface paired with amber indicator precision.',
    swatch: ['#0d0e11', '#f59e0b', '#cbd5e1'],
  },
];

export function SettingsPage() {
  const {
    themeId,
    setThemeId,
    exclusions,
    addExclusion,
    removeExclusion,
    telemetryIntervalMs,
    setTelemetryIntervalMs,
    setAboutOpen,
  } = useAppStore();
  const [newRule, setNewRule] = useState('');

  return (
    <div className="space-y-4 pb-6">
      <GlassCard className="space-y-3">
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4 text-[var(--accent-primary)]" />
          <h1 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Ferrous Liquid Theme Engine
          </h1>
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          All four color palettes are native to RustyDisk and preserve contrast ratios across frosted glass cards.
        </p>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {THEMES.map((theme) => {
            const active = themeId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => setThemeId(theme.id)}
                className={`flex flex-col justify-between gap-2 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]/80'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 hover:border-[var(--accent-telemetry)]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-semibold text-[var(--text-primary)]">
                    {theme.name}
                  </span>
                  <div className="flex items-center gap-1">
                    {theme.swatch.map((hex) => (
                      <span
                        key={hex}
                        style={{ backgroundColor: hex }}
                        className="h-4 w-4 rounded-full border border-white/20"
                      />
                    ))}
                  </div>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{theme.desc}</p>
              </button>
            );
          })}
        </div>
      </GlassCard>

      <GlassCard className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
              Scan Path Exclusions
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Substrings or paths skipped during Explorer & Duplicate scans. Critical system directories remain permanently protected by the Rust safety boundary.
            </p>
          </div>
          <Badge tone="safe">
            <ShieldCheck className="h-3 w-3" />
            Protected Core Active
          </Badge>
        </div>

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
          />
          <Button type="submit" variant="primary">
            <Plus className="h-3.5 w-3.5" />
            <span>Add Rule</span>
          </Button>
        </form>

        <div className="flex flex-wrap gap-2">
          {exclusions.map((rule) => (
            <span
              key={rule}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 font-mono-num text-xs text-[var(--text-primary)]"
            >
              <span>{rule}</span>
              <button
                type="button"
                aria-label={`Remove ${rule}`}
                onClick={() => removeExclusion(rule)}
                className="text-[var(--text-secondary)] hover:text-[var(--semantic-danger)] cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      </GlassCard>

      <GlassCard className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-semibold text-[var(--text-primary)]">
            Telemetry Polling & Application Info
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Local polling interval never transmits any system metrics outside your device.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={telemetryIntervalMs}
            onChange={(e) => setTelemetryIntervalMs(Number(e.target.value))}
            className="h-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-mono-num text-[var(--text-primary)]"
          >
            <option value={1000}>1,000 ms (Responsive)</option>
            <option value={2000}>2,000 ms (Default)</option>
            <option value={5000}>5,000 ms (Low Overhead)</option>
          </select>
          <Button variant="outline" onClick={() => setAboutOpen(true)}>
            About RustyDisk
          </Button>
        </div>
      </GlassCard>
    </div>
  );
}
