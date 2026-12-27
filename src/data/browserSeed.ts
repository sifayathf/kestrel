import {
  ActiveTabGradientId,
  BookmarkItem,
  BrowserSettings,
  BrowserTab,
  ColorSchemeId,
  DispatchArticle,
  DownloadItem,
  HistoryEntry,
  SearchEngineId,
  WorkspaceId,
} from '../types/browser';

export const WORKSPACES: { id: WorkspaceId; label: string; description: string }[] = [
  { id: 'engineering', label: 'Engineering', description: 'Rust crates, repository & compositor benchmarks' },
  { id: 'research', label: 'Research', description: 'Browser architecture essays & specifications' },
  { id: 'reading', label: 'Reading', description: 'Saved technical dispatches & longform notes' },
];

export const INITIAL_TABS: BrowserTab[] = [
  {
    id: 'tab-start',
    workspaceId: 'engineering',
    title: 'Start Page',
    url: 'volt://newtab',
    history: ['volt://newtab'],
    historyIndex: 0,
    suspended: false,
    readerMode: false,
    memoryMb: 11.2,
    threads: 1,
    gpuMb: 2.0,
    pid: 4108,
    blockedTrackers: 0,
    lastLoadMs: 6,
    faviconKind: 'volt',
  },
];

export const PINNED_ESSENTIALS: BookmarkItem[] = [
  {
    id: 'pin-dispatch',
    title: 'Dispatch',
    url: 'volt://dispatch',
    domain: 'volt://dispatch',
    category: 'Editorial',
    faviconKind: 'dispatch',
  },
  {
    id: 'pin-docs',
    title: 'Rust Docs',
    url: 'https://docs.rs/tokio/latest/tokio',
    domain: 'docs.rs',
    category: 'Documentation',
    faviconKind: 'docs',
  },
  {
    id: 'pin-repo',
    title: 'Repository',
    url: 'https://github.com/volt-browser/volt',
    domain: 'github.com',
    category: 'Source',
    faviconKind: 'github',
  },
  {
    id: 'pin-processes',
    title: 'Processes',
    url: 'volt://processes',
    domain: 'volt://processes',
    category: 'Diagnostics',
    faviconKind: 'process',
  },
];

export const BOOKMARKS: BookmarkItem[] = [
  ...PINNED_ESSENTIALS,
  {
    id: 'bm-layout',
    title: 'volt-layout Crate Documentation',
    url: 'https://docs.rs/volt-layout/latest',
    domain: 'docs.rs',
    category: 'Rust Crates',
    faviconKind: 'docs',
  },
  {
    id: 'bm-webgpu',
    title: 'Zero-Copy Compositing in WebGPU',
    url: 'volt://dispatch/webgpu-compositor',
    domain: 'volt://dispatch',
    category: 'Graphics',
    faviconKind: 'dispatch',
  },
  {
    id: 'bm-settings',
    title: 'Browser Preferences & Shortcuts',
    url: 'volt://settings',
    domain: 'volt://settings',
    category: 'System',
    faviconKind: 'settings',
  },
];

export const INITIAL_DOWNLOADS: DownloadItem[] = [
  {
    id: 'dl-1',
    filename: 'volt-nightly-aarch64.dmg',
    source: 'releases.volt.rs',
    sizeMb: 34.8,
    progress: 100,
    completed: true,
    timestamp: '12 mins ago',
  },
  {
    id: 'dl-2',
    filename: 'wgpu-shader-trace-04.json',
    source: 'github.com/volt-browser',
    sizeMb: 2.1,
    progress: 100,
    completed: true,
    timestamp: '1 hour ago',
  },
];

export const INITIAL_HISTORY: HistoryEntry[] = [
  {
    id: 'hist-1',
    title: 'Volt Dispatch — Parallel Style & WebGPU',
    url: 'volt://dispatch',
    faviconKind: 'dispatch',
    visitedAt: 'Just now',
  },
  {
    id: 'hist-2',
    title: 'tokio — Rust Asynchronous Runtime Docs',
    url: 'https://docs.rs/tokio/latest/tokio',
    faviconKind: 'docs',
    visitedAt: '4 mins ago',
  },
  {
    id: 'hist-3',
    title: 'volt-browser/volt: Parallel Rust engine',
    url: 'https://github.com/volt-browser/volt',
    faviconKind: 'github',
    visitedAt: '11 mins ago',
  },
  {
    id: 'hist-4',
    title: 'Process & Memory Architecture',
    url: 'volt://processes',
    faviconKind: 'process',
    visitedAt: '18 mins ago',
  },
  {
    id: 'hist-5',
    title: 'Zero-Copy Compositing in WebGPU',
    url: 'volt://dispatch/webgpu-compositor',
    faviconKind: 'dispatch',
    visitedAt: '27 mins ago',
  },
];

export const COLOR_SCHEMES: {
  id: ColorSchemeId;
  label: string;
  mode: 'dark' | 'light';
  trayHex: string;
  toolbarHex: string;
  accentHex: string;
}[] = [
  {
    id: 'default-light',
    label: 'Default Light',
    mode: 'light',
    trayHex: '#D3E3FD',
    toolbarHex: '#FFFFFF',
    accentHex: '#1A73E8',
  },
  {
    id: 'default-dark',
    label: 'Default Dark',
    mode: 'dark',
    trayHex: '#202124',
    toolbarHex: '#3C4043',
    accentHex: '#8AB4F8',
  },
  {
    id: 'modern-dark',
    label: 'Modern Dark',
    mode: 'dark',
    trayHex: '#1B112E',
    toolbarHex: '#2B2042',
    accentHex: '#A78BFA',
  },
  {
    id: 'chrome-dark',
    label: 'Chrome Dark',
    mode: 'dark',
    trayHex: '#1E1F22',
    toolbarHex: '#35363A',
    accentHex: '#8AB4F8',
  },
  {
    id: 'slate',
    label: 'Slate Blue',
    mode: 'dark',
    trayHex: '#10151F',
    toolbarHex: '#28303F',
    accentHex: '#669DF6',
  },
  {
    id: 'twilight',
    label: 'Twilight',
    mode: 'dark',
    trayHex: '#181326',
    toolbarHex: '#2D2442',
    accentHex: '#C58AF9',
  },
  {
    id: 'midnight-emerald',
    label: 'Midnight Emerald',
    mode: 'dark',
    trayHex: '#081814',
    toolbarHex: '#123027',
    accentHex: '#34D399',
  },
  {
    id: 'obsidian-rose',
    label: 'Obsidian Rose',
    mode: 'dark',
    trayHex: '#1A0E15',
    toolbarHex: '#2F1926',
    accentHex: '#FB7185',
  },
  {
    id: 'amber-dusk',
    label: 'Amber Dusk',
    mode: 'dark',
    trayHex: '#19130C',
    toolbarHex: '#2D2216',
    accentHex: '#FBBF24',
  },
  {
    id: 'chrome-light',
    label: 'Chrome Ice Blue',
    mode: 'light',
    trayHex: '#DFE7F5',
    toolbarHex: '#FFFFFF',
    accentHex: '#1A73E8',
  },
  {
    id: 'chrome-classic-light',
    label: 'Chrome Silver',
    mode: 'light',
    trayHex: '#D8DEE9',
    toolbarHex: '#F7F9FC',
    accentHex: '#4D90FE',
  },
  {
    id: 'chrome-mint',
    label: 'Chrome Mint',
    mode: 'light',
    trayHex: '#D8EDE5',
    toolbarHex: '#FFFFFF',
    accentHex: '#188038',
  },
  {
    id: 'chrome-lavender',
    label: 'Chrome Lavender',
    mode: 'light',
    trayHex: '#E5E0F7',
    toolbarHex: '#FFFFFF',
    accentHex: '#7C4DFF',
  },
  {
    id: 'chrome-rose',
    label: 'Chrome Rose',
    mode: 'light',
    trayHex: '#F6E2E6',
    toolbarHex: '#FFFFFF',
    accentHex: '#C5221F',
  },
  {
    id: 'chrome-sand',
    label: 'Chrome Sand',
    mode: 'light',
    trayHex: '#EFECE6',
    toolbarHex: '#FFFFFF',
    accentHex: '#795548',
  },
  {
    id: 'chrome-sky',
    label: 'Chrome Sky',
    mode: 'light',
    trayHex: '#D2E9F7',
    toolbarHex: '#FFFFFF',
    accentHex: '#0284C7',
  },
  {
    id: 'chrome-peach',
    label: 'Chrome Peach',
    mode: 'light',
    trayHex: '#F7E3D4',
    toolbarHex: '#FFFFFF',
    accentHex: '#EA580C',
  },
  {
    id: 'chrome-sage',
    label: 'Chrome Sage',
    mode: 'light',
    trayHex: '#DCE7DC',
    toolbarHex: '#FFFFFF',
    accentHex: '#15803D',
  },
  {
    id: 'emerald-deck',
    label: 'Emerald Deck',
    mode: 'dark',
    trayHex: '#071A14',
    toolbarHex: '#194D3B',
    accentHex: '#34D399',
  },
  {
    id: 'emerald-deck-light',
    label: 'Emerald Deck Light',
    mode: 'light',
    trayHex: '#C7E6DA',
    toolbarHex: '#F5FCF9',
    accentHex: '#059669',
  },
];

export const ACTIVE_TAB_GRADIENTS: {
  id: ActiveTabGradientId;
  label: string;
  bg: string;
  isLight?: boolean;
}[] = [
  { id: 'none', label: 'Solid', bg: 'transparent' },
  { id: 'orchid-pink', label: 'Orchid Pink', bg: 'linear-gradient(90deg, #7c5cff 0%, #b845d6 52%, #ec4899 100%)' },
  { id: 'prism', label: 'Tri-Prism', bg: 'linear-gradient(90deg, #2563eb 0%, #9333ea 50%, #ec4899 100%)' },
  { id: 'cyber', label: 'Cyber Tri', bg: 'linear-gradient(90deg, #0ea5e9 0%, #6366f1 50%, #10b981 100%)' },
  { id: 'ember', label: 'Ember Tri', bg: 'linear-gradient(90deg, #dc2626 0%, #f59e0b 52%, #ec4899 100%)' },
  { id: 'pastel-orchid', label: 'Light Orchid', bg: 'linear-gradient(90deg, #dfd3ff 0%, #f5d0fe 50%, #ffd6e7 100%)', isLight: true },
  { id: 'pastel-sky', label: 'Light Sky', bg: 'linear-gradient(90deg, #dbeafe 0%, #cffafe 50%, #d1fae5 100%)', isLight: true },
  { id: 'pastel-warm', label: 'Light Peach', bg: 'linear-gradient(90deg, #fef3c7 0%, #fed7aa 50%, #fecdd3 100%)', isLight: true },
  { id: 'pastel-mint', label: 'Light Mint', bg: 'linear-gradient(90deg, #d1fae5 0%, #a7f3d0 50%, #bae6fd 100%)', isLight: true },
  { id: 'pastel-blue', label: 'Light Blue', bg: 'linear-gradient(90deg, #e0e7ff 0%, #dbeafe 50%, #f0f9ff 100%)', isLight: true },
  { id: 'pastel-coral', label: 'Light Coral', bg: 'linear-gradient(90deg, #ffe4e6 0%, #fecdd3 50%, #fde68a 100%)', isLight: true },
  { id: 'aurora', label: 'Aurora', bg: 'linear-gradient(90deg, #1e1b4b 0%, #4c1d95 50%, #064e3b 100%)' },
  { id: 'ocean', label: 'Ocean', bg: 'linear-gradient(90deg, #0f172a 0%, #0e7490 100%)' },
  { id: 'sunset', label: 'Sunset', bg: 'linear-gradient(90deg, #4c0519 0%, #9a3412 100%)' },
  { id: 'emerald', label: 'Emerald', bg: 'linear-gradient(90deg, #022c22 0%, #0f766e 100%)' },
  { id: 'violet', label: 'Violet', bg: 'linear-gradient(90deg, #2e1065 0%, #701a75 100%)' },
];

export const INACTIVE_TAB_GRADIENTS: {
  id: string;
  label: string;
  bg: string;
  solidHex: string;
  endHex: string;
  isLight: boolean;
}[] = [
  { id: 'soft-lavender', label: 'Soft Lavender', bg: 'linear-gradient(90deg, #ede9fe 0%, #e0e7ff 100%)', solidHex: '#ede9fe', endHex: '#e0e7ff', isLight: true },
  { id: 'ice-blue', label: 'Ice Blue', bg: 'linear-gradient(90deg, #e0f2fe 0%, #dbeafe 100%)', solidHex: '#e0f2fe', endHex: '#dbeafe', isLight: true },
  { id: 'mint-mist', label: 'Mint Mist', bg: 'linear-gradient(90deg, #d1fae5 0%, #ccfbf1 100%)', solidHex: '#d1fae5', endHex: '#ccfbf1', isLight: true },
  { id: 'rose-quartz', label: 'Rose Quartz', bg: 'linear-gradient(90deg, #ffe4e6 0%, #fce7f3 100%)', solidHex: '#ffe4e6', endHex: '#fce7f3', isLight: true },
  { id: 'warm-cream', label: 'Warm Cream', bg: 'linear-gradient(90deg, #fef3c7 0%, #ffedd5 100%)', solidHex: '#fef3c7', endHex: '#ffedd5', isLight: true },
  { id: 'sky-fade', label: 'Sky Fade', bg: 'linear-gradient(90deg, #cffafe 0%, #e0f2fe 100%)', solidHex: '#cffafe', endHex: '#e0f2fe', isLight: true },
  { id: 'lilac-haze', label: 'Lilac Haze', bg: 'linear-gradient(90deg, #f3e8ff 0%, #fae8ff 100%)', solidHex: '#f3e8ff', endHex: '#fae8ff', isLight: true },
  { id: 'peach-glow', label: 'Peach Glow', bg: 'linear-gradient(90deg, #ffedd5 0%, #ffe4e6 100%)', solidHex: '#ffedd5', endHex: '#ffe4e6', isLight: true },
  { id: 'silver-frost', label: 'Silver Frost', bg: 'linear-gradient(90deg, #f1f5f9 0%, #e2e8f0 100%)', solidHex: '#f1f5f9', endHex: '#e2e8f0', isLight: true },
  { id: 'deep-plum', label: 'Deep Plum', bg: 'linear-gradient(90deg, #2e1b4b 0%, #3b2063 100%)', solidHex: '#2e1b4b', endHex: '#3b2063', isLight: false },
  { id: 'midnight-blue', label: 'Midnight Blue', bg: 'linear-gradient(90deg, #172554 0%, #1e3a8a 100%)', solidHex: '#172554', endHex: '#1e3a8a', isLight: false },
  { id: 'slate-mist', label: 'Slate Mist', bg: 'linear-gradient(90deg, #1e293b 0%, #334155 100%)', solidHex: '#1e293b', endHex: '#334155', isLight: false },
  { id: 'emerald-dusk', label: 'Emerald Dusk', bg: 'linear-gradient(90deg, #064e3b 0%, #065f46 100%)', solidHex: '#064e3b', endHex: '#065f46', isLight: false },
  { id: 'violet-tint', label: 'Violet Tint', bg: 'linear-gradient(90deg, #3b0764 0%, #4c1d95 100%)', solidHex: '#3b0764', endHex: '#4c1d95', isLight: false },
  { id: 'crimson-dusk', label: 'Crimson Dusk', bg: 'linear-gradient(90deg, #4c0519 0%, #881337 100%)', solidHex: '#4c0519', endHex: '#881337', isLight: false },
  { id: 'oceanic', label: 'Oceanic', bg: 'linear-gradient(90deg, #0c4a6e 0%, #155e75 100%)', solidHex: '#0c4a6e', endHex: '#155e75', isLight: false },
  { id: 'charcoal-silk', label: 'Charcoal Silk', bg: 'linear-gradient(90deg, #27272a 0%, #3f3f46 100%)', solidHex: '#27272a', endHex: '#3f3f46', isLight: false },
  { id: 'indigo-haze', label: 'Indigo Haze', bg: 'linear-gradient(90deg, #1e1b4b 0%, #312e81 100%)', solidHex: '#1e1b4b', endHex: '#312e81', isLight: false },
];

export const SEARCH_ENGINES: {
  id: SearchEngineId;
  label: string;
  urlTemplate: string | null;
}[] = [
  { id: 'None', label: 'None (Local / Off)', urlTemplate: null },
  { id: 'Google', label: 'Google', urlTemplate: 'https://www.google.com/search?q={q}' },
  { id: 'DuckDuckGo', label: 'DuckDuckGo', urlTemplate: 'https://duckduckgo.com/?q={q}' },
  { id: 'Yandex', label: 'Yandex', urlTemplate: 'https://yandex.com/search/?text={q}' },
  { id: 'Bing', label: 'Bing', urlTemplate: 'https://www.bing.com/search?q={q}' },
  { id: 'Yahoo', label: 'Yahoo', urlTemplate: 'https://search.yahoo.com/search?p={q}' },
  { id: 'Brave', label: 'Brave Search', urlTemplate: 'https://search.brave.com/search?q={q}' },
  { id: 'Startpage', label: 'Startpage', urlTemplate: 'https://www.startpage.com/do/search?q={q}' },
  { id: 'Volt Index', label: 'Volt Index', urlTemplate: 'volt://search?q={q}' },
];

export const BOOKMARK_BAR_FONTS: {
  id: 'system' | 'condensed' | 'compact-sans' | 'mono' | 'grotesque';
  label: string;
  fontFamily: string;
}[] = [
  { id: 'system', label: 'System UI', fontFamily: 'var(--font-sans)' },
  { id: 'condensed', label: 'Condensed Horizontal', fontFamily: '"Bahnschrift Condensed", "Arial Narrow", "Roboto Condensed", sans-serif' },
  { id: 'compact-sans', label: 'Compact Sans', fontFamily: '"Segoe UI", "Inter", system-ui, sans-serif' },
  { id: 'grotesque', label: 'Clean Grotesque', fontFamily: '"Tahoma", "Verdana", sans-serif' },
  { id: 'mono', label: 'Mono Compact', fontFamily: '"Consolas", "Cascadia Mono", monospace' },
];

export const BOOKMARK_BAR_COLORS: {
  id: 'theme' | 'tray' | 'white' | 'lavender' | 'ice' | 'slate';
  label: string;
  bg: string;
  isLight: boolean;
}[] = [
  { id: 'theme', label: 'Theme Toolbar', bg: 'var(--chrome-toolbar)', isLight: true },
  { id: 'tray', label: 'Match Tab Tray', bg: 'var(--chrome-tray)', isLight: true },
  { id: 'white', label: 'Crisp White', bg: '#ffffff', isLight: true },
  { id: 'lavender', label: 'Soft Lavender', bg: '#efeafd', isLight: true },
  { id: 'ice', label: 'Ice Blue', bg: '#e8f1fc', isLight: true },
  { id: 'slate', label: 'Dark Slate', bg: '#1e2430', isLight: false },
];

export const OMNIBOX_BORDER_PRESETS: {
  id: 'theme' | 'chrome-blue' | 'sky' | 'neutral' | 'violet' | 'emerald';
  label: string;
  swatchHex: string;
}[] = [
  { id: 'theme', label: 'Auto', swatchHex: '#669DF6' },
  { id: 'chrome-blue', label: 'Chrome Blue', swatchHex: '#1A73E8' },
  { id: 'sky', label: 'Sky', swatchHex: '#38BDF8' },
  { id: 'neutral', label: 'Neutral', swatchHex: '#71717A' },
  { id: 'violet', label: 'Violet', swatchHex: '#A855F7' },
  { id: 'emerald', label: 'Emerald', swatchHex: '#10B981' },
];

export const DEFAULT_SETTINGS: BrowserSettings = {
  theme: 'light',
  colorScheme: 'chrome-light',
  tabLayout: 'horizontal',
  tabShape: 'chrome-refresh',
  tabBorders: false,
  toolbarBorders: 'bottom',
  showBookmarkBar: false,
  bookmarkBarColor: 'tray',
  bookmarkBarCustomColor: undefined,
  bookmarkBarTextColor: 'auto',
  bookmarkBarCustomTextColor: undefined,
  bookmarkBarFont: undefined,
  bookmarkBarFontSize: 11,
  bookmarkBarHeight: 20,
  bookmarkBarVerticalOffset: -0.5,
  showSplitButton: true,
  showThemesButton: true,
  showSettingsButton: true,
  omniboxBorder: 'theme',
  activeTabGlow: 'same',
  tabStripBottomLine: 'none',
  activeTabGradient: 'none',
  activeTabOpacity: 1,
  customGradientFrom: undefined,
  customGradientMid: undefined,
  customGradientTo: undefined,
  inactiveTabStyle: 'theme',
  inactiveTabGradient: 'none',
  inactiveTabOpacity: 1,
  customInactiveTabColor: undefined,
  customInactiveGradientFrom: undefined,
  customInactiveGradientMid: undefined,
  customInactiveGradientTo: undefined,
  sidebarCollapsed: false,
  shieldLevel: 'strict',
  autoSuspendTabs: true,
  webGpuAcceleration: true,
  pinchToZoom: true,
  searchEngine: 'None',
  readerFontSize: 'md',
  readerWidth: 'standard',
  startupBehavior: 'ask',
  performanceMode: 'frugal',
};

export const DISPATCH_ARTICLES: DispatchArticle[] = [
  {
    id: 'parallel-style-engine',
    title: 'Work-Stealing CSS Layout Across Eight Cores',
    subtitle: 'How arena-allocated DOM trees and Rayon work-stealing eliminate main-thread layout stalls on dense web applications.',
    author: 'Maren Lindqvist',
    date: 'December 4, 2026',
    readTime: '6 min read',
    topic: 'Systems',
    image: '/src/assets/images/article_parallel_layout_1796379284601.jpg',
    imageAlt: 'Isometric rendering of precision anodized titanium fins and parallel optical waveguides representing multi-core CSS layout',
    summary:
      'Traditional browser engines evaluate selector matching and box geometry sequentially on a single thread. By keeping style data immutable during traversal, Volt partitions independent subtrees across worker threads with zero lock contention.',
    paragraphs: [
      'When a modern single-page application mutates two thousand DOM nodes in a single frame, single-threaded style recalculation becomes the primary bottleneck before a single pixel reaches the GPU. In Rust, ownership semantics allow us to express a strict phase separation: mutable tree construction completes first, then an immutable snapshot is shared across all worker threads.',
      'Each node in the Volt DOM resides inside a contiguous typed arena rather than scattered heap allocations. Cache lines stay dense during breadth-first selector matching, cutting L3 cache misses by more than half compared to pointer-heavy C++ node hierarchies.',
      'When layout runs, independent formatting contexts—such as flex items, grid tracks, and isolated sticky containers—are pushed onto Rayon work-stealing deques. Idle cores pick up subtree measurements without mutexes, allowing 120Hz scrolling even while complex dashboards resize.',
    ],
    codeSnippet: {
      caption: 'Parallel style traversal over an immutable arena slice',
      code: `pub fn resolve_styles(arena: &DomArena, root: NodeId, sheet: &CascadeMap) {
    let children = arena.children_slice(root);
    children.par_iter().for_each(|&child_id| {
        let computed = sheet.match_node(arena.node(child_id));
        arena.write_computed_slot(child_id, computed);
        resolve_styles(arena, child_id, sheet);
    });
}`,
    },
  },
  {
    id: 'webgpu-compositor',
    title: 'Zero-Copy Compositing in WebGPU',
    subtitle: 'Replacing legacy multi-process IPC tile copies with persistent GPU ring buffers and SDF text rasterization.',
    author: 'Kenji Takahashi',
    date: 'December 2, 2026',
    readTime: '5 min read',
    topic: 'Graphics',
    image: '/src/assets/images/article_webgpu_prism_1796379285544.jpg',
    imageAlt: 'Optical glass prism on brushed slate refracting a warm amber light beam',
    summary:
      'Instead of rasterizing bitmap tiles on the CPU and shipping megabytes across shared memory, Volt compiles display lists directly into compact GPU command streams.',
    paragraphs: [
      'Most browsers spend significant battery moving rasterized tiles between sandboxed renderer processes and the host compositor. Volt takes a direct display-list approach built on wgpu: rounded rectangles, hairline borders, shadows, and clipped layers are encoded as compact vertex instances rather than full-screen textures.',
      'Typography relies on multi-channel signed distance fields cached in a single persistent texture atlas. Zooming from 100% to 250% requires zero CPU glyph re-rasterization—every curve remains razor sharp on 4K and 5K displays.',
      'Combined with strict damage-rect culling, static tabs sitting behind active windows consume zero GPU submission time, keeping idle laptop power draw flat.',
    ],
    codeSnippet: {
      caption: 'Encoding a UI quad into the persistent display-list buffer',
      code: `#[repr(C)]
#[derive(Copy, Clone, bytemuck::Pod, bytemuck::Zeroable)]
pub struct DisplayQuad {
    pub bounds: [f32; 4],
    pub radii: [f32; 4],
    pub fill_rgba: [f32; 4],
    pub clip_index: u32,
    pub _pad: u32,
}`,
    },
  },
  {
    id: 'sandbox-ipc-capabilities',
    title: 'Memory-Safe Content Sandboxes Without Garbage Collection',
    subtitle: 'Isolating untrusted web origins inside lightweight Rust worker processes with strict capability tokens.',
    author: 'Nadia Al-Mansoor',
    date: 'November 28, 2026',
    readTime: '4 min read',
    topic: 'Security',
    summary:
      'Eliminating use-after-free and out-of-bounds reads in HTML, CSS, and font parsers cuts the largest historical class of browser vulnerabilities at compile time.',
    paragraphs: [
      'Over seventy percent of high-severity browser security advisories stem from memory corruption in C++ parsers and layout code. Writing the HTML5 tokenizer, CSS parser, image decoders, and network stack in safe Rust removes spatial and temporal memory errors from the attack surface.',
      'Beyond language safety, each origin runs inside an OS-enforced sandbox with zero direct filesystem or network socket access. Network requests flow exclusively through a minimal capability broker that strips tracking parameters and enforces DNS-over-HTTPS before bytes reach the renderer.',
    ],
  },
  {
    id: 'instant-tab-hibernation',
    title: 'Deterministic Tab Hibernation in 12 Milliseconds',
    subtitle: 'Serializing scroll offsets and form state cleanly so dozens of open tabs stay responsive under tight RAM budgets.',
    author: 'Tomasz Kowalski',
    date: 'November 21, 2026',
    readTime: '4 min read',
    topic: 'Web Standards',
    summary:
      'Developers routinely keep thirty or more documentation tabs open. Volt snapshots inactive tabs to compact binary state and drops their heap allocations immediately.',
    paragraphs: [
      'A common complaint with modern browsers is silent memory creep: twenty background documentation tabs quietly holding four gigabytes of resident memory. Because Volt separates lightweight navigation metadata from the renderer arena, suspending an idle tab simply drops its arena allocator and releases pages back to the OS.',
      'When you click a suspended tab, Volt restores the cached DOM snapshot and scroll position in milliseconds—faster than a cold network fetch—while keeping your workspace history completely intact.',
    ],
  },
];

export const REPO_FILES: {
  path: string;
  size: string;
  updated: string;
  summary: string;
  code: string;
}[] = [
  {
    path: 'crates/volt-layout/src/engine.rs',
    size: '4.2 KB',
    updated: '2 hours ago',
    summary: 'Parallel flexbox and block layout pass using Rayon work-stealing',
    code: `use rayon::prelude::*;
use crate::arena::{DomArena, NodeId};
use crate::box_model::{ComputedBox, Constraints};

pub struct ParallelLayoutEngine {
    pub worker_threads: usize,
}

impl ParallelLayoutEngine {
    pub fn compute_tree(
        &self,
        arena: &DomArena,
        root: NodeId,
        viewport: Constraints,
    ) -> ComputedBox {
        let node = arena.get(root);
        let children = arena.children(root);

        if children.len() >= 4 {
            let child_boxes: Vec<ComputedBox> = children
                .par_iter()
                .map(|&child_id| self.compute_tree(arena, child_id, viewport.shrink(node.padding)))
                .collect();
            node.solve_container(viewport, &child_boxes)
        } else {
            let child_boxes: Vec<ComputedBox> = children
                .iter()
                .map(|&child_id| self.compute_tree(arena, child_id, viewport.shrink(node.padding)))
                .collect();
            node.solve_container(viewport, &child_boxes)
        }
    }
}`,
  },
  {
    path: 'crates/volt-gpu/src/compositor.rs',
    size: '6.8 KB',
    updated: '5 hours ago',
    summary: 'Zero-copy wgpu surface submission with damage-rect culling',
    code: `use wgpu::{Device, Queue, Surface, TextureFormat};
use crate::display_list::{DisplayItem, Rect};

pub struct WebGpuCompositor {
    format: TextureFormat,
    damage_regions: Vec<Rect>,
}

impl WebGpuCompositor {
    pub fn present_frame(
        &mut self,
        device: &Device,
        queue: &Queue,
        surface: &Surface<'_>,
        items: &[DisplayItem],
    ) -> Result<(), wgpu::SurfaceError> {
        if self.damage_regions.is_empty() {
            return Ok(());
        }

        let frame = surface.get_current_texture()?;
        let mut encoder = device.create_command_encoder(&Default::default());
        self.encode_visible_quads(&mut encoder, &frame.texture, items);

        queue.submit(std::iter::once(encoder.finish()));
        frame.present();
        self.damage_regions.clear();
        Ok(())
    }
}`,
  },
  {
    path: 'crates/volt-net/src/shield.rs',
    size: '3.1 KB',
    updated: 'Yesterday',
    summary: 'Zero-allocation Aho-Corasick tracker and telemetry filter',
    code: `use aho_corasick::AhoCorasick;

pub struct TrackerShield {
    matcher: AhoCorasick,
    strict_mode: bool,
}

impl TrackerShield {
    pub fn should_block(&self, host: &str, resource_type: ResourceKind) -> bool {
        if self.strict_mode && matches!(resource_type, ResourceKind::Beacon) {
            return true;
        }
        self.matcher.is_match(host)
    }
}`,
  },
  {
    path: 'Cargo.toml',
    size: '1.1 KB',
    updated: 'Yesterday',
    summary: 'Workspace manifest for Volt core crates',
    code: `[workspace]
resolver = "2"
members = [
    "crates/volt-shell",
    "crates/volt-layout",
    "crates/volt-gpu",
    "crates/volt-net",
    "crates/volt-js",
]

[workspace.package]
edition = "2024"
license = "MPL-2.0"

[profile.release]
lto = "thin"
codegen-units = 1
panic = "abort"`,
  },
];

export const DOC_MODULES: {
  id: string;
  name: string;
  crateName: string;
  signature: string;
  description: string;
  methods: { name: string; sig: string; doc: string }[];
  example: string;
}[] = [
  {
    id: 'tokio-runtime',
    name: 'tokio::runtime',
    crateName: 'tokio 1.44.0',
    signature: 'pub struct Runtime',
    description:
      'The multi-threaded work-stealing runtime driving asynchronous I/O, DNS-over-HTTPS resolution, and background tab serialization without blocking the UI compositor thread.',
    methods: [
      {
        name: 'Builder::new_multi_thread',
        sig: 'pub fn new_multi_thread() -> Builder',
        doc: 'Constructs a work-stealing runtime configured across physical CPU cores with configurable thread naming.',
      },
      {
        name: 'Runtime::spawn',
        sig: 'pub fn spawn<F>(&self, future: F) -> JoinHandle<F::Output>',
        doc: 'Spawns a non-blocking task onto the runtime executor with zero-allocation future polling.',
      },
      {
        name: 'Runtime::block_on',
        sig: 'pub fn block_on<F: Future>(&self, future: F) -> F::Output',
        doc: 'Drives a root future to completion on the current thread while worker threads service I/O events.',
      },
    ],
    example: `use tokio::net::TcpListener;
use tokio::io::{AsyncReadExt, AsyncWriteExt};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let listener = TcpListener::bind("127.0.0.1:8080").await?;
    loop {
        let (mut socket, _) = listener.accept().await?;
        tokio::spawn(async move {
            let mut buf = [0u8; 1024];
            if let Ok(n) = socket.read(&mut buf).await {
                let _ = socket.write_all(&buf[..n]).await;
            }
        });
    }
}`,
  },
  {
    id: 'volt-arena',
    name: 'volt_layout::DomArena',
    crateName: 'volt-layout 0.9.2',
    signature: 'pub struct DomArena',
    description:
      'Cache-coherent generational arena storing DOM nodes and computed style slots in contiguous memory blocks for parallel traversal.',
    methods: [
      {
        name: 'DomArena::alloc_node',
        sig: 'pub fn alloc_node(&mut self, tag: TagKind) -> NodeId',
        doc: 'Allocates a node sequentially in the active page slab in O(1) time without global allocator locks.',
      },
      {
        name: 'DomArena::children_slice',
        sig: 'pub fn children_slice(&self, id: NodeId) -> &[NodeId]',
        doc: 'Returns a shared immutable slice suitable for lock-free Rayon parallel iteration.',
      },
      {
        name: 'DomArena::snapshot_bytes',
        sig: 'pub fn snapshot_bytes(&self) -> Vec<u8>',
        doc: 'Serializes the current DOM layout tree for sub-15ms tab hibernation.',
      },
    ],
    example: `use volt_layout::{DomArena, TagKind};

let mut arena = DomArena::with_capacity(4096);
let root = arena.alloc_node(TagKind::Main);
let section = arena.alloc_node(TagKind::Section);
arena.append_child(root, section);`,
  },
  {
    id: 'volt-sync',
    name: 'tokio::sync::watch',
    crateName: 'tokio 1.44.0',
    signature: 'pub fn channel<T>(init: T) -> (Sender<T>, Receiver<T>)',
    description:
      'Single-producer, multi-consumer channel that retains only the latest value—ideal for propagating browser theme, zoom level, and shield configuration updates across renderer processes.',
    methods: [
      {
        name: 'Sender::send',
        sig: 'pub fn send(&self, value: T) -> Result<(), SendError<T>>',
        doc: 'Publishes a new configuration state and wakes all awaiting tab receivers.',
      },
      {
        name: 'Receiver::changed',
        sig: 'pub async fn changed(&mut self) -> Result<(), RecvError>',
        doc: 'Suspends until the producer publishes an updated value since the last observation.',
      },
    ],
    example: `let (tx, mut rx) = tokio::sync::watch::channel(ShieldLevel::Strict);
tokio::spawn(async move {
    while rx.changed().await.is_ok() {
        apply_shield_policy(*rx.borrow());
    }
});
tx.send(ShieldLevel::Standard)?;`,
  },
];
