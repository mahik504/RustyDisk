import { useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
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
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sliders,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import type { WorkspacePageId } from '../../lib/types';
import { useAppStore } from '../../store/use-app-store';

gsap.registerPlugin(useGSAP);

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
    label: 'Developer & Telemetry',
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

export function AppSidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}) {
  const { page, setPage, sidebarCollapsed, toggleSidebar } = useAppStore();
  const navRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.rusty-nav-item', {
          x: -8,
          opacity: 0,
          duration: 0.28,
          stagger: 0.015,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        });
      });
      return () => mm.revert();
    },
    { scope: navRef },
  );

  const renderNavContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col justify-between overflow-y-auto px-2 py-3">
      <div className="space-y-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed ? (
              <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                {group.label}
              </div>
            ) : null}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = page === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setPage(item.id);
                      onCloseMobile?.();
                    }}
                    title={collapsed ? item.title : undefined}
                    className={cn(
                      'rusty-nav-item flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-telemetry)]',
                      active
                        ? 'border-l-2 border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/55 hover:text-[var(--text-primary)]',
                      collapsed && 'justify-center px-0',
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-4 w-4 shrink-0',
                        active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-secondary)]',
                      )}
                    />
                    {!collapsed ? <span className="truncate">{item.title}</span> : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={toggleSidebar}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="mt-4 hidden items-center justify-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] md:flex cursor-pointer"
      >
        {collapsed ? (
          <PanelLeftOpen className="h-3.5 w-3.5" />
        ) : (
          <>
            <PanelLeftClose className="h-3.5 w-3.5" />
            <span>Collapse sidebar</span>
          </>
        )}
      </button>
    </div>
  );

  return (
    <>
      <aside
        ref={navRef}
        className={cn(
          'hidden shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface)]/75 backdrop-blur-md transition-[width] duration-200 md:flex',
          sidebarCollapsed ? 'w-[60px]' : 'w-[228px]',
        )}
      >
        {renderNavContent(sidebarCollapsed)}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-[240px] flex-col border-r border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl">
            {renderNavContent(false)}
          </aside>
        </div>
      ) : null}
    </>
  );
}
