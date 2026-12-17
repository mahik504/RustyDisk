import { MorphIcon } from 'morphicons/react';
import {
  Activity,
  AppWindow,
  BrainCircuit,
  Code2,
  CopyCheck,
  FileBox,
  FolderTree,
  Gamepad2,
  History,
  Info,
  LayoutDashboard,
  Monitor,
  Moon,
  Search,
  Settings,
  Sliders,
  Sparkles,
  Sun,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { formatBytes } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { ThemeMode, WorkspacePageId } from '@/lib/types';
import { useAppStore } from '@/store/use-app-store';

interface NavGroup {
  label: string;
  items: { id: WorkspacePageId; title: string; icon: LucideIcon }[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Storage',
    items: [
      { id: 'overview', title: 'Overview', icon: LayoutDashboard },
      { id: 'explorer', title: 'Disk Explorer', icon: FolderTree },
      { id: 'cleanup', title: 'Deep Cleanup & Privacy', icon: Sparkles },
      { id: 'large-files', title: 'Large Files', icon: FileBox },
      { id: 'duplicates', title: 'Duplicate Files', icon: CopyCheck },
    ],
  },
  {
    label: 'Developer & Hardware',
    items: [
      { id: 'dev-vault', title: 'Developer Vault', icon: Code2 },
      { id: 'ai-models', title: 'AI Models & Agents', icon: BrainCircuit },
      { id: 'gaming-hub', title: 'Gaming Hub', icon: Gamepad2 },
      { id: 'monitor', title: 'System Monitor', icon: Activity },
    ],
  },
  {
    label: 'Windows & System',
    items: [
      { id: 'apps-startup', title: 'Apps & Startup', icon: AppWindow },
      { id: 'tuning', title: 'Tuning & Maintenance', icon: Sliders },
      { id: 'history', title: 'History & Audit', icon: History },
      { id: 'settings', title: 'Settings', icon: Settings },
    ],
  },
];

const THEME_MODES: Array<{ id: ThemeMode; label: string; icon: LucideIcon }> = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
];

// 24x24 single-stroke chevron vectors for spring morphing on rail collapse/expand
const CHEVRON_LEFT_D = 'M15 6L9 12L15 18';
const CHEVRON_RIGHT_D = 'M9 6L15 12L9 18';

export function AppSidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}) {
  const {
    page,
    setPage,
    sidebarCollapsed,
    toggleSidebar,
    themeMode,
    setThemeMode,
    setCommandPaletteOpen,
    setAboutOpen,
    runAnalyze,
    analyzing,
    selectedRoot,
    devVault,
    aiModels,
    gamingHub,
  } = useAppStore();

  function badgeForItem(id: WorkspacePageId): string | null {
    if (id === 'dev-vault' && devVault) {
      return formatBytes(devVault.totalProjectBytes + devVault.totalCacheBytes);
    }
    if (id === 'ai-models' && aiModels) {
      return formatBytes(aiModels.totalModelBytes + aiModels.totalAgentCacheBytes);
    }
    if (id === 'gaming-hub' && gamingHub) {
      return formatBytes(gamingHub.totalInstallBytes + gamingHub.totalShaderBytes);
    }
    return null;
  }

  const renderRailContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col justify-between p-2">
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        {/* Rail Header */}
        <div
          className={cn(
            'flex items-center',
            collapsed ? 'justify-center py-0.5' : 'justify-between px-1.5 py-0.5',
          )}
        >
          {!collapsed ? (
            <span className="font-mono-num text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
              Workspaces
            </span>
          ) : null}

          {onCloseMobile ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={onCloseMobile}
              aria-label="Close workspace navigation"
              className="text-muted-foreground hover:text-foreground md:hidden"
            >
              <X className="h-4 w-4" />
            </Button>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={toggleSidebar}
                  aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <MorphIcon
                    icon={collapsed ? CHEVRON_RIGHT_D : CHEVRON_LEFT_D}
                    size={15}
                    strokeWidth={1.8}
                    reducedMotion="user"
                  />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">
                {collapsed ? 'Expand rail' : 'Collapse rail'}
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {/* Mobile/Collapsed Search Shortcut */}
        {!collapsed ? (
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="rig-well flex h-8 w-full items-center justify-between px-2.5 text-[11.5px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground md:hidden"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>Command search...</span>
            </span>
            <kbd className="font-mono-num rounded border border-border bg-card px-1.5 py-0.5 text-[10px]">
              Ctrl K
            </kbd>
          </button>
        ) : (
          <div className="flex justify-center">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={() => setCommandPaletteOpen(true)}
                  aria-label="Search workspace"
                  className="h-8 w-8 rounded-md"
                >
                  <Search className="h-3.5 w-3.5 text-primary" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">Command Palette (Ctrl+K)</TooltipContent>
            </Tooltip>
          </div>
        )}

        {/* Navigation Groups */}
        <nav aria-label="Primary workspaces" className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-0.5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {!collapsed ? (
                <div className="mb-1 px-2 text-[10px] font-medium tracking-[0.09em] text-muted-foreground uppercase">
                  {group.label}
                </div>
              ) : (
                <Separator className="my-1.5 opacity-60" />
              )}

              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = page === item.id;
                  const sizeChip = badgeForItem(item.id);
                  const btn = (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setPage(item.id);
                        onCloseMobile?.();
                      }}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 rounded-md border-l-2 px-2 py-1.5 text-[12.5px] transition-none',
                        collapsed ? 'justify-center border-l-0 px-0 py-1.5' : '',
                        active
                          ? 'border-l-primary bg-card font-medium text-foreground shadow-xs'
                          : 'border-l-transparent text-muted-foreground hover:bg-card/60 hover:text-foreground',
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0',
                            active ? 'text-primary' : 'text-muted-foreground',
                          )}
                          strokeWidth={active ? 2 : 1.7}
                        />
                        {!collapsed ? <span className="truncate">{item.title}</span> : null}
                      </span>
                      {!collapsed && sizeChip ? (
                        <span
                          aria-hidden="true"
                          className="font-mono-num shrink-0 text-[10px] text-muted-foreground"
                        >
                          {sizeChip}
                        </span>
                      ) : null}
                    </button>
                  );

                  if (collapsed) {
                    return (
                      <Tooltip key={item.id}>
                        <TooltipTrigger asChild>{btn}</TooltipTrigger>
                        <TooltipContent side="right">{item.title}</TooltipContent>
                      </Tooltip>
                    );
                  }
                  return btn;
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Dock Section */}
      <div className="mt-2 space-y-2 border-t border-border pt-2.5">
        {!collapsed ? (
          <>
            <div
              role="group"
              aria-label="Color appearance"
              className="rig-well grid grid-cols-3 gap-0.5 p-0.5"
            >
              {THEME_MODES.map((mode) => {
                const ModeIcon = mode.icon;
                const active = themeMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setThemeMode(mode.id)}
                    className={cn(
                      'flex items-center justify-center gap-1 rounded py-1 text-[11px] font-medium transition-none',
                      active
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <ModeIcon className="h-3 w-3 shrink-0" />
                    <span>{mode.label}</span>
                  </button>
                );
              })}
            </div>

            <Button
              type="button"
              variant="default"
              size="default"
              disabled={analyzing}
              onClick={() => {
                setPage('explorer');
                void runAnalyze(selectedRoot);
                onCloseMobile?.();
              }}
              className="h-8 w-full rounded-md font-medium"
            >
              {analyzing ? `Scanning ${selectedRoot}...` : `Analyze ${selectedRoot}`}
            </Button>

            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="flex w-full items-center justify-between rounded px-2 py-1 text-[11px] text-muted-foreground hover:bg-card hover:text-foreground"
            >
              <span className="flex items-center gap-1.5">
                <Info className="h-3 w-3 text-primary" />
                <span>About RustyDisk</span>
              </span>
              <span className="font-mono-num">v1.0.0</span>
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center gap-1.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setAboutOpen(true)}
                  aria-label="About RustyDisk"
                >
                  <Info className="h-4 w-4 text-primary" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">About RustyDisk (v1.0.0)</TooltipContent>
            </Tooltip>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          'hidden shrink-0 border-r border-border bg-background-subtle transition-[width] duration-150 md:flex md:flex-col',
          sidebarCollapsed ? 'w-[58px]' : 'w-[238px]',
        )}
      >
        {renderRailContent(sidebarCollapsed)}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-64 flex-col border-r border-border bg-background-subtle">
            {renderRailContent(false)}
          </aside>
        </div>
      ) : null}
    </>
  );
}
