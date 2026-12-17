import { shallowRef } from 'vue';
import type { CallRecord } from '../api/httpClient';

export interface LoggedCall extends CallRecord {
  n: number;
  at: Date;
  /** Base64url-Teile des Pfads als Klartext, z. B. die Teilmodell-ID */
  decoded: string;
}

const MAX = 200;
let counter = 0;

/** Aufrufe an Axon Core seit dem Laden der Seite, neueste zuerst. Angezeigt vom versteckten Aufrufprotokoll. */
export const callLog = shallowRef<LoggedCall[]>([]);

function fromBase64Url(s: string): string | null {
  if (!/^[A-Za-z0-9_-]{8,}$/.test(s)) return null;
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
    const text = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    return /^[\x20-\x7e\u00a0-\uffff]+$/.test(text) ? text : null;
  } catch {
    return null;
  }
}

/** Segmente nach diesen Pfadteilen und diese Parameter tragen Base64url-Kennungen (AAS Part 2). */
const ID_AFTER = new Set(['shells', 'submodels']);
const ID_PARAMS = new Set(['aasIds', 'submodelIds']);

const shown = (raw: string) => {
  const d = fromBase64Url(raw);
  return d ? `{${d}}` : raw;
};

/** Pfad mit dekodierten Kennungen: /submodels/aHR0…/x → /submodels/{https://…}/x */
export function decodePath(path: string): string {
  const [p, q] = path.split('?');
  const segs = p!.split('/');
  const out = segs.map((seg, i) => (ID_AFTER.has(segs[i - 1] ?? '') ? shown(seg) : decodeURIComponent(seg))).join('/');
  if (!q) return out;
  const params = [...new URLSearchParams(q)].map(([k, v]) => `${k}=${ID_PARAMS.has(k) ? shown(v) : v}`);
  return `${out}?${params.join('&')}`;
}

export function logCall(rec: CallRecord) {
  const entry: LoggedCall = { ...rec, n: ++counter, at: new Date(), decoded: decodePath(rec.path) };
  callLog.value = [entry, ...callLog.value].slice(0, MAX);
}

export function clearCallLog() {
  callLog.value = [];
}
