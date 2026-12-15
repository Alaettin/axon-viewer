import type { ViewerConfig } from './config';
import { isValidHttpUrl } from './aasId';

/**
 * Gründe, warum eine Konfiguration nicht veröffentlicht werden kann. Ein Entwurf darf
 * unvollständig sein, eine veröffentlichte Fassung nicht.
 */
export function publishProblems(cfg: ViewerConfig): string[] {
  const out: string[] = [];
  if (!isValidHttpUrl(cfg.server.baseUrl)) out.push('Base URL fehlt oder ist keine http(s)-Adresse.');
  // Leer ist erlaubt: dann gilt die eigene Adresse des Viewers (resolveIdDomain).
  const domain = cfg.server.idDomain.trim();
  if (domain && !isValidHttpUrl(domain)) out.push('Die ID-Domain ist keine http(s)-Adresse.');
  return out;
}
