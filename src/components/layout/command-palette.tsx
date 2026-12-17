import { RefreshCw, Search, ShieldCheck, SunMoon } from 'lucide-react';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '@/components/ui/command';
import { useAppStore } from '@/store/use-app-store';
import { NAV_GROUPS } from './app-sidebar';

export function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setPage,
    runAnalyze,
    runDevVaultScan,
    runAiModelsScan,
    selectedRoot,
    resolvedMode,
    setThemeMode,
  } = useAppStore();

  const closeAnd = (fn: () => void) => {
    setCommandPaletteOpen(false);
    fn();
  };

  return (
    <CommandDialog
      open={commandPaletteOpen}
      onOpenChange={setCommandPaletteOpen}
      title="RustyDisk Command Palette"
      description="Jump to any storage inspector, cleanup workflow, or system action."
      className="rig-modal max-w-xl"
    >
      <CommandInput placeholder="Jump to workspace, run NTFS scan, toggle theme..." />
      <CommandList className="max-h-[360px]">
        <CommandEmpty>No matching workspace or system action found.</CommandEmpty>

        <CommandGroup heading="Quick Actions">
          <CommandItem
            value={`Analyze Drive ${selectedRoot}`}
            onSelect={() =>
              closeAnd(() => {
                setPage('explorer');
                void runAnalyze(selectedRoot);
              })
            }
          >
            <Search className="h-4 w-4 text-primary" />
            <span>Analyze Drive ({selectedRoot})</span>
            <CommandShortcut>Scan</CommandShortcut>
          </CommandItem>
          <CommandItem
            value="Rescan Developer Vault Build Caches"
            onSelect={() =>
              closeAnd(() => {
                setPage('dev-vault');
                void runDevVaultScan();
              })
            }
          >
            <RefreshCw className="h-4 w-4 text-muted-foreground" />
            <span>Rescan Developer Vault Build Caches</span>
          </CommandItem>
          <CommandItem
            value="Rescan AI Models and Guarded Agents"
            onSelect={() =>
              closeAnd(() => {
                setPage('ai-models');
                void runAiModelsScan();
              })
            }
          >
            <ShieldCheck className="h-4 w-4 text-muted-foreground" />
            <span>Rescan AI Models & Guarded Agents</span>
          </CommandItem>
          <CommandItem
            value="Toggle Silicon Rig Dark and Cyanotype Vellum Light Theme"
            onSelect={() =>
              closeAnd(() => setThemeMode(resolvedMode === 'dark' ? 'light' : 'dark'))
            }
          >
            <SunMoon className="h-4 w-4 text-muted-foreground" />
            <span>
              Switch to {resolvedMode === 'dark' ? 'Cyanotype Vellum Light' : 'Silicon Rig Dark'} Mode
            </span>
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />

        {NAV_GROUPS.map((group) => (
          <CommandGroup key={group.label} heading={group.label}>
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <CommandItem
                  key={item.id}
                  value={`${group.label} ${item.title}`}
                  onSelect={() => closeAnd(() => setPage(item.id))}
                >
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <span>{item.title}</span>
                  <CommandShortcut>{group.label}</CommandShortcut>
                </CommandItem>
              );
            })}
          </CommandGroup>
        ))}
      </CommandList>
    </CommandDialog>
  );
}
