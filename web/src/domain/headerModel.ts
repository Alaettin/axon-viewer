import { textIn, type KpiDef, type Slot } from '@axon-viewer/shared';
import type { Submodel, SubmodelElement } from './aasTypes';
import { childPath as childPathOf, childrenOf, labelOf, semanticIdOf } from './aasHelpers';
import { readableValue } from './dataTree';
import { elementAt } from './expertModel';

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Teilmodelle zur Fundstelle: über die semanticId, ohne Angabe alle. */
function submodelsFor(submodels: Submodel[], semanticId: string): Submodel[] {
  if (!semanticId.trim()) return submodels;
  return submodels.filter((s) => same(semanticIdOf(s), semanticId) || (!!s.idShort && same(s.idShort, semanticId)));
}

/** Breitensuche: ein Treffer weiter oben gewinnt gegen einen gleichnamigen tiefer im Baum. */
function findBySemantic(list: SubmodelElement[], key: string): SubmodelElement | undefined {
  let level = list;
  while (level.length) {
    const hit = level.find((el) => same(semanticIdOf(el), key) || (!!el.idShort && same(el.idShort, key)));
    if (hit) return hit;
    level = level.flatMap(childrenOf);
  }
  return undefined;
}

/**
 * Element zu einer Fundstelle. Die Property ist eine semanticId, ein idShort (Tiefensuche)
 * oder ein idShortPath wie „AddressInformation.CityName“.
 */
export function findAasElement(submodels: Submodel[], ref: { submodel: string; property: string }): SubmodelElement | undefined {
  const key = ref.property.trim();
  if (!key) return undefined;
  const isPath = /[.[]/.test(key) && !/^(https?:|urn:|\d{4}-)/i.test(key);
  for (const sm of submodelsFor(submodels, ref.submodel)) {
    const hit = isPath ? elementAt(sm, key) : findBySemantic(sm.submodelElements ?? [], key);
    if (hit) return hit;
  }
  return undefined;
}

/**
 * Wert eines Kopf-Platzes. `auto` nimmt die eingebaute Regel, `none` blendet aus.
 * Findet die AAS nichts, greift ebenfalls die eingebaute Regel, damit der Kopf nie leer wird;
 * `waiting`: das Teilmodell der Fundstelle lädt noch, dann bleibt der Platz bis dahin leer.
 */
export function resolveSlot(slot: Slot, submodels: Submodel[], locale: string, auto: () => string | undefined, waiting = false): string | undefined {
  switch (slot.mode) {
    case 'none':
      return undefined;
    case 'fixed':
      return textIn(slot.text, locale) || auto();
    case 'aas': {
      const el = findAasElement(submodels, slot);
      return (el && readableValue(el, locale)) || (waiting ? undefined : auto());
    }
    default:
      return auto();
  }
}

export interface ResolvedKpi {
  key: string;
  value: string;
  /** eigene Bezeichnung; fehlt sie, übersetzt die Oberfläche `builtin` */
  label?: string;
  builtin?: 'documents' | 'co2' | 'protection' | 'year';
}

/** Kennzahlen aus der Konfiguration; ohne Wert entfällt eine Kennzahl. */
export function resolveKpis(
  defs: KpiDef[],
  builtins: Partial<Record<'documents' | 'co2' | 'protection' | 'year', string>>,
  submodels: Submodel[],
  locale: string,
): ResolvedKpi[] {
  const out: ResolvedKpi[] = [];
  defs.forEach((d, i) => {
    const own = textIn(d.label, locale) || undefined;
    if (d.source.type === 'aas') {
      const el = findAasElement(submodels, d.source);
      const value = el && readableValue(el, locale);
      if (value) out.push({ key: `aas-${i}`, value, label: own ?? labelOf(el, locale) });
      return;
    }
    // eine eingebaute Kennzahl nur einmal
    const value = builtins[d.source.type];
    if (value && !out.some((k) => k.builtin === d.source.type)) out.push({ key: d.source.type, value, label: own, builtin: d.source.type });
  });
  return out;
}

export interface AasPickOption {
  /** Teilmodell über seine semanticId (sonst idShort) */
  submodel: string;
  /** Property über ihre semanticId, bei Mehrdeutigkeit über den idShortPath */
  property: string;
  submodelTitle: string;
  path: string;
  value?: string;
}

/** Alle einfachen Werte eines Assets zur Auswahl im Backoffice. */
export function aasPickOptions(submodels: Submodel[], locale: string): AasPickOption[] {
  const out: AasPickOption[] = [];
  for (const sm of submodels) {
    const smKey = semanticIdOf(sm) || sm.idShort || '';
    const leaves: { el: SubmodelElement; path: string }[] = [];
    const walk = (list: SubmodelElement[], path: string, parent: SubmodelElement | null) => {
      list.forEach((el, i) => {
        const p = childPathOf(path, parent, el, i);
        const kids = childrenOf(el);
        if (kids.length) walk(kids, p, el);
        else if (['Property', 'MultiLanguageProperty', 'Range'].includes(el.modelType)) leaves.push({ el, path: p });
      });
    };
    walk(sm.submodelElements ?? [], '', null);
    const count = new Map<string, number>();
    for (const { el } of leaves) {
      const s = semanticIdOf(el);
      if (s) count.set(s.toLowerCase(), (count.get(s.toLowerCase()) ?? 0) + 1);
    }
    for (const { el, path } of leaves) {
      const s = semanticIdOf(el);
      // Die Suche nimmt den ersten Treffer; mehrdeutige semanticIds deshalb über den Pfad
      const unique = !!s && count.get(s.toLowerCase()) === 1;
      out.push({ submodel: smKey, property: unique ? s : path, submodelTitle: sm.idShort ?? smKey, path, value: readableValue(el, locale) });
    }
  }
  return out;
}
