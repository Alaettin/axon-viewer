/**
 * Metadaten des digitalen Produktpasses nach IDTA 02099-1 („Digital Product Passport, Part 1: Metadata“),
 * entweder aus dem Teilmodell DppMetadata des Assets oder für alle Assets aus dem Backoffice.
 */
import { DPP_SEMANTIC_ID, type DppSettings } from './config';
import { dtiIds } from './aasId';
import type { AssetAdministrationShell, Submodel, SubmodelElement } from './aasTypes';
import { childrenOf, semanticIdOf } from './aasHelpers';

export type Granularity = 'Model' | 'Batch' | 'Item';

export interface DppMeta {
  /** digitalProductPassportId */
  passportId: string;
  /** uniqueProductIdentifier */
  productId: string;
  /** granularity; leer, wenn nicht bestimmbar */
  granularity: Granularity | '';
  /** dppSchemaVersion */
  schemaVersion: string;
  /** dppStatus */
  status: string;
  /** lastUpdate als ISO-Zeitstempel; leer, wenn nicht angegeben */
  lastUpdate: string;
  /** economicOperatorId */
  operatorId: string;
  /** facilityId (optional) */
  facilityId: string;
  /** contentSpecificationIds: semanticIds der Teilmodelle, die den Pass bilden */
  contentIds: string[];
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\/+$/, '');

/** Ob die semanticId die des DppMetadata-Teilmodells ist (expected: die im Backoffice eingestellte). */
export function isDppSemanticId(semanticId: string, expected: string = DPP_SEMANTIC_ID): boolean {
  return !!semanticId && norm(semanticId) === norm(expected);
}

/** Ob ein Teilmodell der Schale das DppMetadata ist: per semanticId, ohne sie per Name. */
export function isDppMetadataHint(h: { semanticId: string; name: string }, expected: string = DPP_SEMANTIC_ID): boolean {
  return h.semanticId ? isDppSemanticId(h.semanticId, expected) : /^dpp_?metadata$/i.test(h.name);
}

/** Ob eine semanticId zu den Inhalten des Passes gehört. */
export function inContent(semanticId: string, contentIds: string[]): boolean {
  return !!semanticId && contentIds.some((c) => norm(c) === norm(semanticId));
}

/** assetKind der AAS auf die Granularität der Norm (IDTA 02099-1, Tabelle 2). */
export function granularityOf(assetKind: string | undefined): Granularity | '' {
  switch (assetKind) {
    case 'Instance':
      return 'Item';
    case 'Type':
      return 'Model';
    case 'Batch':
      return 'Batch';
    default:
      return '';
  }
}

const GRANULARITIES: Granularity[] = ['Model', 'Batch', 'Item'];

/** Datum JJJJ-MM-TT aus dem Backoffice als UTC-Zeitstempel, wie EN 18223 ihn verlangt. */
export function lastUpdateOf(date: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T00:00:00Z` : '';
}

/** Für alle Assets aus dem Backoffice: Kennungen aus Item-ID und Schale, der Rest wie eingetragen. */
export function dppFromConfig(dpp: DppSettings, shell: AssetAdministrationShell | undefined, itemId: string, idDomain: string): DppMeta {
  const ids = dtiIds(idDomain, itemId);
  return {
    passportId: ids.dppId,
    productId: shell?.assetInformation.globalAssetId?.trim() || ids.assetId,
    granularity: granularityOf(shell?.assetInformation.assetKind),
    schemaVersion: dpp.schemaVersion.trim(),
    status: dpp.status.trim(),
    lastUpdate: lastUpdateOf(dpp.lastUpdate),
    operatorId: dpp.economicOperatorId.trim(),
    facilityId: dpp.facilityId.trim(),
    contentIds: dpp.contentSpecificationIds,
  };
}

/** Element per idShort, ersatzweise per semanticId https://admin-shell.io/idta/cds/<idShort>/1 */
function field(list: SubmodelElement[], idShort: string): SubmodelElement | undefined {
  const lower = idShort.toLowerCase();
  const sem = norm(`https://admin-shell.io/idta/cds/${idShort}/1`);
  return list.find((e) => e.idShort?.toLowerCase() === lower) ?? list.find((e) => norm(semanticIdOf(e)) === sem);
}

const text = (el: SubmodelElement | undefined) => (el && el.modelType === 'Property' && typeof el.value === 'string' ? el.value.trim() : '');

/** Reines Datum aus dem Teilmodell wird zum UTC-Zeitstempel; alles andere bleibt, wie es eingetragen ist. */
const timestamp = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? lastUpdateOf(s) : s);

/** Aus dem Teilmodell DppMetadata; fehlende Angaben bleiben leer. */
export function dppFromSubmodel(sm: Submodel): DppMeta {
  const list = sm.submodelElements ?? [];
  const gran = text(field(list, 'granularity'));
  const listEl = field(list, 'contentSpecificationIds');
  const contentIds = listEl ? childrenOf(listEl).map(text).filter(Boolean) : [];
  return {
    passportId: text(field(list, 'digitalProductPassportId')),
    productId: text(field(list, 'uniqueProductIdentifier')),
    granularity: GRANULARITIES.find((g) => g.toLowerCase() === gran.toLowerCase()) ?? '',
    schemaVersion: text(field(list, 'dppSchemaVersion')),
    status: text(field(list, 'dppStatus')),
    lastUpdate: timestamp(text(field(list, 'lastUpdate'))),
    operatorId: text(field(list, 'economicOperatorId')),
    facilityId: text(field(list, 'facilityId')),
    contentIds,
  };
}
