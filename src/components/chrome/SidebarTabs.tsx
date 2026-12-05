import { Columns2, Cpu, Moon, PanelLeftClose, Plus, Settings, Sun, X } from 'lucide-react';
import { PINNED_ESSENTIALS, WORKSPACES } from '../../data/browserSeed';
import { BrowserSettings, BrowserTab, WorkspaceId } from '../../types/browser';
import { FaviconIcon } from '../FaviconIcon';
import { KestrelLogo } from '../KestrelLogo';

interface SidebarTabsProps {
  tabs: BrowserTab[];
  activeTabId: string;
  secondaryTabId: string | null;
  activeWorkspace: WorkspaceId;
  settings: BrowserSettings;
  onSelectWorkspace: (id: WorkspaceId) => void;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: (url?: string) => void;
  onOpenInSplit: (tabId: string) => void;
  onCollapseSidebar: () => void;
  onToggleTheme: () => void;
  onNavigateUrl: (url: string) => void;
}

export function SidebarTabs({
  tabs,
  activeTabId,
  secondaryTabId,
  activeWorkspace,
  settings,
  onSelectWorkspace,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onOpenInSplit,
  onCollapseSidebar,
  onToggleTheme,
  onNavigateUrl,
}: SidebarTabsProps) {
  const workspaceTabs = tabs.filter((t) => t.workspaceId === activeWorkspace);

  return (
    <aside className="w-[248px] shrink-0 h-full flex flex-col bg-zinc-100/90 dark:bg-[#101319] border-r border-zinc-200 dark:border-zinc-800/90 select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-2 px-3.5 h-12 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <KestrelLogo className="w-4 h-4 shrink-0" />
          <span className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
            Kestrel
          </span>
        </div>

        <button
          type="button"
          onClick={onCollapseSidebar}
          title="Collapse sidebar (Alt+S)"
          aria-label="Collapse sidebar"
          className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-zinc-800/70 transition-colors"
        >
          <PanelLeftClose className="w-4 h-4" />
        </button>
      </div>

      {/* Workspace Switcher */}
      <div className="px-3 pb-3">
        <div className="grid grid-cols-3 gap-0.5 p-1 bg-zinc-200/70 dark:bg-[#171B23] border border-zinc-200 dark:border-zinc-800 rounded-lg">
          {WORKSPACES.map((ws) => (
            <button
              key={ws.id}
              type="button"
              onClick={() => onSelectWorkspace(ws.id)}
              title={ws.description}
              className={`px-1.5 py-1 text-[11px] font-medium rounded-md transition-colors truncate ${
                activeWorkspace === ws.id
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {ws.label}
            </button>
          ))}
        </div>
      </div>

      {/* Pinned Essentials Grid */}
      <div className="px-3 pb-3">
        <div className="grid grid-cols-2 gap-1.5">
          {PINNED_ESSENTIALS.map((pin) => (
            <button
              key={pin.id}
              type="button"
              onClick={() => onNavigateUrl(pin.url)}
              className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-white/80 dark:bg-[#161A22] border border-zinc-200/80 dark:border-zinc-800/80 hover:border-zinc-300 dark:hover:border-zinc-700 text-left transition-colors min-w-0"
            >
              <FaviconIcon kind={pin.faviconKind} url={pin.url} className="w-3.5 h-3.5 shrink-0" />
              <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate">
                {pin.title}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="mx-3 border-t border-zinc-200 dark:border-zinc-800/80 mb-2" />

      {/* Tab List */}
      <div className="flex-1 overflow-y-auto px-2.5 space-y-0.5">
        <div className="flex items-center justify-between px-1.5 py-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
          <span>{WORKSPACES.find((w) => w.id === activeWorkspace)?.label} Tabs</span>
          <span className="font-mono tabular-nums">{workspaceTabs.length}</span>
        </div>

        {workspaceTabs.map((t) => {
          const isPrimary = t.id === activeTabId;
          const isSecondary = t.id === secondaryTabId;

          return (
            <div
              key={t.id}
              style={
                isPrimary
                  ? {
                      borderColor: 'var(--chrome-tab-active-border)',
                      boxShadow: '0 0 8px var(--chrome-tab-active-glow)',
                    }
                  : undefined
              }
              className={`group flex items-center gap-2 px-2.5 py-2 rounded-lg transition-colors cursor-pointer ${
                isPrimary
                  ? 'bg-white dark:bg-[#1B202A] text-zinc-900 dark:text-zinc-50 border shadow-xs'
                  : isSecondary
                    ? 'bg-[#1A73E8]/8 dark:bg-[#8AB4F8]/10 text-zinc-900 dark:text-zinc-100 border border-[#1A73E8]/25'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-100 border border-transparent'
              }`}
              onClick={() => onSelectTab(t.id)}
            >
              <FaviconIcon
                kind={t.faviconKind}
                url={t.url}
                faviconUrl={t.faviconUrl}
                className={`w-3.5 h-3.5 shrink-0 ${t.suspended ? 'opacity-45' : ''}`}
              />
              <span
                className={`flex-1 text-xs font-medium truncate ${
                  t.suspended ? 'opacity-55 italic' : ''
                }`}
              >
                {t.title}
              </span>

              {t.suspended && !isPrimary && (
                <Moon className="w-3 h-3 text-zinc-400 shrink-0 group-hover:hidden" />
              )}

              <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                {!isPrimary && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenInSplit(t.id);
                    }}
                    title="Open side-by-side in Split View"
                    aria-label="Open in Split View"
                    className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
                  >
                    <Columns2 className="w-3 h-3" />
                  </button>
                )}
                {tabs.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(t.id);
                    }}
                    title="Close tab"
                    aria-label={`Close ${t.title}`}
                    className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-500 dark:text-zinc-400 hover:text-red-500 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => onNewTab('volt://newtab')}
          className="w-full flex items-center gap-2 px-2.5 py-2 mt-1 rounded-lg text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/50 transition-colors"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
          <span>New Tab</span>
        </button>
      </div>

      {/* Bottom Utility Strip */}
      <div className="p-2.5 border-t border-zinc-200 dark:border-zinc-800/80 flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => onNavigateUrl('volt://processes')}
          title="Process & Memory Architecture"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60 transition-colors whitespace-nowrap shrink-0"
        >
          <Cpu className="w-3.5 h-3.5" />
          <span>Processes</span>
        </button>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onNavigateUrl('volt://settings')}
            title="Browser Preferences"
            aria-label="Browser Preferences"
            className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60 transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            title={settings.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle color theme"
            className="p-1.5 rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60 transition-colors"
          >
            {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </aside>
  );
}
