import type { ViewerConfig } from './config';
import { ITEM_ID_PLACEHOLDER, isValidHttpUrl } from './aasId';

/**
 * Gründe, warum eine Konfiguration nicht veröffentlicht werden kann. Ein Entwurf darf
 * unvollständig sein, eine veröffentlichte Fassung nicht.
 */
export function publishProblems(cfg: ViewerConfig): string[] {
  const out: string[] = [];
  if (!isValidHttpUrl(cfg.server.baseUrl)) out.push('Base URL fehlt oder ist keine http(s)-Adresse.');
  if (!cfg.server.aasIdTemplate.includes(ITEM_ID_PLACEHOLDER)) {
    out.push(`Die AAS-ID-Vorlage muss ${ITEM_ID_PLACEHOLDER} enthalten.`);
  } else if (!isValidHttpUrl(cfg.server.aasIdTemplate.replace(ITEM_ID_PLACEHOLDER, 'x'))) {
    out.push('Die AAS-ID-Vorlage ist keine http(s)-Adresse.');
  }
  return out;
}
