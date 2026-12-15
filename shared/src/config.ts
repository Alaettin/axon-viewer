import { z } from 'zod';

/** Schriften, die das Backoffice anbietet. Arial ist eine Systemschrift, alle anderen kommen von Google Fonts. */
export const FONTS = ['Raleway', 'Inter', 'Open Sans', 'Roboto', 'Source Sans 3', 'IBM Plex Sans', 'Poppins', 'Arial'] as const;
export const SYSTEM_FONTS: readonly string[] = ['Arial'];
export const HEADING_WEIGHTS = ['600', '700', '800', '900'] as const;
export const RADII = ['0', '4', '8', '16'] as const;
export const BUTTON_SHAPES = ['square', 'round', 'pill'] as const;
export const SHADOWS = ['flat', 'soft', 'lift'] as const;

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Farbe als #RRGGBB');

export const brandingSchema = z.object({
  /** Kennung der Vorlage, von der die Werte stammen; null bei eigener Gestaltung. */
  preset: z.string().nullable(),
  primary: hex,
  hero: hex,
  bg: hex,
  text: hex,
  link: hex,
  font: z.enum(FONTS),
  headingWeight: z.enum(HEADING_WEIGHTS),
  radius: z.enum(RADII),
  buttonShape: z.enum(BUTTON_SHAPES),
  shadow: z.enum(SHADOWS),
  /** Dateinamen in der Upload-Ablage oder null. */
  logo: z.string().nullable(),
  logoDark: z.string().nullable(),
  favicon: z.string().nullable(),
});

export const serverSchema = z.object({
  /** Base URL der Axon-Core-Instanz, z. B. https://rc.test.dti.neoception.dev/ */
  baseUrl: z.string(),
  /** Kennung der Verwaltungsschale mit Platzhalter {itemId}. */
  aasIdTemplate: z.string(),
  /** Item-ID für den Verbindungstest im Backoffice. */
  testItemId: z.string(),
});

export const viewsSchema = z
  .object({
    standard: z.boolean(),
    expert: z.boolean(),
    poweredBy: z.boolean(),
  })
  .refine((v) => v.standard || v.expert, { message: 'Mindestens eine Ansicht muss eingeschaltet sein' });

export const viewerConfigSchema = z.object({
  server: serverSchema,
  branding: brandingSchema,
  views: viewsSchema,
});

export type Branding = z.infer<typeof brandingSchema>;
export type ServerSettings = z.infer<typeof serverSchema>;
export type ViewSettings = z.infer<typeof viewsSchema>;
export type ViewerConfig = z.infer<typeof viewerConfigSchema>;
export type FontName = (typeof FONTS)[number];

/** Was der Dienst speichert und dem Backoffice zeigt. */
export interface ConfigDocument {
  draft: ViewerConfig;
  published: ViewerConfig | null;
  updatedAt: string | null;
  publishedAt: string | null;
}

/** Ob der Entwurf von der veröffentlichten Fassung abweicht. */
export function hasUnpublishedChanges(doc: ConfigDocument): boolean {
  return doc.published === null || JSON.stringify(doc.draft) !== JSON.stringify(doc.published);
}
