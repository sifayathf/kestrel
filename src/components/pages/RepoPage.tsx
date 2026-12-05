import { useState } from 'react';
import { Check, Copy, FileCode, FolderGit2, GitBranch, Star } from 'lucide-react';
import { REPO_FILES } from '../../data/browserSeed';

interface RepoPageProps {
  onDownloadSnapshot: (filename: string, sizeMb: number) => void;
}

export function RepoPage({ onDownloadSnapshot }: RepoPageProps) {
  const [selectedFileIndex, setSelectedFileIndex] = useState(0);
  const [branch, setBranch] = useState<'main' | 'wgpu-ringbuffer'>('main');
  const [starred, setStarred] = useState(false);
  const [copied, setCopied] = useState(false);

  const activeFile = REPO_FILES[selectedFileIndex] || REPO_FILES[0];
  const starCount = starred ? 18421 : 18420;

  const handleCopy = () => {
    navigator.clipboard?.writeText(activeFile.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="min-h-full bg-zinc-50 dark:bg-[#0E1116] text-zinc-900 dark:text-zinc-100">
      <div className="max-w-5xl mx-auto px-6 py-8">
        {/* Repository Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800 mb-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">
              <FolderGit2 className="w-3.5 h-3.5" />
              <span>Public Repository</span>
              <span aria-hidden="true">·</span>
              <span>MPL-2.0 License</span>
              <span aria-hidden="true">·</span>
              <span>Rust Edition 2024</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              volt-browser / volt
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setStarred((s) => !s)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                starred
                  ? 'bg-[#1A73E8]/10 border-[#1A73E8]/40 text-[#1A73E8] dark:text-[#8AB4F8]'
                  : 'bg-white dark:bg-[#151921] border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${starred ? 'fill-current' : ''}`} />
              <span>{starred ? 'Starred' : 'Star'}</span>
              <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                {starCount.toLocaleString()}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onDownloadSnapshot(`volt-${branch}.tar.gz`, 14.6)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1A73E8] hover:bg-[#1557B0] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:hover:bg-[#AECBFA] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>Download Tarball</span>
            </button>
          </div>
        </div>

        {/* Branch Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-1 p-1 bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg">
            {(['main', 'wgpu-ringbuffer'] as const).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBranch(b)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  branch === b
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                <GitBranch className="w-3 h-3" />
                <span>{b}</span>
              </button>
            ))}
          </div>

          <div className="text-xs text-zinc-500 dark:text-zinc-400">
            4 workspace crates · Zero unsafe blocks in layout & parser
          </div>
        </div>

        {/* File Tree + Code Viewer Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 border border-zinc-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#141820] overflow-hidden">
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-zinc-200 dark:border-zinc-800 divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
            {REPO_FILES.map((file, index) => (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedFileIndex(index)}
                className={`w-full text-left px-4 py-3 transition-colors ${
                  selectedFileIndex === index
                    ? 'bg-[#1A73E8]/8 dark:bg-[#8AB4F8]/10'
                    : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCode
                      className={`w-3.5 h-3.5 shrink-0 ${
                        selectedFileIndex === index
                          ? 'text-[#1A73E8] dark:text-[#8AB4F8]'
                          : 'text-zinc-400'
                      }`}
                    />
                    <span className="text-xs font-mono font-medium text-zinc-900 dark:text-zinc-100 truncate">
                      {file.path}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums text-zinc-400 shrink-0">
                    {file.size}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate pl-5.5">
                  {file.summary}
                </p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 flex flex-col min-w-0">
            <div className="flex items-center justify-between gap-4 px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#12151C]">
              <div className="flex items-center gap-2 text-xs font-mono text-zinc-700 dark:text-zinc-300 truncate">
                <span>{activeFile.path}</span>
                <span aria-hidden="true" className="text-zinc-400">·</span>
                <span className="text-zinc-500 dark:text-zinc-400">{activeFile.updated}</span>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-zinc-100 rounded-md hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <pre className="p-4 text-xs sm:text-[13px] font-mono leading-relaxed text-zinc-800 dark:text-zinc-200 overflow-x-auto flex-1">
              <code>{activeFile.code}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
