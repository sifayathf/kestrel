import { ChevronLeft, ChevronRight, Clock, Folder, FolderPlus, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { BOOKMARK_BAR_COLORS, BOOKMARK_BAR_FONTS } from '../../data/browserSeed';
import { ViewportRect } from '../../lib/kestrelBridge';
import { BookmarkItem, BrowserSettings } from '../../types/browser';
import { FaviconIcon } from '../FaviconIcon';

interface BookmarkBarProps {
  bookmarks: BookmarkItem[];
  settings: BrowserSettings;
  currentUrl: string;
  onNavigate: (url: string) => void;
  onToggleBookmark: () => void;
  onBookmarkToFolder: (folderId?: string, customTitle?: string) => void;
  onCreateFolder: (name: string, parentFolderId?: string) => string;
  onRemoveBookmark: (id: string) => void;
  onOverlayChange?: (rect: ViewportRect | null) => void;
  onHideBar: () => void;
}

export function BookmarkBar({
  bookmarks,
  settings,
  currentUrl,
  onNavigate,
  onToggleBookmark,
  onBookmarkToFolder,
  onCreateFolder,
  onRemoveBookmark,
  onOverlayChange,
  onHideBar,
}: BookmarkBarProps) {
  const showBottomBorder =
    settings.toolbarBorders === 'bottom' || settings.toolbarBorders === 'both';
  const isCurrentBookmarked = bookmarks.some((b) => !b.isFolder && b.url === currentUrl);
  const topLevelItems = bookmarks.filter((b) => !b.folderId).slice(0, 48);

  const [openFolderId, setOpenFolderId] = useState<string | null>(null);
  const [folderPath, setFolderPath] = useState<string[]>([]);
  const [creatingRootFolder, setCreatingRootFolder] = useState(false);
  const [creatingSubFolder, setCreatingSubFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [dropdownPos, setDropdownPos] = useState<{ left: number; top: number }>({ left: 8, top: 24 });

  const barRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const rootFolderPopoverRef = useRef<HTMLDivElement>(null);

  const activeFolderId = folderPath.length > 0 ? folderPath[folderPath.length - 1] : openFolderId;
  const activeFolder = activeFolderId ? bookmarks.find((b) => b.id === activeFolderId) : null;
  const folderChildren = activeFolderId ? bookmarks.filter((b) => b.folderId === activeFolderId) : [];

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(target) &&
        barRef.current &&
        !barRef.current.contains(target)
      ) {
        setOpenFolderId(null);
        setFolderPath([]);
        setCreatingSubFolder(false);
      }
      if (
        rootFolderPopoverRef.current &&
        !rootFolderPopoverRef.current.contains(target) &&
        barRef.current &&
        !barRef.current.contains(target)
      ) {
        setCreatingRootFolder(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenFolderId(null);
        setFolderPath([]);
        setCreatingRootFolder(false);
        setCreatingSubFolder(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, []);

  useEffect(() => {
    if (!openFolderId && !creatingRootFolder) {
      onOverlayChange?.(null);
      return;
    }
    const raf = requestAnimationFrame(() => {
      const el = openFolderId ? dropdownRef.current : rootFolderPopoverRef.current;
      if (el) {
        const r = el.getBoundingClientRect();
        onOverlayChange?.({ x: r.left, y: r.top, width: r.width, height: r.height });
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [openFolderId, folderPath, creatingRootFolder, creatingSubFolder, bookmarks.length, onOverlayChange]);

  const handleOpenFolder = (folderId: string, buttonEl: HTMLButtonElement) => {
    if (openFolderId === folderId) {
      setOpenFolderId(null);
      setFolderPath([]);
      setCreatingSubFolder(false);
      return;
    }
    const rect = buttonEl.getBoundingClientRect();
    setDropdownPos({
      left: Math.max(8, Math.min(rect.left, window.innerWidth - 268)),
      top: rect.bottom + 2,
    });
    setOpenFolderId(folderId);
    setFolderPath([folderId]);
    setCreatingRootFolder(false);
    setCreatingSubFolder(false);
  };

  const barHeight = Math.max(18, Math.min(36, settings.bookmarkBarHeight ?? 20));
  const verticalOffset = settings.bookmarkBarVerticalOffset ?? -0.5;
  const effectiveFontId =
    settings.bookmarkBarFont ?? (settings.theme === 'dark' ? 'mono' : 'system');
  const fontPreset = BOOKMARK_BAR_FONTS.find((f) => f.id === effectiveFontId);
  const fontFamily = fontPreset?.fontFamily ?? 'var(--font-sans)';
  const fontSize = settings.bookmarkBarFontSize ?? 11;

  const colorPresetId = settings.bookmarkBarColor ?? 'tray';
  const colorPreset = BOOKMARK_BAR_COLORS.find((c) => c.id === colorPresetId);
  const bgStyle =
    colorPresetId === 'custom'
      ? settings.bookmarkBarCustomColor || 'var(--chrome-toolbar)'
      : colorPreset?.bg ?? 'var(--chrome-toolbar)';

  const textMode = settings.bookmarkBarTextColor ?? 'auto';
  const customTextColor =
    textMode === 'custom'
      ? settings.bookmarkBarCustomTextColor || '#18181b'
      : textMode === 'dark'
        ? '#18181b'
        : textMode === 'light'
          ? '#f4f4f5'
          : colorPresetId === 'slate'
            ? '#f4f4f5'
            : colorPresetId === 'white' || colorPresetId === 'lavender' || colorPresetId === 'ice'
              ? '#27272a'
              : undefined;

  return (
    <div
      ref={barRef}
      role="navigation"
      aria-label="Bookmarks bar"
      style={{
        height: `${barHeight}px`,
        backgroundColor: bgStyle,
        borderColor: showBottomBorder ? 'var(--chrome-border)' : 'transparent',
        fontFamily,
        fontSize: `${fontSize}px`,
        ...(customTextColor ? { color: customTextColor } : {}),
      }}
      className={`relative shrink-0 flex items-center justify-between gap-2 px-2 select-none z-20 ${
        showBottomBorder ? 'border-b' : ''
      }`}
    >
      <div className="flex items-center gap-0.5 flex-1 min-w-0 h-full overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {topLevelItems.map((bm) => {
          if (bm.isFolder) {
            const isOpen = openFolderId === bm.id;
            return (
              <button
                key={bm.id}
                type="button"
                onClick={(e) => handleOpenFolder(bm.id, e.currentTarget)}
                title={`Folder: ${bm.title}`}
                className={`h-[calc(100%-4px)] inline-flex items-center px-2 rounded-full font-normal leading-[1.2] transition-colors shrink-0 max-w-[172px] ${
                  isOpen
                    ? 'bg-black/[0.08] dark:bg-white/[0.14]'
                    : 'hover:bg-black/5 dark:hover:bg-white/10'
                } ${!customTextColor ? 'text-zinc-700 dark:text-zinc-200 hover:text-zinc-950 dark:hover:text-white' : ''}`}
              >
                <span
                  style={{ transform: `translateY(${verticalOffset}px)` }}
                  className="inline-flex items-center gap-1.5 min-w-0"
                >
                  <Folder className="w-3.5 h-3.5 shrink-0 text-amber-500 dark:text-amber-400" />
                  <span className="truncate leading-[1.4]">{bm.title}</span>
                </span>
              </button>
            );
          }

          const isCurrent = bm.url === currentUrl;
          return (
            <button
              key={bm.id}
              type="button"
              onClick={() => {
                setOpenFolderId(null);
                onNavigate(bm.url);
              }}
              title={`${bm.title} (${bm.url})`}
              className={`h-[calc(100%-4px)] inline-flex items-center px-2 rounded-full font-normal leading-[1.4] transition-colors shrink-0 max-w-[172px] ${
                isCurrent
                  ? 'bg-black/[0.06] dark:bg-white/[0.10]'
                  : 'hover:bg-black/5 dark:hover:bg-white/10'
              } ${!customTextColor ? 'text-zinc-700 dark:text-zinc-200 hover:text-zinc-950 dark:hover:text-white' : ''}`}
            >
              <span
                style={{ transform: `translateY(${verticalOffset}px)` }}
                className="inline-flex items-center gap-1.5 min-w-0"
              >
                <FaviconIcon kind={bm.faviconKind} url={bm.url} className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate leading-[1.4]">{bm.title}</span>
              </span>
            </button>
          );
        })}

        {!isCurrentBookmarked && (
          <button
            type="button"
            onClick={onToggleBookmark}
            title="Bookmark current page"
            className={`h-[calc(100%-4px)] inline-flex items-center px-2 rounded-full font-normal leading-[1.2] hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0 ${
              !customTextColor ? 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100' : 'opacity-80 hover:opacity-100'
            }`}
          >
            <span
              style={{ transform: `translateY(${verticalOffset}px)` }}
              className="inline-flex items-center gap-1"
            >
              <Plus className="w-3 h-3 shrink-0" />
              <span className="leading-[1.2]">Add</span>
            </span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-0.5 shrink-0 h-full">
        <button
          type="button"
          onClick={() => {
            setOpenFolderId(null);
            setNewFolderName('');
            setCreatingRootFolder((v) => !v);
          }}
          title="New bookmark folder"
          className={`h-[calc(100%-4px)] inline-flex items-center px-2 rounded-full font-normal leading-[1.2] hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0 ${
            !customTextColor ? 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white' : 'opacity-85 hover:opacity-100'
          }`}
        >
          <span
            style={{ transform: `translateY(${verticalOffset}px)` }}
            className="inline-flex items-center gap-1"
          >
            <FolderPlus className="w-3 h-3 shrink-0" />
            <span className="hidden sm:inline leading-[1.2]">New folder</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('volt://history')}
          title="Browsing History"
          className={`h-[calc(100%-4px)] inline-flex items-center px-2 rounded-full font-normal leading-[1.2] hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0 ${
            !customTextColor ? 'text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white' : 'opacity-85 hover:opacity-100'
          }`}
        >
          <span
            style={{ transform: `translateY(${verticalOffset}px)` }}
            className="inline-flex items-center gap-1"
          >
            <Clock className="w-3 h-3 shrink-0" />
            <span className="hidden sm:inline leading-[1.2]">History</span>
          </span>
        </button>

        <button
          type="button"
          onClick={onHideBar}
          aria-label="Hide bookmarks bar"
          title="Hide bookmarks bar"
          className="w-5 h-5 flex items-center justify-center rounded-full text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
        >
          <X className="w-3 h-3" />
        </button>
      </div>

      {/* Folder Contents Dropdown */}
      {openFolderId && activeFolder && (
        <div
          ref={dropdownRef}
          style={{ left: `${dropdownPos.left}px`, top: `${dropdownPos.top}px` }}
          className="fixed w-[260px] max-h-[360px] flex flex-col rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#161A22] shadow-2xl p-1.5 z-50"
        >
          <div className="flex items-center justify-between gap-1 px-2 py-1.5 border-b border-zinc-200/80 dark:border-zinc-800/80 mb-1">
            <div className="flex items-center gap-1 min-w-0">
              {folderPath.length > 1 && (
                <button
                  type="button"
                  onClick={() => setFolderPath((p) => p.slice(0, -1))}
                  className="p-0.5 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
                  title="Back"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              )}
              <Folder className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {activeFolder.title}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                onRemoveBookmark(activeFolder.id);
                if (folderPath.length > 1) {
                  setFolderPath((p) => p.slice(0, -1));
                } else {
                  setOpenFolderId(null);
                  setFolderPath([]);
                }
              }}
              title="Delete folder"
              className="p-1 rounded text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-0.5">
            {folderChildren.length === 0 ? (
              <div className="px-2 py-3 text-[11px] text-zinc-400 text-center">
                Folder is empty
              </div>
            ) : (
              folderChildren.map((child) => (
                <div
                  key={child.id}
                  className="group flex items-center gap-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800/70 pr-1"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (child.isFolder) {
                        setFolderPath((p) => [...p, child.id]);
                      } else {
                        onNavigate(child.url);
                        setOpenFolderId(null);
                        setFolderPath([]);
                      }
                    }}
                    className="flex-1 min-w-0 flex items-center gap-2 px-2 py-1.5 text-left"
                  >
                    {child.isFolder ? (
                      <Folder className="w-3.5 h-3.5 shrink-0 text-amber-500 dark:text-amber-400" />
                    ) : (
                      <FaviconIcon kind={child.faviconKind} url={child.url} className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="flex-1 text-xs text-zinc-800 dark:text-zinc-200 truncate">
                      {child.title}
                    </span>
                    {child.isFolder && (
                      <ChevronRight className="w-3 h-3 text-zinc-400 shrink-0" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveBookmark(child.id)}
                    title="Remove"
                    className="opacity-0 group-hover:opacity-100 p-1 rounded text-zinc-400 hover:text-rose-500 transition-opacity"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="pt-1.5 mt-1 border-t border-zinc-200/80 dark:border-zinc-800/80 space-y-1">
            {creatingSubFolder ? (
              <div className="flex items-center gap-1 px-1 py-0.5">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && newFolderName.trim()) {
                      onCreateFolder(newFolderName.trim(), activeFolder.id);
                      setNewFolderName('');
                      setCreatingSubFolder(false);
                    }
                  }}
                  placeholder="Subfolder name..."
                  autoFocus
                  className="flex-1 min-w-0 px-2 py-1 text-xs rounded border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#11151C] text-zinc-900 dark:text-zinc-100 outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newFolderName.trim()) return;
                    onCreateFolder(newFolderName.trim(), activeFolder.id);
                    setNewFolderName('');
                    setCreatingSubFolder(false);
                  }}
                  className="px-2 py-1 text-[11px] font-medium rounded bg-[#1A73E8] text-white dark:bg-[#8AB4F8] dark:text-zinc-950"
                >
                  Add
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    onBookmarkToFolder(activeFolder.id);
                  }}
                  className="flex-1 flex items-center gap-1.5 px-2 py-1.5 text-[11px] font-medium rounded-lg text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add current page</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewFolderName('');
                    setCreatingSubFolder(true);
                  }}
                  title="New subfolder"
                  className="p-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* New Root Folder Popover */}
      {creatingRootFolder && (
        <div
          ref={rootFolderPopoverRef}
          className="fixed top-[92px] right-4 w-64 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#161A22] shadow-2xl p-3 z-50"
        >
          <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 mb-2">
            New bookmark folder
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newFolderName.trim()) {
                  onCreateFolder(newFolderName.trim());
                  setNewFolderName('');
                  setCreatingRootFolder(false);
                }
              }}
              placeholder="Folder name..."
              autoFocus
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#11151C] text-zinc-900 dark:text-zinc-100 outline-none focus:border-[#1A73E8] dark:focus:border-[#8AB4F8]"
            />
            <button
              type="button"
              onClick={() => {
                if (!newFolderName.trim()) return;
                onCreateFolder(newFolderName.trim());
                setNewFolderName('');
                setCreatingRootFolder(false);
              }}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#1A73E8] text-white dark:bg-[#8AB4F8] dark:text-zinc-950"
            >
              Add
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
