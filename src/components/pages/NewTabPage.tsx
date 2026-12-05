import { useState, FormEvent } from 'react';
import { ArrowRight, Command, Search, Shield } from 'lucide-react';
import { BookmarkItem, BrowserTab } from '../../types/browser';
import { FaviconIcon } from '../FaviconIcon';

interface NewTabPageProps {
  bookmarks: BookmarkItem[];
  recentTabs: BrowserTab[];
  incognito?: boolean;
  onNavigate: (url: string) => void;
  onOpenCommandPalette: () => void;
  onSelectTab: (tabId: string) => void;
}

export function NewTabPage({
  bookmarks,
  recentTabs,
  incognito,
  onNavigate,
  onOpenCommandPalette,
  onSelectTab,
}: NewTabPageProps) {
  const [query, setQuery] = useState('');
  const [backdropError, setBackdropError] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    if (trimmed.includes('.') && !trimmed.includes(' ')) {
      const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      onNavigate(normalized);
    } else if (trimmed.startsWith('volt://')) {
      onNavigate(trimmed);
    } else {
      onNavigate(`volt://search?q=${encodeURIComponent(trimmed)}`);
    }
  };

  return (
    <div className="relative min-h-full flex flex-col justify-between bg-zinc-50 dark:bg-[#0E1116] text-zinc-900 dark:text-zinc-100 overflow-hidden">
      {/* Subtle architectural matte backdrop */}
      {!backdropError && (
        <div className="pointer-events-none absolute inset-0 opacity-[0.06] dark:opacity-[0.14]">
          <img
            src="/src/assets/images/kestrel_start_backdrop_1796379285449.jpg"
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBackdropError(true)}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      <div className="relative z-10 max-w-3xl w-full mx-auto px-6 pt-16 pb-12">
        <div className="mb-10">
          {incognito ? (
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-600/15 text-violet-600 dark:bg-violet-400/15 dark:text-violet-300 text-xs font-medium mb-3">
              <Shield className="w-3.5 h-3.5" />
              <span>Incognito Mode · History, cookies &amp; site data are not saved</span>
            </div>
          ) : (
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">
              Kestrel Start Page · Parallel Rust Engine
            </p>
          )}
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance">
            {incognito ? 'Private browsing, isolated in memory.' : 'Zero-latency browsing, isolated by design.'}
          </h1>
        </div>

        {/* Instant Search & Address Form */}
        <form onSubmit={handleSubmit} className="mb-10">
          <div className="flex items-center gap-3 px-4 py-3 bg-white dark:bg-[#151921] border border-zinc-200 dark:border-zinc-800 rounded-xl focus-within:border-[#1A73E8] dark:focus-within:border-[#8AB4F8] transition-colors">
            <Search className="w-4 h-4 text-zinc-400 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search index, enter URL, or run quick math (e.g. 2048 * 4)..."
              aria-label="Search or enter address"
              className="flex-1 bg-transparent text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 border border-zinc-200 dark:border-zinc-700 rounded-md transition-colors whitespace-nowrap shrink-0"
              title="Open Command Palette"
            >
              <Command className="w-3 h-3" />
              <span>K</span>
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#1A73E8] hover:bg-[#1557B0] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:hover:bg-[#AECBFA] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>Go</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>

        {/* Pinned Speed Dial Bookmarks */}
        <section className="mb-10">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold tracking-tight text-zinc-500 dark:text-zinc-400">
              Pinned Destinations
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('volt://settings')}
              className="text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              Preferences
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {bookmarks.slice(0, 6).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.url)}
                className="group flex items-start gap-3 p-3.5 text-left bg-white/90 dark:bg-[#151921]/90 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 rounded-xl transition-colors"
              >
                <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800/80 flex items-center justify-center shrink-0">
                  <FaviconIcon kind={item.faviconKind} className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate group-hover:text-[#1A73E8] dark:group-hover:text-[#8AB4F8] transition-colors">
                    {item.title}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                    {item.domain} · {item.category}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Open Workspace Tabs Quick Jump */}
        <section>
          <h2 className="text-xs font-semibold tracking-tight text-zinc-500 dark:text-zinc-400 mb-3">
            Active & Suspended Processes
          </h2>
          <div className="bg-white/90 dark:bg-[#151921]/90 border border-zinc-200 dark:border-zinc-800 rounded-xl divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
            {recentTabs.slice(0, 4).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTab(t.id)}
                className="w-full flex items-center justify-between gap-4 px-4 py-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors first:rounded-t-xl last:rounded-b-xl"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FaviconIcon kind={t.faviconKind} className="w-4 h-4 shrink-0" />
                  <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200 truncate">
                    {t.title}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0">
                  <span>{t.suspended ? 'Suspended' : 'Active'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{t.memoryMb.toFixed(1)} MB</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Quiet Shortcut Footer */}
      <footer className="relative z-10 max-w-3xl w-full mx-auto px-6 py-5 border-t border-zinc-200/70 dark:border-zinc-800/70 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
        <div className="flex items-center gap-4">
          <span>
            <kbd className="font-mono text-zinc-700 dark:text-zinc-300">⌘K</kbd> Command Bar
          </span>
          <span>
            <kbd className="font-mono text-zinc-700 dark:text-zinc-300">⌘\</kbd> Split View
          </span>
          <span>
            <kbd className="font-mono text-zinc-700 dark:text-zinc-300">Alt+T</kbd> New Tab
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('volt://processes')}
          className="hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors whitespace-nowrap shrink-0"
        >
          Inspect Process Architecture
        </button>
      </footer>
    </div>
  );
}
