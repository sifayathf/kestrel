import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppWindow,
  ArrowRight,
  Bookmark,
  BookOpen,
  Clock,
  Columns2,
  Cpu,
  Eye,
  EyeOff,
  Gauge,
  Maximize2,
  Minus,
  Moon,
  PanelLeft,
  Plus,
  Search,
  Settings,
  Shield,
  Sun,
} from 'lucide-react';
import { ViewportRect } from '../../lib/kestrelBridge';
import { BookmarkItem, BrowserSettings, BrowserTab, HistoryEntry } from '../../types/browser';
import { FaviconIcon } from '../FaviconIcon';

type ScopeFilter = 'All' | 'Menu' | 'Tabs' | 'Bookmarks' | 'History';

interface CommandItem {
  id: string;
  label: string;
  subtitle?: string;
  group: 'Menu' | 'Tabs' | 'Bookmarks' | 'History';
  dividerBefore?: boolean;
  faviconKind?: BrowserTab['faviconKind'];
  shortcut?: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  tabs: BrowserTab[];
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  settings: BrowserSettings;
  splitView: boolean;
  onClose: () => void;
  onSelectTab: (tabId: string) => void;
  onNavigate: (url: string) => void;
  onNewTab: (url?: string) => void;
  onNewWindow: () => void;
  onNewIncognitoWindow: () => void;
  onToggleSplitView: () => void;
  onToggleReaderMode: () => void;
  onToggleSidebar: () => void;
  onToggleBookmarkBar: () => void;
  onToggleBookmark: () => void;
  onBookmarkAllTabs?: () => void;
  onReopenClosedTab?: () => void;
  canReopenClosedTab?: boolean;
  onOpenDevTools?: () => void;
  onToggleTheme: () => void;
  onTogglePerformanceMode: () => void;
  onSuspendBackground: () => void;
  zoomLevel: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onToggleFullscreen: () => void;
  onOpenFind: () => void;
  onMenuRectChange?: (rect: ViewportRect | null) => void;
}

export function CommandPalette({
  open,
  tabs,
  bookmarks,
  history,
  settings,
  splitView,
  onClose,
  onSelectTab,
  onNavigate,
  onNewTab,
  onNewWindow,
  onNewIncognitoWindow,
  onToggleSplitView,
  onToggleReaderMode,
  onToggleSidebar,
  onToggleBookmarkBar,
  onToggleBookmark,
  onBookmarkAllTabs,
  onReopenClosedTab,
  canReopenClosedTab = false,
  onOpenDevTools,
  onToggleTheme,
  onTogglePerformanceMode,
  onSuspendBackground,
  zoomLevel,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onToggleFullscreen,
  onOpenFind,
  onMenuRectChange,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<ScopeFilter>('Menu');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setScope('Menu');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    } else {
      onMenuRectChange?.(null);
    }
  }, [open, onMenuRectChange]);

  useEffect(() => {
    if (!open || !containerRef.current) return;
    const report = () => {
      if (!containerRef.current) return;
      const r = containerRef.current.getBoundingClientRect();
      onMenuRectChange?.({ x: r.left, y: r.top, width: r.width, height: r.height });
    };
    report();
    const ro = new ResizeObserver(report);
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [open, scope, query, onMenuRectChange]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open, onClose]);

  const items = useMemo<CommandItem[]>(() => {
    const actionItems: CommandItem[] = [
      {
        id: 'act-new-tab',
        label: 'New tab',
        group: 'Menu',
        shortcut: 'Alt+T',
        run: () => onNewTab('volt://newtab'),
      },
      {
        id: 'act-new-window',
        label: 'New window',
        group: 'Menu',
        shortcut: 'Alt+N',
        run: onNewWindow,
      },
      {
        id: 'act-new-incognito',
        label: 'New Incognito window',
        group: 'Menu',
        shortcut: 'Ctrl+Shift+N',
        run: onNewIncognitoWindow,
      },
      ...(onReopenClosedTab && canReopenClosedTab
        ? [
            {
              id: 'act-reopen-tab',
              label: 'Reopen closed tab',
              group: 'Menu' as const,
              shortcut: 'Ctrl+Shift+T',
              run: onReopenClosedTab,
            },
          ]
        : []),
      {
        id: 'act-history',
        label: 'History',
        group: 'Menu',
        dividerBefore: true,
        run: () => onNavigate('volt://history'),
      },
      {
        id: 'act-bookmarks',
        label: 'Bookmarks and lists',
        group: 'Menu',
        run: () => onNavigate('volt://bookmarks'),
      },
      {
        id: 'act-bookmark-bar',
        label: settings.showBookmarkBar ? 'Hide bookmarks bar' : 'Show bookmarks bar',
        group: 'Menu',
        shortcut: '⌘Shift+B',
        run: onToggleBookmarkBar,
      },
      {
        id: 'act-bookmark-page',
        label: 'Bookmark this tab',
        group: 'Menu',
        shortcut: 'Ctrl+D',
        run: onToggleBookmark,
      },
      ...(onBookmarkAllTabs
        ? [
            {
              id: 'act-bookmark-all',
              label: 'Bookmark all tabs',
              group: 'Menu' as const,
              shortcut: 'Ctrl+Shift+D',
              run: onBookmarkAllTabs,
            },
          ]
        : []),
      {
        id: 'act-find',
        label: 'Find in page',
        group: 'Menu',
        dividerBefore: true,
        shortcut: 'Ctrl+F',
        run: onOpenFind,
      },
      {
        id: 'act-split',
        label: splitView ? 'Close split view' : 'Split view',
        group: 'Menu',
        shortcut: '⌘\\',
        run: onToggleSplitView,
      },
      {
        id: 'act-reader',
        label: 'Reader mode',
        group: 'Menu',
        run: onToggleReaderMode,
      },
      {
        id: 'act-sidebar',
        label: settings.sidebarCollapsed ? 'Show tab sidebar' : 'Collapse tab sidebar',
        group: 'Menu',
        shortcut: 'Alt+S',
        run: onToggleSidebar,
      },
      {
        id: 'act-theme',
        label: settings.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
        group: 'Menu',
        run: onToggleTheme,
      },
      {
        id: 'act-perf-mode',
        label:
          (settings.performanceMode ?? 'frugal') === 'performance'
            ? 'Performance Mode: ON (Switch to Frugal RAM)'
            : 'Frugal RAM Mode: ON (Switch to Performance)',
        group: 'Menu',
        dividerBefore: true,
        shortcut: (settings.performanceMode ?? 'frugal') === 'performance' ? 'Perf' : 'Frugal',
        run: onTogglePerformanceMode,
      },
      {
        id: 'act-suspend',
        label: 'Hibernate background tabs',
        group: 'Menu',
        run: onSuspendBackground,
      },
      {
        id: 'act-processes',
        label: 'Task manager & memory',
        group: 'Menu',
        dividerBefore: true,
        run: () => onNavigate('volt://processes'),
      },
      ...(onOpenDevTools
        ? [
            {
              id: 'act-devtools',
              label: 'Developer tools',
              group: 'Menu' as const,
              shortcut: 'F12',
              run: onOpenDevTools,
            },
          ]
        : []),
      {
        id: 'act-settings',
        label: 'Settings',
        group: 'Menu',
        run: () => onNavigate('volt://settings'),
      },
    ];

    const tabItems: CommandItem[] = tabs.map((t, index) => ({
      id: `tab-${t.id}`,
      label: t.title,
      subtitle: t.suspended ? 'Hibernated' : `${t.memoryMb.toFixed(1)} MB`,
      group: 'Tabs',
      dividerBefore: index === 0,
      faviconKind: t.faviconKind,
      run: () => onSelectTab(t.id),
    }));

    const folderNameMap = new Map(
      bookmarks.filter((b) => b.isFolder).map((f) => [f.id, f.title]),
    );
    const bookmarkItems: CommandItem[] = bookmarks
      .filter((bm) => !bm.isFolder)
      .map((bm, index) => ({
        id: `bm-${bm.id}`,
        label: bm.title,
        subtitle: bm.folderId ? `${folderNameMap.get(bm.folderId) ?? 'Folder'} · ${bm.domain}` : bm.domain,
        group: 'Bookmarks',
        dividerBefore: index === 0,
        faviconKind: bm.faviconKind,
        run: () => onNavigate(bm.url),
      }));

    const historyItems: CommandItem[] = history.map((entry, index) => ({
      id: `hist-${entry.id}`,
      label: entry.title,
      subtitle: entry.visitedAt,
      group: 'History',
      dividerBefore: index === 0,
      faviconKind: entry.faviconKind,
      run: () => onNavigate(entry.url),
    }));

    const all = [...actionItems, ...tabItems, ...bookmarkItems, ...historyItems];
    const scoped = scope === 'All' ? all : all.filter((item) => item.group === scope);
    const q = query.trim().toLowerCase();
    if (!q) return scoped.slice(0, 80);
    return scoped
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          (item.subtitle?.toLowerCase().includes(q) ?? false) ||
          item.group.toLowerCase().includes(q),
      )
      .slice(0, 80);
  }, [
    tabs,
    bookmarks,
    history,
    settings.sidebarCollapsed,
    settings.showBookmarkBar,
    settings.theme,
    settings.performanceMode,
    splitView,
    scope,
    query,
    onSelectTab,
    onNewTab,
    onNewWindow,
    onNewIncognitoWindow,
    onToggleSplitView,
    onToggleReaderMode,
    onToggleSidebar,
    onToggleBookmarkBar,
    onToggleBookmark,
    onBookmarkAllTabs,
    onReopenClosedTab,
    canReopenClosedTab,
    onOpenDevTools,
    onToggleTheme,
    onTogglePerformanceMode,
    onSuspendBackground,
    onOpenFind,
    onNavigate,
  ]);

  if (!open) return null;

  const safeIndex = Math.min(selectedIndex, Math.max(0, items.length - 1));

  const renderActionIcon = (id: string) => {
    switch (id) {
      case 'act-new-tab':
        return <Plus className="w-4 h-4 text-zinc-500 dark:text-zinc-300" />;
      case 'act-new-window':
        return <AppWindow className="w-4 h-4 text-zinc-500 dark:text-zinc-300" />;
      case 'act-new-incognito':
        return <Shield className="w-4 h-4 text-violet-500 dark:text-violet-400" />;
      case 'act-bookmarks':
      case 'act-bookmark-page':
        return <Bookmark className="w-4 h-4 text-zinc-500 dark:text-zinc-300" />;
      case 'act-history':
        return <Clock className="w-4 h-4 text-zinc-500 dark:text-zinc-300" />;
      case 'act-bookmark-bar':
        return settings.showBookmarkBar ? (
          <EyeOff className="w-4 h-4 text-zinc-500 dark:text-zinc-300" />
        ) : (
          <Eye className="w-4 h-4 text-zinc-500 dark:text-zinc-300" />
        );
      case 'act-find':
        return <Search className="w-4 h-4 text-zinc-500 dark:text-zinc-300" />;
      case 'act-split':
        return <Columns2 className="w-4 h-4 text-zinc-500 dark:text-zinc-300" />;
      case 'act-reader':
        return <BookOpen className="w-4 h-4 text-zinc-500 dark:text-zinc-300" />;
      case 'act-sidebar':
        return <PanelLeft className="w-4 h-4 text-zinc-500 dark:text-zinc-300" />;
      case 'act-theme':
        return settings.theme === 'dark' ? (
          <Sun className="w-4 h-4 text-zinc-500 dark:text-zinc-300" />
        ) : (
          <Moon className="w-4 h-4 text-zinc-500 dark:text-zinc-300" />
        );
      case 'act-perf-mode':
        return (
          <Gauge
            className={`w-4 h-4 ${
              (settings.performanceMode ?? 'frugal') === 'performance'
                ? 'text-amber-500 dark:text-amber-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          />
        );
      case 'act-suspend':
        return <Moon className="w-4 h-4 text-zinc-500 dark:text-zinc-300" />;
      case 'act-processes':
        return <Cpu className="w-4 h-4 text-zinc-500 dark:text-zinc-300" />;
      case 'act-settings':
        return <Settings className="w-4 h-4 text-zinc-500 dark:text-zinc-300" />;
      default:
        return <ArrowRight className="w-4 h-4 text-zinc-500 dark:text-zinc-300" />;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = items[safeIndex];
      if (target) {
        target.run();
        onClose();
      } else if (query.trim()) {
        onNavigate(`volt://search?q=${encodeURIComponent(query.trim())}`);
        onClose();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div
      ref={containerRef}
      role="menu"
      aria-label="Browser menu and command palette"
      onKeyDown={handleKeyDown}
      className="absolute right-0 top-full mt-1.5 w-[336px] max-h-[calc(100vh-88px)] flex flex-col rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-[#222327] shadow-[0_6px_24px_rgba(0,0,0,0.16)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.55)] overflow-hidden z-50"
    >
      {/* Compact Command Search */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-zinc-200/80 dark:border-zinc-700/70">
        <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelectedIndex(0);
          }}
          placeholder="Search menu, tabs, bookmarks, history..."
          className="flex-1 min-w-0 bg-transparent text-[13px] leading-[1.4] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
        />
      </div>

      {/* Chrome-style Zoom Row */}
      {!query.trim() && (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-zinc-200/80 dark:border-zinc-700/70">
          <span className="text-[13px] text-zinc-800 dark:text-zinc-200">Zoom</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onZoomOut}
              disabled={zoomLevel <= 0.25}
              title="Zoom out (Ctrl+-)"
              aria-label="Zoom out"
              className="w-7 h-7 flex items-center justify-center rounded-md border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-40 transition-colors"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onResetZoom}
              title="Reset zoom (Ctrl+0)"
              className="min-w-[48px] h-7 px-1.5 flex items-center justify-center rounded-md text-[12px] font-mono tabular-nums text-zinc-700 dark:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              {Math.round(zoomLevel * 100)}%
            </button>
            <button
              type="button"
              onClick={onZoomIn}
              disabled={zoomLevel >= 3.0}
              title="Zoom in (Ctrl+=)"
              aria-label="Zoom in"
              className="w-7 h-7 flex items-center justify-center rounded-md border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-40 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <div className="w-px h-4 bg-zinc-200 dark:bg-zinc-700 mx-0.5" />
            <button
              type="button"
              onClick={() => {
                onToggleFullscreen();
                onClose();
              }}
              title="Full screen (F11)"
              aria-label="Toggle full screen"
              className="w-7 h-7 flex items-center justify-center rounded-md text-zinc-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Menu List */}
      <div className="flex-1 overflow-y-auto py-1.5">
        {items.length === 0 ? (
          <button
            type="button"
            onClick={() => {
              onNavigate(`volt://search?q=${encodeURIComponent(query.trim())}`);
              onClose();
            }}
            className="w-full flex items-center justify-between px-3.5 py-2 text-left text-[13px] leading-[1.4] text-zinc-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <span className="truncate py-[1px]">Search Volt Index for &ldquo;{query}&rdquo;</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
        ) : (
          items.map((item, idx) => {
            const active = idx === safeIndex;
            return (
              <div key={item.id}>
                {item.dividerBefore && scope === 'All' && !query.trim() && (
                  <div className="my-1 border-t border-zinc-200/80 dark:border-zinc-700/70" />
                )}
                <button
                  type="button"
                  role="menuitem"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-1.5 text-left transition-colors ${
                    active
                      ? 'bg-black/[0.06] dark:bg-white/[0.10] text-zinc-900 dark:text-zinc-50'
                      : 'text-zinc-800 dark:text-zinc-200 hover:bg-black/[0.05] dark:hover:bg-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-4 h-4 flex items-center justify-center shrink-0">
                      {item.faviconKind ? (
                        <FaviconIcon kind={item.faviconKind} className="w-3.5 h-3.5" />
                      ) : (
                        renderActionIcon(item.id)
                      )}
                    </div>
                    <span className="text-[13px] font-normal leading-[1.45] py-[1px] truncate">
                      {item.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.subtitle && (
                      <span className="text-[11px] leading-[1.4] text-zinc-500 dark:text-zinc-400 truncate max-w-[96px]">
                        {item.subtitle}
                      </span>
                    )}
                    {item.shortcut && (
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {item.shortcut}
                      </span>
                    )}
                  </div>
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Scope Tabs (All / Menu / Tabs / Bookmarks / History) */}
      <div className="flex items-center justify-between gap-0.5 px-2 py-1.5 border-t border-zinc-200/80 dark:border-zinc-700/70 bg-zinc-50/90 dark:bg-[#1b1c20] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {(['All', 'Menu', 'Tabs', 'Bookmarks', 'History'] as ScopeFilter[]).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => {
              setScope(tab);
              setSelectedIndex(0);
              inputRef.current?.focus();
            }}
            className={`flex-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 text-center ${
              scope === tab
                ? 'bg-[#1A73E8]/15 dark:bg-[#8AB4F8]/20 text-[#1A73E8] dark:text-[#A78BFA]'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>
    </div>
  );
}


