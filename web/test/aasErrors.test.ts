import { describe, expect, it } from 'vitest';
import { HttpError, TimeoutError } from '../src/api/httpClient';
import { isNotFound, shouldRetry } from '../src/domain/aasErrors';

// Antwort von rc.test am 15.12.2026 für eine unbekannte Item-ID
const unknownItem = {
  Code: 100,
  Resource: 1,
  Message: 'Unable to retrieve product properties from any connector.',
  Arguments: { connector_demo: 'NotFound: Product not found.', connector_testing: 'NotFound: Product not found.' },
};

describe('isNotFound', () => {
  it('erkennt die 503 von Axon Core, wenn alle Konnektoren NotFound melden', () => {
    expect(isNotFound(new HttpError(503, 'u', unknownItem))).toBe(true);
  });
  it('bleibt beim Ausfall, wenn ein Konnektor anders antwortet', () => {
    const mixed = { ...unknownItem, Arguments: { connector_demo: 'NotFound: Product not found.', connector_testing: 'Timeout' } };
    expect(isNotFound(new HttpError(503, 'u', mixed))).toBe(false);
    expect(isNotFound(new HttpError(503, 'u', null))).toBe(false);
  });
  it('nimmt 404 und 400 als nicht gefunden', () => {
    expect(isNotFound(new HttpError(404, 'u', null))).toBe(true);
    expect(isNotFound(new HttpError(400, 'u', null))).toBe(true);
  });
  it('wiederholt nicht gefunden nie, einen Ausfall einmal', () => {
    expect(shouldRetry(0, new HttpError(503, 'u', unknownItem))).toBe(false);
    expect(shouldRetry(0, new HttpError(502, 'u', null))).toBe(true);
    expect(shouldRetry(1, new HttpError(502, 'u', null))).toBe(false);
    expect(shouldRetry(0, new TimeoutError('u', 1000))).toBe(true);
  });
});
