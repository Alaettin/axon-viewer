import type { Composer } from 'vue-i18n';
import type { Field } from '../../../domain/standardModel';

/** Bezeichnung eines Typenschildfelds: Übersetzung über den Schlüssel, sonst die Bezeichnung aus der AAS. */
export const fieldLabel = (i18n: Pick<Composer, 't' | 'te'>, f: Field) => f.label ?? (i18n.te(`standard.field.${f.key}`) ? i18n.t(`standard.field.${f.key}`) : f.key);

/** Kennungen in Festbreitenschrift */
export const MONO_FIELDS = new Set(['serial', 'articleNumber', 'orderCode', 'productType', 'batch', 'facility']);
