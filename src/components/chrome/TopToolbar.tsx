import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Columns2,
  Download,
  FileDown,
  Home,
  MoreVertical,
  Palette,
  PanelLeftOpen,
  RotateCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  X,
  ZoomIn,
} from 'lucide-react';
import { SEARCH_ENGINES } from '../../data/browserSeed';
import { sendToHost, ViewportRect } from '../../lib/kestrelBridge';
import { BookmarkItem, BrowserSettings, BrowserTab, DownloadItem, HistoryEntry, ShieldLevel } from '../../types/browser';
import { FaviconIcon } from '../FaviconIcon';
import { CommandPalette } from './CommandPalette';
import { PageClipPopover, PageClipStatusState } from './PageClipPopover';
import { AppearancePopover, BookmarkPopover, DownloadsPopover, ShieldPopover, ZoomPopover } from './Popovers';

interface TopToolbarProps {
  focusedTab: BrowserTab;
  allTabs: BrowserTab[];
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  downloads: DownloadItem[];
  settings: BrowserSettings;
  splitView: boolean;
  isNavigating: boolean;
  commandOpen: boolean;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onStopLoading?: () => void;
  onHome: () => void;
  onNavigateUrl: (url: string) => void;
  onSelectTab: (tabId: string) => void;
  onNewTab: (url?: string) => void;
  onNewWindow: () => void;
  onNewIncognitoWindow: () => void;
  onToggleBookmark: () => void;
  onBookmarkToFolder: (folderId?: string, customTitle?: string) => void;
  onBookmarkAllTabs?: () => void;
  onReopenClosedTab?: () => void;
  canReopenClosedTab?: boolean;
  onOpenDevTools?: () => void;
  closeAllPopoversTrigger?: number;
  onUpdateBookmark: (id: string, patch: Partial<Pick<BookmarkItem, 'title' | 'folderId'>>) => void;
  onRemoveBookmark: (id: string) => void;
  onCreateBookmarkFolder: (name: string, parentFolderId?: string) => string;
  onToggleBookmarkBar: () => void;
  onToggleReaderMode: () => void;
  onToggleSplitView: () => void;
  onToggleSidebar: () => void;
  onToggleTheme: () => void;
  onSuspendBackground: () => void;
  onToggleCommandPalette: () => void;
  onCloseCommandPalette: () => void;
  onExpandSidebar: () => void;
  onChangeShieldLevel: (level: ShieldLevel) => void;
  onClearDownloads: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onToggleFullscreen: () => void;
  onOpenFind: () => void;
  onTriggerSampleDownload: () => void;
  pageClipStatus?: PageClipStatusState | null;
  onPageClipCapture?: (mode: 'full' | 'visible' | 'region') => void;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onOverlayChange?: (open: boolean, rect: ViewportRect | null) => void;
  focusOmniboxTrigger: number;
  isMaximized?: boolean;
  onMinimizeWindow?: () => void;
  onToggleMaximizeWindow?: () => void;
  onCloseWindow?: () => void;
}

function splitUrlParts(rawUrl: string): { lead: string; host: string; tail: string } {
  const internalPrefix = rawUrl.startsWith('kestrel://')
    ? 'kestrel://'
    : rawUrl.startsWith('volt://')
      ? 'volt://'
      : null;
  if (internalPrefix) {
    const rest = rawUrl.slice(internalPrefix.length);
    const slashIdx = rest.indexOf('/');
    const qIdx = rest.indexOf('?');
    const splitAt =
      slashIdx !== -1 && qIdx !== -1
        ? Math.min(slashIdx, qIdx)
        : slashIdx !== -1
          ? slashIdx
          : qIdx;
    if (splitAt === -1) {
      return { lead: internalPrefix, host: rest, tail: '' };
    }
    return {
      lead: internalPrefix,
      host: rest.slice(0, splitAt),
      tail: rest.slice(splitAt),
    };
  }
  try {
    const u = new URL(rawUrl);
    return {
      lead: '',
      host: u.hostname,
      tail: `${u.pathname === '/' && !u.search && !u.hash ? '' : u.pathname}${u.search}${u.hash}`,
    };
  } catch {
    return { lead: '', host: rawUrl, tail: '' };
  }
}

export function TopToolbar({
  focusedTab,
  allTabs,
  bookmarks,
  history,
  downloads,
  settings,
  splitView,
  isNavigating,
  commandOpen,
  onBack,
  onForward,
  onReload,
  onStopLoading,
  onHome,
  onNavigateUrl,
  onSelectTab,
  onNewTab,
  onNewWindow,
  onNewIncognitoWindow,
  onToggleBookmark,
  onBookmarkToFolder,
  onBookmarkAllTabs,
  onReopenClosedTab,
  canReopenClosedTab,
  onOpenDevTools,
  closeAllPopoversTrigger = 0,
  onUpdateBookmark,
  onRemoveBookmark,
  onCreateBookmarkFolder,
  onToggleBookmarkBar,
  onToggleReaderMode,
  onToggleSplitView,
  onToggleSidebar,
  onToggleTheme,
  onSuspendBackground,
  onToggleCommandPalette,
  onCloseCommandPalette,
  onExpandSidebar,
  onChangeShieldLevel,
  onClearDownloads,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onToggleFullscreen,
  onOpenFind,
  onTriggerSampleDownload,
  pageClipStatus = null,
  onPageClipCapture,
  onUpdateSettings,
  onOverlayChange,
  focusOmniboxTrigger,
  isMaximized = false,
  onMinimizeWindow,
  onToggleMaximizeWindow,
  onCloseWindow,
}: TopToolbarProps) {
  const [addressInput, setAddressInput] = useState(focusedTab.url);
  const [omniboxFocused, setOmniboxFocused] = useState(false);
  const [userEdited, setUserEdited] = useState(false);
  const [showShield, setShowShield] = useState(false);
  const [showDownloads, setShowDownloads] = useState(false);
  const [showAppearance, setShowAppearance] = useState(false);
  const [showBookmarkPopover, setShowBookmarkPopover] = useState(false);
  const [showZoomPopover, setShowZoomPopover] = useState(false);
  const [showPageClip, setShowPageClip] = useState(false);
  const [menuRect, setMenuRect] = useState<ViewportRect | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const focusTimerRef = useRef<number | null>(null);
  const blurTimerRef = useRef<number | null>(null);
  const shieldContainerRef = useRef<HTMLDivElement>(null);
  const downloadsContainerRef = useRef<HTMLDivElement>(null);
  const pageClipContainerRef = useRef<HTMLDivElement>(null);
  const appearanceContainerRef = useRef<HTMLDivElement>(null);
  const bookmarkContainerRef = useRef<HTMLDivElement>(null);
  const zoomContainerRef = useRef<HTMLDivElement>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  const prevTabIdRef = useRef(focusedTab.id);
  const prevUrlRef = useRef(focusedTab.url);
  const prevNavRef = useRef(isNavigating);

  useEffect(() => {
    const isBlankNewTab =
      focusedTab.url === 'volt://newtab' || focusedTab.url === 'kestrel://newtab';
    const clearTimers = () => {
      if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
      if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
    };

    if (prevTabIdRef.current !== focusedTab.id) {
      prevTabIdRef.current = focusedTab.id;
      prevUrlRef.current = focusedTab.url;
      prevNavRef.current = isNavigating;
      clearTimers();
      setUserEdited(false);
      if (isBlankNewTab) {
        setAddressInput('');
        setOmniboxFocused(true);
        focusTimerRef.current = window.setTimeout(() => {
          inputRef.current?.focus();
        }, 0);
      } else {
        setOmniboxFocused(false);
        setAddressInput(focusedTab.url);
        inputRef.current?.blur();
      }
      return;
    }

    if (prevUrlRef.current !== focusedTab.url) {
      prevUrlRef.current = focusedTab.url;
      prevNavRef.current = isNavigating;
      clearTimers();
      setUserEdited(false);
      if (!isBlankNewTab) {
        setOmniboxFocused(false);
        setAddressInput(focusedTab.url);
        inputRef.current?.blur();
      }
      return;
    }

    if (!prevNavRef.current && isNavigating && !isBlankNewTab) {
      prevNavRef.current = true;
      clearTimers();
      setUserEdited(false);
      setOmniboxFocused(false);
      setAddressInput(focusedTab.url);
      inputRef.current?.blur();
      return;
    }
    prevNavRef.current = isNavigating;
  }, [focusedTab.id, focusedTab.url, isNavigating]);

  useEffect(() => {
    if (!omniboxFocused) {
      setAddressInput(focusedTab.url);
    }
  }, [focusedTab.url, omniboxFocused]);

  useEffect(() => {
    if (focusOmniboxTrigger > 0) {
      const isBlankNewTab =
        prevUrlRef.current === 'volt://newtab' || prevUrlRef.current === 'kestrel://newtab';
      if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
      if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
      setUserEdited(false);
      if (isBlankNewTab) {
        setAddressInput('');
      } else {
        setAddressInput(prevUrlRef.current);
      }
      setOmniboxFocused(true);
      focusTimerRef.current = window.setTimeout(() => {
        inputRef.current?.focus();
        if (!isBlankNewTab) {
          inputRef.current?.select();
        }
      }, 0);
    }
  }, [focusOmniboxTrigger]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (shieldContainerRef.current && !shieldContainerRef.current.contains(e.target as Node)) {
        setShowShield(false);
        if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
        setOmniboxFocused(false);
        setUserEdited(false);
        setAddressInput(prevUrlRef.current);
      }
      if (downloadsContainerRef.current && !downloadsContainerRef.current.contains(e.target as Node)) {
        setShowDownloads(false);
      }
      if (pageClipContainerRef.current && !pageClipContainerRef.current.contains(e.target as Node)) {
        setShowPageClip(false);
      }
      if (appearanceContainerRef.current && !appearanceContainerRef.current.contains(e.target as Node)) {
        setShowAppearance(false);
      }
      if (bookmarkContainerRef.current && !bookmarkContainerRef.current.contains(e.target as Node)) {
        setShowBookmarkPopover(false);
      }
      if (zoomContainerRef.current && !zoomContainerRef.current.contains(e.target as Node)) {
        setShowZoomPopover(false);
      }
      if (commandOpen && menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        onCloseCommandPalette();
      }
    };
    const handleWindowBlur = () => {
      if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
      setOmniboxFocused(false);
      setUserEdited(false);
      setAddressInput(prevUrlRef.current);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [commandOpen, onCloseCommandPalette]);

  const onCloseCommandPaletteRef = useRef(onCloseCommandPalette);
  onCloseCommandPaletteRef.current = onCloseCommandPalette;

  useEffect(() => {
    if (closeAllPopoversTrigger === 0) return;
    setShowShield(false);
    setShowDownloads(false);
    setShowPageClip(false);
    setShowAppearance(false);
    setShowBookmarkPopover(false);
    setShowZoomPopover(false);
    setOmniboxFocused(false);
    onCloseCommandPaletteRef.current();
  }, [closeAllPopoversTrigger]);

  const isInternal =
    focusedTab.url.startsWith('volt://') || focusedTab.url.startsWith('kestrel://');
  const canGoBack = (!isInternal && Boolean(focusedTab.canGoBack)) || focusedTab.historyIndex > 0;
  const canGoForward =
    (!isInternal && Boolean(focusedTab.canGoForward)) ||
    focusedTab.historyIndex < focusedTab.history.length - 1;
  const currentBookmark = bookmarks.find((b) => !b.isFolder && b.url === focusedTab.url);
  const isBookmarked = Boolean(currentBookmark);
  const bookmarkFolders = bookmarks.filter((b) => b.isFolder);
  const urlParts = splitUrlParts(focusedTab.url);

  const submitAddress = (rawInput: string) => {
    const raw = rawInput.trim();
    if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
    if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
    setOmniboxFocused(false);
    setUserEdited(false);
    inputRef.current?.blur();
    if (!raw) return;

    if (raw.startsWith('kestrel://') || raw.startsWith('volt://') || /^https?:\/\//i.test(raw)) {
      onNavigateUrl(raw);
    } else if (
      (raw.includes('.') && !raw.includes(' ')) ||
      /^localhost(:\d+)?(\/|$)/i.test(raw)
    ) {
      onNavigateUrl(raw.startsWith('localhost') ? `http://${raw}` : `https://${raw}`);
    } else {
      const engine = SEARCH_ENGINES.find((s) => s.id === (settings.searchEngine ?? 'None'));
      if (engine?.urlTemplate) {
        onNavigateUrl(engine.urlTemplate.replace('{q}', encodeURIComponent(raw)));
      } else {
        onNavigateUrl(`volt://search?q=${encodeURIComponent(raw)}`);
      }
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitAddress(addressInput);
  };

  const isEditingQuery =
    omniboxFocused &&
    userEdited &&
    addressInput.trim().length > 0;

  const suggestions = isEditingQuery
    ? [
        ...allTabs
          .filter(
            (t) =>
              t.id !== focusedTab.id &&
              (t.title.toLowerCase().includes(addressInput.toLowerCase()) ||
                t.url.toLowerCase().includes(addressInput.toLowerCase())),
          )
          .slice(0, 3)
          .map((t) => ({
            id: `sug-tab-${t.id}`,
            title: t.title,
            url: t.url,
            kind: t.faviconKind,
            type: 'Switch Tab' as const,
            onPick: () => onSelectTab(t.id),
          })),
        ...bookmarks
          .filter(
            (b) =>
              b.title.toLowerCase().includes(addressInput.toLowerCase()) ||
              b.url.toLowerCase().includes(addressInput.toLowerCase()),
          )
          .slice(0, 4)
          .map((b) => ({
            id: `sug-bm-${b.id}`,
            title: b.title,
            url: b.url,
            kind: b.faviconKind,
            type: 'Bookmark' as const,
            onPick: () => onNavigateUrl(b.url),
          })),
      ].slice(0, 6)
    : [];

  const hasSuggestions = omniboxFocused && suggestions.length > 0;
  useEffect(() => {
    const anyOpen = showShield || showDownloads || showPageClip || showAppearance || showBookmarkPopover || showZoomPopover || commandOpen || hasSuggestions;
    if (!anyOpen) {
      onOverlayChange?.(false, null);
      return;
    }
    if (commandOpen && menuRect) {
      onOverlayChange?.(true, menuRect);
      return;
    }
    // Measure whichever popover/suggestions dropdown is open so Rust punches out only that rect
    const raf = requestAnimationFrame(() => {
      let targetEl: Element | null = null;
      if (hasSuggestions) targetEl = suggestionsRef.current;
      else if (showShield) targetEl = shieldContainerRef.current?.querySelector(':scope > div:last-child') ?? null;
      else if (showDownloads) targetEl = downloadsContainerRef.current?.querySelector(':scope > div:last-child') ?? null;
      else if (showPageClip) targetEl = pageClipContainerRef.current?.querySelector(':scope > div:last-child') ?? null;
      else if (showAppearance) targetEl = appearanceContainerRef.current?.querySelector(':scope > div:last-child') ?? null;
      else if (showBookmarkPopover) targetEl = bookmarkContainerRef.current?.querySelector(':scope > div:last-child') ?? null;
      else if (showZoomPopover) targetEl = zoomContainerRef.current?.querySelector(':scope > div:last-child') ?? null;
      if (targetEl) {
        const r = targetEl.getBoundingClientRect();
        onOverlayChange?.(true, { x: r.left, y: r.top, width: r.width, height: r.height });
      } else {
        onOverlayChange?.(true, menuRect);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [showShield, showDownloads, showPageClip, showAppearance, showBookmarkPopover, showZoomPopover, commandOpen, hasSuggestions, menuRect, onOverlayChange]);

  const showBottomBorder =
    !settings.showBookmarkBar &&
    (settings.toolbarBorders === 'bottom' || settings.toolbarBorders === 'both');

  return (
    <header
      onMouseDown={(e) => {
        if (settings.tabLayout === 'vertical' && e.target === e.currentTarget && e.button === 0) {
          sendToHost({ type: 'dragWindow' });
        }
      }}
      onDoubleClick={(e) => {
        if (settings.tabLayout === 'vertical' && e.target === e.currentTarget) {
          onToggleMaximizeWindow?.();
        }
      }}
      style={{
        backgroundColor: 'var(--chrome-toolbar)',
        borderColor: showBottomBorder ? 'var(--chrome-border)' : 'transparent',
      }}
      className={`relative py-[2px] shrink-0 flex items-center justify-between gap-1.5 px-[6px] mt-0 z-30 ${
        showBottomBorder ? 'border-b' : ''
      }`}
    >
      {/* Left Navigation Cluster */}
      <div className="flex items-center gap-0.5 shrink-0">
        {settings.tabLayout === 'vertical' && settings.sidebarCollapsed && (
          <button
            type="button"
            onClick={onExpandSidebar}
            title="Show Tab Sidebar (Alt+S)"
            aria-label="Show Tab Sidebar"
            className="p-1.5 rounded-full text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <PanelLeftOpen className="w-3.5 h-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={onBack}
          disabled={!canGoBack}
          title="Back"
          aria-label="Back"
          className="p-1.5 rounded-full text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onForward}
          disabled={!canGoForward}
          title="Forward"
          aria-label="Forward"
          className="p-1.5 rounded-full text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors"
        >
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
        {(() => {
          const isTabLoading =
            focusedTab.loadingPhase === 'connecting' ||
            focusedTab.loadingPhase === 'loading' ||
            focusedTab.loadingPhase === 'dom_ready';
          return (
            <button
              type="button"
              onClick={isTabLoading ? (onStopLoading ?? onReload) : onReload}
              title={isTabLoading ? 'Stop loading' : 'Reload'}
              aria-label={isTabLoading ? 'Stop loading' : 'Reload'}
              className="p-1.5 rounded-full text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            >
              {isTabLoading ? (
                <X className="w-3.5 h-3.5" />
              ) : (
                <RotateCw className="w-3.5 h-3.5" />
              )}
            </button>
          );
        })()}
        <button
          type="button"
          onClick={onHome}
          title="Start Page"
          aria-label="Start Page"
          className="hidden sm:inline-flex p-1.5 rounded-full text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
        >
          <Home className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Full-Width Pill-Rounded Address Bar */}
      <div ref={shieldContainerRef} className="relative flex-1 min-w-0 h-[26px]">
        <form
          onSubmit={handleSubmit}
          style={{
            backgroundColor: omniboxFocused ? 'var(--chrome-omnibox-focus)' : 'var(--chrome-omnibox)',
            borderColor: omniboxFocused
              ? 'var(--chrome-omnibox-focus-border)'
              : 'var(--chrome-omnibox-border)',
            boxShadow: omniboxFocused
              ? '0 0 0 1px var(--chrome-omnibox-focus-border)'
              : undefined,
          }}
          className="flex items-center gap-1 h-[26px] pl-[6px] pr-1.5 rounded-full border-[1.5px] transition-colors"
        >
          {/* Left Shield + Site Controls */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowDownloads(false);
                setShowAppearance(false);
                onCloseCommandPalette();
                setShowShield((prev) => !prev);
              }}
              title="Site Privacy Shield & Sandbox"
              aria-label="Site Privacy Shield"
              className="w-5 h-5 flex items-center justify-center rounded-full text-zinc-600 dark:text-zinc-300 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
            >
              {settings.shieldLevel === 'off' ? (
                <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-300" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowDownloads(false);
                setShowAppearance(false);
                onCloseCommandPalette();
                setShowShield((prev) => !prev);
              }}
              title="Site Permissions & Settings"
              aria-label="Site Permissions & Settings"
              className="w-5 h-5 flex items-center justify-center rounded-full text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
            >
              <SlidersHorizontal className="w-3 h-3" />
            </button>
          </div>

          {/* URL Display or Editable Input */}
          {omniboxFocused ? (
              <input
              ref={inputRef}
              type="text"
              value={addressInput}
              onBlur={() => {
                if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
                blurTimerRef.current = window.setTimeout(() => {
                  setOmniboxFocused(false);
                  setUserEdited(false);
                  setAddressInput(prevUrlRef.current);
                }, 120);
              }}
              onChange={(e) => {
                setUserEdited(true);
                setAddressInput(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  submitAddress(e.currentTarget.value);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
                  setAddressInput(focusedTab.url);
                  setUserEdited(false);
                  setOmniboxFocused(false);
                  inputRef.current?.blur();
                }
              }}
              aria-label="Address bar"
              className="flex-1 min-w-0 h-full bg-transparent text-[13.5px] leading-normal py-0 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setShowShield(false);
                setShowDownloads(false);
                setShowAppearance(false);
                onCloseCommandPalette();
                const isBlankNewTab =
                  focusedTab.url === 'volt://newtab' || focusedTab.url === 'kestrel://newtab';
                setAddressInput(isBlankNewTab ? '' : focusedTab.url);
                setUserEdited(false);
                setOmniboxFocused(true);
                if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
                focusTimerRef.current = window.setTimeout(() => {
                  inputRef.current?.focus();
                  if (!isBlankNewTab) {
                    inputRef.current?.select();
                  }
                }, 0);
              }}
              aria-label="Edit address bar"
              className="flex-1 min-w-0 h-full flex items-center text-left text-[13.5px] cursor-text py-0"
            >
              <span className="truncate leading-[1.45]">
                {urlParts.lead && (
                  <span className="text-zinc-500 dark:text-zinc-400">{urlParts.lead}</span>
                )}
                <span className="text-zinc-900 dark:text-zinc-100 font-normal">{urlParts.host}</span>
                {urlParts.tail && (
                  <span className="text-zinc-500 dark:text-zinc-400">{urlParts.tail}</span>
                )}
              </span>
            </button>
          )}

          {/* Right In-Bar Zoom, Reader & Bookmark Controls */}
          <div className="flex items-center gap-0.5 shrink-0">
            {Math.round((focusedTab.zoomLevel ?? 1) * 100) !== 100 && (
              <div ref={zoomContainerRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowZoomPopover((v) => !v);
                    setShowShield(false);
                    setShowDownloads(false);
                    setShowAppearance(false);
                    setShowBookmarkPopover(false);
                    onCloseCommandPalette();
                  }}
                  title={`Page zoom (${Math.round((focusedTab.zoomLevel ?? 1) * 100)}%)`}
                  aria-label="Page zoom"
                  className="h-5 px-1.5 flex items-center gap-1 rounded-full text-[11px] font-mono tabular-nums text-[#1A73E8] dark:text-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 hover:bg-[#1A73E8]/20 dark:hover:bg-[#8AB4F8]/25 transition-colors"
                >
                  <ZoomIn className="w-3 h-3" />
                  <span>{Math.round((focusedTab.zoomLevel ?? 1) * 100)}%</span>
                </button>
                {showZoomPopover && (
                  <ZoomPopover
                    zoomLevel={focusedTab.zoomLevel ?? 1}
                    onZoomIn={onZoomIn}
                    onZoomOut={onZoomOut}
                    onResetZoom={onResetZoom}
                    onClose={() => setShowZoomPopover(false)}
                  />
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onToggleReaderMode}
              title="Toggle Reader View"
              aria-label="Toggle Reader View"
              className={`w-5 h-5 flex items-center justify-center rounded-full hover:bg-black/10 dark:hover:bg-white/10 transition-colors ${
                focusedTab.readerMode
                  ? 'text-[#1A73E8] dark:text-[#8AB4F8]'
                  : 'text-zinc-600 dark:text-zinc-300'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
            </button>

            <div ref={bookmarkContainerRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  if (!isBookmarked) {
                    onBookmarkToFolder(undefined);
                    setShowBookmarkPopover(true);
                  } else {
                    setShowBookmarkPopover((v) => !v);
                  }
                  setShowShield(false);
                  setShowDownloads(false);
                  setShowAppearance(false);
                  onCloseCommandPalette();
                }}
                title={isBookmarked ? 'Edit Bookmark' : 'Bookmark Page'}
                aria-label={isBookmarked ? 'Edit Bookmark' : 'Bookmark Page'}
                className={`w-5 h-5 flex items-center justify-center rounded-full hover:bg-black/10 dark:hover:bg-white/10 transition-colors ${
                  isBookmarked ? 'text-[#1A73E8] dark:text-[#8AB4F8]' : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
              </button>

              {showBookmarkPopover && currentBookmark && (
                <BookmarkPopover
                  bookmark={currentBookmark}
                  folders={bookmarkFolders}
                  onUpdateBookmark={onUpdateBookmark}
                  onRemoveBookmark={onRemoveBookmark}
                  onCreateFolder={onCreateBookmarkFolder}
                  onClose={() => setShowBookmarkPopover(false)}
                />
              )}
            </div>
          </div>
        </form>

        {/* Live Omnibox Suggestions */}
        {omniboxFocused && suggestions.length > 0 && (
          <div ref={suggestionsRef} className="absolute inset-x-0 top-full mt-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#161A22] shadow-xl p-1.5 z-50">
            {suggestions.map((sug) => (
              <button
                key={sug.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
                  if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
                  setUserEdited(false);
                  setOmniboxFocused(false);
                  inputRef.current?.blur();
                  sug.onPick();
                }}
                className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <FaviconIcon kind={sug.kind} className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    {sug.title}
                  </span>
                  <span className="text-[11px] font-mono text-zinc-400 truncate hidden sm:inline">
                    {sug.url}
                  </span>
                </div>
                <span className="text-[11px] text-zinc-400 shrink-0">{sug.type}</span>
              </button>
            ))}
          </div>
        )}

        {showShield && (
          <ShieldPopover
            tab={focusedTab}
            shieldLevel={settings.shieldLevel}
            onChangeShieldLevel={onChangeShieldLevel}
            onOpenProcesses={() => onNavigateUrl('volt://processes')}
            onClose={() => setShowShield(false)}
          />
        )}
      </div>

      {/* Right Action Controls */}
      <div className="flex items-center gap-0.5 shrink-0">
        {settings.showSplitButton !== false && (
          <button
            type="button"
            onClick={onToggleSplitView}
            title="Toggle Split View (⌘\)"
            aria-label="Toggle Split View"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              splitView
                ? 'bg-[#1A73E8] text-white dark:bg-[#8AB4F8] dark:text-zinc-950'
                : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Split</span>
          </button>
        )}

        <div ref={downloadsContainerRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setShowShield(false);
              setShowAppearance(false);
              onCloseCommandPalette();
              setShowDownloads((prev) => !prev);
            }}
            title="Downloads"
            aria-label="Downloads"
            className="p-1.5 rounded-full text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
          </button>

          {showDownloads && (
            <DownloadsPopover
              downloads={downloads}
              onClearCompleted={onClearDownloads}
              onTriggerSampleDownload={onTriggerSampleDownload}
              onOpenDownload={(path) => sendToHost({ type: 'openDownload', path })}
              onShowInFolder={(path) => sendToHost({ type: 'showDownloadInFolder', path })}
              onOpenAllDownloads={() => {
                setShowDownloads(false);
                onNavigateUrl('volt://downloads');
              }}
            />
          )}
        </div>

        {/* PageClip PDF Clipper */}
        {settings.showPageClipButton !== false && (
          <div ref={pageClipContainerRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setShowShield(false);
                setShowDownloads(false);
                setShowAppearance(false);
                onCloseCommandPalette();
                setShowPageClip((prev) => !prev);
              }}
              title="PageClip — Clip page to PDF (Alt+Shift+P)"
              aria-label="PageClip PDF Clipper"
              className={`p-1.5 rounded-full transition-colors relative ${
                showPageClip || pageClipStatus?.busy
                  ? 'bg-indigo-500/15 text-indigo-600 dark:bg-indigo-400/20 dark:text-indigo-400'
                  : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <FileDown className="w-3.5 h-3.5" />
              {pageClipStatus?.busy && (
                <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
              )}
            </button>

            {showPageClip && (
              <div className="absolute right-0 top-full mt-2 z-50">
                <PageClipPopover
                  settings={settings}
                  status={pageClipStatus}
                  onUpdateSettings={onUpdateSettings}
                  onCapture={(mode) => {
                    if (mode === 'region') setShowPageClip(false);
                    onPageClipCapture?.(mode);
                  }}
                />
              </div>
            )}
          </div>
        )}

        {/* Themes, Address Bar Border & Tab Shape Popover */}
        {settings.showThemesButton !== false && (
          <div ref={appearanceContainerRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setShowShield(false);
                setShowDownloads(false);
                onCloseCommandPalette();
                setShowAppearance((prev) => !prev);
              }}
              title="Themes, Address Bar Border & Tab Shapes"
              aria-label="Themes and Tab Shapes"
              className={`p-1.5 rounded-full transition-colors ${
                showAppearance
                  ? 'bg-[#1A73E8]/15 text-[#1A73E8] dark:bg-[#8AB4F8]/20 dark:text-[#8AB4F8]'
                  : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
            </button>

            {showAppearance && (
              <AppearancePopover settings={settings} onUpdateSettings={onUpdateSettings} />
            )}
          </div>
        )}

        {settings.showSettingsButton !== false && (
          <button
            type="button"
            onClick={() => onNavigateUrl('volt://settings')}
            title="Browser Preferences"
            aria-label="Browser Preferences"
            className="p-1.5 rounded-full text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        )}

        <div ref={menuContainerRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setShowShield(false);
              setShowDownloads(false);
              setShowAppearance(false);
              onToggleCommandPalette();
            }}
            aria-expanded={commandOpen}
            aria-haspopup="menu"
            title="Customize and control Volt (⌘K)"
            aria-label="Customize and control Volt"
            className={`p-1.5 rounded-full transition-colors ${
              commandOpen
                ? 'bg-[#1A73E8]/15 text-[#1A73E8] dark:bg-[#8AB4F8]/20 dark:text-[#8AB4F8]'
                : 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          <CommandPalette
            open={commandOpen}
            tabs={allTabs}
            bookmarks={bookmarks}
            history={history}
            settings={settings}
            splitView={splitView}
            onClose={onCloseCommandPalette}
            onSelectTab={onSelectTab}
            onNavigate={onNavigateUrl}
            onNewTab={onNewTab}
            onNewWindow={onNewWindow}
            onNewIncognitoWindow={onNewIncognitoWindow}
            onToggleSplitView={onToggleSplitView}
            onToggleReaderMode={onToggleReaderMode}
            onToggleSidebar={onToggleSidebar}
            zoomLevel={focusedTab.zoomLevel ?? 1}
            onZoomIn={onZoomIn}
            onZoomOut={onZoomOut}
            onResetZoom={onResetZoom}
            onToggleFullscreen={onToggleFullscreen}
            onOpenFind={onOpenFind}
            onToggleBookmarkBar={onToggleBookmarkBar}
            onToggleBookmark={onToggleBookmark}
            onBookmarkAllTabs={onBookmarkAllTabs}
            onReopenClosedTab={onReopenClosedTab}
            canReopenClosedTab={canReopenClosedTab}
            onOpenDevTools={onOpenDevTools}
            onToggleTheme={onToggleTheme}
            onTogglePerformanceMode={() =>
              onUpdateSettings({
                performanceMode:
                  (settings.performanceMode ?? 'frugal') === 'frugal'
                    ? 'performance'
                    : 'frugal',
              })
            }
            onSuspendBackground={onSuspendBackground}
            onMenuRectChange={setMenuRect}
          />
        </div>

        {/* Window Controls when Tab Strip is hidden (Vertical Sidebar / Tiling mode) */}
        {settings.tabLayout === 'vertical' && onMinimizeWindow && onToggleMaximizeWindow && onCloseWindow && (
          <div className="flex items-center shrink-0 ml-1 pl-1 border-l border-zinc-300/60 dark:border-zinc-700/60 h-[28px]">
            <button
              type="button"
              onClick={onMinimizeWindow}
              aria-label="Minimize window"
              title="Minimize"
              className="w-[28px] h-full flex items-center justify-center rounded-md text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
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
              className="w-[28px] h-full flex items-center justify-center rounded-md text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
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
              className="w-[28px] h-full flex items-center justify-center rounded-md text-zinc-600 dark:text-zinc-300 hover:bg-[#E81123] hover:text-white transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
