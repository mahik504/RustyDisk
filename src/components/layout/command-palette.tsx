import { useEffect, useMemo, useState } from 'react';
import { Search, ArrowRight, RefreshCw, Palette } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Input } from '../ui/input';
import { NAV_GROUPS } from './app-sidebar';
import type { RustyThemeId } from '../../lib/types';
import { useAppStore } from '../../store/use-app-store';

interface PaletteAction {
  id: string;
  title: string;
  group: string;
  run: () => void;
}

export function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setPage,
    setThemeId,
    runAnalyze,
    selectedRoot,
    setAboutOpen,
  } = useAppStore();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!commandPaletteOpen) setQuery('');
  }, [commandPaletteOpen]);

  const actions = useMemo<PaletteAction[]>(() => {
    const list: PaletteAction[] = [];
    for (const group of NAV_GROUPS) {
      for (const item of group.items) {
        list.push({
          id: `nav-${item.id}`,
          title: `Open ${item.title}`,
          group: group.label,
          run: () => setPage(item.id),
        });
      }
    }
    list.push({
      id: 'act-scan-drive',
      title: `Scan ${selectedRoot} Storage Tree`,
      group: 'Quick Actions',
      run: () => {
        setPage('explorer');
        void runAnalyze(selectedRoot);
      },
    });
    const themes: [RustyThemeId, string][] = [
      ['ferrous-obsidian', 'Theme: Ferrous Obsidian'],
      ['porcelain-glass', 'Theme: Porcelain Glass (Light)'],
      ['liquid-cobalt', 'Theme: Liquid Cobalt'],
      ['titanium-graphite', 'Theme: Titanium Graphite'],
    ];
    for (const [id, title] of themes) {
      list.push({
        id: `theme-${id}`,
        title,
        group: 'Appearance',
        run: () => setThemeId(id),
      });
    }
    list.push({
      id: 'act-about',
      title: 'About RustyDisk & MIT License',
      group: 'Application',
      run: () => setAboutOpen(true),
    });
    return list;
  }, [selectedRoot, setAboutOpen, setPage, setThemeId, runAnalyze]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) => a.title.toLowerCase().includes(q) || a.group.toLowerCase().includes(q),
    );
  }, [actions, query]);

  return (
    <Dialog open={commandPaletteOpen} onOpenChange={setCommandPaletteOpen}>
      <DialogContent className="p-0 overflow-hidden w-[min(92vw,520px)]">
        <DialogHeader className="sr-only">
          <DialogTitle>Command Palette</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-2.5 border-b border-[var(--border-hairline)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--accent-telemetry)] shrink-0" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to workspace, scan drive, or switch theme..."
            className="border-0 bg-transparent px-0 text-sm focus:border-0"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && filtered[0]) {
                filtered[0].run();
                setCommandPaletteOpen(false);
              }
            }}
          />
        </div>
        <div className="max-h-[340px] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-[var(--text-secondary)]">
              No matching workspaces or commands for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.run();
                  setCommandPaletteOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  {item.id.startsWith('theme-') ? (
                    <Palette className="h-3.5 w-3.5 text-[var(--accent-telemetry)]" />
                  ) : item.id.startsWith('act-') ? (
                    <RefreshCw className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  ) : (
                    <ArrowRight className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                  )}
                  <span className="font-medium text-[var(--text-primary)]">{item.title}</span>
                </div>
                <span className="text-[11px] text-[var(--text-secondary)]">{item.group}</span>
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
