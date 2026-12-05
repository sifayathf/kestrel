import { Moon, Play } from 'lucide-react';
import { isNativeHost, SystemMemorySnapshot } from '../../lib/kestrelBridge';
import { BookmarkItem, BrowserSettings, BrowserTab, HistoryEntry } from '../../types/browser';
import { BookmarksPage } from './BookmarksPage';
import { DispatchPage } from './DispatchPage';
import { DocsPage } from './DocsPage';
import { LibraryPage } from './HistoryPage';
import { NewTabPage } from './NewTabPage';
import { ProcessesPage } from './ProcessesPage';
import { RepoPage } from './RepoPage';
import { SearchAndWebPage } from './SearchAndWebPage';
import { SettingsPage } from './SettingsPage';

interface PageRendererProps {
  tab: BrowserTab;
  allTabs: BrowserTab[];
  activeTabId: string;
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  settings: BrowserSettings;
  systemMemory?: SystemMemorySnapshot | null;
  incognito?: boolean;
  onNavigate: (tabId: string, url: string) => void;
  onSelectTab: (tabId: string) => void;
  onToggleSuspend: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onSuspendBackground: () => void;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onToggleReaderMode: (tabId: string) => void;
  onOpenCommandPalette: () => void;
  onDownloadSnapshot: (filename: string, sizeMb: number) => void;
  onClearHistory: () => void;
  onAddBookmark: (title: string, url: string, folderId?: string) => void;
  onUpdateBookmark: (id: string, patch: Partial<Pick<BookmarkItem, 'title' | 'folderId'>>) => void;
  onRemoveBookmark: (id: string) => void;
  onCreateBookmarkFolder: (name: string, parentFolderId?: string) => string;
  onImportFromChrome: (importBookmarks: boolean, importHistory: boolean) => void;
  importStatus?: string | null;
}

export function PageRenderer({
  tab,
  allTabs,
  activeTabId,
  bookmarks,
  history,
  settings,
  systemMemory,
  incognito,
  onNavigate,
  onSelectTab,
  onToggleSuspend,
  onCloseTab,
  onSuspendBackground,
  onUpdateSettings,
  onToggleReaderMode,
  onOpenCommandPalette,
  onDownloadSnapshot,
  onClearHistory,
  onAddBookmark,
  onUpdateBookmark,
  onRemoveBookmark,
  onCreateBookmarkFolder,
  onImportFromChrome,
  importStatus,
}: PageRendererProps) {
  if (tab.suspended) {
    return (
      <div className="h-full flex items-center justify-center bg-zinc-50 dark:bg-[#0E1116] p-8">
        <div className="max-w-md w-full text-center p-8 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141820]">
          <div className="w-11 h-11 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 flex items-center justify-center mx-auto mb-4">
            <Moon className="w-5 h-5 text-zinc-500 dark:text-zinc-400" />
          </div>
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 mb-2">
            Tab Hibernated
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-6 leading-relaxed">
            This Rust content sandbox was serialized to save memory ({tab.memoryMb.toFixed(1)} MB resident). Wake it to restore scroll and DOM state immediately.
          </p>
          <button
            type="button"
            onClick={() => onToggleSuspend(tab.id)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1A73E8] hover:bg-[#1557B0] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:hover:bg-[#AECBFA] rounded-lg transition-colors"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Wake Tab</span>
          </button>
        </div>
      </div>
    );
  }

  const navigateThisTab = (url: string) => onNavigate(tab.id, url);

  return (
    <div className="h-full flex flex-col">
      {tab.readerMode && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-5 py-2 bg-zinc-100/90 dark:bg-[#13171F] border-b border-zinc-200 dark:border-zinc-800 text-xs">
          <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300 font-medium">
            <span>Reader View</span>
            <span aria-hidden="true" className="text-zinc-400">·</span>
            <span className="text-zinc-500 dark:text-zinc-400">Distraction-free typography</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md p-0.5">
              {(['sm', 'md', 'lg'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onUpdateSettings({ readerFontSize: sz })}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium uppercase transition-colors ${
                    settings.readerFontSize === sz
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>

            <div className="hidden sm:flex items-center gap-1 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-md p-0.5">
              {(['narrow', 'standard', 'wide'] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => onUpdateSettings({ readerWidth: w })}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium capitalize transition-colors ${
                    settings.readerWidth === w
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onToggleReaderMode(tab.id)}
              className="text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 font-medium whitespace-nowrap shrink-0"
            >
              Done
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto">
        {tab.url === 'volt://newtab' || tab.url === 'kestrel://newtab' ? (
          <NewTabPage
            bookmarks={bookmarks}
            recentTabs={allTabs}
            incognito={incognito}
            onNavigate={navigateThisTab}
            onOpenCommandPalette={onOpenCommandPalette}
            onSelectTab={onSelectTab}
          />
        ) : tab.url.startsWith('volt://dispatch') || tab.url.startsWith('kestrel://dispatch') ? (
          <DispatchPage
            url={tab.url.replace('kestrel://', 'volt://')}
            readerMode={tab.readerMode}
            settings={settings}
            onNavigate={navigateThisTab}
            onToggleReaderMode={() => onToggleReaderMode(tab.id)}
          />
        ) : !isNativeHost() && tab.url.startsWith('https://docs.rs') ? (
          <DocsPage url={tab.url} readerMode={tab.readerMode} settings={settings} />
        ) : !isNativeHost() && tab.url.startsWith('https://github.com/volt-browser') ? (
          <RepoPage onDownloadSnapshot={onDownloadSnapshot} />
        ) : tab.url === 'volt://processes' || tab.url === 'kestrel://processes' ? (
          <ProcessesPage
            tabs={allTabs}
            activeTabId={activeTabId}
            systemMemory={systemMemory}
            onToggleSuspend={onToggleSuspend}
            onCloseTab={onCloseTab}
            onSelectTab={onSelectTab}
            onSuspendBackground={onSuspendBackground}
          />
        ) : tab.url === 'volt://settings' || tab.url === 'kestrel://settings' ? (
          <SettingsPage
            settings={settings}
            onUpdateSettings={onUpdateSettings}
            onImportFromChrome={onImportFromChrome}
            importStatus={importStatus}
          />
        ) : tab.url === 'volt://bookmarks' || tab.url === 'kestrel://bookmarks' ? (
          <BookmarksPage
            bookmarks={bookmarks}
            onNavigate={navigateThisTab}
            onAddBookmark={onAddBookmark}
            onUpdateBookmark={onUpdateBookmark}
            onRemoveBookmark={onRemoveBookmark}
            onCreateFolder={onCreateBookmarkFolder}
            onImportFromChrome={onImportFromChrome}
            importStatus={importStatus}
          />
        ) : tab.url === 'volt://history' || tab.url === 'kestrel://history' ? (
          <LibraryPage
            mode="history"
            bookmarks={bookmarks}
            history={history}
            onNavigate={navigateThisTab}
            onClearHistory={onClearHistory}
            onRemoveBookmark={onRemoveBookmark}
            onImportFromChrome={onImportFromChrome}
            importStatus={importStatus}
          />
        ) : isNativeHost() && (tab.url.startsWith('http://') || tab.url.startsWith('https://')) ? (
          <div className="h-full w-full bg-zinc-50 dark:bg-[#0E1116]" />
        ) : (
          <SearchAndWebPage url={tab.url.replace('kestrel://', 'volt://')} readerMode={tab.readerMode} onNavigate={navigateThisTab} />
        )}
      </div>
    </div>
  );
}
