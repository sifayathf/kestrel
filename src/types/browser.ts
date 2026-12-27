export type WorkspaceId = 'engineering' | 'research' | 'reading';

export type TabLayoutMode = 'vertical' | 'horizontal';

export type ShieldLevel = 'standard' | 'strict' | 'off';

export type ThemeMode = 'dark' | 'light';

export type ColorSchemeId =
  | 'default-light'
  | 'default-dark'
  | 'modern-dark'
  | 'chrome-dark'
  | 'slate'
  | 'twilight'
  | 'midnight-emerald'
  | 'obsidian-rose'
  | 'amber-dusk'
  | 'chrome-light'
  | 'chrome-classic-light'
  | 'chrome-mint'
  | 'chrome-lavender'
  | 'chrome-rose'
  | 'chrome-sand'
  | 'chrome-sky'
  | 'chrome-peach'
  | 'chrome-sage'
  | 'emerald-deck'
  | 'emerald-deck-light'
  | 'custom-image';

export interface CustomImageTheme {
  sourceName: string;
  mode: ThemeMode;
  swatches: string[];
  accentHex: string;
  trayHex: string;
  tabInactiveHex: string;
  tabInactiveHoverHex: string;
  tabSecondaryHex: string;
  toolbarHex: string;
  omniboxHex: string;
  omniboxFocusHex: string;
  borderHex: string;
  tabBorderHex: string;
  glowRgba: string;
  gradientFrom: string;
  gradientMid: string;
  gradientTo: string;
}

export type TabShape = 'chrome-refresh' | 'chrome-slim' | 'wave-vertical' | 'wave-slant' | 'squared' | 'fan-deck' | 'fan-deck-chrome' | 'cascade-deck';

export type OmniboxBorderId = 'theme' | 'chrome-blue' | 'sky' | 'neutral' | 'violet' | 'emerald';

export type ActiveTabGlowId = 'same' | OmniboxBorderId;

export type TabStripBottomLineMode = 'tab-only' | 'full-width' | 'none';

export type ActiveTabGradientId =
  | 'none'
  | 'orchid-pink'
  | 'prism'
  | 'cyber'
  | 'ember'
  | 'pastel-orchid'
  | 'pastel-sky'
  | 'pastel-warm'
  | 'pastel-mint'
  | 'pastel-blue'
  | 'pastel-coral'
  | 'aurora'
  | 'ocean'
  | 'sunset'
  | 'emerald'
  | 'violet'
  | 'custom';

export type SearchEngineId =
  | 'None'
  | 'Google'
  | 'DuckDuckGo'
  | 'Yandex'
  | 'Bing'
  | 'Yahoo'
  | 'Brave'
  | 'Startpage'
  | 'Volt Index';

export type InactiveTabStyle =
  | 'theme'
  | 'tinted'
  | 'frosted'
  | 'gradient'
  | 'contrast'
  | 'custom';

export type ToolbarBorderMode = 'bottom' | 'top' | 'both' | 'none';

export type StartupBehavior = 'ask' | 'restore' | 'fresh';

export type PerformanceMode = 'frugal' | 'performance';

export type BookmarkBarFontId =
  | 'system'
  | 'condensed'
  | 'compact-sans'
  | 'mono'
  | 'grotesque';

export type BookmarkBarColorPreset =
  | 'theme'
  | 'tray'
  | 'white'
  | 'lavender'
  | 'ice'
  | 'slate'
  | 'custom';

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
  zoomLevel?: number;
  lifecycleState?: 'active' | 'background' | 'suspended' | 'unloaded';
  scrollX?: number;
  scrollY?: number;
  muted?: boolean;
  canGoBack?: boolean;
  canGoForward?: boolean;
  loadingPhase?: 'idle' | 'connecting' | 'loading' | 'dom_ready';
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
  localPath?: string;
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
  bookmarkBarColor?: BookmarkBarColorPreset;
  bookmarkBarCustomColor?: string;
  bookmarkBarTextColor?: 'auto' | 'dark' | 'light' | 'custom';
  bookmarkBarCustomTextColor?: string;
  bookmarkBarFont?: BookmarkBarFontId;
  bookmarkBarFontSize?: 10 | 11 | 12;
  bookmarkBarHeight?: number;
  bookmarkBarVerticalOffset?: number;
  showSplitButton?: boolean;
  showThemesButton?: boolean;
  showSettingsButton?: boolean;
  omniboxBorder: OmniboxBorderId;
  activeTabGlow?: ActiveTabGlowId;
  tabStripBottomLine?: TabStripBottomLineMode;
  activeTabGradient?: ActiveTabGradientId;
  activeTabOpacity?: number;
  customGradientFrom?: string;
  customGradientMid?: string;
  customGradientTo?: string;
  inactiveTabStyle?: InactiveTabStyle;
  inactiveTabGradient?: string;
  inactiveTabOpacity?: number;
  customInactiveTabColor?: string;
  customInactiveGradientFrom?: string;
  customInactiveGradientMid?: string;
  customInactiveGradientTo?: string;
  sidebarCollapsed: boolean;
  shieldLevel: ShieldLevel;
  autoSuspendTabs: boolean;
  webGpuAcceleration: boolean;
  pinchToZoom?: boolean;
  searchEngine: SearchEngineId;
  readerFontSize: 'sm' | 'md' | 'lg';
  readerWidth: 'narrow' | 'standard' | 'wide';
  startupBehavior?: StartupBehavior;
  performanceMode?: PerformanceMode;
  showPageClipButton?: boolean;
  pageClipLayout?: 'continuous' | 'a4';
  pageClipQuality?: number;
  pageClipHideSticky?: boolean;
  pageClipSubfolder?: string;
  pageClipSettleMs?: number;
  customImageTheme?: CustomImageTheme;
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
