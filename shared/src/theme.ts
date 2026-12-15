import type { Branding } from './config';
import { SYSTEM_FONTS } from './config';

/** Relative Leuchtdichte nach WCAG 2.x. */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const kanal = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * kanal[0]! + 0.7152 * kanal[1]! + 0.0722 * kanal[2]!;
}

export function contrastRatio(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export const WHITE = '#FFFFFF';
export const INK = '#1B1D26';

/** Weiß oder Dunkel, je nachdem was auf der Fläche besser lesbar ist. */
export function onColor(bg: string): { hex: string; ratio: number; isWhite: boolean } {
  const rw = contrastRatio(bg, WHITE);
  const rd = contrastRatio(bg, INK);
  return rw >= rd ? { hex: WHITE, ratio: rw, isWhite: true } : { hex: INK, ratio: rd, isWhite: false };
}

/**
 * Schrift auf Buttons der Primärfarbe. Das Design System setzt Weiß auf PF Green (3,1 : 1, zulässig für
 * fette große Schrift); Weiß bleibt daher, solange es 3 : 1 erreicht, sonst gewinnt die lesbarere Farbe.
 */
export function buttonTextColor(primary: string): { hex: string; ratio: number; isWhite: boolean } {
  const rw = contrastRatio(primary, WHITE);
  return rw >= 3 ? { hex: WHITE, ratio: rw, isWhite: true } : onColor(primary);
}

export type ContrastTone = 'success' | 'warning' | 'critical';

export function contrastTone(ratio: number): ContrastTone {
  if (ratio >= 4.5) return 'success';
  if (ratio >= 3) return 'warning';
  return 'critical';
}

export function fontStack(font: string): string {
  return `"${font}", "Helvetica Neue", Arial, sans-serif`;
}

/** Google-Fonts-Adresse für eine Schrift; null bei Systemschriften. */
export function googleFontUrl(font: string): string | null {
  if (SYSTEM_FONTS.includes(font)) return null;
  const family = font.replace(/ /g, '+');
  return `https://fonts.googleapis.com/css2?family=${family}:wght@400;500;600;700;800;900&display=swap`;
}

export function buttonRadius(shape: Branding['buttonShape']): string {
  if (shape === 'pill') return '999px';
  if (shape === 'round') return '6px';
  return '0px';
}

export function shadowValue(shadow: Branding['shadow']): string {
  if (shadow === 'soft') return '0 2px 6px rgba(27,29,38,.07)';
  if (shadow === 'lift') return '0 6px 20px rgba(27,29,38,.12)';
  return 'none';
}

/** CSS-Variablen, über die Viewer und Vorschau das Branding anwenden. */
export function brandingCssVars(b: Branding): Record<string, string> {
  const onPrimary = buttonTextColor(b.primary);
  const onHero = contrastRatio(b.hero, WHITE) >= 4.5 ? WHITE : INK;
  return {
    '--av-primary': b.primary,
    '--av-on-primary': onPrimary.hex,
    '--av-hero': b.hero,
    '--av-on-hero': onHero,
    '--av-bg': b.bg,
    '--av-text': b.text,
    '--av-link': b.link,
    '--av-font': fontStack(b.font),
    '--av-heading-weight': b.headingWeight,
    // Hero-Titel und Kennzahlen eine Stufe kräftiger (AXON: Überschriften 700, Titel 800)
    '--av-heading-strong': String(Math.min(900, Number(b.headingWeight) + 100)),
    '--av-card-radius': `${b.radius}px`,
    '--av-button-radius': buttonRadius(b.buttonShape),
    '--av-shadow': shadowValue(b.shadow),
  };
}
