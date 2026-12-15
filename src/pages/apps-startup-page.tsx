import { useEffect, useMemo, useState } from 'react';
import { AppWindow, Power, Search, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatBytes } from '@/lib/format';
import { desktopApi } from '@/lib/tauri';
import { useAppStore } from '@/store/use-app-store';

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
        !q || a.name.toLowerCase().includes(q) || a.publisher.toLowerCase().includes(q),
    );
  }, [apps, query]);

  const filteredStartup = useMemo(() => {
    const q = query.trim().toLowerCase();
    return startup.filter(
      (s) =>
        !q || s.name.toLowerCase().includes(q) || s.command.toLowerCase().includes(q),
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
    <div className="space-y-5 pb-8">
      <Card className="glass-panel border-border py-5">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="font-editorial text-2xl font-normal tracking-tight">
              Applications & Startup Registry
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Enumerates Win32 HKLM / HKCU uninstall entries and Run / StartupApproved login items.
              Native uninstallers launch strictly via verified Registry IDs.
            </CardDescription>
          </div>
          <Button type="button" variant="outline" onClick={() => void loadAppsAndStartup()}>
            Refresh Registry
          </Button>
        </CardHeader>
      </Card>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="apps">Installed Apps ({apps.length})</TabsTrigger>
            <TabsTrigger value="startup">Startup Items ({startup.length})</TabsTrigger>
          </TabsList>

          <div className="relative max-w-xs min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search registry entries..."
              className="rounded-xl pl-9"
            />
          </div>
        </div>

        <TabsContent value="apps">
          <Card className="os-window overflow-hidden border-border py-0">
            <div className="divide-y divide-border">
              {filteredApps.map((app) => (
                <div
                  key={app.id}
                  className="flex flex-wrap items-center justify-between gap-4 bg-card px-5 py-4 transition-colors hover:bg-secondary/40"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <AppWindow className="h-4 w-4 text-muted-foreground" />
                      <span className="text-xs font-medium text-foreground">{app.name}</span>
                      {app.version ? (
                        <Badge variant="outline" className="font-mono-num">
                          v{app.version}
                        </Badge>
                      ) : null}
                      <Badge variant="secondary">{app.source}</Badge>
                    </div>
                    <div className="truncate text-[11px] text-muted-foreground">
                      {app.publisher || 'Unknown publisher'}
                      {app.installLocation ? ` · ${app.installLocation}` : ''}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono-num mr-1 text-xs font-semibold text-foreground">
                      {app.estimatedBytes > 0 ? formatBytes(app.estimatedBytes) : '--'}
                    </span>
                    {app.installLocation ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void desktopApi.revealPath(app.installLocation)}
                      >
                        Folder
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={!app.uninstallString}
                      onClick={() => void handleUninstall(app.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Uninstall</span>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="startup">
          <Card className="os-window overflow-hidden border-border py-0">
            <div className="divide-y divide-border">
              {filteredStartup.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 bg-card px-5 py-4 transition-colors hover:bg-secondary/40"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Power className="h-4 w-4 text-muted-foreground" />
                      <span className="text-xs font-medium text-foreground">{item.name}</span>
                      <Badge variant="outline">{item.scope}</Badge>
                      <Badge variant={item.enabled ? 'secondary' : 'outline'}>
                        {item.enabled ? 'Enabled' : 'Disabled'}
                      </Badge>
                    </div>
                    <div className="font-mono-num truncate text-[11px] text-muted-foreground">
                      {item.command}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
