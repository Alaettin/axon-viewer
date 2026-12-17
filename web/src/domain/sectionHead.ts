import { textIn, type SectionHead } from '@axon-viewer/shared';

/** Überschrift über den Teilmodellen: eigener Text aus dem Backoffice, sonst der Standardtext der Sprache. */
export function sectionHeadText(head: SectionHead, locale: string, t: (key: string) => string): { eyebrow: string; title: string } {
  return {
    eyebrow: textIn(head.eyebrow, locale) || t('standard.glance'),
    title: textIn(head.title, locale) || t('standard.glanceTitle'),
  };
}
