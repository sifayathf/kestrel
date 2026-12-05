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
  | { type: 'windowAction'; action: 'minimize' | 'toggle_maximize' | 'close' }
  | {
      type: 'syncViewport';
      primaryTabId: string;
      primaryUrl: string;
      secondaryTabId: string | null;
      secondaryUrl: string | null;
      primaryRect: ViewportRect | null;
      secondaryRect: ViewportRect | null;
      overlayOpen: boolean;
      overlayRect?: ViewportRect | null;
      incognito?: boolean;
      shieldLevel: ShieldLevel;
    }
  | { type: 'tabNavigate'; tabId: string; url: string }
  | { type: 'tabBack'; tabId: string }
  | { type: 'tabForward'; tabId: string }
  | { type: 'tabReload'; tabId: string }
  | { type: 'suspendTab'; tabId: string }
  | { type: 'closeTab'; tabId: string }
  | { type: 'toggleReaderMode'; tabId: string; enabled: boolean; theme: 'dark' | 'light' }
  | { type: 'saveState'; state: PersistedState }
  | { type: 'startDownload'; url: string; filename: string }
  | { type: 'setPerformanceMode'; mode: 'frugal' | 'performance' }
  | { type: 'requestMemorySnapshot' }
  | { type: 'importFromChrome'; importBookmarks: boolean; importHistory: boolean };

export type HostEvent =
  | {
      type: 'initState';
      state: PersistedState | null;
      memory: SystemMemorySnapshot;
      platform: 'windows' | 'linux';
    }
  | { type: 'memorySnapshot'; memory: SystemMemorySnapshot }
  | { type: 'tabTitleChanged'; tabId: string; title: string }
  | { type: 'tabUrlChanged'; tabId: string; url: string }
  | { type: 'tabLoadingChanged'; tabId: string; loading: boolean; loadMs: number | null }
  | { type: 'trackerBlocked'; tabId: string; delta: number }
  | { type: 'tabAutoSuspended'; tabIds: string[] }
  | { type: 'openNewTab'; url: string }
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
