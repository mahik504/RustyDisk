import {
  Activity,
  AppWindow,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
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
  } = useAppStore();

  const renderRailContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col justify-between p-2.5">
      <div className="flex min-h-0 flex-1 flex-col gap-1.5">
        {/* Top Brand + Collapse Row */}
        <div
          className={cn(
            'flex items-center',
            collapsed ? 'justify-center' : 'justify-between px-1',
          )}
        >
          {!collapsed ? (
            <button
              type="button"
              onClick={() => {
                setPage('overview');
                onCloseMobile?.();
              }}
              className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-85"
            >
              <img
                src="/rustydisk-logo.svg"
                alt="RustyDisk"
                className="h-6 w-6 rounded-[7px]"
                draggable={false}
              />
              <div className="leading-tight">
                <div className="text-[13.5px] font-semibold tracking-tight text-foreground">
                  RustyDisk
                </div>
                <div className="font-mono-num text-[10px] text-muted-foreground">OS Storage</div>
              </div>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setPage('overview')}
              aria-label="RustyDisk Overview"
              className="transition-opacity hover:opacity-85"
            >
              <img
                src="/rustydisk-logo.svg"
                alt="RustyDisk"
                className="h-6 w-6 rounded-[7px]"
                draggable={false}
              />
            </button>
          )}

          {!collapsed ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={onCloseMobile ?? toggleSidebar}
              aria-label="Collapse sidebar"
              className="text-muted-foreground hover:text-foreground"
            >
              {onCloseMobile ? <X className="h-4 w-4 md:hidden" /> : <ChevronLeft className="h-4 w-4" />}
            </Button>
          ) : null}
        </div>

        {/* Utility Search Trigger */}
        {!collapsed ? (
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="flex h-9 w-full items-center justify-between rounded-xl border border-border/80 bg-background/50 px-3 text-xs text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span>Search...</span>
            </span>
            <kbd className="font-mono-num rounded-md border border-border bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">
              Ctrl K
            </kbd>
          </button>
        ) : (
          <div className="flex flex-col items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={toggleSidebar}
                  aria-label="Expand sidebar"
                  className="text-muted-foreground hover:text-foreground"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">Expand sidebar</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={() => setCommandPaletteOpen(true)}
                  aria-label="Search workspace"
                >
                  <Search className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">Command Palette (Ctrl+K)</TooltipContent>
            </Tooltip>
          </div>
        )}

        {/* Navigation Sections */}
        <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {!collapsed ? (
                <div className="mb-0.5 px-2.5 text-[10px] font-medium tracking-[0.06em] text-muted-foreground uppercase">
                  {group.label}
                </div>
              ) : (
                <Separator className="my-1 opacity-50" />
              )}

              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = page === item.id;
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
                        'rusty-nav-item flex w-full items-center gap-2 rounded-lg px-2.5 py-1 text-[12.5px]',
                        collapsed ? 'justify-center px-0 py-1.5' : '',
                        active
                          ? 'bg-primary text-primary-foreground font-medium shadow-xs'
                          : 'text-muted-foreground hover:bg-foreground/6 hover:text-foreground',
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" strokeWidth={active ? 2 : 1.75} />
                      {!collapsed ? <span className="truncate">{item.title}</span> : null}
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
        </div>
      </div>

      {/* Bottom Dock Section: 3-Way Light/Dark/System Switcher + Analyze CTA + About */}
      <div className="mt-2 space-y-2.5 pt-2">
        <Separator className="opacity-60" />

        {!collapsed ? (
          <>
            <div
              role="group"
              aria-label="Color appearance"
              className="grid grid-cols-3 gap-1 rounded-xl border border-border/80 bg-background/50 p-1"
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
                      'flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition-colors',
                      active
                        ? 'bg-primary text-primary-foreground shadow-xs'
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
              className="w-full rounded-xl font-medium"
            >
              {analyzing ? `Scanning ${selectedRoot}...` : `Analyze ${selectedRoot}`}
            </Button>

            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
            >
              <span className="flex items-center gap-1.5">
                <Info className="h-3 w-3" />
                <span>About RustyDisk</span>
              </span>
              <span className="font-mono-num">v3.0.0</span>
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
                  <Info className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">About RustyDisk</TooltipContent>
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
          'shell-island hidden shrink-0 transition-[width] duration-200 md:my-2 md:ml-3 md:flex md:flex-col',
          sidebarCollapsed ? 'w-[72px]' : 'w-[258px]',
        )}
      >
        {renderRailContent(sidebarCollapsed)}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex p-2 md:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="shell-island relative z-10 flex h-full w-64 flex-col">
            {renderRailContent(false)}
          </aside>
        </div>
      ) : null}
    </>
  );
}
