import { CheckCircle2, Download, ExternalLink, FolderOpen, FolderPlus, Shield, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { HybridSelect } from './HybridSelect';
import { ImageThemeCard } from './ImageThemeCard';
import {
  ACTIVE_TAB_GRADIENTS,
  COLOR_SCHEMES,
  INACTIVE_TAB_GRADIENTS,
  OMNIBOX_BORDER_PRESETS,
} from '../../data/browserSeed';
import {
  ActiveTabGlowId,
  ActiveTabGradientId,
  BookmarkItem,
  BrowserSettings,
  BrowserTab,
  ColorSchemeId,
  DownloadItem,
  OmniboxBorderId,
  ShieldLevel,
  TabShape,
  TabStripBottomLineMode,
  ToolbarBorderMode,
} from '../../types/browser';

interface ShieldPopoverProps {
  tab: BrowserTab;
  shieldLevel: ShieldLevel;
  onChangeShieldLevel: (level: ShieldLevel) => void;
  onOpenProcesses: () => void;
  onClose: () => void;
}

export function ShieldPopover({
  tab,
  shieldLevel,
  onChangeShieldLevel,
  onOpenProcesses,
  onClose,
}: ShieldPopoverProps) {
  let host = tab.url;
  try {
    host = tab.url.startsWith('volt://') ? tab.url : new URL(tab.url).hostname;
  } catch {
    host = tab.url;
  }

  return (
    <div className="absolute left-0 top-full mt-2 w-80 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#161A22] shadow-xl p-4 z-50">
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-zinc-200 dark:border-zinc-800 mb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            {shieldLevel === 'off' ? (
              <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
            )}
            <span className="truncate">{host}</span>
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
            {shieldLevel === 'off'
              ? 'Native tracker filter paused for this session.'
              : 'TLS 1.3 verified · Isolated Rust content sandbox'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-4 text-xs">
        <div className="p-2.5 rounded-lg bg-zinc-50 dark:bg-[#11141A] border border-zinc-200/80 dark:border-zinc-800/80">
          <div className="text-zinc-500 dark:text-zinc-400 text-[11px]">Trackers Blocked</div>
          <div className="text-lg font-semibold font-mono tabular-nums text-zinc-900 dark:text-zinc-50 mt-0.5">
            {shieldLevel === 'off' ? 0 : tab.blockedTrackers}
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-zinc-50 dark:bg-[#11141A] border border-zinc-200/80 dark:border-zinc-800/80">
          <div className="text-zinc-500 dark:text-zinc-400 text-[11px]">Process Memory</div>
          <div className="text-lg font-semibold font-mono tabular-nums text-zinc-900 dark:text-zinc-50 mt-0.5">
            {tab.memoryMb.toFixed(1)} MB
          </div>
        </div>
      </div>

      <div className="mb-3">
        <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
          Filter Strictness
        </div>
        <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg">
          {(['strict', 'standard', 'off'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => onChangeShieldLevel(lvl)}
              className={`py-1 text-xs font-medium capitalize rounded-md transition-colors ${
                shieldLevel === lvl
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          onOpenProcesses();
          onClose();
        }}
        className="w-full flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 bg-zinc-100 dark:bg-zinc-800/80 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 rounded-lg transition-colors"
      >
        <Shield className="w-3.5 h-3.5" />
        <span>Inspect Sandbox Process</span>
      </button>
    </div>
  );
}

interface DownloadsPopoverProps {
  downloads: DownloadItem[];
  onClearCompleted: () => void;
  onTriggerSampleDownload: () => void;
  onOpenDownload?: (path: string) => void;
  onShowInFolder?: (path: string) => void;
  onOpenAllDownloads?: () => void;
}

export function DownloadsPopover({
  downloads,
  onClearCompleted,
  onTriggerSampleDownload,
  onOpenDownload,
  onShowInFolder,
  onOpenAllDownloads,
}: DownloadsPopoverProps) {
  return (
    <div className="absolute right-0 top-full mt-2 w-80 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#161A22] shadow-xl p-4 z-50">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-200 dark:border-zinc-800 mb-3">
        <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          Recent download history
        </span>
        {downloads.length > 0 && (
          <button
            type="button"
            onClick={onClearCompleted}
            className="inline-flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
          >
            <Trash2 className="w-3 h-3" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {downloads.length === 0 ? (
        <div className="py-6 text-center">
          <Download className="w-5 h-5 text-zinc-400 mx-auto mb-2" />
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-3">
            No recent downloads in this session.
          </p>
          <button
            type="button"
            onClick={onTriggerSampleDownload}
            className="px-3 py-1.5 text-xs font-medium text-white bg-[#1A73E8] hover:bg-[#1557B0] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:hover:bg-[#AECBFA] rounded-lg transition-colors"
          >
            Download Nightly Symbols
          </button>
        </div>
      ) : (
        <div className="space-y-1.5 max-h-64 overflow-y-auto">
          {downloads.map((dl) => {
            const canOpen = dl.completed && Boolean(dl.localPath);
            return (
              <div
                key={dl.id}
                onClick={() => {
                  if (canOpen && dl.localPath) {
                    onOpenDownload?.(dl.localPath);
                  }
                }}
                title={canOpen ? `Open ${dl.filename}` : dl.filename}
                className={`group p-2.5 rounded-lg bg-zinc-50 dark:bg-[#11141A] border border-zinc-200/80 dark:border-zinc-800/80 transition-colors ${
                  canOpen
                    ? 'cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800/70 hover:border-zinc-300 dark:hover:border-zinc-700'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    {dl.filename}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {canOpen && dl.localPath && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onShowInFolder?.(dl.localPath!);
                          }}
                          title="Show in folder"
                          aria-label="Show in folder"
                          className="p-1 rounded text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenDownload?.(dl.localPath!);
                          }}
                          title="Open file"
                          aria-label="Open file"
                          className="p-1 rounded text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                  <span className="truncate">{dl.source}</span>
                  <span className="shrink-0 ml-2">
                    {dl.sizeMb.toFixed(1)} MB · {dl.timestamp}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {onOpenAllDownloads && (
        <div className="mt-3 pt-2.5 border-t border-zinc-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={onOpenAllDownloads}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium text-[#1A73E8] dark:text-[#8AB4F8] hover:bg-[#1A73E8]/10 dark:hover:bg-[#8AB4F8]/10 rounded-lg transition-colors"
          >
            <span>Full download history</span>
          </button>
        </div>
      )}
    </div>
  );
}

interface AppearancePopoverProps {
  settings: BrowserSettings;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
}

export function AppearancePopover({ settings, onUpdateSettings }: AppearancePopoverProps) {
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  const handleSelectScheme = (id: ColorSchemeId) => {
    if (id === 'custom-image' && settings.customImageTheme) {
      onUpdateSettings({
        colorScheme: 'custom-image',
        theme: settings.customImageTheme.mode,
      });
      return;
    }
    const scheme = COLOR_SCHEMES.find((s) => s.id === id);
    onUpdateSettings({
      colorScheme: id,
      theme: scheme?.mode || 'dark',
    });
  };

  const inactiveValue =
    (settings.inactiveTabGradient ?? 'none') !== 'none'
      ? (settings.inactiveTabGradient as string)
      : (settings.inactiveTabStyle ?? 'theme') === 'frosted'
        ? '__frosted__'
        : '__theme__';

  const handleSelectInactive = (id: string) => {
    if (id === '__theme__') {
      onUpdateSettings({ inactiveTabGradient: 'none', inactiveTabStyle: 'theme' });
    } else if (id === '__frosted__') {
      onUpdateSettings({ inactiveTabGradient: 'none', inactiveTabStyle: 'frosted' });
    } else {
      onUpdateSettings({ inactiveTabGradient: id });
    }
  };

  return (
    <div className="absolute right-0 top-full mt-2 w-[352px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#161A22] shadow-xl p-4 z-50 space-y-3">
      <div className="pb-2 border-b border-zinc-200 dark:border-zinc-800">
        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          Volt Themes &amp; Tab Geometry
        </div>
        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
          Click text for menu, or ▲ / ▼ to cycle options.
        </p>
      </div>

      <div className="space-y-2">
        <ImageThemeCard
          settings={settings}
          onUpdateSettings={onUpdateSettings}
          compact
        />

        <HybridSelect<ColorSchemeId>
          label="Light & Dark Theme"
          value={settings.colorScheme}
          options={[
            ...(settings.customImageTheme
              ? [
                  {
                    id: 'custom-image' as ColorSchemeId,
                    label: 'Custom Image',
                    swatch: `linear-gradient(135deg, ${settings.customImageTheme.trayHex} 50%, ${settings.customImageTheme.accentHex} 50%)`,
                  },
                ]
              : []),
            ...COLOR_SCHEMES.map((s) => ({
              id: s.id,
              label: s.label,
              swatch: `linear-gradient(135deg, ${s.trayHex} 50%, ${s.toolbarHex} 50%)`,
            })),
          ]}
          open={openMenu === 'scheme'}
          onToggleOpen={() => setOpenMenu((m) => (m === 'scheme' ? null : 'scheme'))}
          onClose={() => setOpenMenu(null)}
          onChange={handleSelectScheme}
        />

        <HybridSelect<OmniboxBorderId>
          label="Address Bar Border"
          value={settings.omniboxBorder}
          options={OMNIBOX_BORDER_PRESETS.map((p) => ({
            id: p.id as OmniboxBorderId,
            label: p.label,
            swatch: p.swatchHex,
          }))}
          open={openMenu === 'omnibox'}
          onToggleOpen={() => setOpenMenu((m) => (m === 'omnibox' ? null : 'omnibox'))}
          onClose={() => setOpenMenu(null)}
          onChange={(id) => onUpdateSettings({ omniboxBorder: id })}
        />

        <HybridSelect<ActiveTabGlowId>
          label="Active Tab Line & Glow"
          value={(settings.activeTabGlow ?? 'same') as ActiveTabGlowId}
          options={[
            { id: 'same' as ActiveTabGlowId, label: 'Match Bar' },
            ...OMNIBOX_BORDER_PRESETS.map((p) => ({
              id: p.id as ActiveTabGlowId,
              label: p.label,
              swatch: p.swatchHex,
            })),
          ]}
          open={openMenu === 'glow'}
          onToggleOpen={() => setOpenMenu((m) => (m === 'glow' ? null : 'glow'))}
          onClose={() => setOpenMenu(null)}
          onChange={(id) => onUpdateSettings({ activeTabGlow: id })}
        />

        <HybridSelect<TabStripBottomLineMode>
          label="Tab Bottom Accent"
          value={(settings.tabStripBottomLine ?? 'tab-only') as TabStripBottomLineMode}
          options={[
            { id: 'tab-only', label: 'Tab Only' },
            { id: 'full-width', label: 'Full Width' },
            { id: 'none', label: 'None' },
          ]}
          open={openMenu === 'bottomLine'}
          onToggleOpen={() => setOpenMenu((m) => (m === 'bottomLine' ? null : 'bottomLine'))}
          onClose={() => setOpenMenu(null)}
          onChange={(id) => onUpdateSettings({ tabStripBottomLine: id })}
        />

        <HybridSelect<ActiveTabGradientId>
          label="Active Tab Gradient"
          value={(settings.activeTabGradient ?? 'none') as ActiveTabGradientId}
          options={[
            ...ACTIVE_TAB_GRADIENTS.map((g) => ({
              id: g.id,
              label: g.label,
              swatch: g.bg === 'transparent' ? 'var(--chrome-toolbar)' : g.bg,
            })),
            {
              id: 'custom' as ActiveTabGradientId,
              label: 'Custom',
              swatch: `linear-gradient(90deg, ${settings.customGradientFrom || '#7c5cff'}, ${settings.customGradientMid || '#b845d6'}, ${settings.customGradientTo || '#ec4899'})`,
            },
          ]}
          open={openMenu === 'activeGrad'}
          onToggleOpen={() => setOpenMenu((m) => (m === 'activeGrad' ? null : 'activeGrad'))}
          onClose={() => setOpenMenu(null)}
          onChange={(id) => onUpdateSettings({ activeTabGradient: id })}
        />

        {(settings.activeTabGradient ?? 'none') === 'custom' && (
          <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-zinc-50 dark:bg-[#11151C] border border-zinc-200 dark:border-zinc-800">
            <label className="flex items-center gap-1 text-[11px] text-zinc-600 dark:text-zinc-300 cursor-pointer">
              <span>Start</span>
              <input
                type="color"
                value={settings.customGradientFrom || '#7c5cff'}
                onChange={(e) => onUpdateSettings({ customGradientFrom: e.target.value })}
                className="w-6 h-5 rounded border-0 bg-transparent cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-1 text-[11px] text-zinc-600 dark:text-zinc-300 cursor-pointer">
              <span>Mid</span>
              <input
                type="color"
                value={settings.customGradientMid || '#b845d6'}
                onChange={(e) => onUpdateSettings({ customGradientMid: e.target.value })}
                className="w-6 h-5 rounded border-0 bg-transparent cursor-pointer"
              />
            </label>
            <label className="flex items-center gap-1 text-[11px] text-zinc-600 dark:text-zinc-300 cursor-pointer">
              <span>End</span>
              <input
                type="color"
                value={settings.customGradientTo || '#ec4899'}
                onChange={(e) => onUpdateSettings({ customGradientTo: e.target.value })}
                className="w-6 h-5 rounded border-0 bg-transparent cursor-pointer"
              />
            </label>
          </div>
        )}

        <HybridSelect<string>
          label="Non-Active Tab Color"
          value={inactiveValue}
          options={[
            { id: '__theme__', label: 'Theme', swatch: 'var(--chrome-tab-inactive)' },
            {
              id: '__frosted__',
              label: 'Frosted',
              swatch: 'linear-gradient(135deg, rgba(255,255,255,0.85), rgba(203,213,225,0.55))',
            },
            ...INACTIVE_TAB_GRADIENTS.map((g) => ({
              id: g.id,
              label: g.label,
              swatch: g.bg,
            })),
          ]}
          open={openMenu === 'inactiveGrad'}
          onToggleOpen={() => setOpenMenu((m) => (m === 'inactiveGrad' ? null : 'inactiveGrad'))}
          onClose={() => setOpenMenu(null)}
          onChange={handleSelectInactive}
        />

        <HybridSelect<TabShape>
          label="Tab Bar Shape"
          value={settings.tabShape}
          options={[
            { id: 'chrome-refresh', label: 'Chrome Refresh' },
            { id: 'chrome-slim', label: 'Chrome Slim' },
            { id: 'wave-slant', label: 'Chrome Classic Slant' },
            { id: 'wave-vertical', label: 'Wave Vertical' },
            { id: 'fan-deck', label: 'Fan Deck' },
            { id: 'fan-deck-chrome', label: 'Fan Deck Chrome' },
            { id: 'cascade-deck', label: 'Cascade Deck' },
            { id: 'squared', label: 'Squared' },
          ]}
          open={openMenu === 'tabShape'}
          onToggleOpen={() => setOpenMenu((m) => (m === 'tabShape' ? null : 'tabShape'))}
          onClose={() => setOpenMenu(null)}
          onChange={(id) => onUpdateSettings({ tabShape: id })}
        />

        <HybridSelect<ToolbarBorderMode>
          label="Header Border"
          value={settings.toolbarBorders}
          options={[
            { id: 'bottom', label: 'Bottom' },
            { id: 'top', label: 'Top' },
            { id: 'both', label: 'Both' },
            { id: 'none', label: 'None' },
          ]}
          open={openMenu === 'toolbarBorder'}
          onToggleOpen={() => setOpenMenu((m) => (m === 'toolbarBorder' ? null : 'toolbarBorder'))}
          onClose={() => setOpenMenu(null)}
          onChange={(id) => onUpdateSettings({ toolbarBorders: id })}
        />
      </div>

      {/* Quick Toggles */}
      <div className="space-y-1.5 pt-2 border-t border-zinc-200 dark:border-zinc-800">
        {[
          {
            label: 'Show Bookmarks Bar',
            value: settings.showBookmarkBar,
            toggle: () => onUpdateSettings({ showBookmarkBar: !settings.showBookmarkBar }),
          },
          {
            label: 'Tab Outline Borders',
            value: settings.tabBorders,
            toggle: () => onUpdateSettings({ tabBorders: !settings.tabBorders }),
          },
          {
            label: 'Vertical Sidebar Mode',
            value: settings.tabLayout === 'vertical',
            toggle: () =>
              onUpdateSettings({
                tabLayout: settings.tabLayout === 'vertical' ? 'horizontal' : 'vertical',
              }),
          },
          {
            label: 'Auto-Suspend Idle Tabs',
            value: settings.autoSuspendTabs,
            toggle: () => onUpdateSettings({ autoSuspendTabs: !settings.autoSuspendTabs }),
          },
        ].map((item) => (
          <div key={item.label} className="flex items-center justify-between gap-3 py-1">
            <span className="text-xs text-zinc-700 dark:text-zinc-300">{item.label}</span>
            <button
              type="button"
              role="switch"
              aria-checked={item.value}
              onClick={item.toggle}
              className={`w-8 h-4.5 rounded-full transition-colors p-0.5 flex items-center ${
                item.value
                  ? 'bg-[#1A73E8] dark:bg-[#8AB4F8] justify-end'
                  : 'bg-zinc-300 dark:bg-zinc-700 justify-start'
              }`}
            >
              <span className="w-3.5 h-3.5 rounded-full bg-white dark:bg-zinc-950 shadow-xs" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

interface BookmarkPopoverProps {
  bookmark: BookmarkItem;
  folders: BookmarkItem[];
  onUpdateBookmark: (id: string, patch: Partial<Pick<BookmarkItem, 'title' | 'folderId'>>) => void;
  onRemoveBookmark: (id: string) => void;
  onCreateFolder: (name: string, parentFolderId?: string) => string;
  onClose: () => void;
}

export function BookmarkPopover({
  bookmark,
  folders,
  onUpdateBookmark,
  onRemoveBookmark,
  onCreateFolder,
  onClose,
}: BookmarkPopoverProps) {
  const [title, setTitle] = useState(bookmark.title);
  const [folderId, setFolderId] = useState(bookmark.folderId ?? '');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  const handleSave = () => {
    onUpdateBookmark(bookmark.id, {
      title: title.trim() || bookmark.title,
      folderId: folderId || undefined,
    });
    onClose();
  };

  const handleCreateNewFolder = () => {
    const name = newFolderName.trim();
    if (!name) return;
    const createdId = onCreateFolder(name, folderId || undefined);
    setFolderId(createdId);
    onUpdateBookmark(bookmark.id, {
      title: title.trim() || bookmark.title,
      folderId: createdId,
    });
    setNewFolderName('');
    setCreatingFolder(false);
  };

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      className="absolute right-0 top-full mt-2 w-80 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#161A22] shadow-xl p-4 z-50"
    >
      <div className="flex items-center justify-between pb-2.5 border-b border-zinc-200 dark:border-zinc-800 mb-3">
        <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          Edit bookmark
        </span>
      </div>

      <div className="space-y-3">
        <div>
          <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
            Name
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSave();
              if (e.key === 'Escape') onClose();
            }}
            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#11151C] text-zinc-900 dark:text-zinc-100 outline-none focus:border-[#1A73E8] dark:focus:border-[#8AB4F8]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Folder
            </label>
            <button
              type="button"
              onClick={() => setCreatingFolder((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] text-[#1A73E8] dark:text-[#8AB4F8] hover:underline"
            >
              <FolderPlus className="w-3 h-3" />
              <span>New folder</span>
            </button>
          </div>
          <select
            value={folderId}
            onChange={(e) => setFolderId(e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#11151C] text-zinc-900 dark:text-zinc-100 outline-none focus:border-[#1A73E8] dark:focus:border-[#8AB4F8]"
          >
            <option value="">Bookmarks Bar</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.title}
              </option>
            ))}
          </select>
        </div>

        {creatingFolder && (
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreateNewFolder();
              }}
              placeholder="Folder name..."
              autoFocus
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#11151C] text-zinc-900 dark:text-zinc-100 outline-none focus:border-[#1A73E8] dark:focus:border-[#8AB4F8]"
            />
            <button
              type="button"
              onClick={handleCreateNewFolder}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#1A73E8] text-white dark:bg-[#8AB4F8] dark:text-zinc-950"
            >
              Add
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-zinc-200 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => {
            onRemoveBookmark(bookmark.id);
            onClose();
          }}
          className="px-2.5 py-1.5 text-xs font-medium rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
        >
          Remove
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="px-3.5 py-1.5 text-xs font-medium rounded-lg text-white bg-[#1A73E8] hover:bg-[#1557B0] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:hover:bg-[#AECBFA] transition-colors"
        >
          Done
        </button>
      </div>
    </div>
  );
}

interface ZoomPopoverProps {
  zoomLevel: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onClose: () => void;
}

export function ZoomPopover({
  zoomLevel,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onClose,
}: ZoomPopoverProps) {
  const pct = Math.round(zoomLevel * 100);
  return (
    <div className="absolute right-0 top-full mt-2 w-60 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#161B22] shadow-2xl p-3 z-50">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          Page Zoom
        </span>
        <span className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
          {pct}%
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onZoomOut}
          disabled={zoomLevel <= 0.25}
          title="Zoom Out (Ctrl+-)"
          aria-label="Zoom Out"
          className="flex-1 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#11151C] text-sm font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-40 transition-colors"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => {
            onResetZoom();
            onClose();
          }}
          title="Reset to 100% (Ctrl+0)"
          className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#11151C] text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/10 transition-colors"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={onZoomIn}
          disabled={zoomLevel >= 3.0}
          title="Zoom In (Ctrl+=)"
          aria-label="Zoom In"
          className="flex-1 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#11151C] text-sm font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-40 transition-colors"
        >
          +
        </button>
      </div>
    </div>
  );
}
