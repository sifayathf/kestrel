import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, Search, X } from 'lucide-react';
import { BookmarkBar } from './components/chrome/BookmarkBar';
import { SidebarTabs } from './components/chrome/SidebarTabs';
import { TopTabStrip } from './components/chrome/TopTabStrip';
import { TopToolbar } from './components/chrome/TopToolbar';
import { FaviconIcon } from './components/FaviconIcon';
import { KestrelLogo } from './components/KestrelLogo';
import { PageRenderer } from './components/pages/PageRenderer';
import {
  applyCustomImageThemeVars,
  clearCustomImageThemeVars,
} from './lib/imageThemeExtractor';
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
  INACTIVE_TAB_GRADIENTS,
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

const ZOOM_STEPS = [
  0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1.0, 1.1, 1.25, 1.5, 1.75, 2.0, 2.5, 3.0,
];

function stepZoom(current: number, direction: 'in' | 'out'): number {
  if (direction === 'in') {
    return ZOOM_STEPS.find((z) => z > current + 0.005) ?? ZOOM_STEPS[ZOOM_STEPS.length - 1];
  }
  for (let i = ZOOM_STEPS.length - 1; i >= 0; i -= 1) {
    if (ZOOM_STEPS[i] < current - 0.005) return ZOOM_STEPS[i];
  }
  return ZOOM_STEPS[0];
}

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
  const [launchMode, setLaunchMode] = useState<'normal' | 'new-window' | 'incognito'>('normal');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [closedTabs, setClosedTabs] = useState<BrowserTab[]>([]);
  const [closeAllPopoversTrigger, setCloseAllPopoversTrigger] = useState(0);
  const [pageClipStatus, setPageClipStatus] = useState<{
    busy: boolean;
    kind: 'info' | 'ok' | 'error';
    text: string;
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);
  const hydratedRef = useRef(false);
  const handleNewTabRef = useRef<(initialUrl?: string) => void>(() => {});
  const navigateFocusedTabRef = useRef<(url: string) => void>(() => {});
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
    if (settings.colorScheme === 'custom-image' && settings.customImageTheme) {
      applyCustomImageThemeVars(root, settings.customImageTheme);
    } else {
      clearCustomImageThemeVars(root);
    }
    root.setAttribute('data-omnibox-border', settings.omniboxBorder);
    const resolvedTabGlow =
      settings.activeTabGlow && settings.activeTabGlow !== 'same'
        ? settings.activeTabGlow
        : settings.omniboxBorder;
    root.setAttribute('data-tab-glow', resolvedTabGlow);
    const gradId = settings.activeTabGradient ?? 'none';
    root.setAttribute('data-tab-gradient', gradId);
    if (gradId === 'custom') {
      const from = settings.customGradientFrom || '#7c5cff';
      const mid = settings.customGradientMid;
      const to = settings.customGradientTo || '#ec4899';
      const bg = mid
        ? `linear-gradient(90deg, ${from} 0%, ${mid} 50%, ${to} 100%)`
        : `linear-gradient(90deg, ${from} 0%, ${to} 100%)`;
      root.style.setProperty('--chrome-tab-active-bg', bg);
      root.style.setProperty('--chrome-tab-active-cap-left', from);
      root.style.setProperty('--chrome-tab-active-cap-right', to);
    } else {
      root.style.removeProperty('--chrome-tab-active-bg');
      root.style.removeProperty('--chrome-tab-active-cap-left');
      root.style.removeProperty('--chrome-tab-active-cap-right');
    }
    const inactiveGradId = settings.inactiveTabGradient ?? 'none';
    const inactiveGradPreset = INACTIVE_TAB_GRADIENTS.find((g) => g.id === inactiveGradId);
    const inactiveStyle = settings.inactiveTabStyle ?? 'theme';
    root.setAttribute('data-inactive-tab', inactiveGradId !== 'none' ? 'custom-grad' : inactiveStyle);
    if (inactiveGradId === 'custom') {
      const from = settings.customInactiveGradientFrom || (settings.theme === 'dark' ? '#2e1b4b' : '#ede9fe');
      const mid = settings.customInactiveGradientMid || (settings.theme === 'dark' ? '#1e293b' : '#e0f2fe');
      const to = settings.customInactiveGradientTo || (settings.theme === 'dark' ? '#312e81' : '#fce7f3');
      const bg = `linear-gradient(90deg, ${from} 0%, ${mid} 50%, ${to} 100%)`;
      root.style.setProperty('--chrome-tab-inactive-bg', bg);
      root.style.setProperty('--chrome-tab-inactive-bg-hover', bg);
      root.style.setProperty('--chrome-tab-inactive', from);
      root.style.setProperty('--chrome-tab-inactive-hover', from);
      root.style.setProperty('--chrome-tab-inactive-cap-right', to);
    } else if (inactiveGradPreset) {
      root.style.setProperty('--chrome-tab-inactive-bg', inactiveGradPreset.bg);
      root.style.setProperty('--chrome-tab-inactive-bg-hover', inactiveGradPreset.bg);
      root.style.setProperty('--chrome-tab-inactive', inactiveGradPreset.solidHex);
      root.style.setProperty('--chrome-tab-inactive-hover', inactiveGradPreset.solidHex);
      root.style.setProperty('--chrome-tab-inactive-cap-right', inactiveGradPreset.endHex);
    } else if (inactiveStyle === 'custom') {
      const c = settings.customInactiveTabColor || (settings.theme === 'dark' ? '#2c2345' : '#e6e0fb');
      root.style.removeProperty('--chrome-tab-inactive-bg');
      root.style.removeProperty('--chrome-tab-inactive-bg-hover');
      root.style.setProperty('--chrome-tab-inactive', c);
      root.style.setProperty('--chrome-tab-inactive-hover', c);
      root.style.setProperty('--chrome-tab-inactive-cap-right', c);
    } else {
      root.style.removeProperty('--chrome-tab-inactive-bg');
      root.style.removeProperty('--chrome-tab-inactive-bg-hover');
      root.style.removeProperty('--chrome-tab-inactive-cap-right');
      if (settings.colorScheme === 'custom-image' && settings.customImageTheme) {
        root.style.setProperty('--chrome-tab-inactive', settings.customImageTheme.tabInactiveHex);
        root.style.setProperty('--chrome-tab-inactive-hover', settings.customImageTheme.tabInactiveHoverHex);
      } else {
        root.style.removeProperty('--chrome-tab-inactive');
        root.style.removeProperty('--chrome-tab-inactive-hover');
      }
    }
    root.style.setProperty(
      '--chrome-tab-active-opacity',
      String(settings.activeTabOpacity ?? 1),
    );
    root.style.setProperty(
      '--chrome-tab-inactive-opacity',
      String(settings.inactiveTabOpacity ?? 1),
    );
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
    settings.activeTabOpacity,
    settings.customGradientFrom,
    settings.customGradientMid,
    settings.customGradientTo,
    settings.inactiveTabStyle,
    settings.inactiveTabGradient,
    settings.inactiveTabOpacity,
    settings.customInactiveTabColor,
    settings.customInactiveGradientFrom,
    settings.customInactiveGradientMid,
    settings.customInactiveGradientTo,
    settings.customImageTheme,
  ]);

  const triggerLoadSweep = useCallback(() => {
    setIsNavigating(true);
    setTimeout(() => setIsNavigating(false), 180);
  }, []);

  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findMatchInfo, setFindMatchInfo] = useState<{ current: number; total: number } | null>(null);
  const findInputRef = useRef<HTMLInputElement>(null);
  const internalFindStateRef = useRef<{ q: string; idx: number }>({ q: '', idx: 0 });
  const skipHistoryPushRef = useRef<Record<string, string>>({});
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    tabId: string;
    linkUrl: string | null;
    linkText: string | null;
    imgUrl: string | null;
    videoUrl: string | null;
    selection: string | null;
    isEditable: boolean;
    isFrame: boolean;
    frameUrl: string | null;
    pageUrl: string | null;
  } | null>(null);
  const [contextMenuOverlayRect, setContextMenuOverlayRect] = useState<ViewportRect | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);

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

  const handleSetTabZoom = useCallback(
    (tabId: string, nextZoom: number) => {
      const clamped = Math.max(0.25, Math.min(3.0, Math.round(nextZoom * 100) / 100));
      setWindows((prev) =>
        prev.map((w) => ({
          ...w,
          tabs: w.tabs.map((t) => (t.id === tabId ? { ...t, zoomLevel: clamped } : t)),
        })),
      );
      if (isNativeHost()) {
        sendToHost({ type: 'setTabZoom', tabId, zoom: clamped });
      }
    },
    [],
  );

  const handleZoomIn = useCallback(() => {
    const cur = focusedTab.zoomLevel ?? 1.0;
    handleSetTabZoom(focusedTab.id, stepZoom(cur, 'in'));
  }, [focusedTab.id, focusedTab.zoomLevel, handleSetTabZoom]);

  const handleZoomOut = useCallback(() => {
    const cur = focusedTab.zoomLevel ?? 1.0;
    handleSetTabZoom(focusedTab.id, stepZoom(cur, 'out'));
  }, [focusedTab.id, focusedTab.zoomLevel, handleSetTabZoom]);

  const handleResetZoom = useCallback(() => {
    handleSetTabZoom(focusedTab.id, 1.0);
  }, [focusedTab.id, handleSetTabZoom]);

  const handleToggleFullscreen = useCallback(() => {
    if (isNativeHost()) {
      sendToHost({ type: 'windowAction', action: 'toggle_fullscreen' });
      return;
    }
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else {
      void document.documentElement.requestFullscreen?.();
    }
  }, []);

  const handleOpenFind = useCallback(() => {
    setFindOpen(true);
    if (isNativeHost() && !isInternalUrl(focusedTab.url)) {
      const r = splitContainerRef.current?.getBoundingClientRect();
      sendToHost({
        type: 'setFindOverlay',
        open: true,
        tabId: focusedTab.id,
        viewportRect: r ? { x: r.left, y: r.top, width: r.width, height: r.height } : null,
        dark: settings.theme === 'dark',
      });
      return;
    }
    setTimeout(() => {
      findInputRef.current?.focus();
      findInputRef.current?.select();
    }, 0);
  }, [focusedTab.id, focusedTab.url, settings.theme]);

  useEffect(() => {
    if (!findOpen || !isNativeHost() || isInternalUrl(focusedTab.url)) return;
    const syncFindRect = () => {
      const r = splitContainerRef.current?.getBoundingClientRect();
      if (!r) return;
      sendToHost({
        type: 'setFindOverlay',
        open: true,
        tabId: focusedTab.id,
        viewportRect: { x: r.left, y: r.top, width: r.width, height: r.height },
        dark: settings.theme === 'dark',
      });
    };
    window.addEventListener('resize', syncFindRect);
    const ro = splitContainerRef.current ? new ResizeObserver(syncFindRect) : null;
    if (ro && splitContainerRef.current) ro.observe(splitContainerRef.current);
    return () => {
      window.removeEventListener('resize', syncFindRect);
      ro?.disconnect();
    };
  }, [findOpen, focusedTab.id, focusedTab.url, settings.theme, settings.showBookmarkBar]);

  const findTimerRef = useRef<number | null>(null);

  const runFind = useCallback(
    (query: string, forward: boolean, stepDelta = 1) => {
      if (!query) {
        setFindMatchInfo(null);
        const cssHl = (window as unknown as { CSS?: { highlights?: Map<string, unknown> } }).CSS?.highlights;
        cssHl?.delete('kestrel-find-all');
        cssHl?.delete('kestrel-find-active');
        internalFindStateRef.current = { q: '', idx: 0 };
        return;
      }
      if (isNativeHost() && !isInternalUrl(focusedTab.url)) {
        sendToHost({ type: 'findInPage', tabId: focusedTab.id, query, forward, step: stepDelta });
        return;
      }
      const root = splitContainerRef.current;
      const cssHl = (window as unknown as { CSS?: { highlights?: Map<string, unknown> } }).CSS?.highlights;
      const HighlightCtor = (window as unknown as { Highlight?: new (...ranges: Range[]) => unknown }).Highlight;
      if (!root || !cssHl || !HighlightCtor) return;

      const lower = query.toLowerCase();
      const ranges: Range[] = [];
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const p = node.parentElement;
        if (!p) continue;
        const tag = p.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA' || tag === 'INPUT') {
          continue;
        }
        const txt = node.nodeValue || '';
        const txtLower = txt.toLowerCase();
        let pos = 0;
        while ((pos = txtLower.indexOf(lower, pos)) !== -1) {
          const r = document.createRange();
          r.setStart(node, pos);
          r.setEnd(node, pos + query.length);
          ranges.push(r);
          pos += query.length;
          if (ranges.length >= 2000) break;
        }
        if (ranges.length >= 2000) break;
      }

      let idx = 0;
      if (ranges.length > 0) {
        if (internalFindStateRef.current.q === lower && stepDelta !== 0) {
          idx = (internalFindStateRef.current.idx + stepDelta + ranges.length) % ranges.length;
        }
        cssHl.set('kestrel-find-all', new HighlightCtor(...ranges));
        cssHl.set('kestrel-find-active', new HighlightCtor(ranges[idx]));
        ranges[idx].startContainer.parentElement?.scrollIntoView({ block: 'center', behavior: 'instant' });
      } else {
        cssHl.delete('kestrel-find-all');
        cssHl.delete('kestrel-find-active');
      }
      internalFindStateRef.current = { q: lower, idx };
      setFindMatchInfo({ current: ranges.length > 0 ? idx + 1 : 0, total: ranges.length });
    },
    [focusedTab.id, focusedTab.url],
  );

  const closeFind = useCallback(() => {
    setFindOpen(false);
    setFindMatchInfo(null);
    internalFindStateRef.current = { q: '', idx: 0 };
    if (isNativeHost()) {
      sendToHost({
        type: 'setFindOverlay',
        open: false,
        tabId: focusedTab.id,
        viewportRect: null,
        dark: settings.theme === 'dark',
      });
    }
    if (isNativeHost() && !isInternalUrl(focusedTab.url)) {
      sendToHost({ type: 'findInPage', tabId: focusedTab.id, query: '', forward: true, clear: true });
    } else {
      const cssHl = (window as unknown as { CSS?: { highlights?: Map<string, unknown> } }).CSS?.highlights;
      cssHl?.delete('kestrel-find-all');
      cssHl?.delete('kestrel-find-active');
    }
  }, [focusedTab.id, focusedTab.url, settings.theme]);

  const updateSettings = useCallback((patch: Partial<BrowserSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  // Auto-wake any visible tab whenever switched to or restored as suspended
  useEffect(() => {
    const needsWake =
      primaryTab.suspended ||
      primaryTab.lifecycleState === 'suspended' ||
      primaryTab.lifecycleState === 'unloaded' ||
      Boolean(
        secondaryTab &&
          (secondaryTab.suspended ||
            secondaryTab.lifecycleState === 'suspended' ||
            secondaryTab.lifecycleState === 'unloaded'),
      );
    if (!needsWake) return;
    updateActiveWindow((win) => ({
      ...win,
      tabs: win.tabs.map((t) => {
        if (t.id !== win.primaryTabId && t.id !== win.secondaryTabId) return t;
        if (!t.suspended && t.lifecycleState !== 'suspended' && t.lifecycleState !== 'unloaded') {
          return t;
        }
        const meta = resolvePageMetadata(t.url);
        return {
          ...t,
          suspended: false,
          lifecycleState: 'active',
          memoryMb: meta.memoryMb,
          threads: meta.threads,
          gpuMb: meta.gpuMb,
        };
      }),
    }));
  }, [
    primaryTab.id,
    primaryTab.suspended,
    primaryTab.lifecycleState,
    secondaryTab?.id,
    secondaryTab?.suspended,
    secondaryTab?.lifecycleState,
    updateActiveWindow,
  ]);

  const handleSelectWorkspace = useCallback(
    (ws: WorkspaceId) => {
      updateActiveWindow((win) => {
        const firstInWs = win.tabs.find((t) => t.workspaceId === ws);
        if (!firstInWs) return { ...win, activeWorkspace: ws };
        const nextTabs = firstInWs.suspended
          ? win.tabs.map((t) => {
              if (t.id !== firstInWs.id) return t;
              const meta = resolvePageMetadata(firstInWs.url);
              return {
                ...t,
                suspended: false,
                lifecycleState: 'active' as const,
                memoryMb: meta.memoryMb,
                threads: meta.threads,
                gpuMb: meta.gpuMb,
              };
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
      setCloseAllPopoversTrigger((n) => n + 1);
      if (findOpen) {
        closeFind();
      }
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
              return {
                ...t,
                suspended: false,
                lifecycleState: 'active' as const,
                memoryMb: meta.memoryMb,
                threads: meta.threads,
                gpuMb: meta.gpuMb,
              };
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
    [tabs, triggerLoadSweep, updateActiveWindow, findOpen, closeFind],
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
      if (url === 'volt://newtab' || url === 'kestrel://newtab') {
        setFocusOmniboxTrigger((n) => n + 1);
      }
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

  const handleNewWindow = useCallback(() => {
    if (isNativeHost()) {
      sendToHost({ type: 'openNewWindow', incognito: false });
      return;
    }
    createWindowSession(false);
  }, [createWindowSession]);
  const handleNewIncognitoWindow = useCallback(() => {
    if (isNativeHost()) {
      sendToHost({ type: 'openNewWindow', incognito: true });
      return;
    }
    createWindowSession(true);
  }, [createWindowSession]);

  const handleCycleWindow = useCallback(() => {
    if (windows.length <= 1) return;
    setActiveWindowIndex((prev) => (prev + 1) % windows.length);
  }, [windows.length]);

  const handleCloseTab = useCallback(
    (tabId: string) => {
      sendToHost({ type: 'closeTab', tabId });
      updateActiveWindow((win) => {
        if (win.tabs.length <= 1) return win;
        const closed = win.tabs.find((t) => t.id === tabId);
        if (closed && !win.incognito) {
          setClosedTabs((prev) => [closed, ...prev].slice(0, 25));
        }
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

  const handleReopenClosedTab = useCallback(() => {
    setClosedTabs((prev) => {
      if (prev.length === 0) return prev;
      const [tabToRestore, ...rest] = prev;
      const restoredId = `tab-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const restored: BrowserTab = {
        ...tabToRestore,
        id: restoredId,
        suspended: false,
        lifecycleState: 'active',
      };
      updateActiveWindow((win) => ({
        ...win,
        tabs: [...win.tabs, restored],
        primaryTabId: restoredId,
        activeWorkspace: restored.workspaceId,
        focusedPane: 'primary',
      }));
      if (!isInternalUrl(restored.url)) {
        sendToHost({ type: 'tabNavigate', tabId: restoredId, url: restored.url });
      }
      return rest;
    });
  }, [updateActiveWindow]);

  const handleDuplicateTab = useCallback(
    (tabId: string) => {
      updateActiveWindow((win) => {
        const idx = win.tabs.findIndex((t) => t.id === tabId);
        if (idx === -1) return win;
        const source = win.tabs[idx];
        const dupId = `tab-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const dup: BrowserTab = {
          ...source,
          id: dupId,
          pinned: false,
          suspended: false,
          lifecycleState: 'active',
        };
        const nextTabs = [...win.tabs];
        nextTabs.splice(idx + 1, 0, dup);
        if (!isInternalUrl(dup.url)) {
          sendToHost({ type: 'tabNavigate', tabId: dupId, url: dup.url });
        }
        return {
          ...win,
          tabs: nextTabs,
          primaryTabId: dupId,
          focusedPane: 'primary',
        };
      });
    },
    [updateActiveWindow],
  );

  const handleTogglePinTab = useCallback(
    (tabId: string) => {
      updateActiveWindow((win) => ({
        ...win,
        tabs: win.tabs.map((t) => (t.id === tabId ? { ...t, pinned: !t.pinned } : t)),
      }));
    },
    [updateActiveWindow],
  );

  const handleToggleMuteTab = useCallback(
    (tabId: string) => {
      updateActiveWindow((win) => ({
        ...win,
        tabs: win.tabs.map((t) => {
          if (t.id !== tabId) return t;
          const nextMuted = !t.muted;
          sendToHost({ type: 'setTabMuted', tabId, muted: nextMuted });
          return { ...t, muted: nextMuted };
        }),
      }));
    },
    [updateActiveWindow],
  );

  const handleCloseOtherTabs = useCallback(
    (tabId: string) => {
      updateActiveWindow((win) => {
        const toClose = win.tabs.filter((t) => t.id !== tabId && !t.pinned);
        if (toClose.length === 0) return win;
        toClose.forEach((t) => sendToHost({ type: 'closeTab', tabId: t.id }));
        if (!win.incognito) {
          setClosedTabs((prev) => [...toClose, ...prev].slice(0, 25));
        }
        const remaining = win.tabs.filter((t) => t.id === tabId || t.pinned);
        return {
          ...win,
          tabs: remaining,
          primaryTabId: tabId,
          secondaryTabId:
            win.secondaryTabId && remaining.some((t) => t.id === win.secondaryTabId)
              ? win.secondaryTabId
              : null,
          focusedPane: 'primary',
        };
      });
    },
    [updateActiveWindow],
  );

  const handleCloseTabsToRight = useCallback(
    (tabId: string) => {
      updateActiveWindow((win) => {
        const idx = win.tabs.findIndex((t) => t.id === tabId);
        if (idx === -1) return win;
        const toClose = win.tabs.slice(idx + 1).filter((t) => !t.pinned);
        if (toClose.length === 0) return win;
        toClose.forEach((t) => sendToHost({ type: 'closeTab', tabId: t.id }));
        if (!win.incognito) {
          setClosedTabs((prev) => [...toClose, ...prev].slice(0, 25));
        }
        const closeSet = new Set(toClose.map((t) => t.id));
        const remaining = win.tabs.filter((t) => !closeSet.has(t.id));
        return {
          ...win,
          tabs: remaining,
          primaryTabId: closeSet.has(win.primaryTabId) ? tabId : win.primaryTabId,
          secondaryTabId:
            win.secondaryTabId && closeSet.has(win.secondaryTabId) ? null : win.secondaryTabId,
        };
      });
    },
    [updateActiveWindow],
  );

  const handleBack = useCallback(() => {
    if (!isInternalUrl(focusedTab.url) && focusedTab.canGoBack) {
      triggerLoadSweep();
      sendToHost({ type: 'tabBack', tabId: focusedTab.id });
      return;
    }
    if (focusedTab.historyIndex <= 0) return;
    const nextIdx = focusedTab.historyIndex - 1;
    const targetUrl = focusedTab.history[nextIdx];
    const meta = resolvePageMetadata(targetUrl);
    triggerLoadSweep();
    recordHistory(targetUrl, meta.title, meta.faviconKind);
    if (!isInternalUrl(targetUrl)) {
      skipHistoryPushRef.current[focusedTab.id] = targetUrl;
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
    if (!isInternalUrl(focusedTab.url) && focusedTab.canGoForward) {
      triggerLoadSweep();
      sendToHost({ type: 'tabForward', tabId: focusedTab.id });
      return;
    }
    if (focusedTab.historyIndex >= focusedTab.history.length - 1) return;
    const nextIdx = focusedTab.historyIndex + 1;
    const targetUrl = focusedTab.history[nextIdx];
    const meta = resolvePageMetadata(targetUrl);
    triggerLoadSweep();
    recordHistory(targetUrl, meta.title, meta.faviconKind);
    if (!isInternalUrl(targetUrl)) {
      skipHistoryPushRef.current[focusedTab.id] = targetUrl;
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
              return {
                ...t,
                suspended: false,
                lifecycleState: 'active' as const,
                memoryMb: meta.memoryMb,
                threads: meta.threads,
                gpuMb: meta.gpuMb,
              };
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
              return {
                ...t,
                suspended: false,
                lifecycleState: 'active' as const,
                memoryMb: meta.memoryMb,
                threads: meta.threads,
                gpuMb: meta.gpuMb,
              };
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

  const handleBookmarkAllTabs = useCallback(() => {
    const tabsToSave = tabs.filter(
      (t) =>
        t.url &&
        t.url !== 'volt://newtab' &&
        t.url !== 'kestrel://newtab' &&
        t.url !== 'about:blank',
    );
    if (tabsToSave.length === 0) {
      showToast('No open web pages to bookmark.');
      return;
    }
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const folderName = `Session ${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const folderId = `folder-${Date.now()}`;
    const folderItem: BookmarkItem = {
      id: folderId,
      title: folderName,
      url: '',
      domain: 'Folder',
      category: 'Folder',
      faviconKind: 'web',
      isFolder: true,
    };
    const newItems: BookmarkItem[] = tabsToSave.map((t, idx) => {
      let domain = t.url;
      try {
        domain = t.url.startsWith('volt://') ? t.url : new URL(t.url).hostname;
      } catch {
        domain = t.url;
      }
      return {
        id: `bm-${Date.now()}-${idx}`,
        title: t.title || domain || t.url,
        url: t.url,
        domain,
        category: 'Saved',
        faviconKind: t.faviconKind,
        faviconUrl: t.faviconUrl,
        folderId,
      };
    });
    setBookmarks((prev) => [folderItem, ...newItems, ...prev]);
    showToast(`Bookmarked ${tabsToSave.length} tab${tabsToSave.length === 1 ? '' : 's'} into "${folderName}"`);
  }, [tabs, showToast]);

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
      const key = e.key.toLowerCase();
      if (mod && key === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      } else if (mod && e.shiftKey && key === 'n') {
        e.preventDefault();
        handleNewIncognitoWindow();
      } else if (mod && e.shiftKey && key === 'b') {
        e.preventDefault();
        updateSettings({ showBookmarkBar: !settings.showBookmarkBar });
      } else if (mod && e.shiftKey && key === 't') {
        e.preventDefault();
        handleReopenClosedTab();
      } else if (mod && e.shiftKey && key === 'a') {
        e.preventDefault();
        setCommandOpen(true);
      } else if (mod && e.shiftKey && key === 'd') {
        e.preventDefault();
        handleBookmarkAllTabs();
      } else if (mod && e.shiftKey && key === 'r') {
        e.preventDefault();
        triggerLoadSweep();
        if (!isInternalUrl(focusedTab.url)) {
          sendToHost({ type: 'tabReload', tabId: focusedTab.id, hard: true });
        }
      } else if (mod && e.shiftKey && key === 'i') {
        e.preventDefault();
        sendToHost({ type: 'openDevTools', tabId: focusedTab.id });
      } else if (e.key === 'F12') {
        e.preventDefault();
        sendToHost({ type: 'openDevTools', tabId: focusedTab.id });
      } else if (mod && !e.shiftKey && key === 't') {
        e.preventDefault();
        handleNewTab('volt://newtab');
      } else if (mod && !e.shiftKey && key === 'w') {
        e.preventDefault();
        handleCloseTab(focusedTab.id);
      } else if (mod && e.key === 'Tab') {
        e.preventDefault();
        if (tabs.length > 1) {
          const idx = tabs.findIndex((t) => t.id === primaryTab.id);
          const nextIdx = e.shiftKey
            ? (idx - 1 + tabs.length) % tabs.length
            : (idx + 1) % tabs.length;
          handleSelectTab(tabs[nextIdx].id);
        }
      } else if (mod && !e.shiftKey && e.key >= '1' && e.key <= '8') {
        e.preventDefault();
        const target = tabs[Number(e.key) - 1];
        if (target) handleSelectTab(target.id);
      } else if (mod && !e.shiftKey && e.key === '9') {
        e.preventDefault();
        const last = tabs[tabs.length - 1];
        if (last) handleSelectTab(last.id);
      } else if (mod && e.key === '\\') {
        e.preventDefault();
        handleToggleSplitView();
      } else if ((mod && key === 'l') || (e.altKey && key === 'd')) {
        e.preventDefault();
        setFocusOmniboxTrigger((n) => n + 1);
      } else if ((mod && !e.shiftKey && key === 'r') || e.key === 'F5') {
        e.preventDefault();
        triggerLoadSweep();
        if (!isInternalUrl(focusedTab.url)) {
          sendToHost({ type: 'tabReload', tabId: focusedTab.id, hard: false });
        }
      } else if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        handleBack();
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        handleForward();
      } else if (mod && !e.shiftKey && key === 'h') {
        e.preventDefault();
        navigateFocusedTabRef.current('volt://history');
      } else if (mod && !e.shiftKey && key === 'j') {
        e.preventDefault();
        navigateFocusedTabRef.current('volt://downloads');
      } else if (mod && !e.shiftKey && key === 'd') {
        e.preventDefault();
        handleToggleBookmark();
      } else if (e.altKey && key === 't') {
        e.preventDefault();
        handleNewTab('volt://newtab');
      } else if (e.altKey && key === 'n') {
        e.preventDefault();
        handleNewWindow();
      } else if (e.altKey && e.shiftKey && key === 'p') {
        e.preventDefault();
        sendToHost({
          type: 'pageClipStart',
          tabId: focusedTab.id,
          mode: 'full',
          layout: settings.pageClipLayout ?? 'continuous',
          quality: settings.pageClipQuality ?? 0.9,
          hideSticky: settings.pageClipHideSticky ?? true,
          subfolder: settings.pageClipSubfolder ?? 'PageClip',
          settleMs: settings.pageClipSettleMs ?? 350,
          title: focusedTab.title,
          url: focusedTab.url,
        });
      } else if (e.altKey && e.shiftKey && key === 'r') {
        e.preventDefault();
        sendToHost({
          type: 'pageClipStart',
          tabId: focusedTab.id,
          mode: 'region',
          layout: settings.pageClipLayout ?? 'continuous',
          quality: settings.pageClipQuality ?? 0.9,
          hideSticky: settings.pageClipHideSticky ?? true,
          subfolder: settings.pageClipSubfolder ?? 'PageClip',
          settleMs: settings.pageClipSettleMs ?? 350,
          title: focusedTab.title,
          url: focusedTab.url,
        });
      } else if (e.altKey && key === 's') {
        e.preventDefault();
        updateSettings({ sidebarCollapsed: !settings.sidebarCollapsed });
      } else if (mod && (e.key === '=' || e.key === '+' || e.key === 'Add')) {
        e.preventDefault();
        handleZoomIn();
      } else if (mod && (e.key === '-' || e.key === '_' || e.key === 'Subtract')) {
        e.preventDefault();
        handleZoomOut();
      } else if (mod && e.key === '0') {
        e.preventDefault();
        handleResetZoom();
      } else if (mod && key === 'f') {
        e.preventDefault();
        handleOpenFind();
      } else if (e.key === 'F11') {
        e.preventDefault();
        handleToggleFullscreen();
      } else if (e.key === 'Escape') {
        if (findOpen) {
          e.preventDefault();
          closeFind();
        } else {
          setCommandOpen(false);
          setContextMenu(null);
          setCloseAllPopoversTrigger((n) => n + 1);
        }
      }
    };
    let pinchAccum = 0;
    let pinchTimer = 0;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey || !(settings.pinchToZoom ?? true)) return;
      e.preventDefault();
      if (e.deltaMode !== 0 || Math.abs(e.deltaY) >= 25) {
        pinchAccum = 0;
        if (e.deltaY < 0) handleZoomIn();
        else if (e.deltaY > 0) handleZoomOut();
        return;
      }
      pinchAccum += e.deltaY;
      window.clearTimeout(pinchTimer);
      pinchTimer = window.setTimeout(() => {
        pinchAccum = 0;
      }, 240);
      if (Math.abs(pinchAccum) >= 10) {
        const zoomIn = pinchAccum < 0;
        pinchAccum = 0;
        if (zoomIn) handleZoomIn();
        else handleZoomOut();
      }
    };
    const onHostShortcut = (ev: Event) => {
      const code = (ev as CustomEvent<string>).detail;
      switch (code) {
        case 'newTab':
          handleNewTab('volt://newtab');
          break;
        case 'closeTab':
          handleCloseTab(focusedTab.id);
          break;
        case 'reopenClosedTab':
          handleReopenClosedTab();
          break;
        case 'nextTab':
          if (tabs.length > 1) {
            const idx = tabs.findIndex((t) => t.id === primaryTab.id);
            handleSelectTab(tabs[(idx + 1) % tabs.length].id);
          }
          break;
        case 'prevTab':
          if (tabs.length > 1) {
            const idx = tabs.findIndex((t) => t.id === primaryTab.id);
            handleSelectTab(tabs[(idx - 1 + tabs.length) % tabs.length].id);
          }
          break;
        case 'focusOmnibox':
          setFocusOmniboxTrigger((n) => n + 1);
          break;
        case 'reload':
        case 'hardReload':
          triggerLoadSweep();
          if (!isInternalUrl(focusedTab.url)) {
            sendToHost({
              type: 'tabReload',
              tabId: focusedTab.id,
              hard: code === 'hardReload',
            });
          }
          break;
        case 'back':
          handleBack();
          break;
        case 'forward':
          handleForward();
          break;
        case 'find':
          handleOpenFind();
          break;
        case 'history':
          navigateFocusedTabRef.current('volt://history');
          break;
        case 'downloads':
          navigateFocusedTabRef.current('volt://downloads');
          break;
        case 'bookmarkTab':
          handleToggleBookmark();
          break;
        case 'bookmarkAllTabs':
          handleBookmarkAllTabs();
          break;
        case 'toggleBookmarkBar':
          updateSettings({ showBookmarkBar: !settings.showBookmarkBar });
          break;
        case 'zoomIn':
          handleZoomIn();
          break;
        case 'zoomOut':
          handleZoomOut();
          break;
        case 'resetZoom':
          handleResetZoom();
          break;
        case 'fullscreen':
          handleToggleFullscreen();
          break;
        case 'devTools':
          sendToHost({ type: 'openDevTools', tabId: focusedTab.id });
          break;
        case 'pageclip_full':
          sendToHost({
            type: 'pageClipStart',
            tabId: focusedTab.id,
            mode: 'full',
            layout: settings.pageClipLayout ?? 'continuous',
            quality: settings.pageClipQuality ?? 0.9,
            hideSticky: settings.pageClipHideSticky ?? true,
            subfolder: settings.pageClipSubfolder ?? 'PageClip',
            settleMs: settings.pageClipSettleMs ?? 350,
            title: focusedTab.title,
            url: focusedTab.url,
          });
          break;
        case 'pageclip_region':
          sendToHost({
            type: 'pageClipStart',
            tabId: focusedTab.id,
            mode: 'region',
            layout: settings.pageClipLayout ?? 'continuous',
            quality: settings.pageClipQuality ?? 0.9,
            hideSticky: settings.pageClipHideSticky ?? true,
            subfolder: settings.pageClipSubfolder ?? 'PageClip',
            settleMs: settings.pageClipSettleMs ?? 350,
            title: focusedTab.title,
            url: focusedTab.url,
          });
          break;
        default:
          if (code.startsWith('tab')) {
            const n = Number(code.slice(3));
            if (n === 9 && tabs.length > 0) {
              handleSelectTab(tabs[tabs.length - 1].id);
            } else if (n >= 1 && n <= 8 && tabs[n - 1]) {
              handleSelectTab(tabs[n - 1].id);
            }
          }
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('kestrel-shortcut', onHostShortcut);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('kestrel-shortcut', onHostShortcut);
    };
  }, [
    handleToggleSplitView,
    handleNewTab,
    handleCloseTab,
    handleReopenClosedTab,
    handleSelectTab,
    handleBack,
    handleForward,
    handleToggleBookmark,
    handleBookmarkAllTabs,
    triggerLoadSweep,
    handleNewWindow,
    handleNewIncognitoWindow,
    handleZoomIn,
    handleZoomOut,
    handleResetZoom,
    handleOpenFind,
    handleToggleFullscreen,
    findOpen,
    closeFind,
    focusedTab.id,
    focusedTab.url,
    primaryTab.id,
    tabs,
    settings.sidebarCollapsed,
    settings.showBookmarkBar,
    settings.pinchToZoom,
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
  navigateFocusedTabRef.current = navigateFocusedTab;

  // Native Rust Host IPC Event Subscription
  useEffect(() => {
    if (!isNativeHost()) return;
    const unsub = subscribeHostEvents((ev) => {
      switch (ev.type) {
        case 'initState': {
          if (hydratedRef.current) break;
          hydratedRef.current = true;
          const mode = ev.launchMode ?? 'normal';
          setLaunchMode(mode);
          setSystemMemory(ev.memory);
          if (ev.state) {
            const loadedSettings = ev.state.settings
              ? { ...DEFAULT_SETTINGS, ...ev.state.settings }
              : DEFAULT_SETTINGS;
            setSettings(loadedSettings);
            if (ev.state.bookmarks?.length) setBookmarks(ev.state.bookmarks);
            if (mode !== 'incognito') {
              if (ev.state.downloads) setDownloads(ev.state.downloads);
              if (ev.state.history) setHistory(ev.state.history);
            }

            if (mode === 'incognito') {
              setWindows((prev) =>
                prev.map((w, idx) => (idx === 0 ? { ...w, incognito: true } : w)),
              );
            } else if (mode === 'normal') {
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
                  const activeWin = savedWindows[Math.min(targetWinIdx, savedWindows.length - 1)] || savedWindows[0];
                  setWindows([activeWin]);
                  setActiveWindowIndex(0);
                } else if (behavior === 'ask') {
                  setPendingRestore({
                    windows: savedWindows,
                    activeWindowIndex: targetWinIdx,
                  });
                }
              }
            }
          } else if (mode === 'incognito') {
            setWindows((prev) =>
              prev.map((w, idx) => (idx === 0 ? { ...w, incognito: true } : w)),
            );
          }
          setHydratedFromHost(true);
          break;
        }
        case 'memorySnapshot':
          setSystemMemory(ev.memory);
          break;
        case 'tabTitleChanged':
          if (ev.title.trim() === 'blank' || ev.title.trim() === 'about:blank') {
            break;
          }
          setWindows((prev) =>
            prev.map((w) => ({
              ...w,
              tabs: w.tabs.map((t) => (t.id === ev.tabId ? { ...t, title: ev.title } : t)),
            })),
          );
          break;
        case 'tabUrlChanged':
          if (
            !ev.url.trim() ||
            ev.url.trim() === 'blank' ||
            ev.url === 'about:blank' ||
            ev.url.startsWith('about:')
          ) {
            break;
          }
          setWindows((prev) =>
            prev.map((w) => ({
              ...w,
              tabs: w.tabs.map((t) => {
                if (t.id !== ev.tabId) return t;
                if (t.url === ev.url) return t;
                const expectedSkip = skipHistoryPushRef.current[ev.tabId];
                let sameOrigin = false;
                try {
                  sameOrigin = new URL(t.url).origin === new URL(ev.url).origin;
                } catch {
                  sameOrigin = false;
                }
                const nextFaviconUrl = sameOrigin ? t.faviconUrl : undefined;
                if (expectedSkip && expectedSkip === ev.url) {
                  delete skipHistoryPushRef.current[ev.tabId];
                  return { ...t, url: ev.url, faviconUrl: nextFaviconUrl };
                }
                const currentInHistory = t.history[t.historyIndex];
                if (currentInHistory === ev.url) {
                  return { ...t, url: ev.url, faviconUrl: nextFaviconUrl };
                }
                const nextHistory = [...t.history.slice(0, t.historyIndex + 1), ev.url];
                return {
                  ...t,
                  url: ev.url,
                  faviconUrl: nextFaviconUrl,
                  history: nextHistory,
                  historyIndex: nextHistory.length - 1,
                };
              }),
            })),
          );
          break;
        case 'tabFaviconChanged':
          setWindows((prev) =>
            prev.map((w) => ({
              ...w,
              tabs: w.tabs.map((t) =>
                t.id === ev.tabId ? { ...t, faviconUrl: ev.faviconUrl } : t,
              ),
            })),
          );
          break;
        case 'contextMenuRequested': {
          const paneEl =
            secondaryTab?.id === ev.tabId ? secondaryPaneRef.current : primaryPaneRef.current;
          const paneRect = paneEl?.getBoundingClientRect();
          const absX = (paneRect?.left ?? 0) + ev.x;
          const absY = (paneRect?.top ?? 0) + ev.y;
          const clampedX = Math.max(8, Math.min(absX, window.innerWidth - 260));
          const clampedY = Math.max(8, Math.min(absY, window.innerHeight - 360));
          setContextMenu({
            x: clampedX,
            y: clampedY,
            tabId: ev.tabId,
            linkUrl: ev.linkUrl,
            linkText: ev.linkText,
            imgUrl: ev.imgUrl,
            videoUrl: ev.videoUrl ?? null,
            selection: ev.selection,
            isEditable: Boolean(ev.isEditable),
            isFrame: Boolean(ev.isFrame),
            frameUrl: ev.frameUrl ?? null,
            pageUrl: ev.pageUrl ?? null,
          });
          break;
        }
        case 'findMatchesUpdated':
          setFindMatchInfo({ current: ev.current, total: ev.total });
          break;
        case 'findOverlayClosed':
          setFindOpen(false);
          setFindMatchInfo(null);
          break;
        case 'tabZoomRequested':
          setWindows((prev) =>
            prev.map((w) => ({
              ...w,
              tabs: w.tabs.map((t) => {
                if (t.id !== ev.tabId) return t;
                const cur = t.zoomLevel ?? 1.0;
                const next =
                  ev.direction === 'reset'
                    ? 1.0
                    : stepZoom(cur, ev.direction === 'in' ? 'in' : 'out');
                if (isNativeHost()) {
                  sendToHost({ type: 'setTabZoom', tabId: ev.tabId, zoom: next });
                }
                return { ...t, zoomLevel: next };
              }),
            })),
          );
          break;
        case 'tabZoomChanged':
          setWindows((prev) =>
            prev.map((w) => ({
              ...w,
              tabs: w.tabs.map((t) => (t.id === ev.tabId ? { ...t, zoomLevel: ev.zoom } : t)),
            })),
          );
          break;
        case 'tabLoadingChanged':
          setIsNavigating(ev.loading);
          setWindows((prev) =>
            prev.map((w) => ({
              ...w,
              tabs: w.tabs.map((t) => {
                if (t.id !== ev.tabId) return t;
                const nextPhase = ev.phase ?? (ev.loading ? 'loading' : 'idle');
                return {
                  ...t,
                  loadingPhase: nextPhase,
                  lastLoadMs: ev.loadMs != null ? ev.loadMs : t.lastLoadMs,
                };
              }),
            })),
          );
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
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
          handleNewTabRef.current(ev.url);
          break;
        case 'openBackgroundTab':
          setWindows((prev) =>
            prev.map((w, idx) => {
              if (idx !== 0 && prev.length > 1) {
                // Target active window via ref or current first window fallback
              }
              const meta = resolvePageMetadata(ev.url);
              const bgId = `tab-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
              const newTab: BrowserTab = {
                id: bgId,
                workspaceId: w.activeWorkspace,
                title: meta.title,
                url: ev.url,
                history: [ev.url],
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
              if (!isInternalUrl(ev.url)) {
                sendToHost({ type: 'tabNavigate', tabId: bgId, url: ev.url });
              }
              return { ...w, tabs: [...w.tabs, newTab] };
            }),
          );
          break;
        case 'webviewFocused':
          setCommandOpen(false);
          setContextMenu(null);
          setCloseAllPopoversTrigger((n) => n + 1);
          break;
        case 'tabHistoryChanged':
          setWindows((prev) =>
            prev.map((w) => ({
              ...w,
              tabs: w.tabs.map((t) =>
                t.id === ev.tabId
                  ? {
                      ...t,
                      canGoBack: ev.canGoBack,
                      canGoForward: ev.canGoForward,
                      url:
                        ev.url &&
                        ev.url.trim().length > 0 &&
                        ev.url.trim() !== 'blank' &&
                        ev.url !== 'about:blank' &&
                        !ev.url.startsWith('about:')
                          ? ev.url
                          : t.url,
                    }
                  : t,
              ),
            })),
          );
          break;
        case 'tabLifecycleChanged':
          setWindows((prev) =>
            prev.map((w) => ({
              ...w,
              tabs: w.tabs.map((t) => {
                if (t.id !== ev.tabId) return t;
                return {
                  ...t,
                  lifecycleState: ev.state,
                  suspended: ev.state === 'suspended' || ev.state === 'unloaded',
                  scrollX: ev.scrollX ?? t.scrollX,
                  scrollY: ev.scrollY ?? t.scrollY,
                  memoryMb: ev.state === 'unloaded' ? 0 : ev.state === 'suspended' ? 0.2 : t.memoryMb,
                  threads: ev.state === 'unloaded' || ev.state === 'suspended' ? 0 : t.threads,
                  gpuMb: ev.state === 'unloaded' || ev.state === 'suspended' ? 0 : t.gpuMb,
                };
              }),
            })),
          );
          break;
        case 'shortcutTriggered':
          window.dispatchEvent(new CustomEvent('kestrel-shortcut', { detail: ev.action }));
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
        case 'pageClipStatus':
          setPageClipStatus({ busy: ev.busy, kind: ev.kind, text: ev.text });
          if (ev.kind === 'ok' || ev.kind === 'error') {
            showToast(ev.text);
          }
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

  // Persist browser state to native Rust config file (debounced) — never persist secondary or incognito windows
  useEffect(() => {
    if (!isNativeHost() || !hydratedFromHost || pendingRestore || launchMode !== 'normal') return;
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
    const primaryVisible =
      !primaryTab.suspended &&
      !isInternalUrl(primaryTab.url);
    const secondaryVisible =
      Boolean(secondaryTab) &&
      !secondaryTab!.suspended &&
      !isInternalUrl(secondaryTab!.url);

    const effectiveOverlayRect =
      contextMenuOverlayRect ??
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
        commandOpen ||
        toolbarOverlayOpen ||
        Boolean(bookmarkBarOverlayRect) ||
        Boolean(contextMenuOverlayRect) ||
        Boolean(pendingRestore),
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
    contextMenuOverlayRect,
    pendingRestore,
    currentWindow.incognito,
    settings.shieldLevel,
  ]);

  useEffect(() => {
    if (!contextMenu) {
      setContextMenuOverlayRect(null);
      return;
    }
    const raf = requestAnimationFrame(() => {
      if (contextMenuRef.current) {
        const r = contextMenuRef.current.getBoundingClientRect();
        setContextMenuOverlayRect({ x: r.left, y: r.top, width: r.width, height: r.height });
      }
    });
    const onDown = (e: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [contextMenu]);

  useEffect(() => {
    syncNativeViewport();
  }, [syncNativeViewport, splitRatio, settings.sidebarCollapsed, settings.tabLayout, settings.showBookmarkBar, settings.bookmarkBarHeight, findOpen]);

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
            onDuplicateTab={handleDuplicateTab}
            onTogglePinTab={handleTogglePinTab}
            onToggleMuteTab={handleToggleMuteTab}
            onCloseOtherTabs={handleCloseOtherTabs}
            onCloseTabsToRight={handleCloseTabsToRight}
            onReopenClosedTab={handleReopenClosedTab}
            canReopenClosedTab={closedTabs.length > 0}
            onReloadTab={(tabId) => {
              const target = tabs.find((t) => t.id === tabId);
              if (target && !isInternalUrl(target.url)) {
                sendToHost({ type: 'tabReload', tabId, hard: false });
              }
            }}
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
            onStopLoading={() => {
              if (!isInternalUrl(focusedTab.url)) {
                sendToHost({ type: 'tabStop', tabId: focusedTab.id });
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
            onBookmarkAllTabs={handleBookmarkAllTabs}
            onReopenClosedTab={handleReopenClosedTab}
            canReopenClosedTab={closedTabs.length > 0}
            onOpenDevTools={() => sendToHost({ type: 'openDevTools', tabId: focusedTab.id })}
            closeAllPopoversTrigger={closeAllPopoversTrigger}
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
            onZoomIn={handleZoomIn}
            onZoomOut={handleZoomOut}
            onResetZoom={handleResetZoom}
            onToggleFullscreen={handleToggleFullscreen}
            onOpenFind={handleOpenFind}
            onExpandSidebar={() => updateSettings({ sidebarCollapsed: false })}
            onChangeShieldLevel={(lvl: ShieldLevel) => updateSettings({ shieldLevel: lvl })}
            onClearDownloads={() => setDownloads([])}
            onTriggerSampleDownload={() =>
              handleTriggerDownload('volt-symbols-aarch64.tar.zst', 8.4)
            }
            pageClipStatus={pageClipStatus}
            onPageClipCapture={(mode) =>
              sendToHost({
                type: 'pageClipStart',
                tabId: focusedTab.id,
                mode,
                layout: settings.pageClipLayout ?? 'continuous',
                quality: settings.pageClipQuality ?? 0.9,
                hideSticky: settings.pageClipHideSticky ?? true,
                subfolder: settings.pageClipSubfolder ?? 'PageClip',
                settleMs: settings.pageClipSettleMs ?? 350,
                title: focusedTab.title,
                url: focusedTab.url,
              })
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
            {findOpen && (!isNativeHost() || isInternalUrl(focusedTab.url)) && (
              <div className="absolute top-2 right-4 z-40 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/95 dark:bg-[#1E232D]/95 border border-zinc-300 dark:border-zinc-700 shadow-[0_8px_24px_rgba(0,0,0,0.18)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.5)] w-80 backdrop-blur-md">
                <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <input
                  ref={findInputRef}
                  type="text"
                  value={findQuery}
                  onChange={(e) => {
                    const q = e.target.value;
                    setFindQuery(q);
                    if (findTimerRef.current) window.clearTimeout(findTimerRef.current);
                    if (!q) {
                      setFindMatchInfo(null);
                      runFind('', true, 0);
                      return;
                    }
                    runFind(q, true, 0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      runFind(findQuery, !e.shiftKey, e.shiftKey ? -1 : 1);
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      closeFind();
                    }
                  }}
                  placeholder="Find in page..."
                  className="flex-1 min-w-0 bg-transparent text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
                />
                {findQuery && findMatchInfo && (
                  <span className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0 px-1">
                    {findMatchInfo.total === 0
                      ? '0 of 0'
                      : `${findMatchInfo.current} of ${findMatchInfo.total}`}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => runFind(findQuery, false, -1)}
                  title="Previous match (Shift+Enter)"
                  aria-label="Previous match"
                  className="p-0.5 rounded text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => runFind(findQuery, true, 1)}
                  title="Next match (Enter)"
                  aria-label="Next match"
                  className="p-0.5 rounded text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={closeFind}
                  title="Close (Esc)"
                  aria-label="Close find bar"
                  className="p-0.5 rounded text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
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

              <div
                ref={primaryPaneRef}
                className="flex-1 min-h-0"
                style={isInternalUrl(primaryTab.url) ? { zoom: primaryTab.zoomLevel ?? 1 } : undefined}
              >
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

                  <div
                    ref={secondaryPaneRef}
                    className="flex-1 min-h-0"
                    style={isInternalUrl(secondaryTab.url) ? { zoom: secondaryTab.zoomLevel ?? 1 } : undefined}
                  >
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
                const targetWin =
                  pendingRestore.windows[
                    Math.min(pendingRestore.activeWindowIndex, pendingRestore.windows.length - 1)
                  ] || pendingRestore.windows[0];
                setWindows([targetWin]);
                setActiveWindowIndex(0);
                setPendingRestore(null);
              }}
              className="px-3 py-1.5 text-[11px] font-medium rounded-lg text-white bg-[#1A73E8] hover:bg-[#1557B0] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:hover:bg-[#AECBFA] transition-colors"
            >
              Yes, Restore
            </button>
          </div>
        </div>
      )}

      {contextMenu && (
        <div
          ref={contextMenuRef}
          role="menu"
          aria-label="Page context menu"
          style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
          className="fixed z-50 w-60 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-[#222327] shadow-[0_8px_28px_rgba(0,0,0,0.22)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.6)] py-1.5 text-xs text-zinc-800 dark:text-zinc-200 select-none"
        >
          {contextMenu.linkUrl && (
            <>
              <button
                type="button"
                onClick={() => {
                  handleNewTab(contextMenu.linkUrl!);
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Open link in new tab
              </button>
              <button
                type="button"
                onClick={() => {
                  const link = contextMenu.linkUrl!;
                  const id = `tab-${Date.now()}`;
                  const newTab: BrowserTab = {
                    id,
                    workspaceId: currentWindow.activeWorkspace,
                    title: contextMenu.linkText || link,
                    url: link,
                    history: [link],
                    historyIndex: 0,
                    suspended: false,
                    readerMode: false,
                    memoryMb: 12,
                    threads: 1,
                    gpuMb: 2,
                    pid: 4100 + tabs.length,
                    blockedTrackers: 0,
                    lastLoadMs: 0,
                    faviconKind: 'web',
                  };
                  updateActiveWindow((w) => ({
                    ...w,
                    tabs: [...w.tabs, newTab],
                    secondaryTabId: id,
                    focusedPane: 'secondary',
                  }));
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Open link in split view
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isNativeHost()) {
                    sendToHost({ type: 'openNewWindow', incognito: false, url: contextMenu.linkUrl! });
                  } else {
                    handleNewWindow();
                  }
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Open link in new window
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isNativeHost()) {
                    sendToHost({ type: 'openNewWindow', incognito: true, url: contextMenu.linkUrl! });
                  } else {
                    handleNewIncognitoWindow();
                  }
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Open link in Incognito window
              </button>
              <div className="my-1 border-t border-zinc-200 dark:border-zinc-700/70" />
              <button
                type="button"
                onClick={() => {
                  const link = contextMenu.linkUrl!;
                  const filename = link.split('/').pop()?.split('?')[0] || 'download.html';
                  sendToHost({ type: 'startDownload', url: link, filename });
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Save link as...
              </button>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(contextMenu.linkUrl!);
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Copy link address
              </button>
              <div className="my-1 border-t border-zinc-200 dark:border-zinc-700/70" />
            </>
          )}

          {contextMenu.imgUrl && (
            <>
              <button
                type="button"
                onClick={() => {
                  handleNewTab(contextMenu.imgUrl!);
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Open image in new tab
              </button>
              <button
                type="button"
                onClick={() => {
                  const img = contextMenu.imgUrl!;
                  const filename = img.split('/').pop()?.split('?')[0] || 'image.png';
                  sendToHost({ type: 'startDownload', url: img, filename });
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Save image as...
              </button>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(contextMenu.imgUrl!);
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Copy image address
              </button>
              <button
                type="button"
                onClick={() => {
                  handleNewTab(
                    `https://lens.google.com/uploadbyurl?url=${encodeURIComponent(contextMenu.imgUrl!)}`,
                  );
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Search image with Google Lens
              </button>
              <div className="my-1 border-t border-zinc-200 dark:border-zinc-700/70" />
            </>
          )}

          {contextMenu.videoUrl && (
            <>
              <button
                type="button"
                onClick={() => {
                  sendToHost({
                    type: 'evalInTab',
                    tabId: contextMenu.tabId,
                    script: 'const v = window.__kestrelCtxTarget?.closest("video"); if (v) v.loop = !v.loop;',
                  });
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Loop
              </button>
              <button
                type="button"
                onClick={() => {
                  sendToHost({
                    type: 'evalInTab',
                    tabId: contextMenu.tabId,
                    script: 'const v = window.__kestrelCtxTarget?.closest("video"); if (v) v.controls = !v.controls;',
                  });
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Show all controls
              </button>
              <button
                type="button"
                onClick={() => {
                  handleNewTab(contextMenu.videoUrl!);
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Open video in new tab
              </button>
              <button
                type="button"
                onClick={() => {
                  const vid = contextMenu.videoUrl!;
                  const filename = vid.split('/').pop()?.split('?')[0] || 'video.mp4';
                  sendToHost({ type: 'startDownload', url: vid, filename });
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Save video as...
              </button>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(contextMenu.videoUrl!);
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Copy video address
              </button>
              <button
                type="button"
                onClick={() => {
                  sendToHost({
                    type: 'evalInTab',
                    tabId: contextMenu.tabId,
                    script: 'const v = window.__kestrelCtxTarget?.closest("video"); if (v && document.pictureInPictureEnabled) { if (document.pictureInPictureElement) document.exitPictureInPicture(); else v.requestPictureInPicture().catch(()=>{}); }',
                  });
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Picture in picture
              </button>
              <div className="my-1 border-t border-zinc-200 dark:border-zinc-700/70" />
            </>
          )}

          {contextMenu.isEditable && (
            <>
              <button
                type="button"
                onClick={() => {
                  sendToHost({ type: 'evalInTab', tabId: contextMenu.tabId, script: 'document.execCommand("undo");' });
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Undo
              </button>
              <button
                type="button"
                onClick={() => {
                  sendToHost({ type: 'evalInTab', tabId: contextMenu.tabId, script: 'document.execCommand("redo");' });
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Redo
              </button>
              <div className="my-1 border-t border-zinc-200 dark:border-zinc-700/70" />
              <button
                type="button"
                onClick={() => {
                  sendToHost({ type: 'evalInTab', tabId: contextMenu.tabId, script: 'document.execCommand("cut");' });
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Cut
              </button>
              <button
                type="button"
                onClick={() => {
                  sendToHost({ type: 'evalInTab', tabId: contextMenu.tabId, script: 'document.execCommand("copy");' });
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Copy
              </button>
              <button
                type="button"
                onClick={() => {
                  sendToHost({ type: 'evalInTab', tabId: contextMenu.tabId, script: 'document.execCommand("paste");' });
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Paste
              </button>
              <button
                type="button"
                onClick={() => {
                  sendToHost({ type: 'evalInTab', tabId: contextMenu.tabId, script: 'document.execCommand("selectAll");' });
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Select all
              </button>
              <div className="my-1 border-t border-zinc-200 dark:border-zinc-700/70" />
            </>
          )}

          {contextMenu.selection && (
            <>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(contextMenu.selection!);
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Copy
              </button>
              <button
                type="button"
                onClick={() => {
                  handleNewTab(`https://www.google.com/search?q=${encodeURIComponent(contextMenu.selection!)}`);
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left truncate hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Search for &ldquo;{contextMenu.selection.slice(0, 24)}&rdquo;
              </button>
              <button
                type="button"
                onClick={() => {
                  const base = (contextMenu.pageUrl || focusedTab.url).split('#')[0];
                  const frag = `${base}#:~:text=${encodeURIComponent(contextMenu.selection!)}`;
                  void navigator.clipboard?.writeText(frag);
                  showToast('Link to highlight copied');
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Copy link to highlight
              </button>
              <div className="my-1 border-t border-zinc-200 dark:border-zinc-700/70" />
            </>
          )}

          {contextMenu.isFrame && contextMenu.frameUrl && (
            <>
              <button
                type="button"
                onClick={() => {
                  sendToHost({
                    type: 'evalInTab',
                    tabId: contextMenu.tabId,
                    script: 'window.location.reload();',
                  });
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                Reload frame
              </button>
              <button
                type="button"
                onClick={() => {
                  handleNewTab(`view-source:${contextMenu.frameUrl}`);
                  setContextMenu(null);
                }}
                className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
              >
                View frame source
              </button>
              <div className="my-1 border-t border-zinc-200 dark:border-zinc-700/70" />
            </>
          )}

          <button
            type="button"
            disabled={focusedTab.historyIndex <= 0}
            onClick={() => {
              handleBack();
              setContextMenu(null);
            }}
            className="w-full px-3.5 py-1.5 text-left disabled:opacity-40 hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
          >
            Back
          </button>
          <button
            type="button"
            disabled={focusedTab.historyIndex >= focusedTab.history.length - 1}
            onClick={() => {
              handleForward();
              setContextMenu(null);
            }}
            className="w-full px-3.5 py-1.5 text-left disabled:opacity-40 hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
          >
            Forward
          </button>
          <button
            type="button"
            onClick={() => {
              if (!isInternalUrl(focusedTab.url)) {
                sendToHost({ type: 'tabReload', tabId: focusedTab.id });
              }
              setContextMenu(null);
            }}
            className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
          >
            Reload
          </button>
          <div className="my-1 border-t border-zinc-200 dark:border-zinc-700/70" />
          <button
            type="button"
            onClick={() => {
              sendToHost({
                type: 'evalInTab',
                tabId: contextMenu.tabId,
                script: 'window.print();',
              });
              setContextMenu(null);
            }}
            className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
          >
            Print...
          </button>
          <button
            type="button"
            onClick={() => {
              const targetUrl = contextMenu.pageUrl || focusedTab.url;
              if (!isInternalUrl(targetUrl)) {
                const filename = `${(focusedTab.title || 'page').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || 'page'}.html`;
                sendToHost({ type: 'startDownload', url: targetUrl, filename });
              }
              setContextMenu(null);
            }}
            className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
          >
            Save as...
          </button>
          <button
            type="button"
            onClick={() => {
              handleToggleReaderMode(contextMenu.tabId);
              setContextMenu(null);
            }}
            className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
          >
            Open in reading mode
          </button>
          <button
            type="button"
            onClick={() => {
              handleToggleBookmark();
              setContextMenu(null);
            }}
            className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
          >
            Bookmark this page
          </button>
          <div className="my-1 border-t border-zinc-200 dark:border-zinc-700/70" />
          <button
            type="button"
            onClick={() => {
              const targetUrl = contextMenu.pageUrl || focusedTab.url;
              if (!isInternalUrl(targetUrl)) {
                handleNewTab(`view-source:${targetUrl}`);
              }
              setContextMenu(null);
            }}
            className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
          >
            View page source
          </button>
          <button
            type="button"
            onClick={() => {
              sendToHost({ type: 'openDevTools', tabId: contextMenu.tabId });
              setContextMenu(null);
            }}
            className="w-full px-3.5 py-1.5 text-left hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-colors"
          >
            Inspect
          </button>
        </div>
      )}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-white/95 dark:bg-[#1E222A]/95 text-xs font-medium text-zinc-800 dark:text-zinc-100 shadow-lg backdrop-blur-md"
        >
          {toastMessage}
        </div>
      )}

      </div>
    </div>
  );
}

