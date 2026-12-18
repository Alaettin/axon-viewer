import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { itemIdFromDppId, itemIdFromProductId } from '@axon-viewer/shared';
import type { FetchImpl } from './axonClient';
import { AXON_CONCURRENCY, DppError, mapLimit, passportForItem } from './dppService';
import type { ConfigStore } from './store';

/**
 * DPP-API nach EN 18222:2026, die drei unbedingten Pflichtaufrufe aus Abschnitt 4.1 mit den REST-Pfaden
 * aus 8.2. Der Pass entsteht wie in der DPP-Ansicht der App aus Axon Core und der veröffentlichten
 * Konfiguration, in der kompakten Form von EN 18223.
 */

type StatusCode = 'ClientErrorBadRequest' | 'ClientErrorResourceNotFound' | 'ServerInternalError' | 'ServerNotImplemented' | 'ServerErrorBadGateway';

const CODE_BY_STATUS: Record<number, StatusCode> = {
  400: 'ClientErrorBadRequest',
  404: 'ClientErrorResourceNotFound',
  500: 'ServerInternalError',
  501: 'ServerNotImplemented',
  502: 'ServerErrorBadGateway',
};

/** Höchstzahl der Produktkennungen in ReadDPPIdsByProductIds; jede kostet Aufrufe an Axon Core. */
export const MAX_PRODUCT_IDS = 100;

/** Result-Objekt aus Abschnitt 7.2 */
function result(code: StatusCode, text: string) {
  return { messages: [{ messageType: 'Error', code, text, timestamp: new Date().toISOString() }] };
}

function fail(reply: FastifyReply, status: number, text: string) {
  return reply.code(status).send(result(CODE_BY_STATUS[status] ?? 'ServerInternalError', text));
}

/** Kennungen vergleichen: Leerraum, abschließender Schrägstrich und Prozentkodierung zählen nicht. */
function sameId(a: string, b: string): boolean {
  const n = (s: string) => {
    const t = s.trim().replace(/\/+$/, '');
    try {
      return decodeURIComponent(t);
    } catch {
      return t;
    }
  };
  return !!a && n(a) === n(b);
}

const resultSchema = {
  type: 'object',
  description: 'Result object (EN 18222, 7.2)',
  properties: {
    messages: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          messageType: { type: 'string', enum: ['Info', 'Warning', 'Error', 'Exception'] },
          code: { type: 'string' },
          text: { type: 'string' },
          correlationId: { type: 'string' },
          timestamp: { type: 'string', format: 'date-time' },
        },
      },
    },
  },
};

const passportSchema = {
  type: 'object',
  additionalProperties: true,
  description:
    'Digital product passport per EN 18223, compressed representation: the header attributes, then one object per content specification id holding the data of that content.',
  properties: {
    digitalProductPassportId: { type: 'string' },
    uniqueProductIdentifier: { type: 'string' },
    granularity: { type: 'string', enum: ['Model', 'Batch', 'Item', ''] },
    dppSchemaVersion: { type: 'string' },
    dppStatus: { type: 'string' },
    lastUpdated: { type: 'string', description: 'UTC timestamp per ISO 8601-1' },
    economicOperatorId: { type: 'string' },
    facilityId: { type: 'string' },
    contentSpecificationIds: { type: 'array', items: { type: 'string' } },
  },
  example: {
    digitalProductPassportId: 'https://viewer.example.org/dpp?itemId=4711',
    uniqueProductIdentifier: 'https://viewer.example.org/4711',
    granularity: 'Item',
    dppSchemaVersion: 'ENXXX:v1.0',
    dppStatus: 'Active',
    lastUpdated: '2026-12-01T00:00:00Z',
    economicOperatorId: 'gxx:ppp456789',
    contentSpecificationIds: ['https://admin-shell.io/idta/nameplate/3/0/Nameplate'],
    'https://admin-shell.io/idta/nameplate/3/0/Nameplate': { ManufacturerName: [{ value: 'Example Ltd.', language: 'en' }] },
  },
};

const errors = {
  400: { ...resultSchema, description: 'ClientErrorBadRequest' },
  404: { ...resultSchema, description: 'ClientErrorResourceNotFound: no passport for this identifier' },
  500: { ...resultSchema, description: 'ServerInternalError, e.g. no AAS server configured' },
  501: { ...resultSchema, description: 'ServerNotImplemented: representation=full is not supported' },
  502: { ...resultSchema, description: 'ServerErrorBadGateway: the AAS server failed or did not answer in time' },
};

const representationQuery = {
  type: 'object',
  properties: {
    representation: {
      type: 'string',
      enum: ['compressed', 'full'],
      default: 'compressed',
      description: 'compressed (EN 18223, 5.2) is supported; full returns 501',
    },
  },
};

const TAGS = ['DPP Life Cycle API'];

export interface DppApiOptions {
  store: ConfigStore;
  fetchImpl: FetchImpl;
}

/** Eigene Adresse des Viewers; gilt als ID-Domain, solange keine eingetragen ist (wie in der App). */
const originOf = (req: FastifyRequest) => `${req.protocol}://${req.host}`;

export async function dppApi(app: FastifyInstance, { store, fetchImpl }: DppApiOptions) {
  app.setErrorHandler((err: { validation?: unknown; message: string; statusCode?: number }, _req, reply) => {
    if (err.validation || err.statusCode === 400 || err.statusCode === 415) return fail(reply, 400, err.message);
    if (err instanceof DppError) return fail(reply, err.status, err.message);
    app.log.error(err);
    return fail(reply, 500, 'Unexpected error.');
  });

  const config = () => store.read().published;

  /** Pass eines Items bauen und prüfen, dass er zu der angefragten Kennung gehört. */
  async function passportFor(req: FastifyRequest, itemId: string | null, matches: (meta: { passportId: string; productId: string }) => boolean) {
    if (!itemId) throw new DppError(404, 'No digital product passport exists for this identifier.');
    const p = await passportForItem(config(), itemId, originOf(req), fetchImpl, true);
    if (!matches(p.meta)) throw new DppError(404, 'No digital product passport exists for this identifier.');
    return p.document!;
  }

  const notFull = (req: FastifyRequest<{ Querystring: { representation?: string } }>, reply: FastifyReply) =>
    req.query.representation === 'full' ? fail(reply, 501, 'representation=full is not implemented; use compressed.') : null;

  app.get<{ Params: { dppId: string }; Querystring: { representation?: string } }>(
    '/v1/dpps/:dppId',
    {
      schema: {
        tags: TAGS,
        operationId: 'ReadDPPById',
        summary: 'ReadDPPById',
        description: 'EN 18222, 4.2: returns the passport for a known passport identifier.',
        params: {
          type: 'object',
          required: ['dppId'],
          properties: { dppId: { type: 'string', description: 'Digital product passport identifier, percent-encoded' } },
        },
        querystring: representationQuery,
        response: { 200: { ...passportSchema, description: 'The passport' }, ...errors },
      },
    },
    async (req, reply) => {
      const stop = notFull(req, reply);
      if (stop) return stop;
      const { dppId } = req.params;
      return passportFor(req, itemIdFromDppId(dppId), (m) => sameId(m.passportId, dppId));
    },
  );

  app.get<{ Params: { productId: string }; Querystring: { representation?: string } }>(
    '/v1/dppsByProductId/:productId',
    {
      schema: {
        tags: TAGS,
        operationId: 'ReadDPPByProductId',
        summary: 'ReadDPPByProductId',
        description: 'EN 18222, 4.3: returns the current passport, latest version, for a unique product identifier (EN 18219).',
        params: {
          type: 'object',
          required: ['productId'],
          properties: { productId: { type: 'string', description: 'Unique product identifier, percent-encoded' } },
        },
        querystring: representationQuery,
        response: { 200: { ...passportSchema, description: 'The latest version of the passport' }, ...errors },
      },
    },
    async (req, reply) => {
      const stop = notFull(req, reply);
      if (stop) return stop;
      const { productId } = req.params;
      return passportFor(req, itemIdFromProductId(productId), (m) => sameId(m.productId, productId));
    },
  );

  app.post<{ Body: string[] }>(
    '/v1/dppsByProductIds',
    {
      schema: {
        tags: TAGS,
        operationId: 'ReadDPPIdsByProductIds',
        summary: 'ReadDPPIdsByProductIds',
        description: `EN 18222, 4.5: resolves a set of unique product identifiers to the identifiers of their passports. Identifiers without a passport are left out. At most ${MAX_PRODUCT_IDS} identifiers per request.`,
        body: {
          type: 'array',
          minItems: 1,
          maxItems: MAX_PRODUCT_IDS,
          items: { type: 'string', minLength: 1 },
          description: 'Unique product identifiers',
        },
        response: {
          200: { description: 'Passport identifiers of all matches', type: 'array', items: { type: 'string' } },
          400: errors[400],
          500: errors[500],
          502: errors[502],
        },
      },
    },
    async (req) => {
      const ids = [...new Set(req.body.map((s) => s.trim()).filter(Boolean))];
      const cfg = config();
      const origin = originOf(req);
      const found = await mapLimit(ids, AXON_CONCURRENCY, async (productId) => {
        const itemId = itemIdFromProductId(productId);
        if (!itemId) return null;
        try {
          const { meta } = await passportForItem(cfg, itemId, origin, fetchImpl, false);
          return sameId(meta.productId, productId) && meta.passportId ? meta.passportId : null;
        } catch (e) {
          if (e instanceof DppError && e.status === 404) return null;
          throw e;
        }
      });
      return [...new Set(found.filter((x): x is string => !!x))];
    },
  );
}
