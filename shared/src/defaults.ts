import { defaultDpp, defaultFooter, defaultHeader, defaultIcons, defaultPocBanner, defaultSectionHead, defaultTiles, defaultTileVariants, type ViewerConfig } from './config';
import { PRESETS } from './presets';

export function defaultConfig(): ViewerConfig {
  const axon = PRESETS[0]!;
  return {
    server: { baseUrl: '', idDomain: '', testItemId: '' },
    branding: { preset: axon.id, ...axon.values, logo: null, logoDark: null, favicon: null, banner: null, showBanner: true },
    views: { business: true, expert: true, dpp: false, default: 'business', loading: 'eager', layouts: { tiles: true, list: true, default: 'list' } },
    header: defaultHeader(),
    tiles: defaultTiles(),
    footer: defaultFooter(),
    tileVariants: defaultTileVariants(),
    developer: { enabled: false },
    icons: defaultIcons(),
    sectionHead: defaultSectionHead(),
    dpp: defaultDpp(),
    pocBanner: defaultPocBanner(),
  };
}
