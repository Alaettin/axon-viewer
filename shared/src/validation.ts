import type { ViewerConfig } from './config';
import { ITEM_ID_PLACEHOLDER, isValidHttpUrl } from './aasId';

/**
 * Gründe, warum eine Konfiguration nicht veröffentlicht werden kann. Ein Entwurf darf
 * unvollständig sein, eine veröffentlichte Fassung nicht.
 */
export function publishProblems(cfg: ViewerConfig): string[] {
  const out: string[] = [];
  if (!isValidHttpUrl(cfg.server.baseUrl)) out.push('Base URL fehlt oder ist keine http(s)-Adresse.');
  // Leer ist erlaubt: dann gilt die eigene Adresse des Viewers (resolveAasIdTemplate).
  const tpl = cfg.server.aasIdTemplate.trim();
  if (tpl && !tpl.includes(ITEM_ID_PLACEHOLDER)) {
    out.push(`Die Viewer-Adresse muss ${ITEM_ID_PLACEHOLDER} enthalten.`);
  } else if (tpl && !isValidHttpUrl(tpl.replace(ITEM_ID_PLACEHOLDER, 'x'))) {
    out.push('Die Viewer-Adresse ist keine http(s)-Adresse.');
  }
  return out;
}
