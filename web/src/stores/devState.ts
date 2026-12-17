import { shallowRef } from 'vue';
import type { TileKind } from '@axon-viewer/shared';

export interface DevSubmodel {
  id: string;
  name: string;
  semanticId: string;
  kind: TileKind | null;
  /** wofür der Kopf das Teilmodell braucht; leer: gar nicht */
  headerUses: string[];
  state: 'idle' | 'loading' | 'loaded' | 'error';
  error?: string;
}

export interface DevSnapshot {
  itemId: string;
  baseUrl: string;
  idDomain: string;
  shellId: string;
  loading: 'eager' | 'onDemand';
  layout: 'tiles' | 'list';
  headerVariant: string;
  submodels: DevSubmodel[];
}

/** Was die gerade offene Produktseite lädt, für den Entwicklermodus; null außerhalb einer Produktseite. */
export const devState = shallowRef<DevSnapshot | null>(null);
