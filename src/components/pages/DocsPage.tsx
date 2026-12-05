import { useState } from 'react';
import { Check, Copy, Search } from 'lucide-react';
import { DOC_MODULES } from '../../data/browserSeed';
import { BrowserSettings } from '../../types/browser';

interface DocsPageProps {
  url: string;
  readerMode: boolean;
  settings: BrowserSettings;
}

export function DocsPage({ url, readerMode, settings }: DocsPageProps) {
  const initialModule = url.includes('volt-layout') ? 'volt-arena' : 'tokio-runtime';
  const [selectedId, setSelectedId] = useState(initialModule);
  const [searchTerm, setSearchTerm] = useState('');
  const [copied, setCopied] = useState(false);

  const visibleModules = DOC_MODULES.filter(
    (m) =>
      m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.description.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const activeDoc = DOC_MODULES.find((m) => m.id === selectedId) || DOC_MODULES[0];

  const handleCopy = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="min-h-full bg-white dark:bg-[#0E1116] text-zinc-900 dark:text-zinc-100 flex">
      {/* Module Tree Sidebar (hidden in Reader Mode for distraction-free focus) */}
      {!readerMode && (
        <aside className="hidden md:flex flex-col w-64 shrink-0 border-r border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#12151C] p-4">
          <div className="mb-4">
            <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-2">
              Crate Modules
            </div>
            <div className="flex items-center gap-2 px-2.5 py-1.5 bg-white dark:bg-[#181C25] border border-zinc-200 dark:border-zinc-800 rounded-lg">
              <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter symbols..."
                className="w-full bg-transparent text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
              />
            </div>
          </div>

          <nav className="space-y-1">
            {visibleModules.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => setSelectedId(mod.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-mono transition-colors truncate ${
                  activeDoc.id === mod.id
                    ? 'bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/15 text-[#1A73E8] dark:text-[#8AB4F8] font-medium'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                {mod.name}
              </button>
            ))}
          </nav>
        </aside>
      )}

      {/* Main Documentation Content */}
      <div
        className={`flex-1 px-6 sm:px-10 py-8 mx-auto ${
          readerMode
            ? settings.readerWidth === 'narrow'
              ? 'max-w-xl'
              : settings.readerWidth === 'wide'
                ? 'max-w-4xl'
                : 'max-w-2xl'
            : 'max-w-4xl'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-2">
          <span>docs.rs</span>
          <span aria-hidden="true">/</span>
          <span className="font-mono">{activeDoc.crateName}</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight font-mono text-zinc-900 dark:text-zinc-50 mb-4">
          {activeDoc.name}
        </h1>

        <div className="px-4 py-3 mb-6 rounded-lg bg-zinc-100 dark:bg-[#151922] border border-zinc-200 dark:border-zinc-800 font-mono text-xs sm:text-sm text-zinc-800 dark:text-zinc-200">
          {activeDoc.signature}
        </div>

        <p
          className={`text-zinc-700 dark:text-zinc-300 mb-8 leading-relaxed ${
            readerMode ? 'font-serif text-[17px]' : 'text-[15px]'
          }`}
        >
          {activeDoc.description}
        </p>

        <section className="mb-8">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 mb-4 pb-2 border-b border-zinc-200 dark:border-zinc-800">
            Implementations
          </h2>
          <div className="space-y-4">
            {activeDoc.methods.map((method) => (
              <div
                key={method.name}
                className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-[#13171F]"
              >
                <div className="font-mono text-xs sm:text-sm font-medium text-[#1A73E8] dark:text-[#8AB4F8] mb-1.5 overflow-x-auto">
                  {method.sig}
                </div>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {method.doc}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Example Usage
            </h2>
            <button
              type="button"
              onClick={() => handleCopy(activeDoc.example)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Example</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#141820] font-mono text-xs sm:text-[13px] leading-relaxed text-zinc-800 dark:text-zinc-200 overflow-x-auto">
            <code>{activeDoc.example}</code>
          </pre>
        </section>
      </div>
    </div>
  );
}
