import { defaultFooter, defaultHeader, defaultTiles, type ViewerConfig } from './config';
import { PRESETS } from './presets';

export function defaultConfig(): ViewerConfig {
  const axon = PRESETS[0]!;
  return {
    server: { baseUrl: '', idDomain: '', testItemId: '' },
    branding: { preset: axon.id, ...axon.values, logo: null, logoDark: null, favicon: null, banner: null, showBanner: true },
    views: { business: true, expert: true, default: 'business', loading: 'eager' },
    header: defaultHeader(),
    tiles: defaultTiles(),
    footer: defaultFooter(),
  };
}
