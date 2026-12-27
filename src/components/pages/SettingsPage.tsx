import { useState } from 'react';
import { ImageThemeCard } from '../chrome/ImageThemeCard';
import {
  ACTIVE_TAB_GRADIENTS,
  BOOKMARK_BAR_COLORS,
  BOOKMARK_BAR_FONTS,
  COLOR_SCHEMES,
  DEFAULT_SETTINGS,
  INACTIVE_TAB_GRADIENTS,
  OMNIBOX_BORDER_PRESETS,
  SEARCH_ENGINES,
} from '../../data/browserSeed';
import {
  ActiveTabGlowId,
  ActiveTabGradientId,
  BookmarkBarColorPreset,
  BookmarkBarFontId,
  BrowserSettings,
  ColorSchemeId,
  InactiveTabStyle,
  OmniboxBorderId,
  SearchEngineId,
  ShieldLevel,
  StartupBehavior,
  PerformanceMode,
  TabLayoutMode,
  TabShape,
  TabStripBottomLineMode,
  ToolbarBorderMode,
} from '../../types/browser';

interface SettingsPageProps {
  settings: BrowserSettings;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onImportFromChrome?: (importBookmarks: boolean, importHistory: boolean) => void;
  importStatus?: string | null;
}

export function SettingsPage({
  settings,
  onUpdateSettings,
  onImportFromChrome,
  importStatus,
}: SettingsPageProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const handleSelectScheme = (id: ColorSchemeId) => {
    const scheme = COLOR_SCHEMES.find((s) => s.id === id);
    onUpdateSettings({
      colorScheme: id,
      theme: scheme?.mode || 'light',
    });
  };

  return (
    <div className="min-h-full bg-zinc-50 dark:bg-[#0E1116] text-zinc-900 dark:text-zinc-100">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <header className="pb-6 border-b border-zinc-200 dark:border-zinc-800 mb-8">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
            volt://settings
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Browser Preferences
          </h1>
        </header>

        <div className="space-y-8">
          {/* Interface & Chrome */}
          <section className="space-y-4">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Chrome Themes, Address Bar &amp; Tab Shapes
            </h2>

            <div className="bg-white dark:bg-[#141820] border border-zinc-200 dark:border-zinc-800 rounded-xl divide-y divide-zinc-200 dark:divide-zinc-800">
              <div className="flex flex-col gap-3 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Color Scheme
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    7 dark themes (Modern Dark, Chrome Dark, Slate Blue, Twilight, Midnight Emerald, Obsidian Rose, Amber Dusk) and 9 authentic light themes.
                  </div>
                </div>
                <ImageThemeCard
                  settings={settings}
                  onUpdateSettings={onUpdateSettings}
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  {COLOR_SCHEMES.map((scheme) => (
                    <button
                      key={scheme.id}
                      type="button"
                      onClick={() => handleSelectScheme(scheme.id)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        settings.colorScheme === scheme.id
                          ? 'border-[#1A73E8] dark:border-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 text-zinc-900 dark:text-zinc-50'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-zinc-300 dark:border-white/20 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${scheme.trayHex} 50%, ${scheme.toolbarHex} 50%)`,
                        }}
                      />
                      <span>{scheme.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Address Bar Border
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Customize the rounded address bar border color.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {OMNIBOX_BORDER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onUpdateSettings({ omniboxBorder: preset.id as OmniboxBorderId })}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        settings.omniboxBorder === preset.id
                          ? 'border-[#1A73E8] dark:border-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 text-zinc-900 dark:text-zinc-50'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: preset.swatchHex }}
                      />
                      <span>{preset.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Active Tab Line &amp; Glow
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Update the active tab highlight line and glow independently from the address bar.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ activeTabGlow: 'same' })}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      (settings.activeTabGlow ?? 'same') === 'same'
                        ? 'border-[#1A73E8] dark:border-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 text-zinc-900 dark:text-zinc-50'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    <span>Match Address Bar</span>
                  </button>
                  {OMNIBOX_BORDER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onUpdateSettings({ activeTabGlow: preset.id as ActiveTabGlowId })}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        settings.activeTabGlow === preset.id
                          ? 'border-[#1A73E8] dark:border-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 text-zinc-900 dark:text-zinc-50'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: preset.swatchHex }}
                      />
                      <span>{preset.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Tab Bar Bottom Accent Line
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Extend the active tab accent line across the full bottom of the tab bar (Edge/Chrome style), keep it under the active tab only, or hide it.
                  </div>
                </div>
                <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg self-start shrink-0">
                  {([
                    { value: 'tab-only', label: 'Tab Only' },
                    { value: 'full-width', label: 'Full Width' },
                    { value: 'none', label: 'None' },
                  ] as { value: TabStripBottomLineMode; label: string }[]).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onUpdateSettings({ tabStripBottomLine: opt.value })}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        (settings.tabStripBottomLine ?? 'none') === opt.value
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Active Tab Gradient Color
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Apply a dark, light-contrast, or three-color gradient fill to the active browser tab.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    ...ACTIVE_TAB_GRADIENTS,
                    {
                      id: 'custom' as ActiveTabGradientId,
                      label: 'Custom Color Wheel',
                      bg: `linear-gradient(90deg, ${settings.customGradientFrom || '#7c5cff'}, ${settings.customGradientMid || '#b845d6'}, ${settings.customGradientTo || '#ec4899'})`,
                    },
                  ].map((grad) => (
                    <button
                      key={grad.id}
                      type="button"
                      onClick={() => onUpdateSettings({ activeTabGradient: grad.id })}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        (settings.activeTabGradient ?? 'none') === grad.id
                          ? 'border-[#1A73E8] dark:border-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 text-zinc-900 dark:text-zinc-50'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-zinc-300 dark:border-white/20 shrink-0"
                        style={{ background: grad.bg === 'transparent' ? 'var(--chrome-toolbar)' : grad.bg }}
                      />
                      <span>{grad.label}</span>
                    </button>
                  ))}
                  {(settings.activeTabGradient ?? 'none') === 'custom' && (
                    <div className="flex flex-wrap items-center gap-3 ml-1 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900">
                      <label className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer">
                        <span>Start</span>
                        <input
                          type="color"
                          value={settings.customGradientFrom || '#7c5cff'}
                          onChange={(e) => onUpdateSettings({ customGradientFrom: e.target.value })}
                          className="w-6 h-5 rounded border-0 bg-transparent cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer">
                        <span>Mid</span>
                        <input
                          type="color"
                          value={settings.customGradientMid || '#b845d6'}
                          onChange={(e) => onUpdateSettings({ customGradientMid: e.target.value })}
                          className="w-6 h-5 rounded border-0 bg-transparent cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer">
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
                </div>
                <div className="flex items-center gap-2.5 pt-1">
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">Active Tab Opacity / Shade:</span>
                  <input
                    type="range"
                    min={0.25}
                    max={1}
                    step={0.05}
                    value={settings.activeTabOpacity ?? 1}
                    onChange={(e) => onUpdateSettings({ activeTabOpacity: Number(e.target.value) })}
                    className="w-28 accent-[#1A73E8] cursor-pointer"
                  />
                  <span className="text-xs font-mono tabular-nums text-zinc-700 dark:text-zinc-200 w-10">
                    {Math.round((settings.activeTabOpacity ?? 1) * 100)}%
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-3 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Non-Active Tab Gradient Color
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Differentiate background tabs from the tab bar tray with 18 gradient colors, frosted transparency, or a custom 3-color gradient.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ inactiveTabGradient: 'none', inactiveTabStyle: 'theme' })}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      (settings.inactiveTabGradient ?? 'none') === 'none' && (settings.inactiveTabStyle ?? 'theme') === 'theme'
                        ? 'border-[#1A73E8] dark:border-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 text-zinc-900 dark:text-zinc-50'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-zinc-300 dark:border-white/20 shrink-0"
                      style={{ background: 'var(--chrome-tab-inactive)' }}
                    />
                    <span>Theme Default</span>
                  </button>
                  {([
                    { id: 'tinted', label: 'Soft Tint', swatch: '#e4defb' },
                    { id: 'frosted', label: 'Frosted Glass', swatch: 'linear-gradient(135deg, rgba(255,255,255,0.85), rgba(203,213,225,0.55))' },
                    { id: 'contrast', label: 'High Contrast', swatch: '#f6f8fc' },
                  ] as { id: InactiveTabStyle; label: string; swatch: string }[]).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onUpdateSettings({ inactiveTabGradient: 'none', inactiveTabStyle: st.id })}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        (settings.inactiveTabGradient ?? 'none') === 'none' && settings.inactiveTabStyle === st.id
                          ? 'border-[#1A73E8] dark:border-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 text-zinc-900 dark:text-zinc-50'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-zinc-300 dark:border-white/20 shrink-0"
                        style={{ background: st.swatch }}
                      />
                      <span>{st.label}</span>
                    </button>
                  ))}
                  {INACTIVE_TAB_GRADIENTS.map((grad) => (
                    <button
                      key={grad.id}
                      type="button"
                      onClick={() => onUpdateSettings({ inactiveTabGradient: grad.id })}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        settings.inactiveTabGradient === grad.id
                          ? 'border-[#1A73E8] dark:border-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 text-zinc-900 dark:text-zinc-50'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-zinc-300 dark:border-white/20 shrink-0"
                        style={{ background: grad.bg }}
                      />
                      <span>{grad.label}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ inactiveTabGradient: 'custom' })}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      settings.inactiveTabGradient === 'custom'
                        ? 'border-[#1A73E8] dark:border-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 text-zinc-900 dark:text-zinc-50'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-zinc-300 dark:border-white/20 shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${settings.customInactiveGradientFrom || '#ede9fe'}, ${settings.customInactiveGradientMid || '#e0f2fe'}, ${settings.customInactiveGradientTo || '#fce7f3'})`,
                      }}
                    />
                    <span>Custom 3-Color</span>
                  </button>
                  {settings.inactiveTabGradient === 'custom' && (
                    <div className="flex flex-wrap items-center gap-3 ml-1 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900">
                      <label className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer">
                        <span>Start</span>
                        <input
                          type="color"
                          value={settings.customInactiveGradientFrom || '#ede9fe'}
                          onChange={(e) => onUpdateSettings({ customInactiveGradientFrom: e.target.value })}
                          className="w-6 h-5 rounded border-0 bg-transparent cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer">
                        <span>Mid</span>
                        <input
                          type="color"
                          value={settings.customInactiveGradientMid || '#e0f2fe'}
                          onChange={(e) => onUpdateSettings({ customInactiveGradientMid: e.target.value })}
                          className="w-6 h-5 rounded border-0 bg-transparent cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer">
                        <span>End</span>
                        <input
                          type="color"
                          value={settings.customInactiveGradientTo || '#fce7f3'}
                          onChange={(e) => onUpdateSettings({ customInactiveGradientTo: e.target.value })}
                          className="w-6 h-5 rounded border-0 bg-transparent cursor-pointer"
                        />
                      </label>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2.5 pt-1">
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">Non-Active Tab Opacity / Shade:</span>
                  <input
                    type="range"
                    min={0.25}
                    max={1}
                    step={0.05}
                    value={settings.inactiveTabOpacity ?? 1}
                    onChange={(e) => onUpdateSettings({ inactiveTabOpacity: Number(e.target.value) })}
                    className="w-28 accent-[#1A73E8] cursor-pointer"
                  />
                  <span className="text-xs font-mono tabular-nums text-zinc-700 dark:text-zinc-200 w-10">
                    {Math.round((settings.inactiveTabOpacity ?? 1) * 100)}%
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Tab Bar Shape
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Chrome Refresh curved tabs with tight overlap, slim 4px corners, tight vertical wave, classic Chrome v1 slanted wave, or squared tabs.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg self-start shrink-0">
                  {([
                    { value: 'chrome-refresh', label: 'Chrome Refresh' },
                    { value: 'chrome-slim', label: 'Chrome Slim' },
                    { value: 'wave-vertical', label: 'Wave Vertical' },
                    { value: 'wave-slant', label: 'Chrome Classic Slant' },
                    { value: 'fan-deck', label: 'Fan Deck' },
                    { value: 'fan-deck-chrome', label: 'Fan Deck Chrome' },
                    { value: 'cascade-deck', label: 'Cascade Deck' },
                    { value: 'squared', label: 'Squared' },
                  ] as { value: TabShape; label: string }[]).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onUpdateSettings({ tabShape: opt.value })}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        settings.tabShape === opt.value
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Tab Outline Borders
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Show crisp 1px contour borders around every tab or keep seamless flat fills.
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.tabBorders}
                  onClick={() => onUpdateSettings({ tabBorders: !settings.tabBorders })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    settings.tabBorders
                      ? 'bg-[#1A73E8] text-white border-[#1A73E8] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:border-[#8AB4F8]'
                      : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  {settings.tabBorders ? 'Enabled' : 'Seamless'}
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Header Top &amp; Bottom Border
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Keep one divider above or below the address bar header, show both, or hide them.
                  </div>
                </div>
                <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg self-start shrink-0">
                  {([
                    { value: 'bottom', label: 'Bottom' },
                    { value: 'top', label: 'Top' },
                    { value: 'both', label: 'Both' },
                    { value: 'none', label: 'None' },
                  ] as { value: ToolbarBorderMode; label: string }[]).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onUpdateSettings({ toolbarBorders: opt.value })}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        settings.toolbarBorders === opt.value
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Show Bookmarks Bar
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Display the compact 24px bookmarks bar directly beneath the address bar.
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.showBookmarkBar}
                  onClick={() => onUpdateSettings({ showBookmarkBar: !settings.showBookmarkBar })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    settings.showBookmarkBar
                      ? 'bg-[#1A73E8] text-white border-[#1A73E8] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:border-[#8AB4F8]'
                      : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  {settings.showBookmarkBar ? 'Visible' : 'Hidden'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Address Bar Buttons
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Show or hide optional toolbar buttons. Hidden actions remain in the ⋮ menu.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {[
                    { key: 'showSplitButton' as const, label: 'Split View', value: settings.showSplitButton !== false },
                    { key: 'showThemesButton' as const, label: 'Themes', value: settings.showThemesButton !== false },
                    { key: 'showSettingsButton' as const, label: 'Settings', value: settings.showSettingsButton !== false },
                  ].map((btn) => (
                    <button
                      key={btn.key}
                      type="button"
                      role="switch"
                      aria-checked={btn.value}
                      onClick={() => onUpdateSettings({ [btn.key]: !btn.value })}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        btn.value
                          ? 'bg-[#1A73E8] text-white border-[#1A73E8] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:border-[#8AB4F8]'
                          : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Favorites Bar Height &amp; Font
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Adjust bar height (vertically centered text) and choose a compact horizontal font that saves vertical space.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">Height:</span>
                    <input
                      type="range"
                      min={18}
                      max={36}
                      step={1}
                      value={settings.bookmarkBarHeight ?? 20}
                      onChange={(e) => onUpdateSettings({ bookmarkBarHeight: Number(e.target.value) })}
                      className="w-28 accent-[#1A73E8] cursor-pointer"
                    />
                    <span className="text-xs font-mono tabular-nums text-zinc-700 dark:text-zinc-200 w-9">
                      {settings.bookmarkBarHeight ?? 20}px
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {[20, 24, 28, 32].map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => onUpdateSettings({ bookmarkBarHeight: h })}
                        className={`px-2 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                          (settings.bookmarkBarHeight ?? 20) === h
                            ? 'border-[#1A73E8] dark:border-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 text-zinc-900 dark:text-zinc-50'
                            : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {h}px
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">Text Vertical Offset:</span>
                    <input
                      type="range"
                      min={-4}
                      max={4}
                      step={0.5}
                      value={settings.bookmarkBarVerticalOffset ?? -0.5}
                      onChange={(e) => onUpdateSettings({ bookmarkBarVerticalOffset: Number(e.target.value) })}
                      className="w-24 accent-[#1A73E8] cursor-pointer"
                    />
                    <span className="text-xs font-mono tabular-nums text-zinc-700 dark:text-zinc-200 w-10">
                      {(settings.bookmarkBarVerticalOffset ?? -0.5).toFixed(1)}px
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {BOOKMARK_BAR_FONTS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onUpdateSettings({ bookmarkBarFont: f.id as BookmarkBarFontId })}
                      style={{ fontFamily: f.fontFamily }}
                      className={`px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        (settings.bookmarkBarFont ?? (settings.theme === 'dark' ? 'mono' : 'system')) === f.id
                          ? 'border-[#1A73E8] dark:border-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 text-zinc-900 dark:text-zinc-50'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                  <div className="flex items-center gap-1 ml-2">
                    {([10, 11, 12] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onUpdateSettings({ bookmarkBarFontSize: sz })}
                        className={`px-2 py-1 text-[11px] font-mono rounded-md border transition-colors ${
                          (settings.bookmarkBarFontSize ?? 11) === sz
                            ? 'border-[#1A73E8] dark:border-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 text-zinc-900 dark:text-zinc-50'
                            : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {sz}px
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Favorites Bar Color &amp; Text
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Customize the Favorites Bar background color and text contrast.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {BOOKMARK_BAR_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onUpdateSettings({ bookmarkBarColor: c.id as BookmarkBarColorPreset })}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        (settings.bookmarkBarColor ?? 'tray') === c.id
                          ? 'border-[#1A73E8] dark:border-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 text-zinc-900 dark:text-zinc-50'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-zinc-300 dark:border-white/20 shrink-0"
                        style={{ background: c.bg }}
                      />
                      <span>{c.label}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ bookmarkBarColor: 'custom' })}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      settings.bookmarkBarColor === 'custom'
                        ? 'border-[#1A73E8] dark:border-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 text-zinc-900 dark:text-zinc-50'
                        : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-zinc-300 dark:border-white/20 shrink-0"
                      style={{ background: settings.bookmarkBarCustomColor || '#eef2ff' }}
                    />
                    <span>Custom</span>
                  </button>
                  {settings.bookmarkBarColor === 'custom' && (
                    <input
                      type="color"
                      value={settings.bookmarkBarCustomColor || '#eef2ff'}
                      onChange={(e) => onUpdateSettings({ bookmarkBarCustomColor: e.target.value })}
                      className="w-7 h-6 rounded border-0 bg-transparent cursor-pointer"
                    />
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-zinc-500 dark:text-zinc-400 mr-1">Text:</span>
                  {(['auto', 'dark', 'light', 'custom'] as const).map((tm) => (
                    <button
                      key={tm}
                      type="button"
                      onClick={() => onUpdateSettings({ bookmarkBarTextColor: tm })}
                      className={`px-2.5 py-1 text-xs font-medium rounded-lg border capitalize transition-colors ${
                        (settings.bookmarkBarTextColor ?? 'auto') === tm
                          ? 'border-[#1A73E8] dark:border-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 text-zinc-900 dark:text-zinc-50'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {tm}
                    </button>
                  ))}
                  {settings.bookmarkBarTextColor === 'custom' && (
                    <input
                      type="color"
                      value={settings.bookmarkBarCustomTextColor || '#18181b'}
                      onChange={(e) => onUpdateSettings({ bookmarkBarCustomTextColor: e.target.value })}
                      className="w-7 h-6 rounded border-0 bg-transparent cursor-pointer"
                    />
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Tab Strip Orientation
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Switch between the compact top tab bar and a vertical workspace rail.
                  </div>
                </div>
                <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg self-start shrink-0">
                  {([
                    { value: 'horizontal', label: 'Top Strip' },
                    { value: 'vertical', label: 'Vertical Rail' },
                  ] as { value: TabLayoutMode; label: string }[]).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onUpdateSettings({ tabLayout: opt.value })}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        settings.tabLayout === opt.value
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Engine & Privacy */}
          <section className="space-y-4">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Rust Runtime &amp; Tracking Shield
            </h2>

            <div className="bg-white dark:bg-[#141820] border border-zinc-200 dark:border-zinc-800 rounded-xl divide-y divide-zinc-200 dark:divide-zinc-800">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Native Shield Blocking
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Zero-allocation Aho-Corasick filter executed before network dispatch.
                  </div>
                </div>
                <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg self-start shrink-0">
                  {([
                    { value: 'strict', label: 'Strict' },
                    { value: 'standard', label: 'Standard' },
                    { value: 'off', label: 'Off' },
                  ] as { value: ShieldLevel; label: string }[]).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onUpdateSettings({ shieldLevel: opt.value })}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        settings.shieldLevel === opt.value
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Memory &amp; Speed Profile
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Frugal mode hibernates idle tabs (~0.2–4 MB RAM). Performance mode keeps open tabs warm in memory for instant switching.
                  </div>
                </div>
                <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg self-start shrink-0">
                  {([
                    { value: 'frugal', label: 'Frugal RAM' },
                    { value: 'performance', label: 'Performance' },
                  ] as { value: PerformanceMode; label: string }[]).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onUpdateSettings({ performanceMode: opt.value })}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        (settings.performanceMode ?? 'frugal') === opt.value
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Default Search Engine
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Search engine used when typing non-URL queries into the address bar. Defaults to None.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {SEARCH_ENGINES.map((engine) => (
                    <button
                      key={engine.id}
                      type="button"
                      onClick={() => onUpdateSettings({ searchEngine: engine.id as SearchEngineId })}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                        (settings.searchEngine ?? 'None') === engine.id
                          ? 'border-[#1A73E8] dark:border-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 text-zinc-900 dark:text-zinc-50'
                          : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {engine.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Pinch-to-Zoom &amp; Ctrl+Wheel Zoom
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Zoom smoothly with touchpad pinch gestures or Ctrl + Mouse Wheel.
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.pinchToZoom ?? true}
                  onClick={() => onUpdateSettings({ pinchToZoom: !(settings.pinchToZoom ?? true) })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    (settings.pinchToZoom ?? true)
                      ? 'bg-[#1A73E8] text-white border-[#1A73E8] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:border-[#8AB4F8]'
                      : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  {(settings.pinchToZoom ?? true) ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    On Startup
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Choose whether to ask, restore your previous windows and tabs, or open a fresh Start Page.
                  </div>
                </div>
                <div className="flex items-center gap-1 p-1 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg self-start shrink-0">
                  {([
                    { value: 'ask', label: 'Ask Every Time' },
                    { value: 'restore', label: 'Restore Session' },
                    { value: 'fresh', label: 'Start Fresh' },
                  ] as { value: StartupBehavior; label: string }[]).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onUpdateSettings({ startupBehavior: opt.value })}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        (settings.startupBehavior ?? 'ask') === opt.value
                          ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Automatic Tab Hibernation
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Serialize background DOM arenas after idle intervals to keep RAM flat.
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.autoSuspendTabs}
                  onClick={() => onUpdateSettings({ autoSuspendTabs: !settings.autoSuspendTabs })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    settings.autoSuspendTabs
                      ? 'bg-[#1A73E8] text-white border-[#1A73E8] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:border-[#8AB4F8]'
                      : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  {settings.autoSuspendTabs ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 p-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    WebGPU Hardware Compositor
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Render display lists and SDF text glyphs directly via wgpu command queues.
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.webGpuAcceleration}
                  onClick={() => onUpdateSettings({ webGpuAcceleration: !settings.webGpuAcceleration })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    settings.webGpuAcceleration
                      ? 'bg-[#1A73E8] text-white border-[#1A73E8] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:border-[#8AB4F8]'
                      : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  {settings.webGpuAcceleration ? 'Active' : 'Software'}
                </button>
              </div>
            </div>
          </section>

          {/* Import from Google Chrome */}
          {onImportFromChrome && (
            <section className="space-y-4">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Import Bookmarks &amp; History
              </h2>
              <div className="bg-white dark:bg-[#141820] border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Import from Google Chrome
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Import your bookmarks (with folders) and recent browsing history from your local Chrome Default profile.
                  </div>
                  {importStatus && (
                    <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1.5 font-medium">
                      {importStatus}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onImportFromChrome(true, false)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    Bookmarks Only
                  </button>
                  <button
                    type="button"
                    onClick={() => onImportFromChrome(false, true)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    History Only
                  </button>
                  <button
                    type="button"
                    onClick={() => onImportFromChrome(true, true)}
                    className="px-3.5 py-1.5 text-xs font-medium rounded-lg text-white bg-[#1A73E8] hover:bg-[#1557B0] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:hover:bg-[#AECBFA] transition-colors"
                  >
                    Import All
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Keyboard Shortcuts */}
          <section className="space-y-4">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Keyboard Navigation
            </h2>
            <div className="bg-white dark:bg-[#141820] border border-zinc-200 dark:border-zinc-800 rounded-xl divide-y divide-zinc-200 dark:divide-zinc-800 text-xs">
              {[
                { label: 'Open Menu & Command Palette', keys: '⌘K / Ctrl+K' },
                { label: 'Toggle Bookmarks Bar', keys: '⌘Shift+B / Ctrl+Shift+B' },
                { label: 'Toggle Side-by-Side Split View', keys: '⌘\\ / Ctrl+\\' },
                { label: 'Open New Tab', keys: 'Alt+T' },
                { label: 'Open New Window', keys: 'Alt+N' },
                { label: 'Toggle Sidebar Rail', keys: 'Alt+S' },
                { label: 'Focus Omnibox', keys: '⌘L / Ctrl+L' },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between px-4 py-3">
                  <span className="text-zinc-700 dark:text-zinc-300">{row.label}</span>
                  <kbd className="font-mono text-zinc-500 dark:text-zinc-400">{row.keys}</kbd>
                </div>
              ))}
            </div>
          </section>

          {/* Reset Settings */}
          <section className="space-y-4">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Reset Settings
            </h2>
            <div className="bg-white dark:bg-[#141820] border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  Restore All Settings to Default
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Safely reset theme, colors, gradients, borders, Favorites Bar, and runtime options back to default mode (keeps your bookmarks and history).
                </div>
                {resetDone && (
                  <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1.5 font-medium">
                    All settings restored to default mode.
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {confirmReset ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateSettings(DEFAULT_SETTINGS);
                        setConfirmReset(false);
                        setResetDone(true);
                      }}
                      className="px-3.5 py-1.5 text-xs font-medium rounded-lg text-white bg-rose-600 hover:bg-rose-700 transition-colors"
                    >
                      Confirm Reset
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setResetDone(false);
                      setConfirmReset(true);
                    }}
                    className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition-colors"
                  >
                    Reset All Settings
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
