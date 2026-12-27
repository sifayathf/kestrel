import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';

export interface HybridSelectOption<T extends string = string> {
  id: T;
  label: string;
  swatch?: string;
}

interface HybridSelectProps<T extends string = string> {
  label: string;
  value: T;
  options: HybridSelectOption<T>[];
  open: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  onChange: (id: T) => void;
}

export function HybridSelect<T extends string = string>({
  label,
  value,
  options,
  open,
  onToggleOpen,
  onClose,
  onChange,
}: HybridSelectProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, onClose]);

  const currentIndex = Math.max(
    0,
    options.findIndex((o) => o.id === value),
  );
  const current = options[currentIndex] ?? options[0];

  const step = (dir: -1 | 1) => {
    if (!options.length) return;
    const nextIdx = (currentIndex + dir + options.length) % options.length;
    onChange(options[nextIdx].id);
  };

  return (
    <div ref={containerRef} className="relative flex items-center justify-between gap-3">
      <span className="text-[11.5px] font-medium text-zinc-600 dark:text-zinc-300 truncate">
        {label}
      </span>

      <div className="relative w-[176px] shrink-0 select-none">
        <div className="flex items-center justify-between rounded-lg border border-zinc-300 dark:border-zinc-700 bg-gradient-to-b from-white to-zinc-100 dark:from-[#1C212B] dark:to-[#141820] shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={onToggleOpen}
            aria-expanded={open}
            aria-haspopup="listbox"
            className="flex-1 min-w-0 flex items-center gap-2 px-2.5 py-1.5 text-left text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            {current?.swatch && (
              <span
                className="w-3 h-3 rounded-full border border-zinc-300 dark:border-white/20 shrink-0"
                style={{ background: current.swatch }}
              />
            )}
            <span className="truncate">{current?.label ?? value}</span>
          </button>

          <div className="flex flex-col border-l border-zinc-200 dark:border-zinc-700 shrink-0">
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label={`Previous ${label}`}
              title="Previous option"
              className="px-2 py-[2.5px] text-[8px] leading-none text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/80 dark:hover:bg-zinc-700/70 transition-colors cursor-pointer"
            >
              ▲
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label={`Next ${label}`}
              title="Next option"
              className="px-2 py-[2.5px] text-[8px] leading-none text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/80 dark:hover:bg-zinc-700/70 border-t border-zinc-200/70 dark:border-zinc-700/70 transition-colors cursor-pointer"
            >
              ▼
            </button>
          </div>
        </div>

        {open && (
          <ul
            role="listbox"
            className="absolute right-0 top-[calc(100%+4px)] w-full max-h-56 overflow-y-auto p-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#161A22] shadow-xl z-[70] list-none m-0"
          >
            {options.map((opt) => {
              const active = opt.id === current?.id;
              return (
                <li
                  key={opt.id}
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(opt.id);
                    onClose();
                  }}
                  className={`flex items-center gap-2 pl-6 pr-2.5 py-1.5 text-xs rounded-md cursor-pointer relative transition-colors ${
                    active
                      ? 'bg-[#1A73E8] text-white dark:bg-[#8AB4F8] dark:text-zinc-950 font-medium'
                      : 'text-zinc-800 dark:text-zinc-200 hover:bg-[#1A73E8]/12 dark:hover:bg-[#8AB4F8]/15'
                  }`}
                >
                  {active && <Check className="w-3 h-3 absolute left-1.5 shrink-0 stroke-[2.5]" />}
                  {opt.swatch && (
                    <span
                      className="w-3 h-3 rounded-full border border-zinc-300 dark:border-white/25 shrink-0"
                      style={{ background: opt.swatch }}
                    />
                  )}
                  <span className="truncate">{opt.label}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
