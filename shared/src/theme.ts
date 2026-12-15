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

/**
 * Google-Fonts-Adresse für eine Schrift; null bei Systemschriften. Ohne Gewichte lädt sie die
 * Standardschnitte. Fehlt ein Gewicht bei der Schrift, liefert Google 400, daher nur vorhandene anfragen.
 */
export function googleFontUrl(font: string, weights: readonly string[] = ['400', '500', '600', '700']): string | null {
  if (SYSTEM_FONTS.includes(font)) return null;
  const family = font.trim().replace(/ /g, '+');
  const ws = [...new Set(weights)].sort((a, b) => Number(a) - Number(b));
  return `https://fonts.googleapis.com/css2?family=${family}:wght@${ws.join(';')}&display=swap`;
}

/** Schnitte, die das Branding braucht: Text, Überschrift und die kräftigere Titelstufe. */
export function brandingWeights(b: Pick<Branding, 'headingFont' | 'bodyFont' | 'headingWeight' | 'bodyWeight'>): Record<string, string[]> {
  const out: Record<string, Set<string>> = {};
  const add = (font: string, w: string) => (out[font] ??= new Set()).add(w);
  add(b.bodyFont, b.bodyWeight);
  add(b.bodyFont, '600'); // Hervorhebungen und Knöpfe im Fließtext
  add(b.headingFont, b.headingWeight);
  add(b.headingFont, headingStrong(b.headingWeight));
  return Object.fromEntries(Object.entries(out).map(([f, s]) => [f, [...s]]));
}

/** Hero-Titel und Kennzahlen eine Stufe kräftiger als die Überschriften (AXON: 700, Titel 800). */
export function headingStrong(weight: string): string {
  return String(Math.min(900, Number(weight) + 100));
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
    '--av-font': fontStack(b.bodyFont),
    '--av-font-heading': fontStack(b.headingFont),
    '--av-body-weight': b.bodyWeight,
    '--av-heading-weight': b.headingWeight,
    '--av-heading-strong': headingStrong(b.headingWeight),
    '--av-title-size': `${b.titleSize}px`,
    '--av-base-size': `${b.baseSize}px`,
    '--av-eyebrow-tracking': `${b.eyebrowTracking}em`,
    '--av-card-radius': `${b.radius}px`,
    '--av-button-radius': buttonRadius(b.buttonShape),
    '--av-shadow': shadowValue(b.shadow),
  };
}
