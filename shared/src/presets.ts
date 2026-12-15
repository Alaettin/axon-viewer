import type { Branding } from './config';

export type PresetValues = Omit<Branding, 'preset' | 'logo' | 'logoDark' | 'favicon'>;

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
    values: { primary: '#00A587', hero: '#1C5DB3', bg: '#EFEFEF', text: '#1B1D26', link: '#00846D', font: 'Raleway', headingWeight: '700', radius: '0', buttonShape: 'pill', shadow: 'soft' },
  },
  {
    id: 'industrieblau',
    name: 'Industrieblau',
    values: { primary: '#164194', hero: '#4D4D4D', bg: '#F9F9F9', text: '#4D4D4D', link: '#164194', font: 'Arial', headingWeight: '700', radius: '0', buttonShape: 'square', shadow: 'flat' },
  },
  {
    id: 'signalgruen',
    name: 'Signalgrün',
    values: { primary: '#6EC800', hero: '#1F2837', bg: '#FFFFFF', text: '#1F2837', link: '#3C6EE1', font: 'Inter', headingWeight: '700', radius: '0', buttonShape: 'round', shadow: 'flat' },
  },
  {
    id: 'signalgelb',
    name: 'Signalgelb',
    values: { primary: '#FFCC00', hero: '#1D2B37', bg: '#F1F4F7', text: '#1D2B37', link: '#00458F', font: 'Source Sans 3', headingWeight: '600', radius: '0', buttonShape: 'round', shadow: 'flat' },
  },
  {
    id: 'technikblau',
    name: 'Technikblau',
    values: { primary: '#325FEC', hero: '#00203E', bg: '#FFFFFF', text: '#00203E', link: '#325FEC', font: 'Poppins', headingWeight: '700', radius: '0', buttonShape: 'square', shadow: 'flat' },
  },
  {
    id: 'petrol',
    name: 'Petrol',
    values: { primary: '#00A587', hero: '#384B57', bg: '#FBFBFB', text: '#393939', link: '#384B57', font: 'Inter', headingWeight: '600', radius: '0', buttonShape: 'square', shadow: 'flat' },
  },
  {
    id: 'signalorange',
    name: 'Signalorange',
    values: { primary: '#FF6F00', hero: '#575960', bg: '#FFFFFF', text: '#575960', link: '#FF6F00', font: 'Arial', headingWeight: '700', radius: '0', buttonShape: 'round', shadow: 'flat' },
  },
];

export function presetById(id: string): Preset | undefined {
  return PRESETS.find((p) => p.id === id);
}
