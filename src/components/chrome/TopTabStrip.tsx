import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { INACTIVE_TAB_GRADIENTS } from '../../data/browserSeed';
import { sendToHost, isNativeHost } from '../../lib/kestrelBridge';
import { BrowserSettings, BrowserTab, TabShape } from '../../types/browser';
import { FaviconIcon } from '../FaviconIcon';
import { KestrelLogo } from '../KestrelLogo';

function isLightHexColor(hex?: string): boolean {
  if (!hex) return false;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  // Relative luminance heuristic for crisp text contrast
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62;
}

function getActiveGradientTextMode(settings: BrowserSettings): 'none' | 'light-bg' | 'dark-bg' {
  const grad = settings.activeTabGradient;
  if (!grad || grad === 'none') return 'none';
  if (
    grad === 'pastel-orchid' ||
    grad === 'pastel-sky' ||
    grad === 'pastel-warm' ||
    grad === 'pastel-mint' ||
    grad === 'pastel-blue' ||
    grad === 'pastel-coral'
  ) {
    return 'light-bg';
  }
  if (grad === 'custom') {
    const samples = [
      settings.customGradientFrom || '#7c5cff',
      ...(settings.customGradientMid ? [settings.customGradientMid] : []),
      settings.customGradientTo || '#ec4899',
    ];
    const lightCount = samples.filter((c) => isLightHexColor(c)).length;
    return lightCount >= Math.ceil(samples.length / 2) ? 'light-bg' : 'dark-bg';
  }
  return 'dark-bg';
}

function getInactiveCustomTextClass(settings: BrowserSettings): string {
  const gradId = settings.inactiveTabGradient;
  if (gradId && gradId !== 'none') {
    if (gradId === 'custom') {
      const samples = [
        settings.customInactiveGradientFrom || '#ede9fe',
        ...(settings.customInactiveGradientMid ? [settings.customInactiveGradientMid] : []),
        settings.customInactiveGradientTo || '#fce7f3',
      ];
      const lightCount = samples.filter((c) => isLightHexColor(c)).length;
      return lightCount >= Math.ceil(samples.length / 2)
        ? 'text-zinc-800 hover:text-zinc-950'
        : 'text-zinc-200 hover:text-white';
    }
    const preset = INACTIVE_TAB_GRADIENTS.find((g) => g.id === gradId);
    if (preset) {
      return preset.isLight
        ? 'text-zinc-800 hover:text-zinc-950'
        : 'text-zinc-200 hover:text-white';
    }
  }
  if (settings.inactiveTabStyle === 'custom' && settings.customInactiveTabColor) {
    return isLightHexColor(settings.customInactiveTabColor)
      ? 'text-zinc-800 hover:text-zinc-950'
      : 'text-zinc-200 hover:text-white';
  }
  return 'text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100';
}

interface TopTabStripProps {
  tabs: BrowserTab[];
  activeTabId: string;
  secondaryTabId: string | null;
  settings: BrowserSettings;
  isMaximized: boolean;
  incognito?: boolean;
  windowCount: number;
  activeWindowIndex: number;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: (url?: string) => void;
  onReorderTabs: (fromId: string, toId: string) => void;
  onCycleWindow: () => void;
  onMinimizeWindow: () => void;
  onToggleMaximizeWindow: () => void;
  onCloseWindow: () => void;
}

function TabWaveCap({
  side,
  shape,
  isActive,
  showBorder,
}: {
  side: 'left' | 'right';
  shape: TabShape;
  isActive: boolean;
  showBorder: boolean;
}) {
  const strokeStyle = isActive ? 'var(--chrome-tab-active-border)' : 'var(--chrome-tab-border)';

  // Current Google Chrome curvature (rounded top + vertical stem + bottom flare) with tight 9px profile
  if (shape === 'chrome-refresh') {
    if (side === 'left') {
      return (
        <svg
          width="9"
          height="100%"
          viewBox="0 0 10 22"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="w-[9px] h-full shrink-0 block overflow-hidden"
        >
          <path
            d="M 0,22 A 4,4 0 0 0 4,18 L 4,6.5 A 6,6 0 0 1 10,0.5 L 10,22 Z"
            className="volt-tab-cap transition-colors duration-100"
          />
          {showBorder && (
            <path
              d="M 0,21.5 A 4,4 0 0 0 4,17.5 L 4,6.5 A 6,6 0 0 1 10,0.5"
              fill="none"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
              style={{ stroke: strokeStyle }}
            />
          )}
        </svg>
      );
    }

    return (
      <svg
        width="9"
        height="100%"
        viewBox="0 0 10 22"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="w-[9px] h-full shrink-0 block overflow-hidden"
      >
        <path
          d="M 0,0.5 A 6,6 0 0 1 6,6.5 L 6,18 A 4,4 0 0 0 10,22 L 0,22 Z"
          className="volt-tab-cap volt-tab-cap-right transition-colors duration-100"
        />
        {showBorder && (
          <path
            d="M 0,0.5 A 6,6 0 0 1 6,6.5 L 6,17.5 A 4,4 0 0 0 10,21.5"
            fill="none"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
            style={{ stroke: strokeStyle }}
          />
        )}
      </svg>
    );
  }

  // Classic Chrome v1 slanted curved trapezoid
  if (shape === 'wave-slant') {
    if (side === 'left') {
      return (
        <svg
          width="10"
          height="100%"
          viewBox="0 0 12 22"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="w-[10px] h-full shrink-0 block overflow-visible"
        >
          <path
            d="M 0,22 C 3.5,22 4.5,16 6.5,9 C 8,3.5 9,0.5 12,0.5 L 12,22 Z"
            className="volt-tab-cap transition-colors duration-100"
          />
          {showBorder && (
            <path
              d="M 0,21.5 C 3.5,21.5 4.5,16 6.5,9 C 8,3.5 9,0.5 12,0.5"
              fill="none"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
              style={{ stroke: strokeStyle }}
            />
          )}
        </svg>
      );
    }

    return (
      <svg
        width="10"
        height="100%"
        viewBox="0 0 12 22"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="w-[10px] h-full shrink-0 block overflow-visible"
      >
        <path
          d="M 0,0.5 C 3,0.5 4,3.5 5.5,9 C 7.5,16 8.5,22 12,22 L 0,22 Z"
          className="volt-tab-cap transition-colors duration-100"
        />
        {showBorder && (
          <path
            d="M 0,0.5 C 3,0.5 4,3.5 5.5,9 C 7.5,16 8.5,21.5 12,21.5"
            fill="none"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
            style={{ stroke: strokeStyle }}
          />
        )}
      </svg>
    );
  }

  // Compact vertical S-curve wave (6px)
  if (side === 'left') {
    return (
      <svg
        width="6"
        height="100%"
        viewBox="0 0 6 22"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="w-[6px] h-full shrink-0 block overflow-visible"
      >
        <path
          d="M 0,22 C 3.2,22 2.8,0.5 6,0.5 L 6,22 Z"
          className="volt-tab-cap transition-colors duration-100"
        />
        {showBorder && (
          <path
            d="M 0,21.5 C 3.2,21.5 2.8,0.5 6,0.5"
            fill="none"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
            style={{ stroke: strokeStyle }}
          />
        )}
      </svg>
    );
  }

  return (
    <svg
      width="6"
      height="100%"
      viewBox="0 0 6 22"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="w-[6px] h-full shrink-0 block overflow-visible"
    >
      <path
        d="M 0,0.5 C 3.2,0.5 2.8,22 6,22 L 0,22 Z"
        className="volt-tab-cap transition-colors duration-100"
      />
      {showBorder && (
        <path
          d="M 0,0.5 C 3.2,0.5 2.8,21.5 6,21.5"
          fill="none"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
          style={{ stroke: strokeStyle }}
        />
      )}
    </svg>
  );
}

export function TopTabStrip({
  tabs,
  activeTabId,
  secondaryTabId,
  settings,
  isMaximized,
  incognito,
  windowCount,
  activeWindowIndex,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onReorderTabs,
  onCycleWindow,
  onMinimizeWindow,
  onToggleMaximizeWindow,
  onCloseWindow,
}: TopTabStripProps) {
  const [draggedTabId, setDraggedTabId] = useState<string | null>(null);
  const [dragOverTabId, setDragOverTabId] = useState<string | null>(null);

  const hasWaveCaps =
    settings.tabShape === 'chrome-refresh' ||
    settings.tabShape === 'wave-vertical' ||
    settings.tabShape === 'wave-slant';

  const getRoundedTopClass = () => {
    if (settings.tabShape === 'chrome-slim') return 'rounded-t-[4px] px-1.5';
    return 'rounded-t-[2px] px-1.5';
  };

  const showTopBorder =
    settings.toolbarBorders === 'top' || settings.toolbarBorders === 'both';
  const bottomLineMode = settings.tabStripBottomLine ?? 'full-width';

  return (
    <div
      role="tablist"
      aria-label="Open browser tabs"
      onMouseDown={(e) => {
        if (
          e.button === 0 &&
          (e.target === e.currentTarget || (e.target as HTMLElement).dataset.kestrelDrag === 'true')
        ) {
          sendToHost({ type: 'dragWindow' });
        }
      }}
      onDoubleClick={(e) => {
        if (
          e.target === e.currentTarget ||
          (e.target as HTMLElement).dataset.kestrelDrag === 'true'
        ) {
          onToggleMaximizeWindow();
        }
      }}
      style={{
        backgroundColor: 'var(--chrome-tray)',
        borderColor: showTopBorder ? 'var(--chrome-border)' : 'transparent',
      }}
      className={`relative h-[24px] shrink-0 flex items-end gap-0 px-1.5 pt-[2px] select-none overflow-hidden ${
        showTopBorder ? 'border-b' : ''
      }`}
    >
      {/* Compact Modern Brand Mark / Window Indicator */}
      <div
        data-kestrel-drag="true"
        className="h-[20px] flex items-center gap-1 pr-1.5 text-zinc-700 dark:text-zinc-300 shrink-0 self-center"
      >
        <KestrelLogo className="w-3.5 h-3.5 pointer-events-none" />
        {incognito && (
          <span className="px-1.5 py-[1px] rounded bg-violet-600/20 text-violet-600 dark:bg-violet-400/20 dark:text-violet-300 text-[10px] font-medium leading-[1.3]">
            Incognito
          </span>
        )}
        {!isNativeHost() && windowCount > 1 && (
          <button
            type="button"
            onClick={onCycleWindow}
            title="Switch browser window"
            className="px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-black/10 dark:bg-white/10 text-zinc-700 dark:text-zinc-200 hover:bg-black/15 dark:hover:bg-white/20 transition-colors"
          >
            W{activeWindowIndex + 1}/{windowCount}
          </button>
        )}
      </div>

      {/* Ordered Tabs — horizontally scrollable with pinned window controls */}
      <div className="flex items-end gap-0 flex-1 min-w-0 h-full overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((t) => {
          const isActive = t.id === activeTabId;
          const isSecondary = t.id === secondaryTabId;
          const isDragOver = dragOverTabId === t.id && draggedTabId !== t.id;

          const stateClass = isActive
            ? 'volt-tab-active'
            : isSecondary
              ? 'volt-tab-secondary'
              : 'volt-tab-inactive';

          const borderColor = isActive ? 'var(--chrome-tab-active-border)' : 'var(--chrome-tab-border)';
          const showTabBorder = settings.tabBorders || (isActive && bottomLineMode === 'full-width');
          const activeGradTextMode = isActive ? getActiveGradientTextMode(settings) : 'none';
          const inactiveTextClass = getInactiveCustomTextClass(settings);

          // Overlap curved/slanted caps so tabs leave only a tight subtle space with zero U-shaped pit
          const overlapClass =
            settings.tabShape === 'wave-slant'
              ? '-ml-[6px] first:ml-0'
              : settings.tabShape === 'chrome-refresh'
                ? '-ml-[5px] first:ml-0'
                : settings.tabShape === 'wave-vertical'
                  ? '-ml-[4px] first:ml-0'
                  : settings.tabBorders
                    ? '-ml-[1px] first:ml-0'
                    : '';

          return (
            <div
              key={t.id}
              role="tab"
              aria-selected={isActive}
              draggable
              onDragStart={(e) => {
                setDraggedTabId(t.id);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', t.id);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (draggedTabId && draggedTabId !== t.id) {
                  setDragOverTabId(t.id);
                }
              }}
              onDragLeave={() => {
                if (dragOverTabId === t.id) setDragOverTabId(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const sourceId = draggedTabId || e.dataTransfer.getData('text/plain');
                if (sourceId && sourceId !== t.id) {
                  onReorderTabs(sourceId, t.id);
                }
                setDraggedTabId(null);
                setDragOverTabId(null);
              }}
              onDragEnd={() => {
                setDraggedTabId(null);
                setDragOverTabId(null);
              }}
              onClick={() => onSelectTab(t.id)}
              onMouseDown={(e) => {
                if (e.button === 1 && tabs.length > 1) {
                  e.preventDefault();
                  onCloseTab(t.id);
                }
              }}
              title={t.title}
              className={`group flex items-stretch min-w-[96px] max-w-[168px] flex-1 basis-0 cursor-pointer overflow-hidden ${overlapClass} ${stateClass} ${
                isActive
                  ? `relative z-20 h-[22px] ${showTopBorder ? '-mb-[1px]' : ''}`
                  : 'relative z-10 h-[21px] hover:z-[15]'
              } ${isDragOver ? 'brightness-110' : ''}`}
            >
              {hasWaveCaps && (
                <TabWaveCap
                  side="left"
                  shape={settings.tabShape}
                  isActive={isActive}
                  showBorder={showTabBorder}
                />
              )}

              <div
                style={{
                  borderColor: showTabBorder ? borderColor : 'transparent',
                }}
                className={`volt-tab-fill relative flex-1 min-w-0 flex items-center gap-1.5 transition-colors duration-100 ${
                  hasWaveCaps
                    ? showTabBorder
                      ? 'border-t pl-1 pr-0.5'
                      : 'pl-1 pr-0.5'
                    : `${getRoundedTopClass()} ${showTabBorder ? 'border-t border-x' : ''}`
                } ${
                  isActive
                    ? activeGradTextMode === 'dark-bg'
                      ? 'text-white font-medium'
                      : activeGradTextMode === 'light-bg'
                        ? 'text-zinc-900 font-medium'
                        : 'text-zinc-900 dark:text-zinc-50 font-medium'
                    : isSecondary
                      ? 'text-zinc-800 dark:text-zinc-200 font-normal'
                      : `${inactiveTextClass} font-normal`
                }`}
              >
                <span className="inline-flex items-center justify-center w-3.5 h-3.5 shrink-0">
                  <FaviconIcon
                    kind={t.faviconKind}
                    url={t.url}
                    faviconUrl={t.faviconUrl}
                    className={`w-3.5 h-3.5 shrink-0 ${t.suspended && !isActive ? 'opacity-75' : ''}`}
                  />
                </span>
                <span
                  className={`flex-1 px-[3px] py-[1px] text-[11.5px] leading-[1.45] truncate text-left ${
                    t.suspended && !isActive ? 'opacity-65 italic' : ''
                  }`}
                >
                  {t.title}
                </span>
                <button
                  type="button"
                  disabled={tabs.length <= 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(t.id);
                  }}
                  aria-label={`Close ${t.title}`}
                  title="Close tab"
                  className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 disabled:opacity-25 disabled:pointer-events-none transition-colors ${
                    activeGradTextMode === 'dark-bg'
                      ? 'text-white/80 hover:text-white hover:bg-white/20'
                      : activeGradTextMode === 'light-bg'
                        ? 'text-zinc-700 hover:text-zinc-950 hover:bg-black/10'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-black/10 dark:hover:bg-white/15'
                  }`}
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>

              {hasWaveCaps && (
                <TabWaveCap
                  side="right"
                  shape={settings.tabShape}
                  isActive={isActive}
                  showBorder={showTabBorder}
                />
              )}
            </div>
          );
        })}

        {/* Compact New Tab Button */}
        <button
          type="button"
          onClick={() => onNewTab('volt://newtab')}
          aria-label="New Tab"
          title="New Tab (Alt+T)"
          className="h-[18px] w-[18px] mb-[2px] ml-1 flex items-center justify-center rounded-full text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/10 dark:hover:bg-white/15 transition-colors shrink-0"
        >
          <Plus className="w-3 h-3" />
        </button>
      </div>

      {/* Window Controls: Minimize, Restore / Maximize, Close */}
      <div className="flex items-center shrink-0 self-start -mt-[2px] -mr-1.5 ml-2 h-[23px]">
        <button
          type="button"
          onClick={onMinimizeWindow}
          aria-label="Minimize window"
          title="Minimize"
          className="w-[30px] h-full flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <line x1="1" y1="5.5" x2="9" y2="5.5" stroke="currentColor" strokeWidth="1.1" />
          </svg>
        </button>
        <button
          type="button"
          onClick={onToggleMaximizeWindow}
          aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
          title={isMaximized ? 'Restore Down' : 'Maximize'}
          className="w-[30px] h-full flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
        >
          {isMaximized ? (
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
              <path d="M3 2.5V1.5H8.5V7H7.5" stroke="currentColor" strokeWidth="1" />
              <rect x="1.5" y="3" width="5.5" height="5.5" stroke="currentColor" strokeWidth="1" />
            </svg>
          ) : (
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
              <rect x="1.5" y="1.5" width="7" height="7" stroke="currentColor" strokeWidth="1" />
            </svg>
          )}
        </button>
        <button
          type="button"
          onClick={onCloseWindow}
          aria-label="Close window"
          title="Close"
          className="w-[32px] h-full flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-[#E81123] hover:text-white transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      {/* Continuous Tab Bar Bottom Line extending on both sides of the active tab */}
      {bottomLineMode !== 'none' && (
        <div
          aria-hidden="true"
          style={{
            backgroundColor: 'var(--chrome-tab-active-border)',
            boxShadow: '0 0 5px var(--chrome-tab-active-glow)',
          }}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[1px] z-[16]"
        />
      )}
    </div>
  );
}
