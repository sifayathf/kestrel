import { CustomImageTheme, ThemeMode } from '../types/browser';

interface Rgb {
  r: number;
  g: number;
  b: number;
}

interface Hsl {
  h: number; // 0..360
  s: number; // 0..1
  l: number; // 0..1
}

export const CHROME_THEME_VAR_KEYS = [
  '--chrome-tray',
  '--chrome-tab-inactive',
  '--chrome-tab-inactive-hover',
  '--chrome-tab-secondary',
  '--chrome-toolbar',
  '--chrome-omnibox',
  '--chrome-omnibox-focus',
  '--chrome-border',
  '--chrome-tab-border',
  '--chrome-tab-active-border',
  '--chrome-tab-active-glow',
  '--chrome-omnibox-border',
  '--chrome-omnibox-focus-border',
] as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function rgbToHex({ r, g, b }: Rgb): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h, s, l };
}

function hslToHex({ h, s, l }: Hsl): string {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 1);
  const ln = clamp(l, 0, 1);
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;
  let rn = 0;
  let gn = 0;
  let bn = 0;

  if (hn < 60) [rn, gn, bn] = [c, x, 0];
  else if (hn < 120) [rn, gn, bn] = [x, c, 0];
  else if (hn < 180) [rn, gn, bn] = [0, c, x];
  else if (hn < 240) [rn, gn, bn] = [0, x, c];
  else if (hn < 300) [rn, gn, bn] = [x, 0, c];
  else [rn, gn, bn] = [c, 0, x];

  return rgbToHex({
    r: (rn + m) * 255,
    g: (gn + m) * 255,
    b: (bn + m) * 255,
  });
}

function relativeLuminance({ r, g, b }: Rgb): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function colorDistSq(a: Rgb, b: Rgb): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return dr * dr + dg * dg + db * db;
}

function kMeansPalette(pixels: Rgb[], k = 6, iterations = 10): Rgb[] {
  if (pixels.length === 0) {
    return [
      { r: 26, g: 115, b: 232 },
      { r: 211, g: 227, b: 253 },
      { r: 44, g: 54, b: 72 },
      { r: 100, g: 116, b: 139 },
      { r: 238, g: 244, b: 254 },
      { r: 15, g: 23, b: 42 },
    ];
  }

  // Deterministic spread initialization
  const step = Math.max(1, Math.floor(pixels.length / k));
  const centroids: Rgb[] = Array.from({ length: k }, (_, i) => {
    const p = pixels[Math.min(i * step, pixels.length - 1)];
    return { r: p.r, g: p.g, b: p.b };
  });

  const counts = new Array<number>(k).fill(0);

  for (let iter = 0; iter < iterations; iter++) {
    const sumR = new Array<number>(k).fill(0);
    const sumG = new Array<number>(k).fill(0);
    const sumB = new Array<number>(k).fill(0);
    counts.fill(0);

    for (let i = 0; i < pixels.length; i++) {
      const p = pixels[i];
      let best = 0;
      let bestDist = Infinity;
      for (let c = 0; c < k; c++) {
        const d = colorDistSq(p, centroids[c]);
        if (d < bestDist) {
          bestDist = d;
          best = c;
        }
      }
      sumR[best] += p.r;
      sumG[best] += p.g;
      sumB[best] += p.b;
      counts[best]++;
    }

    for (let c = 0; c < k; c++) {
      if (counts[c] > 0) {
        centroids[c] = {
          r: sumR[c] / counts[c],
          g: sumG[c] / counts[c],
          b: sumB[c] / counts[c],
        };
      }
    }
  }

  // Sort by cluster weight descending so swatches[0] is the most dominant
  return centroids
    .map((rgb, i) => ({ rgb, count: counts[i] }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .map((item) => item.rgb);
}

function pickGradientTriplet(swatches: string[]): [string, string, string] {
  if (swatches.length === 0) return ['#3b82f6', '#8b5cf6', '#ec4899'];
  if (swatches.length === 1) return [swatches[0], swatches[0], swatches[0]];
  if (swatches.length === 2) return [swatches[0], swatches[1], swatches[0]];

  // Prefer the 3 most saturated/distinct colors for a rich wave gradient
  const ranked = [...swatches]
    .map((hex) => ({ hex, hsl: rgbToHsl(hexToRgb(hex)) }))
    .sort((a, b) => b.hsl.s - a.hsl.s);

  return [ranked[0].hex, ranked[1].hex, ranked[2].hex];
}

export function deriveThemeTokensFromSwatches(
  swatches: string[],
  mode: ThemeMode,
  sourceName: string,
  preferredAccentHex?: string,
): CustomImageTheme {
  const safeSwatches = swatches.length > 0 ? swatches : ['#3b82f6'];
  const parsed = safeSwatches.map((hex) => ({ hex, rgb: hexToRgb(hex), hsl: rgbToHsl(hexToRgb(hex)) }));

  const primaryBase = parsed[0];

  // Accent: user-picked swatch, else most vibrant swatch (avoiding pure black/white)
  const accentSource = preferredAccentHex
    ? { hex: preferredAccentHex, hsl: rgbToHsl(hexToRgb(preferredAccentHex)) }
    : [...parsed].sort((a, b) => {
        const score = (x: { hsl: Hsl }) => {
          const lumPenalty = Math.abs(x.hsl.l - 0.5) * 0.65;
          return x.hsl.s - lumPenalty;
        };
        return score(b) - score(a);
      })[0];

  const [gradientFrom, gradientMid, gradientTo] = pickGradientTriplet(safeSwatches);

  const mixRgb = (a: Rgb, b: Rgb, t: number): string =>
    rgbToHex({
      r: a.r + (b.r - a.r) * t,
      g: a.g + (b.g - a.g) * t,
      b: a.b + (b.b - a.b) * t,
    });

  // Use the actual clicked/selected dot RGB to drive both surface tint & lightness visibly
  const dotRgb = preferredAccentHex ? hexToRgb(preferredAccentHex) : primaryBase.rgb;
  const dotHsl = rgbToHsl(dotRgb);

  if (mode === 'dark') {
    const black: Rgb = { r: 8, g: 10, b: 14 };
    const trayHex = mixRgb(black, dotRgb, 0.24);
    const tabInactiveHex = mixRgb(black, dotRgb, 0.36);
    const tabInactiveHoverHex = mixRgb(black, dotRgb, 0.46);
    const tabSecondaryHex = mixRgb(black, dotRgb, 0.4);
    const toolbarHex = mixRgb(black, dotRgb, 0.5);
    const omniboxHex = mixRgb(black, dotRgb, 0.3);
    const omniboxFocusHex = mixRgb(black, dotRgb, 0.2);
    const borderHex = mixRgb(black, dotRgb, 0.62);
    const tabBorderHex = mixRgb(black, dotRgb, 0.72);
    const accentHex = preferredAccentHex
      ? preferredAccentHex
      : hslToHex({
          h: accentSource.hsl.h,
          s: clamp(accentSource.hsl.s, 0.45, 0.92),
          l: clamp(accentSource.hsl.l, 0.55, 0.74),
        });
    const ac = hexToRgb(accentHex);

    return {
      sourceName,
      mode: 'dark',
      swatches: safeSwatches,
      accentHex,
      trayHex,
      tabInactiveHex,
      tabInactiveHoverHex,
      tabSecondaryHex,
      toolbarHex,
      omniboxHex,
      omniboxFocusHex,
      borderHex,
      tabBorderHex,
      glowRgba: `rgba(${Math.round(ac.r)}, ${Math.round(ac.g)}, ${Math.round(ac.b)}, 0.4)`,
      gradientFrom,
      gradientMid,
      gradientTo,
    };
  }

  // Light mode — blend the actual dot color with crisp white so each dot shifts the palette clearly
  const white: Rgb = { r: 255, g: 255, b: 255 };
  const trayHex = mixRgb(white, dotRgb, 0.36);
  const tabInactiveHex = mixRgb(white, dotRgb, 0.22);
  const tabInactiveHoverHex = mixRgb(white, dotRgb, 0.14);
  const tabSecondaryHex = mixRgb(white, dotRgb, 0.26);
  const toolbarHex = mixRgb(white, dotRgb, 0.08);
  const omniboxHex = mixRgb(white, dotRgb, 0.18);
  const omniboxFocusHex = '#ffffff';
  const borderHex = mixRgb(white, dotRgb, 0.48);
  const tabBorderHex = mixRgb(white, dotRgb, 0.58);
  const accentHex = preferredAccentHex
    ? dotHsl.l > 0.78
      ? hslToHex({ h: dotHsl.h, s: clamp(dotHsl.s, 0.25, 0.8), l: 0.45 })
      : preferredAccentHex
    : hslToHex({
        h: accentSource.hsl.h,
        s: clamp(accentSource.hsl.s, 0.45, 0.9),
        l: clamp(accentSource.hsl.l, 0.36, 0.52),
      });
  const ac = hexToRgb(accentHex);

  return {
    sourceName,
    mode: 'light',
    swatches: safeSwatches,
    accentHex,
    trayHex,
    tabInactiveHex,
    tabInactiveHoverHex,
    tabSecondaryHex,
    toolbarHex,
    omniboxHex,
    omniboxFocusHex,
    borderHex,
    tabBorderHex,
    glowRgba: `rgba(${Math.round(ac.r)}, ${Math.round(ac.g)}, ${Math.round(ac.b)}, 0.3)`,
    gradientFrom,
    gradientMid,
    gradientTo,
  };
}

export function applyCustomImageThemeVars(root: HTMLElement, theme: CustomImageTheme): void {
  root.style.setProperty('--chrome-tray', theme.trayHex);
  root.style.setProperty('--chrome-tab-inactive', theme.tabInactiveHex);
  root.style.setProperty('--chrome-tab-inactive-hover', theme.tabInactiveHoverHex);
  root.style.setProperty('--chrome-tab-secondary', theme.tabSecondaryHex);
  root.style.setProperty('--chrome-toolbar', theme.toolbarHex);
  root.style.setProperty('--chrome-omnibox', theme.omniboxHex);
  root.style.setProperty('--chrome-omnibox-focus', theme.omniboxFocusHex);
  root.style.setProperty('--chrome-border', theme.borderHex);
  root.style.setProperty('--chrome-tab-border', theme.tabBorderHex);
  root.style.setProperty('--chrome-tab-active-border', theme.accentHex);
  root.style.setProperty('--chrome-tab-active-glow', theme.glowRgba);
  root.style.setProperty('--chrome-omnibox-border', theme.tabBorderHex);
  root.style.setProperty('--chrome-omnibox-focus-border', theme.accentHex);
}

export function clearCustomImageThemeVars(root: HTMLElement): void {
  for (const key of CHROME_THEME_VAR_KEYS) {
    root.style.removeProperty(key);
  }
}

export async function extractThemeFromImage(file: File): Promise<CustomImageTheme> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = objectUrl;
    });

    const maxDim = 96;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Canvas 2D context is unavailable.');
    ctx.drawImage(img, 0, 0, w, h);

    const data = ctx.getImageData(0, 0, w, h).data;
    const pixels: Rgb[] = [];
    let lumSum = 0;

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 128) continue;
      const rgb = { r: data[i], g: data[i + 1], b: data[i + 2] };
      pixels.push(rgb);
      lumSum += relativeLuminance(rgb);
    }

    const avgLum = pixels.length > 0 ? lumSum / pixels.length : 0.5;
    const detectedMode: ThemeMode = avgLum < 0.52 ? 'dark' : 'light';
    const centroids = kMeansPalette(pixels, 6, 10);
    const swatches = centroids.map(rgbToHex);

    return deriveThemeTokensFromSwatches(swatches, detectedMode, file.name);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
