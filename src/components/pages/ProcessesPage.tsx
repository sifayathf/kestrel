import { useState } from 'react';
import { Moon, Play, Search, X } from 'lucide-react';
import { SystemMemorySnapshot } from '../../lib/kestrelBridge';
import { BrowserTab } from '../../types/browser';
import { FaviconIcon } from '../FaviconIcon';

interface ProcessesPageProps {
  tabs: BrowserTab[];
  activeTabId: string;
  systemMemory?: SystemMemorySnapshot | null;
  onToggleSuspend: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onSelectTab: (tabId: string) => void;
  onSuspendBackground: () => void;
}

export function ProcessesPage({
  tabs,
  activeTabId,
  systemMemory,
  onToggleSuspend,
  onCloseTab,
  onSelectTab,
  onSuspendBackground,
}: ProcessesPageProps) {
  const [filter, setFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [search, setSearch] = useState('');

  const simulatedMemory = tabs.reduce((sum, t) => sum + t.memoryMb, 0) + 36.2;
  const totalMemory = systemMemory && systemMemory.totalRamMb > 0 ? systemMemory.totalRamMb : simulatedMemory;
  const hostRamDisplay = systemMemory && systemMemory.hostRamMb > 0 ? systemMemory.hostRamMb : 36.2;
  const hostPidDisplay = systemMemory ? systemMemory.hostPid : 4096;
  const totalGpu = tabs.reduce((sum, t) => sum + t.gpuMb, 0) + 14.5;
  const totalBlocked = tabs.reduce((sum, t) => sum + t.blockedTrackers, 0);
  const activeCount = tabs.filter((t) => !t.suspended).length;

  const filteredTabs = tabs.filter((t) => {
    if (filter === 'active' && t.suspended) return false;
    if (filter === 'suspended' && !t.suspended) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return t.title.toLowerCase().includes(q) || t.url.toLowerCase().includes(q) || String(t.pid).includes(q);
    }
    return true;
  });

  return (
    <div className="min-h-full bg-zinc-50 dark:bg-[#0E1116] text-zinc-900 dark:text-zinc-100">
      <div className="max-w-5xl mx-auto px-6 py-8">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800 mb-6">
          <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
              volt://processes · Multi-Process Sandbox Inspector
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Process & Memory Architecture
            </h1>
          </div>

          <button
            type="button"
            onClick={onSuspendBackground}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1A73E8] hover:bg-[#1557B0] dark:bg-[#8AB4F8] dark:text-zinc-950 dark:hover:bg-[#AECBFA] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Moon className="w-3.5 h-3.5" />
            <span>Suspend Inactive Tabs</span>
          </button>
        </header>

        {/* Summary Strip (clean divider layout, zero nested card clutter) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-zinc-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#141820] divide-y lg:divide-y-0 lg:divide-x divide-zinc-200 dark:divide-zinc-800 mb-6">
          <div className="p-4">
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">Total Resident RAM</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-zinc-900 dark:text-zinc-50">
              {totalMemory.toFixed(1)} MB
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">WebGPU Surface Pool</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-zinc-900 dark:text-zinc-50">
              {totalGpu.toFixed(1)} MB
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">Active Content Sandboxes</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-zinc-900 dark:text-zinc-50">
              {activeCount} / {tabs.length}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">Trackers Neutralized</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-zinc-900 dark:text-zinc-50">
              {totalBlocked}
            </div>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-1 p-1 bg-zinc-200/70 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg self-start">
            {(['all', 'active', 'suspended'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setFilter(mode)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 ${
                  filter === mode
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-[#141820] border border-zinc-200 dark:border-zinc-800 rounded-lg w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by tab, URL, or PID..."
              className="w-full bg-transparent text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Process Data Table */}
        <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl bg-white dark:bg-[#141820] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <th className="py-3 px-4">Sandbox Process</th>
                <th className="py-3 px-3 text-right">PID</th>
                <th className="py-3 px-3">State</th>
                <th className="py-3 px-3 text-right">Workers</th>
                <th className="py-3 px-3 text-right">RAM</th>
                <th className="py-3 px-3 text-right">WebGPU</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70 text-xs">
              {/* Shared Rust Host & GPU Compositor Row */}
              <tr className="bg-zinc-50/60 dark:bg-[#12151C]/60">
                <td className="py-3 px-4 font-medium text-zinc-900 dark:text-zinc-100">
                  Kestrel Rust Host Shell{systemMemory ? ` (+${systemMemory.rendererProcessCount} renderers)` : ' & Compositor'}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                  {hostPidDisplay}
                </td>
                <td className="py-3 px-3 text-emerald-600 dark:text-emerald-400 font-medium">
                  Host
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                  4
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                  {hostRamDisplay.toFixed(1)} MB
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                  14.5 MB
                </td>
                <td className="py-3 px-4 text-right text-zinc-400">System</td>
              </tr>

              {filteredTabs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
                    No sandbox processes match the current filter.
                  </td>
                </tr>
              ) : (
                filteredTabs.map((t) => (
                  <tr
                    key={t.id}
                    className="hover:bg-zinc-50 dark:hover:bg-zinc-800/35 transition-colors"
                  >
                    <td className="py-3 px-4 max-w-[280px]">
                      <button
                        type="button"
                        onClick={() => onSelectTab(t.id)}
                        className="flex items-center gap-2.5 text-left min-w-0 group"
                      >
                        <FaviconIcon kind={t.faviconKind} className="w-4 h-4 shrink-0" />
                        <div className="min-w-0">
                          <div className="font-medium text-zinc-900 dark:text-zinc-100 truncate group-hover:text-[#1A73E8] dark:group-hover:text-[#8AB4F8] transition-colors">
                            {t.title}
                          </div>
                          <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate">
                            {t.url}
                          </div>
                        </div>
                      </button>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      {t.pid}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={
                          t.suspended
                            ? 'text-zinc-500 dark:text-zinc-400'
                            : 'text-emerald-600 dark:text-emerald-400 font-medium'
                        }
                      >
                        {t.suspended ? 'Suspended' : t.id === activeTabId ? 'Focused' : 'Active'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                      {t.suspended ? 0 : t.threads}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                      {t.memoryMb.toFixed(1)} MB
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                      {t.gpuMb.toFixed(1)} MB
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleSuspend(t.id)}
                          disabled={t.id === activeTabId && !t.suspended}
                          title={
                            t.id === activeTabId && !t.suspended
                              ? 'Cannot suspend the currently focused tab'
                              : t.suspended
                                ? 'Wake sandbox process'
                                : 'Suspend to reclaim memory'
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0"
                        >
                          {t.suspended ? (
                            <>
                              <Play className="w-3 h-3" />
                              <span>Wake</span>
                            </>
                          ) : (
                            <>
                              <Moon className="w-3 h-3" />
                              <span>Suspend</span>
                            </>
                          )}
                        </button>
                        {tabs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onCloseTab(t.id)}
                            title="Terminate process"
                            className="p-1 text-zinc-400 hover:text-red-500 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
