import {
  assemblePassport,
  dppFromConfig,
  dppFromSubmodel,
  dtiIds,
  inContent,
  isDppMetadataHint,
  refId,
  resolveIdDomain,
  semanticIdOf,
  submodelName,
  type DppMeta,
  type Representation,
  type Submodel,
  type ViewerConfig,
} from '@axon-viewer/shared';
import { AxonError, createAxonClient, type FetchImpl } from './axonClient';

/** Gleichzeitige Aufrufe an Axon Core je Anfrage; Axon braucht je Aufruf bis zu 25 s. */
export const AXON_CONCURRENCY = 5;

/** Fehler der DPP-API, der eine Antwort nach EN 18222, 7.2 wird. */
export class DppError extends Error {
  constructor(
    readonly status: 400 | 404 | 500 | 502,
    message: string,
  ) {
    super(message);
  }
}

/** Führt fn für alle Einträge aus, höchstens limit gleichzeitig; Reihenfolge der Ergebnisse wie die Eingabe. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

export interface Passport {
  meta: DppMeta;
  /** nur mit Darstellung: der vollständige Pass in dieser Form */
  document?: Record<string, unknown>;
}

/**
 * Baut den Pass eines Items so wie die DPP-Ansicht der App: Schale über die AAS-ID aus ID-Domain und
 * Item-ID, Metadaten aus dem Backoffice oder aus dem Teilmodell DppMetadata, dazu die Inhalts-Teilmodelle.
 */
export async function passportForItem(
  config: ViewerConfig | null,
  itemId: string,
  origin: string,
  fetchImpl: FetchImpl,
  /** null: nur die Metadaten, ohne Inhalte zu laden */
  representation: Representation | null,
): Promise<Passport> {
  if (!config?.server.baseUrl.trim()) throw new DppError(500, 'No AAS server is configured.');
  const idDomain = resolveIdDomain(config.server.idDomain, origin);
  const axon = createAxonClient(config.server.baseUrl, fetchImpl);

  try {
    const shell = await axon.shell(dtiIds(idDomain, itemId).aasId);
    const refs = (shell.submodels ?? []).flatMap((ref) => {
      const id = refId(ref);
      return id ? [{ id, name: submodelName(id), semanticId: ref.referredSemanticId?.keys?.[0]?.value ?? '' }] : [];
    });

    const { source, metadataSemanticId } = config.dpp;
    const isMeta = (r: (typeof refs)[number]) => isDppMetadataHint(r, metadataSemanticId);
    const ref = source === 'backoffice' ? undefined : refs.find(isMeta);
    if (source === 'submodel' && !ref) throw new DppError(404, 'No digital product passport exists for this product.');
    // „auto“: ohne Teilmodell (oder wenn es fehlt) gelten die Angaben aus dem Backoffice; ein Ausfall von Axon bricht ab
    const fromSubmodel = ref
      ? await axon.submodel(ref.id).catch((e: unknown) => (source === 'auto' && e instanceof AxonError && e.kind === 'notFound' ? null : Promise.reject(e)))
      : null;
    const meta: DppMeta = fromSubmodel ? dppFromSubmodel(fromSubmodel) : dppFromConfig(config.dpp, shell, itemId, idDomain);
    if (!representation) return { meta };

    // Inhalte laut referredSemanticId; Referenzen ohne sie werden geladen und nach ihrer semanticId gefiltert
    const wanted = refs.filter((r) => !isMeta(r) && (r.semanticId ? inContent(r.semanticId, meta.contentIds) : true));
    // Ein fehlendes Inhalts-Teilmodell lässt nur seinen Abschnitt weg; ein Ausfall von Axon bricht ab
    const loaded = await mapLimit(wanted, AXON_CONCURRENCY, (r) =>
      axon.submodel(r.id).catch((e: unknown) => (e instanceof AxonError && e.kind === 'notFound' ? null : Promise.reject(e))),
    );
    const content = loaded.filter((sm): sm is Submodel => !!sm && inContent(semanticIdOf(sm), meta.contentIds));
    return { meta, document: assemblePassport(meta, content, axon.baseUrl, representation, config.dpp.languageTags) };
  } catch (e) {
    if (e instanceof AxonError) throw new DppError(e.kind === 'notFound' ? 404 : 502, e.kind === 'notFound' ? 'No digital product passport exists for this product.' : e.message);
    throw e;
  }
}
