import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { BookmarkBar } from './components/chrome/BookmarkBar';
import { SidebarTabs } from './components/chrome/SidebarTabs';
import { TopTabStrip } from './components/chrome/TopTabStrip';
import { TopToolbar } from './components/chrome/TopToolbar';
import { FaviconIcon } from './components/FaviconIcon';
import { KestrelLogo } from './components/KestrelLogo';
import { PageRenderer } from './components/pages/PageRenderer';
import {
  isInternalUrl,
  isNativeHost,
  sendToHost,
  subscribeHostEvents,
  SystemMemorySnapshot,
  ViewportRect,
} from './lib/kestrelBridge';
import {
  BOOKMARKS,
  DEFAULT_SETTINGS,
  DISPATCH_ARTICLES,
  INITIAL_DOWNLOADS,
  INITIAL_HISTORY,
  INITIAL_TABS,
} from './data/browserSeed';
import {
  BookmarkItem,
  BrowserSettings,
  BrowserTab,
  BrowserWindowSession,
  DownloadItem,
  HistoryEntry,
  ShieldLevel,
  WorkspaceId,
} from './types/browser';

function resolvePageMetadata(url: string): {
  title: string;
  faviconKind: BrowserTab['faviconKind'];
  memoryMb: number;
  threads: number;
  gpuMb: number;
  blockedTrackers: number;
} {
  if (url === 'volt://newtab') {
    return {
      title: 'Start Page',
      faviconKind: 'volt',
      memoryMb: 11.2,
      threads: 1,
      gpuMb: 2.0,
      blockedTrackers: 0,
    };
  }
  if (url === 'volt://history') {
    return {
      title: 'Browsing History',
      faviconKind: 'volt',
      memoryMb: 13.4,
      threads: 2,
      gpuMb: 2.8,
      blockedTrackers: 0,
    };
  }
  if (url === 'volt://bookmarks') {
    return {
      title: 'Saved Bookmarks',
      faviconKind: 'volt',
      memoryMb: 12.9,
      threads: 2,
      gpuMb: 2.6,
      blockedTrackers: 0,
    };
  }
  if (url === 'volt://dispatch') {
    return {
      title: 'Volt Dispatch — Engineering Essays',
      faviconKind: 'dispatch',
      memoryMb: 39.4,
      threads: 5,
      gpuMb: 16.4,
      blockedTrackers: 9,
    };
  }
  if (url.startsWith('volt://dispatch/')) {
    const slug = url.replace('volt://dispatch/', '');
    const article = DISPATCH_ARTICLES.find((a) => a.id === slug);
    return {
      title: article ? article.title : 'Volt Dispatch Article',
      faviconKind: 'dispatch',
      memoryMb: 21.8,
      threads: 3,
      gpuMb: 10.2,
      blockedTrackers: 4,
    };
  }
  if (url.startsWith('https://docs.rs')) {
    const crate = url.replace('https://docs.rs/', '').split('/')[0] || 'crate';
    return {
      title: `${crate} — Rust Crate Documentation`,
      faviconKind: 'docs',
      memoryMb: 27.9,
      threads: 3,
      gpuMb: 6.1,
      blockedTrackers: 2,
    };
  }
  if (url.startsWith('https://github.com/volt-browser')) {
    return {
      title: 'volt-browser/volt: Parallel Rust engine',
      faviconKind: 'github',
      memoryMb: 54.1,
      threads: 5,
      gpuMb: 14.0,
      blockedTrackers: 6,
    };
  }
  if (url === 'volt://processes') {
    return {
      title: 'Process & Memory Architecture',
      faviconKind: 'process',
      memoryMb: 14.8,
      threads: 2,
      gpuMb: 3.1,
      blockedTrackers: 0,
    };
  }
  if (url === 'volt://settings') {
    return {
      title: 'Browser Preferences',
      faviconKind: 'settings',
      memoryMb: 12.6,
      threads: 2,
      gpuMb: 2.4,
      blockedTrackers: 0,
    };
  }
  if (url.startsWith('volt://search')) {
    const q = decodeURIComponent(url.split('q=')[1] || '');
    return {
      title: q ? `Search: ${q}` : 'Volt Search',
      faviconKind: 'volt',
      memoryMb: 18.4,
      threads: 2,
      gpuMb: 4.5,
      blockedTrackers: 0,
    };
  }
  try {
    const host = new URL(url).hostname;
    return {
      title: host,
      faviconKind: 'web',
      memoryMb: 31.2,
      threads: 4,
      gpuMb: 9.8,
      blockedTrackers: 7,
    };
  } catch {
    return {
      title: url,
      faviconKind: 'web',
      memoryMb: 24.0,
      threads: 3,
      gpuMb: 6.0,
      blockedTrackers: 3,
    };
  }
}

export default function App() {
  const [windows, setWindows] = useState<BrowserWindowSession[]>([
    {
      id: 'win-1',
      tabs: INITIAL_TABS,
      activeWorkspace: 'engineering',
      primaryTabId: INITIAL_TABS[0].id,
      secondaryTabId: null,
      focusedPane: 'primary',
    },
  ]);
  const [activeWindowIndex, setActiveWindowIndex] = useState(0);
  const [splitRatio, setSplitRatio] = useState<number>(50);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(BOOKMARKS);
  const [history, setHistory] = useState<HistoryEntry[]>(INITIAL_HISTORY);
  const [downloads, setDownloads] = useState<DownloadItem[]>(INITIAL_DOWNLOADS);
  const [settings, setSettings] = useState<BrowserSettings>(DEFAULT_SETTINGS);
  const [commandOpen, setCommandOpen] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const [focusOmniboxTrigger, setFocusOmniboxTrigger] = useState(0);
  const [windowMode, setWindowMode] = useState<'maximized' | 'restored' | 'minimized' | 'closed'>('maximized');
  const [lastActiveWindowMode, setLastActiveWindowMode] = useState<'maximized' | 'restored'>('maximized');
  const [systemMemory, setSystemMemory] = useState<SystemMemorySnapshot | null>(null);
  const [toolbarOverlayOpen, setToolbarOverlayOpen] = useState(false);
  const [overlayRect, setOverlayRect] = useState<ViewportRect | null>(null);
  const [bookmarkBarOverlayRect, setBookmarkBarOverlayRect] = useState<ViewportRect | null>(null);
  const [hydratedFromHost, setHydratedFromHost] = useState(!isNativeHost());
  const [pendingRestore, setPendingRestore] = useState<{
    windows: BrowserWindowSession[];
    activeWindowIndex: number;
  } | null>(null);
  const [rememberStartupChoice, setRememberStartupChoice] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const hydratedRef = useRef(false);
  const handleNewTabRef = useRef<(initialUrl?: string) => void>(() => {});
  const restorePopupRef = useRef<HTMLDivElement>(null);
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const primaryPaneRef = useRef<HTMLDivElement>(null);
  const secondaryPaneRef = useRef<HTMLDivElement>(null);
  const draggingSplitRef = useRef(false);

  const safeWindowIndex = Math.min(activeWindowIndex, Math.max(0, windows.length - 1));
  const currentWindow = windows[safeWindowIndex];
  const { tabs, activeWorkspace, primaryTabId, secondaryTabId, focusedPane } = currentWindow;

  const updateActiveWindow = useCallback(
    (updater: (win: BrowserWindowSession) => BrowserWindowSession) => {
      setWindows((prev) =>
        prev.map((win, idx) => (idx === safeWindowIndex ? updater(win) : win)),
      );
    },
    [safeWindowIndex],
  );

  // Sync dark mode class, color scheme, omnibox border, active tab glow, and gradient on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-volt-scheme', settings.colorScheme);
    root.setAttribute('data-omnibox-border', settings.omniboxBorder);
    const resolvedTabGlow =
      settings.activeTabGlow && settings.activeTabGlow !== 'same'
        ? settings.activeTabGlow
        : settings.omniboxBorder;
    root.setAttribute('data-tab-glow', resolvedTabGlow);
    const gradId = settings.activeTabGradient ?? 'none';
    root.setAttribute('data-tab-gradient', gradId);
    if (gradId === 'custom') {
      const from = settings.customGradientFrom || '#1e1b4b';
      const to = settings.customGradientTo || '#0e7490';
      root.style.setProperty('--chrome-tab-active-bg', `linear-gradient(90deg, ${from} 0%, ${to} 100%)`);
      root.style.setProperty('--chrome-tab-active-cap-left', from);
      root.style.setProperty('--chrome-tab-active-cap-right', to);
    } else {
      root.style.removeProperty('--chrome-tab-active-bg');
      root.style.removeProperty('--chrome-tab-active-cap-left');
      root.style.removeProperty('--chrome-tab-active-cap-right');
    }
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [
    settings.theme,
    settings.colorScheme,
    settings.omniboxBorder,
    settings.activeTabGlow,
    settings.activeTabGradient,
    settings.customGradientFrom,
    settings.customGradientTo,
  ]);

  const triggerLoadSweep = useCallback(() => {
    setIsNavigating(true);
    setTimeout(() => setIsNavigating(false), 180);
  }, []);

  const recordHistory = useCallback(
    (url: string, title: string, faviconKind: BrowserTab['faviconKind']) => {
      if (currentWindow.incognito) return;
      if (url === 'volt://newtab' || url === 'volt://history' || url === 'volt://bookmarks') return;
      setHistory((prev) => {
        if (prev[0]?.url === url) return prev;
        return [
          {
            id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            title,
            url,
            faviconKind,
            visitedAt: 'Just now',
          },
          ...prev.slice(0, 49),
        ];
      });
    },
    [currentWindow.incognito],
  );

  const primaryTab = tabs.find((t) => t.id === primaryTabId) || tabs[0];
  const secondaryTab = secondaryTabId ? tabs.find((t) => t.id === secondaryTabId) || null : null;
  const focusedTab =
    focusedPane === 'secondary' && secondaryTab ? secondaryTab : primaryTab;

  const updateSettings = useCallback((patch: Partial<BrowserSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectWorkspace = useCallback(
    (ws: WorkspaceId) => {
      updateActiveWindow((win) => {
        const firstInWs = win.tabs.find((t) => t.workspaceId === ws);
        if (!firstInWs) return { ...win, activeWorkspace: ws };
        const nextTabs = firstInWs.suspended
          ? win.tabs.map((t) => {
              if (t.id !== firstInWs.id) return t;
              const meta = resolvePageMetadata(firstInWs.url);
              return { ...t, suspended: false, memoryMb: meta.memoryMb, threads: meta.threads, gpuMb: meta.gpuMb };
            })
          : win.tabs;
        return {
          ...win,
          activeWorkspace: ws,
          tabs: nextTabs,
          primaryTabId: firstInWs.id,
          focusedPane: 'primary',
        };
      });
    },
    [updateActiveWindow],
  );

  const handleSelectTab = useCallback(
    (tabId: string) => {
      const target = tabs.find((t) => t.id === tabId);
      if (!target) return;
      if (target.suspended) {
        triggerLoadSweep();
      }
      updateActiveWindow((win) => {
        const currentTarget = win.tabs.find((t) => t.id === tabId);
        if (!currentTarget) return win;
        const nextTabs = currentTarget.suspended
          ? win.tabs.map((t) => {
              if (t.id !== tabId) return t;
              const meta = resolvePageMetadata(currentTarget.url);
              return { ...t, suspended: false, memoryMb: meta.memoryMb, threads: meta.threads, gpuMb: meta.gpuMb };
            })
          : win.tabs;
        return {
          ...win,
          activeWorkspace: currentTarget.workspaceId,
          tabs: nextTabs,
          primaryTabId: win.secondaryTabId === tabId ? win.primaryTabId : tabId,
          focusedPane: win.secondaryTabId === tabId ? 'secondary' : 'primary',
        };
      });
    },
    [tabs, triggerLoadSweep, updateActiveWindow],
  );

  const handleNavigateTab = useCallback(
    (tabId: string, url: string) => {
      const meta = resolvePageMetadata(url);
      triggerLoadSweep();
      recordHistory(url, meta.title, meta.faviconKind);
      if (!isInternalUrl(url)) {
        sendToHost({ type: 'tabNavigate', tabId, url });
      }
      updateActiveWindow((win) => ({
        ...win,
        tabs: win.tabs.map((t) => {
          if (t.id !== tabId) return t;
          const nextHistory = [...t.history.slice(0, t.historyIndex + 1), url];
          return {
            ...t,
            url,
            title: meta.title,
            faviconKind: meta.faviconKind,
            memoryMb: meta.memoryMb,
            threads: meta.threads,
            gpuMb: meta.gpuMb,
            blockedTrackers: meta.blockedTrackers,
            suspended: false,
            history: nextHistory,
            historyIndex: nextHistory.length - 1,
          };
        }),
      }));
    },
    [triggerLoadSweep, recordHistory, updateActiveWindow],
  );

  const handleNewTab = useCallback(
    (url = 'volt://newtab') => {
      const meta = resolvePageMetadata(url);
      const id = `tab-${Date.now()}`;
      recordHistory(url, meta.title, meta.faviconKind);
      updateActiveWindow((win) => {
        const newTab: BrowserTab = {
          id,
          workspaceId: win.activeWorkspace,
          title: meta.title,
          url,
          history: [url],
          historyIndex: 0,
          suspended: false,
          readerMode: false,
          memoryMb: meta.memoryMb,
          threads: meta.threads,
          gpuMb: meta.gpuMb,
          pid: 4200 + Math.floor(Math.random() * 500),
          blockedTrackers: meta.blockedTrackers,
          lastLoadMs: 12,
          faviconKind: meta.faviconKind,
        };
        return {
          ...win,
          tabs: [...win.tabs, newTab],
          primaryTabId: id,
          focusedPane: 'primary',
        };
      });
      triggerLoadSweep();
    },
    [recordHistory, triggerLoadSweep, updateActiveWindow],
  );

  const createWindowSession = useCallback(
    (incognito: boolean) => {
      const meta = resolvePageMetadata('volt://newtab');
      const tabId = `tab-${Date.now()}`;
      const newWin: BrowserWindowSession = {
        id: `win-${Date.now()}`,
        incognito,
        tabs: [
          {
            id: tabId,
            workspaceId: 'engineering',
            title: meta.title,
            url: 'volt://newtab',
            history: ['volt://newtab'],
            historyIndex: 0,
            suspended: false,
            readerMode: false,
            memoryMb: meta.memoryMb,
            threads: meta.threads,
            gpuMb: meta.gpuMb,
            pid: 4300 + Math.floor(Math.random() * 400),
            blockedTrackers: meta.blockedTrackers,
            lastLoadMs: 8,
            faviconKind: meta.faviconKind,
          },
        ],
        activeWorkspace: 'engineering',
        primaryTabId: tabId,
        secondaryTabId: null,
        focusedPane: 'primary',
      };
      const nextIdx = windows.length;
      setWindows((prev) => [...prev, newWin]);
      setActiveWindowIndex(nextIdx);
      setWindowMode((mode) => (mode === 'closed' || mode === 'minimized' ? lastActiveWindowMode : mode));
      triggerLoadSweep();
    },
    [windows.length, lastActiveWindowMode, triggerLoadSweep],
  );

  const handleNewWindow = useCallback(() => createWindowSession(false), [createWindowSession]);
  const handleNewIncognitoWindow = useCallback(() => createWindowSession(true), [createWindowSession]);

  const handleCycleWindow = useCallback(() => {
    if (windows.length <= 1) return;
    setActiveWindowIndex((prev) => (prev + 1) % windows.length);
  }, [windows.length]);

  const handleCloseTab = useCallback(
    (tabId: string) => {
      sendToHost({ type: 'closeTab', tabId });
      updateActiveWindow((win) => {
        if (win.tabs.length <= 1) return win;
        const remaining = win.tabs.filter((t) => t.id !== tabId);
        let nextPrimaryId = win.primaryTabId;
        let nextWorkspace = win.activeWorkspace;
        if (win.primaryTabId === tabId) {
          const sameWs = remaining.find((t) => t.workspaceId === win.activeWorkspace);
          const fallback = sameWs || remaining[0];
          nextPrimaryId = fallback.id;
          nextWorkspace = fallback.workspaceId;
        }
        return {
          ...win,
          tabs: remaining,
          primaryTabId: nextPrimaryId,
          activeWorkspace: nextWorkspace,
          secondaryTabId: win.secondaryTabId === tabId ? null : win.secondaryTabId,
          focusedPane: win.secondaryTabId === tabId ? 'primary' : win.focusedPane,
        };
      });
    },
    [updateActiveWindow],
  );

  const handleBack = useCallback(() => {
    if (focusedTab.historyIndex <= 0) return;
    const nextIdx = focusedTab.historyIndex - 1;
    const targetUrl = focusedTab.history[nextIdx];
    const meta = resolvePageMetadata(targetUrl);
    triggerLoadSweep();
    recordHistory(targetUrl, meta.title, meta.faviconKind);
    if (!isInternalUrl(targetUrl)) {
      sendToHost({ type: 'tabNavigate', tabId: focusedTab.id, url: targetUrl });
    }
    updateActiveWindow((win) => ({
      ...win,
      tabs: win.tabs.map((t) =>
        t.id === focusedTab.id
          ? {
              ...t,
              url: targetUrl,
              title: meta.title,
              faviconKind: meta.faviconKind,
              historyIndex: nextIdx,
              suspended: false,
            }
          : t,
      ),
    }));
  }, [focusedTab, triggerLoadSweep, recordHistory, updateActiveWindow]);

  const handleForward = useCallback(() => {
    if (focusedTab.historyIndex >= focusedTab.history.length - 1) return;
    const nextIdx = focusedTab.historyIndex + 1;
    const targetUrl = focusedTab.history[nextIdx];
    const meta = resolvePageMetadata(targetUrl);
    triggerLoadSweep();
    recordHistory(targetUrl, meta.title, meta.faviconKind);
    if (!isInternalUrl(targetUrl)) {
      sendToHost({ type: 'tabNavigate', tabId: focusedTab.id, url: targetUrl });
    }
    updateActiveWindow((win) => ({
      ...win,
      tabs: win.tabs.map((t) =>
        t.id === focusedTab.id
          ? {
              ...t,
              url: targetUrl,
              title: meta.title,
              faviconKind: meta.faviconKind,
              historyIndex: nextIdx,
              suspended: false,
            }
          : t,
      ),
    }));
  }, [focusedTab, triggerLoadSweep, recordHistory, updateActiveWindow]);

  const handleReorderTabs = useCallback(
    (fromId: string, toId: string) => {
      updateActiveWindow((win) => {
        const fromIndex = win.tabs.findIndex((t) => t.id === fromId);
        const toIndex = win.tabs.findIndex((t) => t.id === toId);
        if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return win;
        const next = [...win.tabs];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, moved);
        return { ...win, tabs: next };
      });
    },
    [updateActiveWindow],
  );

  const handleToggleSuspend = useCallback(
    (tabId: string) => {
      updateActiveWindow((win) => ({
        ...win,
        tabs: win.tabs.map((t) => {
          if (t.id !== tabId) return t;
          if (t.suspended) {
            const meta = resolvePageMetadata(t.url);
            return {
              ...t,
              suspended: false,
              memoryMb: meta.memoryMb,
              threads: meta.threads,
              gpuMb: meta.gpuMb,
            };
          }
          sendToHost({ type: 'suspendTab', tabId });
          return {
            ...t,
            suspended: true,
            memoryMb: 0.2,
            threads: 0,
            gpuMb: 0,
          };
        }),
      }));
    },
    [updateActiveWindow],
  );

  const handleSuspendBackground = useCallback(() => {
    updateActiveWindow((win) => ({
      ...win,
      tabs: win.tabs.map((t) => {
        if (t.id === win.primaryTabId || t.id === win.secondaryTabId) return t;
        sendToHost({ type: 'suspendTab', tabId: t.id });
        return {
          ...t,
          suspended: true,
          memoryMb: 0.2,
          threads: 0,
          gpuMb: 0,
        };
      }),
    }));
  }, [updateActiveWindow]);

  const handleToggleReaderMode = useCallback(
    (tabId: string) => {
      updateActiveWindow((win) => ({
        ...win,
        tabs: win.tabs.map((t) => {
          if (t.id !== tabId) return t;
          const nextEnabled = !t.readerMode;
          if (!isInternalUrl(t.url)) {
            sendToHost({
              type: 'toggleReaderMode',
              tabId,
              enabled: nextEnabled,
              theme: settings.theme,
            });
          }
          return { ...t, readerMode: nextEnabled };
        }),
      }));
    },
    [updateActiveWindow, settings.theme],
  );

  const handleToggleSplitView = useCallback(() => {
    updateActiveWindow((win) => {
      if (win.secondaryTabId) {
        return { ...win, secondaryTabId: null, focusedPane: 'primary' };
      }
      const candidate =
        win.tabs.find((t) => t.id !== win.primaryTabId && t.workspaceId === win.activeWorkspace) ||
        win.tabs.find((t) => t.id !== win.primaryTabId);
      if (candidate) {
        const nextTabs = candidate.suspended
          ? win.tabs.map((t) => {
              if (t.id !== candidate.id) return t;
              const meta = resolvePageMetadata(candidate.url);
              return { ...t, suspended: false, memoryMb: meta.memoryMb, threads: meta.threads, gpuMb: meta.gpuMb };
            })
          : win.tabs;
        return { ...win, tabs: nextTabs, secondaryTabId: candidate.id };
      }
      const meta = resolvePageMetadata('https://docs.rs/tokio/latest/tokio');
      const id = `tab-${Date.now()}`;
      const splitTab: BrowserTab = {
        id,
        workspaceId: win.activeWorkspace,
        title: meta.title,
        url: 'https://docs.rs/tokio/latest/tokio',
        history: ['https://docs.rs/tokio/latest/tokio'],
        historyIndex: 0,
        suspended: false,
        readerMode: false,
        memoryMb: meta.memoryMb,
        threads: meta.threads,
        gpuMb: meta.gpuMb,
        pid: 4299,
        blockedTrackers: meta.blockedTrackers,
        lastLoadMs: 18,
        faviconKind: meta.faviconKind,
      };
      return { ...win, tabs: [...win.tabs, splitTab], secondaryTabId: id };
    });
  }, [updateActiveWindow]);

  const handleOpenInSplit = useCallback(
    (tabId: string) => {
      updateActiveWindow((win) => {
        if (tabId === win.primaryTabId) return win;
        const target = win.tabs.find((t) => t.id === tabId);
        const nextTabs = target?.suspended
          ? win.tabs.map((t) => {
              if (t.id !== tabId) return t;
              const meta = resolvePageMetadata(target.url);
              return { ...t, suspended: false, memoryMb: meta.memoryMb, threads: meta.threads, gpuMb: meta.gpuMb };
            })
          : win.tabs;
        return {
          ...win,
          tabs: nextTabs,
          secondaryTabId: tabId,
          focusedPane: 'secondary',
        };
      });
    },
    [updateActiveWindow],
  );

  const handleToggleBookmark = useCallback(() => {
    const exists = bookmarks.some((b) => !b.isFolder && b.url === focusedTab.url);
    if (exists) {
      setBookmarks((prev) => prev.filter((b) => b.isFolder || b.url !== focusedTab.url));
    } else {
      let domain = focusedTab.url;
      try {
        domain = focusedTab.url.startsWith('volt://')
          ? focusedTab.url
          : new URL(focusedTab.url).hostname;
      } catch {
        domain = focusedTab.url;
      }
      setBookmarks((prev) => [
        {
          id: `bm-${Date.now()}`,
          title: focusedTab.title,
          url: focusedTab.url,
          domain,
          category: 'Saved',
          faviconKind: focusedTab.faviconKind,
        },
        ...prev,
      ]);
    }
  }, [bookmarks, focusedTab]);

  const handleBookmarkToFolder = useCallback(
    (folderId?: string, customTitle?: string) => {
      let domain = focusedTab.url;
      try {
        domain = focusedTab.url.startsWith('volt://')
          ? focusedTab.url
          : new URL(focusedTab.url).hostname;
      } catch {
        domain = focusedTab.url;
      }
      setBookmarks((prev) => {
        const existing = prev.find((b) => !b.isFolder && b.url === focusedTab.url);
        if (existing) {
          return prev.map((b) =>
            b.id === existing.id
              ? { ...b, title: customTitle ?? b.title, folderId }
              : b,
          );
        }
        return [
          {
            id: `bm-${Date.now()}`,
            title: customTitle || focusedTab.title,
            url: focusedTab.url,
            domain,
            category: 'Saved',
            faviconKind: focusedTab.faviconKind,
            folderId,
          },
          ...prev,
        ];
      });
    },
    [focusedTab],
  );

  const handleUpdateBookmark = useCallback(
    (id: string, patch: Partial<Pick<BookmarkItem, 'title' | 'folderId'>>) => {
      setBookmarks((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
    },
    [],
  );

  const handleRemoveBookmark = useCallback((id: string) => {
    setBookmarks((prev) => {
      // Collect id and any descendant folders/bookmarks recursively
      const toRemove = new Set<string>([id]);
      let added = true;
      while (added) {
        added = false;
        for (const item of prev) {
          if (item.folderId && toRemove.has(item.folderId) && !toRemove.has(item.id)) {
            toRemove.add(item.id);
            added = true;
          }
        }
      }
      return prev.filter((b) => !toRemove.has(b.id));
    });
  }, []);

  const handleAddBookmark = useCallback(
    (title: string, url: string, folderId?: string) => {
      let domain = url;
      try {
        domain = url.startsWith('volt://') ? url : new URL(url).hostname;
      } catch {
        domain = url;
      }
      setBookmarks((prev) => [
        {
          id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          title,
          url,
          domain,
          category: 'Saved',
          faviconKind: url.startsWith('volt://') ? 'volt' : 'web',
          folderId,
        },
        ...prev,
      ]);
    },
    [],
  );

  const handleImportFromChrome = useCallback(
    (importBookmarks: boolean, importHistory: boolean) => {
      if (!isNativeHost()) {
        setImportStatus('Chrome import is available in the native Kestrel desktop app.');
        return;
      }
      setImportStatus('Importing from Google Chrome...');
      sendToHost({
        type: 'importFromChrome',
        importBookmarks,
        importHistory,
      });
    },
    [],
  );

  const handleCreateBookmarkFolder = useCallback(
    (name: string, parentFolderId?: string): string => {
      const trimmed = name.trim() || 'New Folder';
      const id = `folder-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      setBookmarks((prev) => [
        ...prev,
        {
          id,
          title: trimmed,
          url: '',
          domain: 'Folder',
          category: 'Folder',
          faviconKind: 'volt',
          isFolder: true,
          folderId: parentFolderId,
        },
      ]);
      return id;
    },
    [],
  );

  const handleTriggerDownload = useCallback((filename: string, sizeMb: number) => {
    setDownloads((prev) => [
      {
        id: `dl-${Date.now()}`,
        filename,
        source: 'github.com/volt-browser',
        sizeMb,
        progress: 100,
        completed: true,
        timestamp: 'Just now',
      },
      ...prev,
    ]);
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleNewIncognitoWindow();
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        updateSettings({ showBookmarkBar: !settings.showBookmarkBar });
      } else if (mod && e.key === '\\') {
        e.preventDefault();
        handleToggleSplitView();
      } else if (mod && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setFocusOmniboxTrigger((n) => n + 1);
      } else if (e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        handleNewTab('volt://newtab');
      } else if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleNewWindow();
      } else if (e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        updateSettings({ sidebarCollapsed: !settings.sidebarCollapsed });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleToggleSplitView,
    handleNewTab,
    handleNewWindow,
    handleNewIncognitoWindow,
    settings.sidebarCollapsed,
    settings.showBookmarkBar,
    updateSettings,
  ]);

  // Split-pane drag divider
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!draggingSplitRef.current || !splitContainerRef.current) return;
      const rect = splitContainerRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitRatio(Math.min(72, Math.max(28, pct)));
    };
    const onMouseUp = () => {
      draggingSplitRef.current = false;
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  const navigateFocusedTab = useCallback(
    (url: string) => {
      handleNavigateTab(focusedTab.id, url);
    },
    [focusedTab.id, handleNavigateTab],
  );

  handleNewTabRef.current = handleNewTab;

  // Native Rust Host IPC Event Subscription
  useEffect(() => {
    if (!isNativeHost()) return;
    const unsub = subscribeHostEvents((ev) => {
      switch (ev.type) {
        case 'initState':
          if (hydratedRef.current) break;
          hydratedRef.current = true;
          setSystemMemory(ev.memory);
          if (ev.state) {
            const loadedSettings = ev.state.settings
              ? { ...DEFAULT_SETTINGS, ...ev.state.settings }
              : DEFAULT_SETTINGS;
            setSettings(loadedSettings);
            if (ev.state.bookmarks?.length) setBookmarks(ev.state.bookmarks);
            if (ev.state.downloads) setDownloads(ev.state.downloads);
            if (ev.state.history) setHistory(ev.state.history);

            const savedWindows: BrowserWindowSession[] =
              ev.state.windows && ev.state.windows.length > 0
                ? ev.state.windows
                : ev.state.tabs && ev.state.tabs.length > 0
                  ? [
                      {
                        id: 'win-1',
                        tabs: ev.state.tabs,
                        activeWorkspace: ev.state.activeWorkspace || 'engineering',
                        primaryTabId: ev.state.activeTabId || ev.state.tabs[0].id,
                        secondaryTabId: null,
                        focusedPane: 'primary',
                      },
                    ]
                  : [];

            const hasMeaningfulSession =
              savedWindows.length > 1 ||
              (savedWindows.length === 1 &&
                (savedWindows[0].tabs.length > 1 ||
                  (savedWindows[0].tabs[0]?.url &&
                    savedWindows[0].tabs[0].url !== 'volt://newtab' &&
                    savedWindows[0].tabs[0].url !== 'kestrel://newtab')));

            if (hasMeaningfulSession) {
              const behavior = loadedSettings.startupBehavior ?? 'ask';
              const targetWinIdx = ev.state.activeWindowIndex ?? 0;
              if (behavior === 'restore') {
                setWindows(savedWindows);
                setActiveWindowIndex(targetWinIdx);
              } else if (behavior === 'ask') {
                setPendingRestore({
                  windows: savedWindows,
                  activeWindowIndex: targetWinIdx,
                });
              }
            }
          }
          setHydratedFromHost(true);
          break;
        case 'memorySnapshot':
          setSystemMemory(ev.memory);
          break;
        case 'tabTitleChanged':
          setWindows((prev) =>
            prev.map((w) => ({
              ...w,
              tabs: w.tabs.map((t) => (t.id === ev.tabId ? { ...t, title: ev.title } : t)),
            })),
          );
          break;
        case 'tabUrlChanged':
          setWindows((prev) =>
            prev.map((w) => ({
              ...w,
              tabs: w.tabs.map((t) => (t.id === ev.tabId ? { ...t, url: ev.url } : t)),
            })),
          );
          break;
        case 'tabLoadingChanged':
          setIsNavigating(ev.loading);
          if (ev.loadMs != null) {
            setWindows((prev) =>
              prev.map((w) => ({
                ...w,
                tabs: w.tabs.map((t) =>
                  t.id === ev.tabId ? { ...t, lastLoadMs: ev.loadMs! } : t,
                ),
              })),
            );
          }
          break;
        case 'trackerBlocked':
          setWindows((prev) =>
            prev.map((w) => ({
              ...w,
              tabs: w.tabs.map((t) =>
                t.id === ev.tabId ? { ...t, blockedTrackers: t.blockedTrackers + ev.delta } : t,
              ),
            })),
          );
          break;
        case 'tabAutoSuspended':
          setWindows((prev) =>
            prev.map((w) => ({
              ...w,
              tabs: w.tabs.map((t) =>
                ev.tabIds.includes(t.id)
                  ? { ...t, suspended: true, memoryMb: 0.2, threads: 0, gpuMb: 0 }
                  : t,
              ),
            })),
          );
          break;
        case 'openNewTab':
          handleNewTabRef.current(ev.url);
          break;
        case 'downloadUpdate':
          setDownloads((prev) => {
            const exists = prev.some((d) => d.id === ev.id);
            const item = {
              id: ev.id,
              filename: ev.filename,
              source: ev.source,
              sizeMb: ev.sizeMb,
              progress: ev.progress,
              completed: ev.completed,
              timestamp: ev.completed ? 'Just now' : `${ev.progress}%`,
              localPath: ev.localPath ?? undefined,
            };
            return exists ? prev.map((d) => (d.id === ev.id ? item : d)) : [item, ...prev];
          });
          break;
        case 'chromeImportResult':
          if (ev.bookmarks.length > 0) {
            setBookmarks((prev) => {
              const existingUrls = new Set(prev.filter((b) => !b.isFolder).map((b) => b.url));
              const existingFolderIds = new Set(prev.filter((b) => b.isFolder).map((b) => b.id));
              const filtered = ev.bookmarks.filter(
                (b) => (b.isFolder && !existingFolderIds.has(b.id)) || (!b.isFolder && !existingUrls.has(b.url)),
              );
              return [...prev, ...filtered];
            });
          }
          if (ev.history.length > 0) {
            setHistory((prev) => {
              const existingUrls = new Set(prev.map((h) => h.url));
              const fresh = ev.history.filter((h) => !existingUrls.has(h.url));
              return [...fresh, ...prev].slice(0, 500);
            });
          }
          setImportStatus(
            ev.error
              ? `Imported ${ev.importedBookmarks} bookmarks, ${ev.importedHistory} history items (${ev.error})`
              : `Successfully imported ${ev.importedBookmarks} bookmarks and ${ev.importedHistory} history items from Chrome.`,
          );
          break;
      }
    });
    sendToHost({ type: 'ready' });
    return unsub;
  }, []);

  // Persist browser state to native Rust config file (debounced) — never persist incognito windows
  useEffect(() => {
    if (!isNativeHost() || !hydratedFromHost || pendingRestore) return;
    const normalWindows = windows.filter((w) => !w.incognito);
    if (normalWindows.length === 0) return;
    const timer = setTimeout(() => {
      const targetWin = normalWindows[Math.min(safeWindowIndex, normalWindows.length - 1)] || normalWindows[0];
      sendToHost({
        type: 'saveState',
        state: {
          settings,
          bookmarks,
          downloads,
          history,
          tabs: targetWin.tabs,
          activeTabId: targetWin.primaryTabId,
          activeWorkspace: targetWin.activeWorkspace,
          windows: normalWindows,
          activeWindowIndex: Math.min(safeWindowIndex, normalWindows.length - 1),
        },
      });
    }, 1500);
    return () => clearTimeout(timer);
  }, [
    hydratedFromHost,
    pendingRestore,
    settings,
    bookmarks,
    downloads,
    history,
    windows,
    safeWindowIndex,
  ]);

  // Sync Windows process priority class when performance mode changes
  useEffect(() => {
    if (!isNativeHost() || !hydratedFromHost) return;
    sendToHost({
      type: 'setPerformanceMode',
      mode: settings.performanceMode ?? 'frugal',
    });
  }, [hydratedFromHost, settings.performanceMode]);

  // Only poll OS-wide memory telemetry while viewing the Processes page
  useEffect(() => {
    if (!isNativeHost() || !hydratedFromHost) return;
    const isProcessesOpen =
      primaryTab.url === 'volt://processes' ||
      primaryTab.url === 'kestrel://processes' ||
      secondaryTab?.url === 'volt://processes' ||
      secondaryTab?.url === 'kestrel://processes';
    if (!isProcessesOpen) return;
    sendToHost({ type: 'requestMemorySnapshot' });
    const id = setInterval(() => {
      sendToHost({ type: 'requestMemorySnapshot' });
    }, 3000);
    return () => clearInterval(id);
  }, [hydratedFromHost, primaryTab.url, secondaryTab?.url]);

  // Sync native child WebView bounds & visibility with viewport panes
  const syncNativeViewport = useCallback(() => {
    if (!isNativeHost()) return;
    const toRect = (el: HTMLDivElement | null): ViewportRect | null => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    };
    const primaryVisible = !primaryTab.suspended && !isInternalUrl(primaryTab.url);
    const secondaryVisible =
      Boolean(secondaryTab) && !secondaryTab!.suspended && !isInternalUrl(secondaryTab!.url);

    const effectiveOverlayRect =
      overlayRect ??
      bookmarkBarOverlayRect ??
      (pendingRestore ? toRect(restorePopupRef.current) : null);

    sendToHost({
      type: 'syncViewport',
      primaryTabId: primaryTab.id,
      primaryUrl: primaryVisible ? primaryTab.url : 'kestrel://internal',
      secondaryTabId: secondaryTab ? secondaryTab.id : null,
      secondaryUrl: secondaryVisible && secondaryTab ? secondaryTab.url : null,
      primaryRect: primaryVisible ? toRect(primaryPaneRef.current) : null,
      secondaryRect: secondaryVisible ? toRect(secondaryPaneRef.current) : null,
      overlayOpen:
        commandOpen || toolbarOverlayOpen || Boolean(bookmarkBarOverlayRect) || Boolean(pendingRestore),
      overlayRect: effectiveOverlayRect,
      incognito: Boolean(currentWindow.incognito),
      shieldLevel: settings.shieldLevel,
    });
  }, [
    primaryTab.id,
    primaryTab.url,
    primaryTab.suspended,
    secondaryTab,
    commandOpen,
    toolbarOverlayOpen,
    overlayRect,
    bookmarkBarOverlayRect,
    pendingRestore,
    currentWindow.incognito,
    settings.shieldLevel,
  ]);

  useEffect(() => {
    syncNativeViewport();
  }, [syncNativeViewport, splitRatio, settings.sidebarCollapsed, settings.tabLayout, settings.showBookmarkBar]);

  useEffect(() => {
    if (!isNativeHost() || !splitContainerRef.current) return;
    const ro = new ResizeObserver(() => syncNativeViewport());
    ro.observe(splitContainerRef.current);
    return () => ro.disconnect();
  }, [syncNativeViewport]);

  if (windowMode === 'minimized') {
    return (
      <div className="h-screen w-screen overflow-hidden flex flex-col items-center justify-end pb-6 bg-zinc-200 dark:bg-[#0D0A16] text-zinc-900 dark:text-zinc-100">
        <button
          type="button"
          onClick={() => setWindowMode(lastActiveWindowMode)}
          className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl border border-zinc-300 dark:border-[#4b3b6e] bg-white dark:bg-[#2b2042] shadow-xl hover:brightness-105 transition-all text-xs font-medium"
        >
          <KestrelLogo className="w-3.5 h-3.5" />
          <span>Kestrel Browser — {focusedTab.title}</span>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono">Restore</span>
        </button>
      </div>
    );
  }

  if (windowMode === 'closed') {
    return (
      <div className="h-screen w-screen overflow-hidden flex items-center justify-center bg-zinc-200 dark:bg-[#0D0A16] text-zinc-900 dark:text-zinc-100 p-6">
        <div className="max-w-sm w-full p-6 rounded-2xl border border-zinc-300 dark:border-[#4b3b6e] bg-white dark:bg-[#1b112e] text-center shadow-2xl">
          <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-[#2b2042] flex items-center justify-center mx-auto mb-3">
            <KestrelLogo className="w-6 h-6" />
          </div>
          <h2 className="text-base font-semibold mb-1.5">Kestrel Window Closed</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-5">
            Your open tabs and workspace session remain preserved in memory.
          </p>
          <button
            type="button"
            onClick={() => setWindowMode(lastActiveWindowMode)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[#1A73E8] hover:bg-[#1557B0] dark:bg-[#A78BFA] dark:text-zinc-950 dark:hover:bg-[#C4B5FD] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reopen Volt Browser</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`h-screen w-screen overflow-hidden flex flex-col ${
        windowMode === 'restored'
          ? 'p-4 sm:p-6 bg-zinc-300 dark:bg-[#0B0812]'
          : 'bg-zinc-100 dark:bg-[#0B0D10]'
      } text-zinc-900 dark:text-zinc-100`}
    >
      <div
        className={`flex-1 min-h-0 flex flex-col overflow-hidden ${
          windowMode === 'restored'
            ? 'rounded-xl border border-zinc-300 dark:border-[#4b3b6e] shadow-2xl'
            : ''
        }`}
      >
        {/* Classic Compact Top Tab Bar */}
        {settings.tabLayout === 'horizontal' && (
          <TopTabStrip
            tabs={tabs}
            activeTabId={primaryTab.id}
            secondaryTabId={secondaryTab?.id || null}
            settings={settings}
            isMaximized={windowMode === 'maximized'}
            incognito={Boolean(currentWindow.incognito)}
            windowCount={windows.length}
            activeWindowIndex={safeWindowIndex}
            onSelectTab={handleSelectTab}
            onCloseTab={handleCloseTab}
            onNewTab={handleNewTab}
            onReorderTabs={handleReorderTabs}
            onCycleWindow={handleCycleWindow}
            onMinimizeWindow={() => {
              if (isNativeHost()) {
                sendToHost({ type: 'windowAction', action: 'minimize' });
                return;
              }
              setLastActiveWindowMode(windowMode === 'restored' ? 'restored' : 'maximized');
              setWindowMode('minimized');
            }}
            onToggleMaximizeWindow={() => {
              if (isNativeHost()) {
                sendToHost({ type: 'windowAction', action: 'toggle_maximize' });
                return;
              }
              const next = windowMode === 'maximized' ? 'restored' : 'maximized';
              setLastActiveWindowMode(next);
              setWindowMode(next);
            }}
            onCloseWindow={() => {
              if (windows.length > 1) {
                setWindows((prev) => prev.filter((_, idx) => idx !== safeWindowIndex));
                setActiveWindowIndex((prev) => Math.max(0, prev - 1));
              } else if (isNativeHost()) {
                sendToHost({ type: 'windowAction', action: 'close' });
              } else {
                setLastActiveWindowMode(windowMode === 'restored' ? 'restored' : 'maximized');
                setWindowMode('closed');
              }
            }}
          />
        )}

      {/* Main Browser Body: Optional Vertical Sidebar + Content Shell */}
      <div className="flex-1 min-h-0 flex">
        {settings.tabLayout === 'vertical' && !settings.sidebarCollapsed && (
          <SidebarTabs
            tabs={tabs}
            activeTabId={primaryTab.id}
            secondaryTabId={secondaryTab?.id || null}
            activeWorkspace={activeWorkspace}
            settings={settings}
            onSelectWorkspace={handleSelectWorkspace}
            onSelectTab={handleSelectTab}
            onCloseTab={handleCloseTab}
            onNewTab={handleNewTab}
            onOpenInSplit={handleOpenInSplit}
            onCollapseSidebar={() => updateSettings({ sidebarCollapsed: true })}
            onToggleTheme={() =>
              updateSettings({
                theme: settings.theme === 'dark' ? 'light' : 'dark',
                colorScheme: settings.theme === 'dark' ? 'chrome-light' : 'modern-dark',
              })
            }
            onNavigateUrl={navigateFocusedTab}
          />
        )}

        {/* Right Window Column: TopToolbar + BookmarkBar + Web Viewport(s) */}
        <div className="flex-1 min-w-0 flex flex-col">
          <TopToolbar
            focusedTab={focusedTab}
            allTabs={tabs}
            bookmarks={bookmarks}
            history={history}
            downloads={downloads}
            settings={settings}
            splitView={Boolean(secondaryTab)}
            isNavigating={isNavigating}
            commandOpen={commandOpen}
            onBack={handleBack}
            onForward={handleForward}
            onReload={() => {
              triggerLoadSweep();
              if (!isInternalUrl(focusedTab.url)) {
                sendToHost({ type: 'tabReload', tabId: focusedTab.id });
              }
            }}
            onHome={() => navigateFocusedTab('volt://newtab')}
            onNavigateUrl={navigateFocusedTab}
            onSelectTab={handleSelectTab}
            onNewTab={handleNewTab}
            onNewWindow={handleNewWindow}
            onNewIncognitoWindow={handleNewIncognitoWindow}
            onToggleBookmark={handleToggleBookmark}
            onBookmarkToFolder={handleBookmarkToFolder}
            onUpdateBookmark={handleUpdateBookmark}
            onRemoveBookmark={handleRemoveBookmark}
            onCreateBookmarkFolder={handleCreateBookmarkFolder}
            onToggleBookmarkBar={() => updateSettings({ showBookmarkBar: !settings.showBookmarkBar })}
            onToggleReaderMode={() => handleToggleReaderMode(focusedTab.id)}
            onToggleSplitView={handleToggleSplitView}
            onToggleSidebar={() => updateSettings({ sidebarCollapsed: !settings.sidebarCollapsed })}
            onToggleTheme={() =>
              updateSettings({
                theme: settings.theme === 'dark' ? 'light' : 'dark',
                colorScheme: settings.theme === 'dark' ? 'chrome-light' : 'modern-dark',
              })
            }
            onSuspendBackground={handleSuspendBackground}
            onToggleCommandPalette={() => setCommandOpen((o) => !o)}
            onCloseCommandPalette={() => setCommandOpen(false)}
            onExpandSidebar={() => updateSettings({ sidebarCollapsed: false })}
            onChangeShieldLevel={(lvl: ShieldLevel) => updateSettings({ shieldLevel: lvl })}
            onClearDownloads={() => setDownloads([])}
            onTriggerSampleDownload={() =>
              handleTriggerDownload('volt-symbols-aarch64.tar.zst', 8.4)
            }
            onUpdateSettings={updateSettings}
            onOverlayChange={(open, rect) => {
              setToolbarOverlayOpen(open);
              setOverlayRect(rect);
            }}
            focusOmniboxTrigger={focusOmniboxTrigger}
            isMaximized={windowMode === 'maximized'}
            onMinimizeWindow={() => {
              if (isNativeHost()) {
                sendToHost({ type: 'windowAction', action: 'minimize' });
                return;
              }
              setLastActiveWindowMode(windowMode === 'restored' ? 'restored' : 'maximized');
              setWindowMode('minimized');
            }}
            onToggleMaximizeWindow={() => {
              if (isNativeHost()) {
                sendToHost({ type: 'windowAction', action: 'toggle_maximize' });
                return;
              }
              const next = windowMode === 'maximized' ? 'restored' : 'maximized';
              setLastActiveWindowMode(next);
              setWindowMode(next);
            }}
            onCloseWindow={() => {
              if (windows.length > 1) {
                setWindows((prev) => prev.filter((_, idx) => idx !== safeWindowIndex));
                setActiveWindowIndex((prev) => Math.max(0, prev - 1));
              } else if (isNativeHost()) {
                sendToHost({ type: 'windowAction', action: 'close' });
              } else {
                setLastActiveWindowMode(windowMode === 'restored' ? 'restored' : 'maximized');
                setWindowMode('closed');
              }
            }}
          />

          {settings.showBookmarkBar && (
            <BookmarkBar
              bookmarks={bookmarks}
              settings={settings}
              currentUrl={focusedTab.url}
              onNavigate={navigateFocusedTab}
              onToggleBookmark={handleToggleBookmark}
              onBookmarkToFolder={handleBookmarkToFolder}
              onCreateFolder={handleCreateBookmarkFolder}
              onRemoveBookmark={handleRemoveBookmark}
              onOverlayChange={(rect) => setBookmarkBarOverlayRect(rect)}
              onHideBar={() => updateSettings({ showBookmarkBar: false })}
            />
          )}

          {/* Viewport Canvas (Single or Dual Split Panes) */}
          <main ref={splitContainerRef} className="flex-1 min-h-0 flex relative">
            {/* Primary Pane */}
            <section
              onClick={() => updateActiveWindow((win) => ({ ...win, focusedPane: 'primary' }))}
              style={secondaryTab ? { width: `${splitRatio}%` } : undefined}
              className={`min-w-0 h-full flex flex-col ${
                secondaryTab ? 'shrink-0' : 'flex-1'
              } ${
                secondaryTab && focusedPane === 'primary'
                  ? 'ring-1 ring-inset ring-[#1A73E8]/40 dark:ring-[#8AB4F8]/40'
                  : ''
              }`}
            >
              {secondaryTab && (
                <div className="h-8 shrink-0 flex items-center justify-between gap-2 px-3 bg-zinc-100/90 dark:bg-[#12161E] border-b border-zinc-200 dark:border-zinc-800 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <FaviconIcon kind={primaryTab.faviconKind} url={primaryTab.url} faviconUrl={primaryTab.faviconUrl} className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-medium leading-[1.45] py-[1px] text-zinc-800 dark:text-zinc-200 truncate">
                      {primaryTab.title}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-zinc-400 shrink-0">
                    {focusedPane === 'primary' ? 'Focused' : 'Left Pane'}
                  </span>
                </div>
              )}

              <div ref={primaryPaneRef} className="flex-1 min-h-0">
                <PageRenderer
                  tab={primaryTab}
                  allTabs={tabs}
                  activeTabId={focusedTab.id}
                  bookmarks={bookmarks}
                  history={history}
                  settings={settings}
                  systemMemory={systemMemory}
                  incognito={Boolean(currentWindow.incognito)}
                  onNavigate={handleNavigateTab}
                  onSelectTab={handleSelectTab}
                  onToggleSuspend={handleToggleSuspend}
                  onCloseTab={handleCloseTab}
                  onSuspendBackground={handleSuspendBackground}
                  onUpdateSettings={updateSettings}
                  onToggleReaderMode={handleToggleReaderMode}
                  onOpenCommandPalette={() => setCommandOpen(true)}
                  onDownloadSnapshot={handleTriggerDownload}
                  onClearHistory={() => setHistory([])}
                  onAddBookmark={handleAddBookmark}
                  onUpdateBookmark={handleUpdateBookmark}
                  onRemoveBookmark={handleRemoveBookmark}
                  onCreateBookmarkFolder={handleCreateBookmarkFolder}
                  onImportFromChrome={handleImportFromChrome}
                  importStatus={importStatus}
                />
              </div>
            </section>

            {/* Draggable Split Divider + Secondary Pane */}
            {secondaryTab && (
              <>
                <div
                  role="separator"
                  aria-orientation="vertical"
                  aria-label="Resize split panes"
                  onMouseDown={() => {
                    draggingSplitRef.current = true;
                  }}
                  className="w-1.5 shrink-0 bg-zinc-200 dark:bg-zinc-800 hover:bg-[#1A73E8]/70 dark:hover:bg-[#8AB4F8]/70 cursor-col-resize transition-colors"
                />

                <section
                  onClick={() => updateActiveWindow((win) => ({ ...win, focusedPane: 'secondary' }))}
                  className={`flex-1 min-w-0 h-full flex flex-col ${
                    focusedPane === 'secondary'
                      ? 'ring-1 ring-inset ring-[#1A73E8]/40 dark:ring-[#8AB4F8]/40'
                      : ''
                  }`}
                >
                  <div className="h-8 shrink-0 flex items-center justify-between gap-2 px-3 bg-zinc-100/90 dark:bg-[#12161E] border-b border-zinc-200 dark:border-zinc-800 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <FaviconIcon kind={secondaryTab.faviconKind} url={secondaryTab.url} faviconUrl={secondaryTab.faviconUrl} className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-medium leading-[1.45] py-[1px] text-zinc-800 dark:text-zinc-200 truncate">
                        {secondaryTab.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-mono text-zinc-400">
                        {focusedPane === 'secondary' ? 'Focused' : 'Right Pane'}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateActiveWindow((win) => ({
                            ...win,
                            secondaryTabId: null,
                            focusedPane: 'primary',
                          }));
                        }}
                        title="Close Split Pane"
                        aria-label="Close Split Pane"
                        className="p-0.5 rounded text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div ref={secondaryPaneRef} className="flex-1 min-h-0">
                    <PageRenderer
                      tab={secondaryTab}
                      allTabs={tabs}
                      activeTabId={focusedTab.id}
                      bookmarks={bookmarks}
                      history={history}
                      settings={settings}
                      systemMemory={systemMemory}
                      incognito={Boolean(currentWindow.incognito)}
                      onNavigate={handleNavigateTab}
                      onSelectTab={handleSelectTab}
                      onToggleSuspend={handleToggleSuspend}
                      onCloseTab={handleCloseTab}
                      onSuspendBackground={handleSuspendBackground}
                      onUpdateSettings={updateSettings}
                      onToggleReaderMode={handleToggleReaderMode}
                      onOpenCommandPalette={() => setCommandOpen(true)}
                      onDownloadSnapshot={handleTriggerDownload}
                      onClearHistory={() => setHistory([])}
                      onAddBookmark={handleAddBookmark}
                      onUpdateBookmark={handleUpdateBookmark}
                      onRemoveBookmark={handleRemoveBookmark}
                      onCreateBookmarkFolder={handleCreateBookmarkFolder}
                      onImportFromChrome={handleImportFromChrome}
                      importStatus={importStatus}
                    />
                  </div>
                </section>
              </>
            )}
          </main>
        </div>
      </div>

      {/* Session Restore Toast (Top-Right, non-blocking) */}
      {pendingRestore && (
        <div
          ref={restorePopupRef}
          className="fixed top-[78px] right-3 z-50 w-[310px] rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-[#161A22] shadow-2xl p-3.5"
        >
          <div className="flex items-start gap-2.5 mb-2.5">
            <KestrelLogo className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <h2 className="text-[13px] font-semibold text-zinc-900 dark:text-zinc-50 leading-tight">
                Restore previous session?
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                {pendingRestore.windows.length}{' '}
                {pendingRestore.windows.length === 1 ? 'window' : 'windows'} ·{' '}
                {pendingRestore.windows.reduce((acc, w) => acc + w.tabs.length, 0)} tabs
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPendingRestore(null)}
              aria-label="Dismiss"
              className="p-0.5 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <label className="flex items-center gap-2 text-[11px] text-zinc-600 dark:text-zinc-300 mb-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberStartupChoice}
              onChange={(e) => setRememberStartupChoice(e.target.checked)}
              className="rounded border-zinc-300 dark:border-zinc-700 accent-[#1A73E8]"
            />
            <span>Remember my choice</span>
          </label>

          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (rememberStartupChoice) {
                  updateSettings({ startupBehavior: 'fresh' });
                }
                setPendingRestore(null);
              }}
              className="px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              No
            </button>
            <button
              type="button"
              onClick={() => {
                if (rememberStartupChoice) {
                  updateSettings({ startupBehavior: 'restore' });
                }
                setWindows(pendingRestore.windows);
                setActiveWindowIndex(pendingRestore.activeWindowIndex);
                setPendingRestore(null);
              }}
              className="px-3 py-1.5 text-[11px] font-medium rounded-lg text-white bg-[#1A73E8] hover:bg-[#1557B0] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:hover:bg-[#AECBFA] transition-colors"
            >
              Yes, Restore
            </button>
          </div>
        </div>
      )}

      </div>
    </div>
  );
}

