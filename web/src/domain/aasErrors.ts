import { HttpError } from '../api/httpClient';

/**
 * Ob eine Antwort „dieses Produkt gibt es nicht“ bedeutet.
 * Axon Core meldet eine unbekannte Item-ID nicht mit 404, sondern mit 503, wenn kein Konnektor
 * das Produkt kennt: {"Code":100,"Arguments":{"connector_demo":"NotFound: Product not found.", …}}.
 * Ein echter Ausfall bleibt ein Fehler.
 */
export function isNotFound(err: unknown): boolean {
  if (!(err instanceof HttpError)) return false;
  if (err.status === 404 || err.status === 400) return true;
  if (err.status !== 503) return false;
  const args = (err.body as { Arguments?: Record<string, unknown> } | null)?.Arguments;
  const values = args ? Object.values(args) : [];
  return values.length > 0 && values.every((v) => typeof v === 'string' && /^NotFound\b/i.test(v));
}

/** Nur echte Ausfälle wiederholen, und höchstens einmal. */
export function shouldRetry(count: number, err: unknown): boolean {
  if (isNotFound(err)) return false;
  if (err instanceof HttpError && err.status < 500) return false;
  return count < 1;
}
