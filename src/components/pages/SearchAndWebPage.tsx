import { ArrowUpRight, Calculator, Globe } from 'lucide-react';
import { BOOKMARKS, DISPATCH_ARTICLES, DOC_MODULES } from '../../data/browserSeed';
import { FaviconIcon } from '../FaviconIcon';

interface SearchAndWebPageProps {
  url: string;
  readerMode: boolean;
  onNavigate: (url: string) => void;
}

function tryEvaluateMath(expr: string): string | null {
  const cleaned = expr.trim();
  if (!/^[0-9+\-*/().\s]+$/.test(cleaned) || !/[+\-*/]/.test(cleaned)) {
    return null;
  }
  try {
    const fn = new Function(`"use strict"; return (${cleaned});`);
    const result = fn();
    if (typeof result === 'number' && Number.isFinite(result)) {
      return Number.isInteger(result) ? String(result) : result.toFixed(4).replace(/\.?0+$/, '');
    }
    return null;
  } catch {
    return null;
  }
}

export function SearchAndWebPage({ url, readerMode, onNavigate }: SearchAndWebPageProps) {
  const isSearch = url.startsWith('volt://search');

  if (isSearch) {
    const qParam = url.split('q=')[1] || '';
    const query = decodeURIComponent(qParam).trim();
    const qLower = query.toLowerCase();
    const mathAnswer = tryEvaluateMath(query);

    const matchingBookmarks = BOOKMARKS.filter(
      (b) =>
        b.title.toLowerCase().includes(qLower) ||
        b.domain.toLowerCase().includes(qLower) ||
        b.category.toLowerCase().includes(qLower),
    );

    const matchingArticles = DISPATCH_ARTICLES.filter(
      (a) =>
        a.title.toLowerCase().includes(qLower) ||
        a.summary.toLowerCase().includes(qLower) ||
        a.topic.toLowerCase().includes(qLower),
    );

    const matchingDocs = DOC_MODULES.filter(
      (d) =>
        d.name.toLowerCase().includes(qLower) ||
        d.description.toLowerCase().includes(qLower),
    );

    return (
      <div className="min-h-full bg-zinc-50 dark:bg-[#0E1116] text-zinc-900 dark:text-zinc-100">
        <div className="max-w-3xl mx-auto px-6 py-10">
          <div className="mb-8 pb-4 border-b border-zinc-200 dark:border-zinc-800">
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">
              Volt Local &amp; Web Index
            </p>
            <h1 className="text-xl font-semibold text-zinc-900 dark:text-zinc-50">
              Results for &ldquo;{query || 'Everything'}&rdquo;
            </h1>
          </div>

          {mathAnswer !== null && (
            <div className="mb-6 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141820] flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Calculator className="w-4 h-4 text-[#1A73E8] dark:text-[#8AB4F8]" />
                <span className="text-sm font-mono text-zinc-600 dark:text-zinc-400">{query} =</span>
              </div>
              <span className="text-xl font-semibold font-mono tabular-nums text-zinc-900 dark:text-zinc-50">
                {mathAnswer}
              </span>
            </div>
          )}

          <div className="space-y-6">
            {matchingArticles.map((article) => (
              <button
                key={article.id}
                type="button"
                onClick={() => onNavigate(`volt://dispatch/${article.id}`)}
                className="w-full text-left block group"
              >
                <div className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                  volt://dispatch/{article.id} · {article.topic}
                </div>
                <div className="text-base font-semibold text-zinc-900 dark:text-zinc-100 group-hover:text-[#1A73E8] dark:group-hover:text-[#8AB4F8] transition-colors mb-1">
                  {article.title}
                </div>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {article.summary}
                </p>
              </button>
            ))}

            {matchingDocs.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => onNavigate(`https://docs.rs/${doc.crateName.split(' ')[0]}/latest`)}
                className="w-full text-left block group"
              >
                <div className="text-xs font-mono text-zinc-500 dark:text-zinc-400 mb-1">
                  docs.rs · {doc.crateName}
                </div>
                <div className="text-base font-semibold font-mono text-zinc-900 dark:text-zinc-100 group-hover:text-[#1A73E8] dark:group-hover:text-[#8AB4F8] transition-colors mb-1">
                  {doc.name}
                </div>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {doc.description}
                </p>
              </button>
            ))}

            {matchingBookmarks.map((bm) => (
              <button
                key={bm.id}
                type="button"
                onClick={() => onNavigate(bm.url)}
                className="w-full text-left flex items-center justify-between gap-4 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141820] hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FaviconIcon kind={bm.faviconKind} className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {bm.title}
                    </div>
                    <div className="text-xs font-mono text-zinc-500 dark:text-zinc-400 truncate">
                      {bm.url}
                    </div>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-zinc-400 shrink-0" />
              </button>
            ))}

            {matchingArticles.length === 0 &&
              matchingDocs.length === 0 &&
              matchingBookmarks.length === 0 &&
              mathAnswer === null && (
                <div className="p-6 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#141820]">
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 mb-4">
                    No local bookmarks or crate indices matched &ldquo;{query}&rdquo;. Try opening a direct URL or browsing Volt Dispatch.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('volt://dispatch')}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#1A73E8] hover:bg-[#1557B0] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:hover:bg-[#AECBFA] rounded-lg transition-colors"
                  >
                    Open Volt Dispatch
                  </button>
                </div>
              )}
          </div>
        </div>
      </div>
    );
  }

  // Generic Custom URL Preview inside sandbox
  let hostname = url;
  try {
    hostname = new URL(url).hostname;
  } catch {
    hostname = url;
  }

  return (
    <div className="min-h-full bg-white dark:bg-[#0E1116] text-zinc-900 dark:text-zinc-100">
      <div className={`${readerMode ? 'max-w-2xl font-serif' : 'max-w-3xl'} mx-auto px-6 py-12`}>
        <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-3 font-sans">
          <Globe className="w-3.5 h-3.5" />
          <span className="font-mono">{hostname}</span>
          <span aria-hidden="true">·</span>
          <span>Isolated Content Sandbox</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 mb-4">
          {hostname}
        </h1>

        <p className="text-base text-zinc-600 dark:text-zinc-300 leading-relaxed mb-8">
          Loaded inside a dedicated Rust content process with zero shared heap state. Third-party telemetry beacons and fingerprinting scripts are blocked prior to socket allocation.
        </p>

        <div className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#141820] font-sans">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-2">
            Explore Built-In Interactive Destinations
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
            Try Volt&rsquo;s built-in interactive web pages to inspect parallel layout, documentation, source code, and memory hibernation.
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'Volt Dispatch', target: 'volt://dispatch' },
              { label: 'Tokio Rust Docs', target: 'https://docs.rs/tokio/latest/tokio' },
              { label: 'GitHub Repository', target: 'https://github.com/volt-browser/volt' },
              { label: 'Process Inspector', target: 'volt://processes' },
            ].map((item) => (
              <button
                key={item.target}
                type="button"
                onClick={() => onNavigate(item.target)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:border-[#1A73E8] dark:hover:border-[#8AB4F8] transition-colors whitespace-nowrap shrink-0"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
