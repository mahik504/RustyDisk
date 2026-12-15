import { useEffect, useMemo, useState } from 'react';
import { AppWindow, Power, Search, Trash2 } from 'lucide-react';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { GlassCard } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { formatBytes } from '../lib/format';
import { desktopApi } from '../lib/tauri';
import { useAppStore } from '../store/use-app-store';

export function AppsStartupPage() {
  const { isDesktop, apps, startup, loadAppsAndStartup, launchUninstaller, setStatusBanner } =
    useAppStore();
  const [tab, setTab] = useState<'apps' | 'startup'>('apps');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (isDesktop && apps.length === 0) {
      void loadAppsAndStartup();
    }
  }, [isDesktop, apps.length, loadAppsAndStartup]);

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return apps.filter(
      (a) =>
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.publisher.toLowerCase().includes(q),
    );
  }, [apps, query]);

  const filteredStartup = useMemo(() => {
    const q = query.trim().toLowerCase();
    return startup.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.command.toLowerCase().includes(q),
    );
  }, [startup, query]);

  async function handleUninstall(appId: string) {
    try {
      const msg = await launchUninstaller(appId);
      setStatusBanner(msg);
    } catch (err) {
      setStatusBanner(String(err));
    }
  }

  return (
    <div className="space-y-4 pb-6">
      <GlassCard className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-lg font-bold text-[var(--text-primary)]">
            Applications & Startup Registry
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Enumerates Win32 HKLM / HKCU uninstall entries and Run / StartupApproved login items. Native uninstallers run strictly via verified Registry IDs.
          </p>
        </div>
        <Button variant="secondary" onClick={() => void loadAppsAndStartup()}>
          Refresh Registry
        </Button>
      </GlassCard>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList>
            <TabsTrigger value="apps">Installed Apps ({apps.length})</TabsTrigger>
            <TabsTrigger value="startup">Startup Items ({startup.length})</TabsTrigger>
          </TabsList>

          <div className="relative min-w-[220px] flex-1 max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-[var(--text-secondary)]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search registry entries..."
              className="pl-8"
            />
          </div>
        </div>

        <TabsContent value="apps" className="space-y-2">
          {filteredApps.map((app) => (
            <GlassCard key={app.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <AppWindow className="h-4 w-4 text-[var(--accent-telemetry)]" />
                  <span className="font-semibold text-xs text-[var(--text-primary)]">
                    {app.name}
                  </span>
                  {app.version ? (
                    <Badge tone="neutral" className="font-mono-num">
                      v{app.version}
                    </Badge>
                  ) : null}
                  <Badge tone="telemetry">{app.source}</Badge>
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {app.publisher || 'Unknown publisher'}
                  {app.installLocation ? ` · ${app.installLocation}` : ''}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono-num text-xs font-semibold text-[var(--text-primary)] mr-1">
                  {app.estimatedBytes > 0 ? formatBytes(app.estimatedBytes) : '--'}
                </span>
                {app.installLocation ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void desktopApi.revealPath(app.installLocation)}
                  >
                    Folder
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!app.uninstallString}
                  onClick={() => void handleUninstall(app.id)}
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Uninstall</span>
                </Button>
              </div>
            </GlassCard>
          ))}
        </TabsContent>

        <TabsContent value="startup" className="space-y-2">
          {filteredStartup.map((item) => (
            <GlassCard key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <Power className="h-4 w-4 text-[var(--accent-primary)]" />
                  <span className="font-semibold text-xs text-[var(--text-primary)]">
                    {item.name}
                  </span>
                  <Badge tone="neutral">{item.scope}</Badge>
                  <Badge tone={item.enabled ? 'safe' : 'warning'}>
                    {item.enabled ? 'Enabled' : 'Disabled'}
                  </Badge>
                </div>
                <div className="truncate font-mono-num text-[11px] text-[var(--text-secondary)]">
                  {item.command}
                </div>
              </div>
            </GlassCard>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}
