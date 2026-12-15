import type { PresetValues } from './config';

export interface Preset {
  id: string;
  /** Neutraler Anzeigename. Vorlagen nennen nie eine Firma. */
  name: string;
  values: PresetValues;
}

/**
 * Vorlagen für das Branding. Die Werte der Branchenvorlagen sind am 15.12.2026 aus
 * öffentlich sichtbaren Stilen gemessen; woher welche stammt, steht nur in der Projektakte.
 */
export const PRESETS: readonly Preset[] = [
  {
    id: 'axon',
    name: 'AXON Standard',
    values: { primary: '#00A587', hero: '#1C5DB3', bg: '#EFEFEF', text: '#1B1D26', link: '#00846D', headingFont: 'Raleway', bodyFont: 'Raleway', headingWeight: '700', bodyWeight: '400', titleSize: 72, baseSize: 16, eyebrowTracking: 0.14, radius: '0', buttonShape: 'pill', shadow: 'soft' },
  },
  {
    id: 'industrieblau',
    name: 'Industrieblau',
    values: { primary: '#164194', hero: '#4D4D4D', bg: '#F9F9F9', text: '#4D4D4D', link: '#164194', headingFont: 'Arial', bodyFont: 'Arial', headingWeight: '700', bodyWeight: '400', titleSize: 72, baseSize: 16, eyebrowTracking: 0.14, radius: '0', buttonShape: 'square', shadow: 'flat' },
  },
  {
    id: 'signalgruen',
    name: 'Signalgrün',
    values: { primary: '#6EC800', hero: '#1F2837', bg: '#FFFFFF', text: '#1F2837', link: '#3C6EE1', headingFont: 'Inter', bodyFont: 'Inter', headingWeight: '700', bodyWeight: '400', titleSize: 72, baseSize: 16, eyebrowTracking: 0.14, radius: '0', buttonShape: 'round', shadow: 'flat' },
  },
  {
    id: 'signalgelb',
    name: 'Signalgelb',
    values: { primary: '#FFCC00', hero: '#1D2B37', bg: '#F1F4F7', text: '#1D2B37', link: '#00458F', headingFont: 'Source Sans 3', bodyFont: 'Source Sans 3', headingWeight: '600', bodyWeight: '400', titleSize: 72, baseSize: 16, eyebrowTracking: 0.14, radius: '0', buttonShape: 'round', shadow: 'flat' },
  },
  {
    id: 'technikblau',
    name: 'Technikblau',
    values: { primary: '#325FEC', hero: '#00203E', bg: '#FFFFFF', text: '#00203E', link: '#325FEC', headingFont: 'Poppins', bodyFont: 'Poppins', headingWeight: '700', bodyWeight: '400', titleSize: 72, baseSize: 16, eyebrowTracking: 0.14, radius: '0', buttonShape: 'square', shadow: 'flat' },
  },
  {
    id: 'petrol',
    name: 'Petrol',
    values: { primary: '#00A587', hero: '#384B57', bg: '#FBFBFB', text: '#393939', link: '#384B57', headingFont: 'Inter', bodyFont: 'Inter', headingWeight: '600', bodyWeight: '400', titleSize: 72, baseSize: 16, eyebrowTracking: 0.14, radius: '0', buttonShape: 'square', shadow: 'flat' },
  },
  {
    id: 'signalorange',
    name: 'Signalorange',
    values: { primary: '#FF6F00', hero: '#575960', bg: '#FFFFFF', text: '#575960', link: '#FF6F00', headingFont: 'Arial', bodyFont: 'Arial', headingWeight: '700', bodyWeight: '400', titleSize: 72, baseSize: 16, eyebrowTracking: 0.14, radius: '0', buttonShape: 'round', shadow: 'flat' },
  },
];

export function presetById(id: string): Preset | undefined {
  return PRESETS.find((p) => p.id === id);
}

/** Mitgelieferte Vorlagen sind unveränderbar; ihre Kennungen darf keine eigene Vorlage tragen. */
export function isBuiltinPreset(id: string): boolean {
  return PRESETS.some((p) => p.id === id);
}
