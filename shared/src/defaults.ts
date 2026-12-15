import type { ViewerConfig } from './config';
import { PRESETS } from './presets';

export function defaultConfig(): ViewerConfig {
  const axon = PRESETS[0]!;
  return {
    server: { baseUrl: '', aasIdTemplate: '', testItemId: '' },
    branding: { preset: axon.id, ...axon.values, logo: null, logoDark: null, favicon: null },
    views: { standard: true, expert: true, poweredBy: true },
  };
}
