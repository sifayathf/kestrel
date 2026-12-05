import { useMemo, useState } from 'react';
import {
  ChevronRight,
  Download,
  ExternalLink,
  Folder,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { BookmarkItem } from '../../types/browser';
import { FaviconIcon } from '../FaviconIcon';

interface BookmarksPageProps {
  bookmarks: BookmarkItem[];
  onNavigate: (url: string) => void;
  onAddBookmark: (title: string, url: string, folderId?: string) => void;
  onUpdateBookmark: (id: string, patch: Partial<Pick<BookmarkItem, 'title' | 'folderId'>>) => void;
  onRemoveBookmark: (id: string) => void;
  onCreateFolder: (name: string, parentFolderId?: string) => string;
  onImportFromChrome: (importBookmarks: boolean, importHistory: boolean) => void;
  importStatus?: string | null;
}

export function BookmarksPage({
  bookmarks,
  onNavigate,
  onAddBookmark,
  onUpdateBookmark,
  onRemoveBookmark,
  onCreateFolder,
  onImportFromChrome,
  importStatus,
}: BookmarksPageProps) {
  const [selectedFolder, setSelectedFolder] = useState<'all' | 'root' | string>('root');
  const [search, setSearch] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(100);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [addingBookmark, setAddingBookmark] = useState(false);
  const [addingFolder, setAddingFolder] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('https://');
  const [newFolderName, setNewFolderName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const folders = useMemo(() => bookmarks.filter((b) => b.isFolder), [bookmarks]);
  const folderMap = useMemo(() => new Map(folders.map((f) => [f.id, f])), [folders]);

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = bookmarks.filter((b) => !b.isFolder);
    if (q) {
      return list.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.url.toLowerCase().includes(q) ||
          (b.folderId && (folderMap.get(b.folderId)?.title.toLowerCase().includes(q) ?? false)),
      );
    }
    if (selectedFolder === 'all') return list;
    if (selectedFolder === 'root') return list.filter((b) => !b.folderId);
    return list.filter((b) => b.folderId === selectedFolder);
  }, [bookmarks, selectedFolder, search, folderMap]);

  const childSubfolders = useMemo(() => {
    if (search.trim() || selectedFolder === 'all') return [];
    const targetParent = selectedFolder === 'root' ? undefined : selectedFolder;
    return folders.filter((f) => (f.folderId || undefined) === targetParent);
  }, [folders, selectedFolder, search]);

  const displayedItems = useMemo(
    () => visibleItems.slice(0, visibleLimit),
    [visibleItems, visibleLimit],
  );

  const renderFolderTree = (parentId?: string, depth = 0) => {
    const children = folders.filter((f) => (f.folderId || undefined) === parentId);
    if (children.length === 0) return null;
    return children.map((folder) => {
      const active = selectedFolder === folder.id;
      const count = bookmarks.filter((b) => !b.isFolder && b.folderId === folder.id).length;
      return (
        <div key={folder.id}>
          <div
            style={{ paddingLeft: `${10 + depth * 14}px` }}
            className={`group flex items-center justify-between gap-1 pr-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
              active
                ? 'bg-[#1A73E8]/12 dark:bg-[#8AB4F8]/15 text-[#1A73E8] dark:text-[#8AB4F8] font-medium'
                : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60'
            }`}
            onClick={() => setSelectedFolder(folder.id)}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Folder className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />
              <span className="truncate">{folder.title}</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[10px] font-mono text-zinc-400">{count}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveBookmark(folder.id);
                  if (selectedFolder === folder.id) setSelectedFolder('all');
                }}
                title="Delete folder"
                className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-zinc-400 hover:text-rose-500 transition-opacity"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
          {renderFolderTree(folder.id, depth + 1)}
        </div>
      );
    });
  };

  return (
    <div className="min-h-full bg-zinc-50 dark:bg-[#0E1116] text-zinc-900 dark:text-zinc-100 flex flex-col">
      {/* Chrome-style Bookmarks Manager Header */}
      <header className="sticky top-0 z-10 bg-white dark:bg-[#141820] border-b border-zinc-200 dark:border-zinc-800 px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 flex items-center justify-center">
            <Star className="w-4 h-4 text-[#1A73E8] dark:text-[#8AB4F8] fill-current" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-zinc-900 dark:text-zinc-50 leading-tight">
              Bookmarks Manager
            </h1>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {bookmarks.filter((b) => !b.isFolder).length} bookmarks · {folders.length} folders
            </p>
          </div>
        </div>

        {/* Search */}
        <div className="flex-1 max-w-md min-w-[200px] relative">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search bookmarks..."
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-full border border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-[#0E1116] text-zinc-900 dark:text-zinc-100 outline-none focus:border-[#1A73E8] dark:focus:border-[#8AB4F8]"
          />
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setAddingBookmark((v) => !v);
              setAddingFolder(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#161A22] hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Bookmark</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAddingFolder((v) => !v);
              setAddingBookmark(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#161A22] hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>New Folder</span>
          </button>
          <button
            type="button"
            onClick={() => onImportFromChrome(true, true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-[#1A73E8] hover:bg-[#1557B0] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:hover:bg-[#AECBFA] transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Import from Chrome</span>
          </button>
        </div>
      </header>

      {importStatus && (
        <div className="px-6 py-2 bg-emerald-500/10 border-b border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-300">
          {importStatus}
        </div>
      )}

      {/* Main Split Layout: Folder Sidebar + Bookmark List */}
      <div className="flex-1 flex min-h-0 max-w-6xl w-full mx-auto px-6 py-6 gap-6">
        {/* Left Folder Tree */}
        <aside className="w-60 shrink-0 space-y-1">
          <button
            type="button"
            onClick={() => setSelectedFolder('all')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors ${
              selectedFolder === 'all'
                ? 'bg-[#1A73E8]/12 dark:bg-[#8AB4F8]/15 text-[#1A73E8] dark:text-[#8AB4F8] font-medium'
                : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60'
            }`}
          >
            <span>All Bookmarks</span>
            <span className="text-[10px] font-mono text-zinc-400">
              {bookmarks.filter((b) => !b.isFolder).length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedFolder('root')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors ${
              selectedFolder === 'root'
                ? 'bg-[#1A73E8]/12 dark:bg-[#8AB4F8]/15 text-[#1A73E8] dark:text-[#8AB4F8] font-medium'
                : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60'
            }`}
          >
            <span>Bookmarks Bar (Root)</span>
            <span className="text-[10px] font-mono text-zinc-400">
              {bookmarks.filter((b) => !b.isFolder && !b.folderId).length}
            </span>
          </button>

          <div className="pt-2 mt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-0.5">
            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Folders
            </div>
            {renderFolderTree(undefined, 0)}
          </div>
        </aside>

        {/* Right Content Area */}
        <div className="flex-1 min-w-0 space-y-4">
          {addingBookmark && (
            <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141820] flex flex-wrap items-end gap-3">
              <div className="flex-1 min-w-[160px]">
                <label className="block text-[11px] text-zinc-500 mb-1">Title</label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Page title..."
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#0E1116] outline-none"
                />
              </div>
              <div className="flex-1 min-w-[200px]">
                <label className="block text-[11px] text-zinc-500 mb-1">URL</label>
                <input
                  type="text"
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#0E1116] outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!newUrl.trim()) return;
                  const targetFolder =
                    selectedFolder !== 'all' && selectedFolder !== 'root' ? selectedFolder : undefined;
                  onAddBookmark(newTitle.trim() || newUrl.trim(), newUrl.trim(), targetFolder);
                  setNewTitle('');
                  setNewUrl('https://');
                  setAddingBookmark(false);
                }}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#1A73E8] text-white dark:bg-[#8AB4F8] dark:text-zinc-950"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setAddingBookmark(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {addingFolder && (
            <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141820] flex items-center gap-3">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newFolderName.trim()) {
                    const parent =
                      selectedFolder !== 'all' && selectedFolder !== 'root' ? selectedFolder : undefined;
                    onCreateFolder(newFolderName.trim(), parent);
                    setNewFolderName('');
                    setAddingFolder(false);
                  }
                }}
                placeholder="New folder name..."
                autoFocus
                className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#0E1116] outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newFolderName.trim()) return;
                  const parent =
                    selectedFolder !== 'all' && selectedFolder !== 'root' ? selectedFolder : undefined;
                  onCreateFolder(newFolderName.trim(), parent);
                  setNewFolderName('');
                  setAddingFolder(false);
                }}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#1A73E8] text-white dark:bg-[#8AB4F8] dark:text-zinc-950"
              >
                Create Folder
              </button>
              <button
                type="button"
                onClick={() => setAddingFolder(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Subfolders in current view */}
          {childSubfolders.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {childSubfolders.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSelectedFolder(sub.id)}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141820] hover:border-[#1A73E8] dark:hover:border-[#8AB4F8] transition-colors text-left"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Folder className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                    <span className="text-xs font-medium truncate">{sub.title}</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                </button>
              ))}
            </div>
          )}

          {/* Bookmark Rows */}
          {visibleItems.length === 0 ? (
            <div className="p-10 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141820] text-center text-sm text-zinc-500 dark:text-zinc-400">
              No bookmarks in this view.
            </div>
          ) : (
            <div className="bg-white dark:bg-[#141820] border border-zinc-200 dark:border-zinc-800 rounded-xl divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
              {displayedItems.map((bm) => (
                <div
                  key={bm.id}
                  className="group flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors first:rounded-t-xl last:rounded-b-xl"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <FaviconIcon kind={bm.faviconKind} url={bm.url} className="w-4 h-4 shrink-0" />
                    <div className="min-w-0 flex-1">
                      {editingId === bm.id ? (
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onBlur={() => {
                            if (editTitle.trim()) onUpdateBookmark(bm.id, { title: editTitle.trim() });
                            setEditingId(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              if (editTitle.trim()) onUpdateBookmark(bm.id, { title: editTitle.trim() });
                              setEditingId(null);
                            }
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          autoFocus
                          className="w-full px-2 py-0.5 text-xs rounded border border-[#1A73E8] bg-white dark:bg-[#0E1116] outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigate(bm.url)}
                          className="text-left block w-full"
                        >
                          <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate hover:underline">
                            {bm.title}
                          </div>
                          <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                            {bm.url}
                          </div>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {movingId === bm.id ? (
                      <select
                        value={bm.folderId ?? ''}
                        autoFocus
                        onBlur={() => setMovingId(null)}
                        onChange={(e) => {
                          onUpdateBookmark(bm.id, { folderId: e.target.value || undefined });
                          setMovingId(null);
                        }}
                        title="Move to folder"
                        className="px-2 py-1 text-[11px] rounded-md border border-[#1A73E8] bg-zinc-50 dark:bg-[#0E1116] text-zinc-700 dark:text-zinc-200 outline-none max-w-[160px]"
                      >
                        <option value="">Bookmarks Bar</option>
                        {folders.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.title}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setMovingId(bm.id)}
                        title="Move to folder"
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded-md border border-zinc-200 dark:border-zinc-700/80 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 max-w-[140px]"
                      >
                        <Folder className="w-3 h-3 text-amber-500 shrink-0" />
                        <span className="truncate">
                          {bm.folderId ? (folderMap.get(bm.folderId)?.title ?? 'Folder') : 'Bar'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(bm.id);
                        setEditTitle(bm.title);
                      }}
                      title="Rename bookmark"
                      className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavigate(bm.url)}
                      title="Open URL"
                      className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onRemoveBookmark(bm.id)}
                      title="Delete bookmark"
                      className="p-1.5 rounded-md text-zinc-400 hover:text-rose-500 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {visibleItems.length > visibleLimit && (
                <div className="p-3 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((n) => n + 100)}
                    className="px-4 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    Show 100 more ({visibleItems.length - visibleLimit} remaining)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
