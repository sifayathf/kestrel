import { BrowserSettings, BrowserTab, BrowserWindowSession, BookmarkItem, DownloadItem, HistoryEntry, ShieldLevel, WorkspaceId } from '../types/browser';

export interface ViewportRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SystemMemorySnapshot {
  hostPid: number;
  hostRamMb: number;
  rendererRamMb: number;
  totalRamMb: number;
  rendererProcessCount: number;
}

export interface PersistedState {
  settings: BrowserSettings;
  bookmarks: BookmarkItem[];
  downloads: DownloadItem[];
  history?: HistoryEntry[];
  tabs: BrowserTab[];
  activeTabId: string | null;
  activeWorkspace: WorkspaceId;
  windows?: BrowserWindowSession[];
  activeWindowIndex?: number;
}

export type UiCommand =
  | { type: 'ready' }
  | { type: 'dragWindow' }
  | { type: 'windowAction'; action: 'minimize' | 'toggle_maximize' | 'toggle_fullscreen' | 'close' }
  | {
      type: 'syncViewport';
      primaryTabId: string;
      primaryUrl: string;
      secondaryTabId: string | null;
      secondaryUrl: string | null;
      primaryRect: ViewportRect | null;
      secondaryRect: ViewportRect | null;
      primaryHiddenForPreview?: boolean;
      secondaryHiddenForPreview?: boolean;
      overlayOpen: boolean;
      overlayRect?: ViewportRect | null;
      incognito?: boolean;
      shieldLevel: ShieldLevel;
    }
  | { type: 'tabNavigate'; tabId: string; url: string }
  | { type: 'tabBack'; tabId: string }
  | { type: 'tabForward'; tabId: string }
  | { type: 'tabReload'; tabId: string; hard?: boolean }
  | { type: 'tabStop'; tabId: string }
  | { type: 'suspendTab'; tabId: string }
  | { type: 'closeTab'; tabId: string }
  | { type: 'openDevTools'; tabId: string }
  | { type: 'setTabMuted'; tabId: string; muted: boolean }
  | { type: 'toggleReaderMode'; tabId: string; enabled: boolean; theme: 'dark' | 'light' }
  | { type: 'saveState'; state: PersistedState }
  | { type: 'startDownload'; url: string; filename: string }
  | { type: 'openDownload'; path: string }
  | { type: 'showDownloadInFolder'; path: string }
  | { type: 'evalInTab'; tabId: string; script: string }
  | { type: 'setPerformanceMode'; mode: 'frugal' | 'performance' }
  | { type: 'requestMemorySnapshot' }
  | { type: 'importFromChrome'; importBookmarks: boolean; importHistory: boolean }
  | { type: 'openNewWindow'; incognito: boolean; url?: string }
  | { type: 'setTabZoom'; tabId: string; zoom: number }
  | { type: 'findInPage'; tabId: string; query: string; forward: boolean; clear?: boolean; step?: number }
  | {
      type: 'setFindOverlay';
      open: boolean;
      tabId: string;
      viewportRect: ViewportRect | null;
      dark: boolean;
    }
  | {
      type: 'pageClipStart';
      tabId: string;
      mode: 'full' | 'visible' | 'region';
      layout: 'continuous' | 'a4';
      quality: number;
      hideSticky: boolean;
      subfolder: string;
      settleMs: number;
      title: string;
      url: string;
    };

export type HostEvent =
  | {
      type: 'initState';
      state: PersistedState | null;
      memory: SystemMemorySnapshot;
      platform: 'windows' | 'linux';
      launchMode?: 'normal' | 'new-window' | 'incognito';
    }
  | { type: 'memorySnapshot'; memory: SystemMemorySnapshot }
  | { type: 'tabTitleChanged'; tabId: string; title: string }
  | { type: 'tabUrlChanged'; tabId: string; url: string }
  | { type: 'tabFaviconChanged'; tabId: string; faviconUrl: string }
  | { type: 'tabZoomRequested'; tabId: string; direction: 'in' | 'out' | 'reset' }
  | { type: 'tabZoomChanged'; tabId: string; zoom: number }
  | { type: 'fullscreenChanged'; fullscreen: boolean }
  | { type: 'findMatchesUpdated'; tabId: string; current: number; total: number }
  | { type: 'findOverlayClosed' }
  | {
      type: 'contextMenuRequested';
      tabId: string;
      x: number;
      y: number;
      linkUrl: string | null;
      linkText: string | null;
      imgUrl: string | null;
      videoUrl?: string | null;
      selection: string | null;
      isEditable?: boolean;
      isFrame?: boolean;
      frameUrl?: string | null;
      pageUrl?: string | null;
    }
  | {
      type: 'tabLoadingChanged';
      tabId: string;
      loading: boolean;
      loadMs: number | null;
      phase?: 'idle' | 'connecting' | 'loading' | 'dom_ready';
    }
  | { type: 'trackerBlocked'; tabId: string; delta: number }
  | { type: 'tabAutoSuspended'; tabIds: string[] }
  | {
      type: 'tabLifecycleChanged';
      tabId: string;
      state: 'active' | 'background' | 'suspended' | 'unloaded';
      scrollX?: number;
      scrollY?: number;
    }
  | { type: 'webviewFocused'; tabId: string }
  | {
      type: 'tabHistoryChanged';
      tabId: string;
      canGoBack: boolean;
      canGoForward: boolean;
      url: string | null;
    }
  | { type: 'openNewTab'; url: string }
  | { type: 'openBackgroundTab'; url: string }
  | { type: 'shortcutTriggered'; action: string }
  | {
      type: 'downloadUpdate';
      id: string;
      filename: string;
      source: string;
      sizeMb: number;
      progress: number;
      completed: boolean;
      localPath: string | null;
    }
  | {
      type: 'chromeImportResult';
      bookmarks: BookmarkItem[];
      history: HistoryEntry[];
      importedBookmarks: number;
      importedHistory: number;
      error: string | null;
    }
  | {
      type: 'pageClipStatus';
      tabId: string;
      busy: boolean;
      kind: 'info' | 'ok' | 'error';
      text: string;
      pages: number | null;
      bytes: number | null;
      path: string | null;
    };

declare global {
  interface Window {
    ipc?: {
      postMessage: (message: string) => void;
    };
  }
}

export function isNativeHost(): boolean {
  return typeof window !== 'undefined' && typeof window.ipc?.postMessage === 'function';
}

export function sendToHost(cmd: UiCommand): void {
  if (isNativeHost()) {
    window.ipc!.postMessage(JSON.stringify(cmd));
  }
}

export function subscribeHostEvents(handler: (event: HostEvent) => void): () => void {
  const listener = (e: Event) => {
    const custom = e as CustomEvent<HostEvent>;
    if (custom.detail) {
      handler(custom.detail);
    }
  };
  window.addEventListener('kestrel:host', listener);
  return () => window.removeEventListener('kestrel:host', listener);
}

export function isInternalUrl(url: string): boolean {
  return url.startsWith('kestrel://') || url.startsWith('volt://');
}
