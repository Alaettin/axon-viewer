import { createReadStream, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { timingSafeEqual, createHash, randomBytes } from 'node:crypto';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import fastifyJwt from '@fastify/jwt';
import fastifyMultipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import { publishProblems, viewerConfigSchema, type ConfigDocument } from '@axon-viewer/shared';
import type { Env } from './env';
import { ConfigStore } from './store';

export const UPLOAD_SLOTS = ['logo', 'logoDark', 'favicon'] as const;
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
}

export async function buildApp({ env, logger = false }: BuildOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger, bodyLimit: 256 * 1024 });
  const store = new ConfigStore(env.dataDir);

  await app.register(fastifyJwt, { secret: env.jwtSecret, sign: { expiresIn: TOKEN_TTL } });
  await app.register(fastifyMultipart, { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } });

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
        branding: { ...parsed.data.branding, logo: current.branding.logo, logoDark: current.branding.logoDark, favicon: current.branding.favicon },
      };
      return store.saveDraft(draft);
    });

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
    await app.register(fastifyStatic, { root: env.webDist, wildcard: false });
    app.setNotFoundHandler((req, reply) => {
      if (req.method === 'GET' && !req.url.startsWith('/api/')) return reply.sendFile('index.html');
      return reply.code(404).send({ error: 'Nicht gefunden' });
    });
  }

  return app;
}
