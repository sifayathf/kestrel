import React, { useState } from 'react';
import { ChevronDown, Crop, FileDown, Maximize2, ScrollText } from 'lucide-react';
import { BrowserSettings } from '../../types/browser';

export interface PageClipStatusState {
  busy: boolean;
  kind: 'info' | 'ok' | 'error';
  text: string;
}

interface PageClipPopoverProps {
  settings: BrowserSettings;
  status: PageClipStatusState | null;
  onUpdateSettings: (partial: Partial<BrowserSettings>) => void;
  onCapture: (mode: 'full' | 'visible' | 'region') => void;
}

export const PageClipPopover: React.FC<PageClipPopoverProps> = ({
  settings,
  status,
  onUpdateSettings,
  onCapture,
}) => {
  const [showSettings, setShowSettings] = useState(false);

  const layout = settings.pageClipLayout ?? 'continuous';
  const quality = settings.pageClipQuality ?? 0.9;
  const hideSticky = settings.pageClipHideSticky ?? true;
  const subfolder = settings.pageClipSubfolder ?? 'PageClip';
  const settleMs = settings.pageClipSettleMs ?? 350;
  const busy = Boolean(status?.busy);

  return (
    <div
      className="w-[290px] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#161A22] shadow-2xl p-3.5 z-50 text-zinc-900 dark:text-zinc-100"
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center gap-2.5 mb-3">
        <div className="w-8 h-8 rounded-lg bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
          <FileDown className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-[13.5px] font-semibold leading-tight">PageClip</div>
          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Clip to PDF → Downloads
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <button
          type="button"
          disabled={busy}
          onClick={() => onCapture('full')}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            <ScrollText className="w-3.5 h-3.5" />
            Full page
          </span>
          <kbd className="text-[10px] font-mono bg-white/15 px-1.5 py-0.5 rounded">Alt+Shift+P</kbd>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => onCapture('visible')}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800/80 dark:hover:bg-zinc-700/80 disabled:opacity-50 transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            <Maximize2 className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
            Visible area
          </span>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => onCapture('region')}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800/80 dark:hover:bg-zinc-700/80 disabled:opacity-50 transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            <Crop className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
            Select region
          </span>
          <kbd className="text-[10px] font-mono bg-black/5 dark:bg-white/10 text-zinc-500 dark:text-zinc-400 px-1.5 py-0.5 rounded">
            Alt+Shift+R
          </kbd>
        </button>
      </div>

      {status && (
        <div
          className={`mt-2.5 px-2.5 py-2 rounded-lg text-[11.5px] leading-snug ${
            status.kind === 'ok'
              ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
              : status.kind === 'error'
                ? 'bg-red-500/12 text-red-700 dark:text-red-300 border border-red-500/25'
                : 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20'
          }`}
        >
          {status.text}
        </div>
      )}

      <div className="mt-3 pt-2.5 border-t border-zinc-200 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setShowSettings((v) => !v)}
          className="w-full flex items-center justify-between text-[11.5px] font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
        >
          <span>Settings</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform ${showSettings ? 'rotate-180' : ''}`}
          />
        </button>

        {showSettings && (
          <div className="mt-2.5 flex flex-col gap-2.5 text-[11.5px]">
            <label className="flex flex-col gap-1">
              <span className="text-zinc-600 dark:text-zinc-400">Layout</span>
              <select
                value={layout}
                onChange={(e) =>
                  onUpdateSettings({ pageClipLayout: e.target.value as 'continuous' | 'a4' })
                }
                className="w-full px-2 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="continuous">Continuous (like the web page)</option>
                <option value="a4">A4-proportioned pages</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="text-zinc-600 dark:text-zinc-400">Image quality</span>
                <span className="font-mono text-[11px]">{Math.round(quality * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={0.95}
                step={0.05}
                value={quality}
                onChange={(e) => onUpdateSettings({ pageClipQuality: Number(e.target.value) })}
                className="w-full accent-indigo-600"
              />
            </label>

            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hideSticky}
                onChange={(e) => onUpdateSettings({ pageClipHideSticky: e.target.checked })}
                className="rounded accent-indigo-600"
              />
              <span className="text-zinc-700 dark:text-zinc-300">
                Hide sticky headers after first screen
              </span>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-zinc-600 dark:text-zinc-400">Downloads subfolder</span>
              <input
                type="text"
                value={subfolder}
                placeholder="(save directly in Downloads)"
                onChange={(e) => onUpdateSettings({ pageClipSubfolder: e.target.value })}
                className="w-full px-2 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-zinc-600 dark:text-zinc-400">Wait after each scroll (ms)</span>
              <input
                type="number"
                min={100}
                max={3000}
                step={50}
                value={settleMs}
                onChange={(e) =>
                  onUpdateSettings({
                    pageClipSettleMs: Math.min(3000, Math.max(100, Number(e.target.value) || 350)),
                  })
                }
                className="w-full px-2 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
};
