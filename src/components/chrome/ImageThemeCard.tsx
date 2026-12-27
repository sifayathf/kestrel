import { ChangeEvent, DragEvent, useRef, useState } from 'react';
import { ImagePlus, Moon, Sparkles, Sun, Trash2 } from 'lucide-react';
import {
  deriveThemeTokensFromSwatches,
  extractThemeFromImage,
} from '../../lib/imageThemeExtractor';
import { BrowserSettings, ThemeMode } from '../../types/browser';

interface ImageThemeCardProps {
  settings: BrowserSettings;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  compact?: boolean;
}

export function ImageThemeCard({
  settings,
  onUpdateSettings,
  compact = false,
}: ImageThemeCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedHex, setSelectedHex] = useState<string | null>(null);
  const imageTheme = settings.customImageTheme;
  const isActive = settings.colorScheme === 'custom-image' && Boolean(imageTheme);

  const processFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file (PNG, JPG, WebP).');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const theme = await extractThemeFromImage(file);
      onUpdateSettings({
        colorScheme: 'custom-image',
        theme: theme.mode,
        customImageTheme: theme,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to extract colors.');
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void processFile(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const handleSwitchMode = (mode: ThemeMode) => {
    if (!imageTheme) return;
    const derived = deriveThemeTokensFromSwatches(
      imageTheme.swatches,
      mode,
      imageTheme.sourceName,
      imageTheme.accentHex,
    );
    onUpdateSettings({
      colorScheme: 'custom-image',
      theme: mode,
      customImageTheme: derived,
    });
  };

  const handlePickAccent = (hex: string) => {
    if (!imageTheme) return;
    setSelectedHex(hex);
    // Promote the clicked swatch to primary base + accent so tray, toolbar, borders, and glow all shift visibly.
    const reordered = [hex, ...imageTheme.swatches.filter((s) => s !== hex)];
    const derived = deriveThemeTokensFromSwatches(
      reordered,
      imageTheme.mode,
      imageTheme.sourceName,
      hex,
    );
    onUpdateSettings({
      colorScheme: 'custom-image',
      theme: derived.mode,
      omniboxBorder: 'theme',
      activeTabGlow: 'same',
      customImageTheme: {
        ...derived,
        swatches: imageTheme.swatches, // keep dot order stable so dots don't jump around
      },
    });
  };

  const handleApplyGradient = () => {
    if (!imageTheme) return;
    onUpdateSettings({
      colorScheme: 'custom-image',
      activeTabGradient: 'custom',
      customGradientFrom: imageTheme.gradientFrom,
      customGradientMid: imageTheme.gradientMid,
      customGradientTo: imageTheme.gradientTo,
    });
  };

  const handleClear = () => {
    onUpdateSettings({
      colorScheme: 'chrome-light',
      theme: 'light',
      customImageTheme: undefined,
    });
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`rounded-lg border transition-colors ${
        compact ? 'p-2.5' : 'p-3.5'
      } ${
        dragging
          ? 'border-[#1A73E8] dark:border-[#8AB4F8] bg-[#1A73E8]/10 dark:bg-[#8AB4F8]/10'
          : isActive
            ? 'border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-[#11151C]'
            : 'border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-[#11151C]/60'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11.5px] font-semibold text-zinc-900 dark:text-zinc-100 truncate">
            {imageTheme ? `Image Theme: ${imageTheme.sourceName}` : 'Theme from Image'}
          </div>
          {!imageTheme && (
            <div className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
              Drop or upload an image to match its colors.
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#1A73E8] hover:bg-[#1558B0] dark:bg-[#8AB4F8] dark:hover:bg-[#A1C2FA] text-white dark:text-zinc-950 transition-colors shrink-0 disabled:opacity-50"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          <span>{busy ? 'Extracting…' : imageTheme ? 'Replace' : 'Upload'}</span>
        </button>
      </div>

      {error && (
        <div className="mt-2 text-[11px] text-red-600 dark:text-red-400">{error}</div>
      )}

      {imageTheme && (
        <div className="mt-2.5 space-y-2">
          {/* Extracted Palette Swatches */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {imageTheme.swatches.map((hex, idx) => {
                const isSelected =
                  (selectedHex && selectedHex.toLowerCase() === hex.toLowerCase()) ||
                  (!selectedHex && idx === 0);
                return (
                  <button
                    key={`${hex}-${idx}`}
                    type="button"
                    onClick={() => handlePickAccent(hex)}
                    title={`Apply ${hex} theme tint & accent`}
                    className={`w-5 h-5 rounded-full border transition-transform shrink-0 cursor-pointer hover:scale-110 ${
                      isSelected
                        ? 'border-white ring-2 ring-[#1A73E8] dark:ring-[#8AB4F8] scale-110'
                        : 'border-zinc-300 dark:border-white/25'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
            </div>
            <span className="text-[10px] text-zinc-500 dark:text-zinc-400 shrink-0">
              Click dot for accent
            </span>
          </div>

          {/* Controls: Dark/Light + Apply Gradient + Clear */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-md border border-zinc-200 dark:border-zinc-700 overflow-hidden">
              <button
                type="button"
                onClick={() => handleSwitchMode('dark')}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-medium transition-colors ${
                  imageTheme.mode === 'dark'
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Moon className="w-3 h-3" />
                Dark
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('light')}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-medium border-l border-zinc-200 dark:border-zinc-700 transition-colors ${
                  imageTheme.mode === 'light'
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Sun className="w-3 h-3" />
                Light
              </button>
            </div>

            <button
              type="button"
              onClick={handleApplyGradient}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-[10.5px] font-medium text-zinc-700 dark:text-zinc-200 transition-colors"
              title="Apply image colors as 3-stop active tab gradient"
            >
              <Sparkles className="w-3 h-3 text-indigo-500" />
              Tab Gradient
            </button>

            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400 text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400 transition-colors ml-auto"
              title="Clear image theme"
            >
              <Trash2 className="w-3 h-3" />
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
