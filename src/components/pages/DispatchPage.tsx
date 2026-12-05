import { useState } from 'react';
import { ArrowLeft, BookOpen, Check, Copy } from 'lucide-react';
import { DISPATCH_ARTICLES } from '../../data/browserSeed';
import { BrowserSettings, DispatchArticle } from '../../types/browser';

interface DispatchPageProps {
  url: string;
  readerMode: boolean;
  settings: BrowserSettings;
  onNavigate: (url: string) => void;
  onToggleReaderMode: () => void;
}

export function DispatchPage({
  url,
  readerMode,
  settings,
  onNavigate,
  onToggleReaderMode,
}: DispatchPageProps) {
  const [topicFilter, setTopicFilter] = useState<'All' | DispatchArticle['topic']>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const slugMatch = url.replace('volt://dispatch', '').replace(/^\//, '');
  const activeArticle = slugMatch
    ? DISPATCH_ARTICLES.find((a) => a.id === slugMatch) || DISPATCH_ARTICLES[0]
    : null;

  const filteredArticles =
    topicFilter === 'All'
      ? DISPATCH_ARTICLES
      : DISPATCH_ARTICLES.filter((a) => a.topic === topicFilter);

  const handleCopy = (id: string, code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const readerWidthClass =
    settings.readerWidth === 'narrow'
      ? 'max-w-xl'
      : settings.readerWidth === 'wide'
        ? 'max-w-3xl'
        : 'max-w-2xl';

  const readerTextClass =
    settings.readerFontSize === 'sm'
      ? 'text-[15px] leading-relaxed'
      : settings.readerFontSize === 'lg'
        ? 'text-[19px] leading-[1.8]'
        : 'text-[17px] leading-[1.75]';

  // Article View (or Reader Mode)
  const displayArticle = activeArticle || (readerMode ? DISPATCH_ARTICLES[0] : null);

  if (displayArticle) {
    return (
      <div className="min-h-full bg-white dark:bg-[#0F1217] text-zinc-900 dark:text-zinc-100">
        <div className={`${readerMode ? readerWidthClass : 'max-w-3xl'} mx-auto px-6 py-10`}>
          <div className="flex items-center justify-between gap-4 mb-8 pb-4 border-b border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => onNavigate('volt://dispatch')}
              className="inline-flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Dispatches</span>
            </button>

            <button
              type="button"
              onClick={onToggleReaderMode}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                readerMode
                  ? 'bg-[#1A73E8] text-white border-[#1A73E8] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:border-[#8AB4F8]'
                  : 'bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{readerMode ? 'Exit Reader View' : 'Reader View'}</span>
            </button>
          </div>

          <header className="mb-8">
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-3">
              <span>{displayArticle.topic}</span>
              <span aria-hidden="true">·</span>
              <span>{displayArticle.author}</span>
              <span aria-hidden="true">·</span>
              <span>{displayArticle.date}</span>
              <span aria-hidden="true">·</span>
              <span>{displayArticle.readTime}</span>
            </div>

            <h1
              className={`text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance mb-4 ${
                readerMode ? 'font-serif' : 'font-sans'
              }`}
            >
              {displayArticle.title}
            </h1>

            <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-300 leading-relaxed">
              {displayArticle.subtitle}
            </p>
          </header>

          {!readerMode && displayArticle.image && !brokenImages[displayArticle.id] && (
            <figure className="mb-8 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900">
              <img
                src={displayArticle.image}
                alt={displayArticle.imageAlt || displayArticle.title}
                referrerPolicy="no-referrer"
                onError={() => setBrokenImages((prev) => ({ ...prev, [displayArticle.id]: true }))}
                className="w-full aspect-video object-cover"
              />
            </figure>
          )}

          <article className={`space-y-6 ${readerMode ? `font-serif ${readerTextClass}` : 'text-[15px] leading-[1.7]'}`}>
            {displayArticle.paragraphs.map((para, idx) => (
              <p key={idx} className="text-zinc-700 dark:text-zinc-300">
                {para}
              </p>
            ))}

            {displayArticle.codeSnippet && (
              <div className="my-8 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#141820] overflow-hidden font-sans">
                <div className="flex items-center justify-between gap-4 px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800">
                  <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    {displayArticle.codeSnippet.caption}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(displayArticle.id, displayArticle.codeSnippet!.code)}
                    className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0"
                  >
                    {copiedId === displayArticle.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Rust</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-4 text-xs sm:text-[13px] font-mono leading-relaxed text-zinc-800 dark:text-zinc-200 overflow-x-auto">
                  <code>{displayArticle.codeSnippet.code}</code>
                </pre>
              </div>
            )}
          </article>
        </div>
      </div>
    );
  }

  // Index View
  return (
    <div className="min-h-full bg-zinc-50 dark:bg-[#0E1116] text-zinc-900 dark:text-zinc-100">
      <div className="max-w-5xl mx-auto px-6 py-10">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-zinc-200 dark:border-zinc-800 mb-8">
          <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">
              Volt Engineering Dispatch
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance">
              Systems architecture, parallel layout, and safe web runtimes.
            </h1>
          </div>

          <div className="flex items-center gap-1 p-1 bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg self-start shrink-0">
            {(['All', 'Systems', 'Graphics', 'Security', 'Web Standards'] as const).map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => setTopicFilter(topic)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  topicFilter === topic
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {topic}
              </button>
            ))}
          </div>
        </header>

        {/* Featured + Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredArticles.map((article) => (
            <button
              key={article.id}
              type="button"
              onClick={() => onNavigate(`volt://dispatch/${article.id}`)}
              className="group flex flex-col text-left bg-white dark:bg-[#141820] border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 rounded-xl overflow-hidden transition-colors"
            >
              {article.image && !brokenImages[article.id] ? (
                <div className="aspect-video w-full overflow-hidden bg-zinc-100 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
                  <img
                    src={article.image}
                    alt={article.imageAlt || article.title}
                    referrerPolicy="no-referrer"
                    onError={() => setBrokenImages((prev) => ({ ...prev, [article.id]: true }))}
                    className="w-full h-full object-cover group-hover:scale-[1.015] transition-transform duration-200"
                  />
                </div>
              ) : null}

              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-2">
                    <span>{article.topic}</span>
                    <span aria-hidden="true">·</span>
                    <span>{article.date}</span>
                    <span aria-hidden="true">·</span>
                    <span>{article.readTime}</span>
                  </div>
                  <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 group-hover:text-[#1A73E8] dark:group-hover:text-[#8AB4F8] transition-colors mb-2 text-balance">
                    {article.title}
                  </h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-3">
                    {article.summary}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                  <span>By {article.author}</span>
                  <span className="font-medium text-zinc-700 dark:text-zinc-300 group-hover:text-[#1A73E8] dark:group-hover:text-[#8AB4F8]">
                    Read article
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
