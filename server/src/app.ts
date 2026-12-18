import { createReadStream, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { timingSafeEqual, createHash, randomBytes } from 'node:crypto';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import fastifyJwt from '@fastify/jwt';
import fastifyMultipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import { customPresetSchema, isBuiltinPreset, presetInputSchema, publishProblems, viewerConfigSchema, type ConfigDocument } from '@axon-viewer/shared';
import type { FetchImpl } from './axonClient';
import { dppApi } from './dppApi';
import { createFontCatalog, googleFontSource, type FontSource } from './fonts';
import type { Env } from './env';
import { ConfigStore } from './store';

export const UPLOAD_SLOTS = ['logo', 'logoDark', 'favicon', 'banner'] as const;
type UploadSlot = (typeof UPLOAD_SLOTS)[number];

const UPLOAD_TYPES: Record<string, string> = {
  'image/svg+xml': 'svg',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
};
const MIME_BY_EXT: Record<string, string> = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', ico: 'image/x-icon' };
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const TOKEN_TTL = '12h';

/** Vergleich in konstanter Zeit, auch bei unterschiedlicher Länge. */
function sameSecret(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

function publicView(doc: ConfigDocument) {
  return { config: doc.published, publishedAt: doc.publishedAt };
}

export interface BuildOptions {
  env: Env;
  logger?: boolean;
  /** Quelle der Google-Schriftliste; Tests setzen eine eigene ein */
  fontSource?: FontSource;
  /** Abruf bei Axon Core für die DPP-API; Tests setzen eine Attrappe ein */
  fetchImpl?: FetchImpl;
}

export async function buildApp({ env, logger = false, fontSource = googleFontSource, fetchImpl = (url, init) => fetch(url, init) }: BuildOptions): Promise<FastifyInstance> {
  const fontCatalog = createFontCatalog(fontSource);
  const app = Fastify({ logger, bodyLimit: 256 * 1024, trustProxy: true });
  const store = new ConfigStore(env.dataDir);

  await app.register(fastifyJwt, { secret: env.jwtSecret, sign: { expiresIn: TOKEN_TTL } });
  await app.register(fastifyMultipart, { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } });

  // OpenAPI nur für die DPP-API (EN 18222); Routen ohne Tag, also /api/*, bleiben draußen
  await app.register(fastifySwagger, {
    openapi: {
      info: { title: 'DPP API (EN 18222)', version: '1.0.0', description: 'Mandatory read methods of EN 18222:2026, clause 4.1. Passports are composed from the AAS server and the published configuration, in the compressed representation of EN 18223.' },
    },
    hideUntagged: true,
  });
  await app.register(fastifySwaggerUi, { routePrefix: '/swagger' });
  await app.register(dppApi, { store, fetchImpl });

  const requireAdmin = async (req: FastifyRequest, reply: FastifyReply) => {
    try {
      await req.jwtVerify();
    } catch {
      return reply.code(401).send({ error: 'Anmeldung erforderlich' });
    }
  };

  app.get('/api/health', async () => ({ ok: true }));

  // Anmeldung gegen den einen Zugang aus .env
  app.post<{ Body: { username?: unknown; password?: unknown } }>('/api/auth/login', async (req, reply) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      return reply.code(400).send({ error: 'Benutzername und Passwort angeben' });
    }
    const ok = sameSecret(username, env.adminUser) && sameSecret(password, env.adminPassword);
    if (!ok) return reply.code(401).send({ error: 'Benutzername oder Passwort falsch' });
    const token = app.jwt.sign({ sub: username, name: username, role: 'admin' });
    return { token };
  });

  // Öffentlich: nur die veröffentlichte Fassung
  app.get('/api/config', async (_req, reply) => {
    reply.header('Cache-Control', 'no-cache');
    return publicView(store.read());
  });

  app.register(async (admin) => {
    admin.addHook('onRequest', requireAdmin);

    admin.get('/api/admin/config', async () => store.read());

    admin.put<{ Body: unknown }>('/api/admin/config', async (req, reply) => {
      const parsed = viewerConfigSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Ungültige Konfiguration', issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) });
      }
      const current = store.read().draft;
      // Dateien ändert nur der Upload-Weg, nie das Formular
      const draft = {
        ...parsed.data,
        branding: {
          ...parsed.data.branding,
          logo: current.branding.logo,
          logoDark: current.branding.logoDark,
          favicon: current.branding.favicon,
          banner: current.branding.banner,
        },
      };
      return store.saveDraft(draft);
    });

    // Eigene Vorlagen: gleicher Name überschreibt, mitgelieferte bleiben unberührt
    admin.post<{ Body: unknown }>('/api/admin/presets', async (req, reply) => {
      const parsed = presetInputSchema.safeParse(req.body);
      if (!parsed.success) return reply.code(400).send({ error: 'Ungültige Vorlage', issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) });
      const doc = store.read();
      const existing = doc.presets.find((p) => p.name.toLowerCase() === parsed.data.name.toLowerCase());
      const preset = customPresetSchema.parse({ id: existing?.id ?? `c-${randomBytes(6).toString('hex')}`, ...parsed.data });
      const presets = existing ? doc.presets.map((p) => (p.id === existing.id ? preset : p)) : [...doc.presets, preset];
      if (presets.length > 50) return reply.code(400).send({ error: 'Höchstens 50 eigene Vorlagen' });
      return store.savePresets(presets);
    });

    admin.delete<{ Params: { id: string } }>('/api/admin/presets/:id', async (req, reply) => {
      if (isBuiltinPreset(req.params.id)) return reply.code(400).send({ error: 'Mitgelieferte Vorlagen lassen sich nicht löschen' });
      const doc = store.read();
      if (!doc.presets.some((p) => p.id === req.params.id)) return reply.code(404).send({ error: 'Vorlage nicht gefunden' });
      return store.savePresets(doc.presets.filter((p) => p.id !== req.params.id));
    });

    admin.get('/api/admin/fonts', async () => fontCatalog());

    admin.post('/api/admin/publish', async (_req, reply) => {
      const doc = store.read();
      const problems = publishProblems(doc.draft);
      if (problems.length) return reply.code(422).send({ error: 'Nicht veröffentlicht', issues: problems });
      return store.publish();
    });

    admin.post<{ Params: { slot: string } }>('/api/admin/uploads/:slot', async (req, reply) => {
      const slot = req.params.slot as UploadSlot;
      if (!UPLOAD_SLOTS.includes(slot)) return reply.code(404).send({ error: 'Unbekanntes Feld' });
      const file = await req.file();
      if (!file) return reply.code(400).send({ error: 'Keine Datei' });
      const ext = UPLOAD_TYPES[file.mimetype];
      if (!ext) return reply.code(415).send({ error: 'Nur SVG, PNG, JPG, WebP oder ICO' });
      const buffer = await file.toBuffer();
      if (file.file.truncated) return reply.code(413).send({ error: 'Datei größer als 2 MB' });
      const name = `${slot}-${Date.now()}-${randomBytes(4).toString('hex')}.${ext}`;
      writeFileSync(join(store.uploadDir, name), buffer);
      const doc = store.read();
      const old = doc.draft.branding[slot];
      const saved = store.saveDraft({ ...doc.draft, branding: { ...doc.draft.branding, [slot]: name } });
      if (old) store.removeUnreferencedUploads(saved, [old]);
      return saved;
    });

    admin.delete<{ Params: { slot: string } }>('/api/admin/uploads/:slot', async (req, reply) => {
      const slot = req.params.slot as UploadSlot;
      if (!UPLOAD_SLOTS.includes(slot)) return reply.code(404).send({ error: 'Unbekanntes Feld' });
      const doc = store.read();
      const old = doc.draft.branding[slot];
      const saved = store.saveDraft({ ...doc.draft, branding: { ...doc.draft.branding, [slot]: null } });
      if (old) store.removeUnreferencedUploads(saved, [old]);
      return saved;
    });
  });

  // Hochgeladene Bilder. SVG kann Skript enthalten, daher eine strenge CSP für direkte Aufrufe.
  app.get<{ Params: { name: string } }>('/api/uploads/:name', async (req, reply) => {
    const { name } = req.params;
    if (!/^[A-Za-z]+-\d+-[0-9a-f]{8}\.(svg|png|jpg|webp|ico)$/.test(name)) return reply.code(404).send({ error: 'Nicht gefunden' });
    const path = join(store.uploadDir, name);
    if (!existsSync(path)) return reply.code(404).send({ error: 'Nicht gefunden' });
    const ext = name.split('.').pop()!;
    reply
      .header('Content-Type', MIME_BY_EXT[ext]!)
      .header('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox")
      .header('X-Content-Type-Options', 'nosniff')
      .header('Cache-Control', 'public, max-age=31536000, immutable');
    return reply.send(createReadStream(path));
  });

  // Gebautes Frontend, alle übrigen GET-Pfade gehen an die Single-Page-App
  if (existsSync(join(env.webDist, 'index.html'))) {
    // wildcard: true liest Dateien bei jedem Aufruf; nach einem neuen Build sind neue Chunks ohne Neustart da
    await app.register(fastifyStatic, { root: env.webDist, wildcard: true });
    app.setNotFoundHandler((req, reply) => {
      if (req.method === 'GET' && !req.url.startsWith('/api/') && !req.url.startsWith('/v1/')) return reply.sendFile('index.html');
      return reply.code(404).send({ error: 'Nicht gefunden' });
    });
  }

  return app;
}
