import { mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { customPresetSchema, defaultConfig, viewerConfigSchema, type ConfigDocument, type CustomPreset, type ViewerConfig } from '@axon-viewer/shared';

const FILE = 'config.json';
/** Frische Uploads bleiben liegen: sie können noch auf ihr Speichern in einem anderen Tab warten */
const KEEP_FRESH_MS = 60 * 60 * 1000;

export function uploadsOf(cfg: ViewerConfig): string[] {
  return [cfg.branding.logo, cfg.branding.logoDark, cfg.branding.favicon, cfg.branding.banner].filter((f): f is string => !!f);
}

/**
 * Hält die Konfiguration als eine JSON-Datei im Datenordner. Geschrieben wird erst in eine
 * Nachbardatei und dann umbenannt, damit ein Abbruch nie eine halbe Datei hinterlässt.
 */
export class ConfigStore {
  readonly uploadDir: string;
  private readonly file: string;

  constructor(private readonly dataDir: string) {
    this.uploadDir = join(dataDir, 'uploads');
    this.file = join(dataDir, FILE);
    mkdirSync(this.uploadDir, { recursive: true });
  }

  read(): ConfigDocument {
    if (!existsSync(this.file)) {
      return { draft: defaultConfig(), published: null, updatedAt: null, publishedAt: null, presets: [] };
    }
    const raw = JSON.parse(readFileSync(this.file, 'utf8')) as ConfigDocument;
    return {
      draft: viewerConfigSchema.parse(raw.draft),
      published: raw.published ? viewerConfigSchema.parse(raw.published) : null,
      updatedAt: raw.updatedAt ?? null,
      publishedAt: raw.publishedAt ?? null,
      presets: customPresetSchema.array().parse(raw.presets ?? []),
    };
  }

  private write(doc: ConfigDocument): ConfigDocument {
    const tmp = `${this.file}.tmp`;
    writeFileSync(tmp, JSON.stringify(doc, null, 2), 'utf8');
    renameSync(tmp, this.file);
    return doc;
  }

  /** Speichern heißt live: Entwurf und veröffentlichte Fassung sind danach gleich. */
  apply(cfg: ViewerConfig): ConfigDocument {
    const now = new Date().toISOString();
    const result = this.write({ ...this.read(), draft: cfg, published: structuredClone(cfg), updatedAt: now, publishedAt: now });
    this.removeUnreferencedUploads(result);
    return result;
  }

  savePresets(presets: CustomPreset[]): ConfigDocument {
    return this.write({ ...this.read(), presets });
  }

  /** Löscht hochgeladene Dateien, auf die keine Fassung zeigt und die älter als eine Stunde sind. */
  removeUnreferencedUploads(doc: ConfigDocument, now = Date.now()): void {
    const inUse = new Set<string>();
    for (const cfg of [doc.draft, doc.published]) if (cfg) for (const f of uploadsOf(cfg)) inUse.add(f);
    for (const name of readdirSync(this.uploadDir)) {
      const path = join(this.uploadDir, name);
      if (!inUse.has(name) && now - statSync(path).mtimeMs > KEEP_FRESH_MS) unlinkSync(path);
    }
  }
}
