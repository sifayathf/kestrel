export type WorkspaceId = 'engineering' | 'research' | 'reading';

export type TabLayoutMode = 'vertical' | 'horizontal';

export type ShieldLevel = 'standard' | 'strict' | 'off';

export type ThemeMode = 'dark' | 'light';

export type ColorSchemeId =
  | 'modern-dark'
  | 'chrome-dark'
  | 'slate'
  | 'twilight'
  | 'chrome-light'
  | 'chrome-classic-light'
  | 'chrome-mint'
  | 'chrome-lavender'
  | 'chrome-rose'
  | 'chrome-sand';

export type TabShape = 'chrome-refresh' | 'chrome-slim' | 'wave-vertical' | 'wave-slant' | 'squared';

export type OmniboxBorderId = 'theme' | 'chrome-blue' | 'sky' | 'neutral' | 'violet' | 'emerald';

export type ActiveTabGlowId = 'same' | OmniboxBorderId;

export type TabStripBottomLineMode = 'tab-only' | 'full-width' | 'none';

export type ActiveTabGradientId = 'none' | 'aurora' | 'ocean' | 'sunset' | 'emerald' | 'violet' | 'custom';

export type ToolbarBorderMode = 'bottom' | 'top' | 'both' | 'none';

export type StartupBehavior = 'ask' | 'restore' | 'fresh';

export type PerformanceMode = 'frugal' | 'performance';

export interface BrowserTab {
  id: string;
  workspaceId: WorkspaceId;
  title: string;
  url: string;
  history: string[];
  historyIndex: number;
  pinned?: boolean;
  suspended: boolean;
  readerMode: boolean;
  memoryMb: number;
  threads: number;
  gpuMb: number;
  pid: number;
  blockedTrackers: number;
  lastLoadMs: number;
  faviconKind: 'volt' | 'docs' | 'github' | 'dispatch' | 'process' | 'settings' | 'web';
  faviconUrl?: string;
}

export interface BrowserWindowSession {
  id: string;
  incognito?: boolean;
  tabs: BrowserTab[];
  activeWorkspace: WorkspaceId;
  primaryTabId: string;
  secondaryTabId: string | null;
  focusedPane: 'primary' | 'secondary';
}

export interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  domain: string;
  category: string;
  faviconKind: BrowserTab['faviconKind'];
  isFolder?: boolean;
  folderId?: string;
}

export interface DownloadItem {
  id: string;
  filename: string;
  source: string;
  sizeMb: number;
  progress: number;
  completed: boolean;
  timestamp: string;
}

export interface HistoryEntry {
  id: string;
  title: string;
  url: string;
  faviconKind: BrowserTab['faviconKind'];
  visitedAt: string;
}

export interface BrowserSettings {
  theme: ThemeMode;
  colorScheme: ColorSchemeId;
  tabLayout: TabLayoutMode;
  tabShape: TabShape;
  tabBorders: boolean;
  toolbarBorders: ToolbarBorderMode;
  showBookmarkBar: boolean;
  omniboxBorder: OmniboxBorderId;
  activeTabGlow?: ActiveTabGlowId;
  tabStripBottomLine?: TabStripBottomLineMode;
  activeTabGradient?: ActiveTabGradientId;
  customGradientFrom?: string;
  customGradientTo?: string;
  sidebarCollapsed: boolean;
  shieldLevel: ShieldLevel;
  autoSuspendTabs: boolean;
  webGpuAcceleration: boolean;
  searchEngine: 'Volt Index' | 'DuckDuckGo' | 'Crates.io';
  readerFontSize: 'sm' | 'md' | 'lg';
  readerWidth: 'narrow' | 'standard' | 'wide';
  startupBehavior?: StartupBehavior;
  performanceMode?: PerformanceMode;
}

export interface DispatchArticle {
  id: string;
  title: string;
  subtitle: string;
  author: string;
  date: string;
  readTime: string;
  topic: 'Systems' | 'Graphics' | 'Security' | 'Web Standards';
  image?: string;
  imageAlt?: string;
  summary: string;
  paragraphs: string[];
  codeSnippet?: {
    caption: string;
    code: string;
  };
}
