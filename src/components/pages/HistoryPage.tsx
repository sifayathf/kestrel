import { ArrowUpRight, Bookmark, Clock, Download, Trash2 } from 'lucide-react';
import { BookmarkItem, HistoryEntry } from '../../types/browser';
import { FaviconIcon } from '../FaviconIcon';

interface LibraryPageProps {
  mode: 'history' | 'bookmarks';
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  onNavigate: (url: string) => void;
  onClearHistory: () => void;
  onRemoveBookmark: (id: string) => void;
  onImportFromChrome?: (importBookmarks: boolean, importHistory: boolean) => void;
  importStatus?: string | null;
}

export function LibraryPage({
  mode,
  bookmarks,
  history,
  onNavigate,
  onClearHistory,
  onRemoveBookmark,
  onImportFromChrome,
  importStatus,
}: LibraryPageProps) {
  const isHistory = mode === 'history';

  return (
    <div className="min-h-full bg-zinc-50 dark:bg-[#0E1116] text-zinc-900 dark:text-zinc-100">
      <div className="max-w-3xl mx-auto px-6 py-10">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800 mb-6">
          <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
              {isHistory ? 'volt://history' : 'volt://bookmarks'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {isHistory ? 'Browsing History' : 'Saved Bookmarks'}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate(isHistory ? 'volt://bookmarks' : 'volt://history')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141820] text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
            >
              {isHistory ? <Bookmark className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
              <span>{isHistory ? 'View Bookmarks' : 'View History'}</span>
            </button>

            {onImportFromChrome && (
              <button
                type="button"
                onClick={() => onImportFromChrome(true, true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-[#1A73E8] hover:bg-[#1557B0] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:hover:bg-[#AECBFA] transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Import from Chrome</span>
              </button>
            )}

            {isHistory && history.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141820] text-zinc-600 dark:text-zinc-300 hover:text-red-500 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear History</span>
              </button>
            )}
          </div>
        </header>

        {importStatus && (
          <div className="mb-4 px-4 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-300">
            {importStatus}
          </div>
        )}

        {isHistory ? (
          history.length === 0 ? (
            <div className="p-8 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141820] text-center text-sm text-zinc-500 dark:text-zinc-400">
              No browsing history recorded in this session yet.
            </div>
          ) : (
            <div className="bg-white dark:bg-[#141820] border border-zinc-200 dark:border-zinc-800 rounded-xl divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
              {history.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onNavigate(entry.url)}
                  className="w-full flex items-center justify-between gap-4 px-4 py-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors first:rounded-t-xl last:rounded-b-xl"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FaviconIcon kind={entry.faviconKind} url={entry.url} className="w-4 h-4 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {entry.title}
                      </div>
                      <div className="text-xs font-mono text-zinc-500 dark:text-zinc-400 truncate">
                        {entry.url}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 text-xs text-zinc-500 dark:text-zinc-400">
                    <span>{entry.visitedAt}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              ))}
            </div>
          )
        ) : (
          <div className="bg-white dark:bg-[#141820] border border-zinc-200 dark:border-zinc-800 rounded-xl divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
            {bookmarks.map((bm) => (
              <div
                key={bm.id}
                className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors first:rounded-t-xl last:rounded-b-xl"
              >
                <button
                  type="button"
                  onClick={() => onNavigate(bm.url)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-left"
                >
                  <FaviconIcon kind={bm.faviconKind} url={bm.url} className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {bm.title}
                    </div>
                    <div className="text-xs font-mono text-zinc-500 dark:text-zinc-400 truncate">
                      {bm.url} · {bm.category}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveBookmark(bm.id)}
                  title="Remove bookmark"
                  aria-label={`Remove ${bm.title}`}
                  className="p-1.5 rounded-md text-zinc-400 hover:text-red-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
