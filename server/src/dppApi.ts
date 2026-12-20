import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { itemIdFromDppId, itemIdFromProductId, type Representation } from '@axon-viewer/shared';
import type { FetchImpl } from './axonClient';
import { AXON_CONCURRENCY, DppError, mapLimit, passportForItem } from './dppService';
import type { ConfigStore } from './store';

/**
 * DPP-API nach EN 18222:2026, die drei unbedingten Pflichtaufrufe aus Abschnitt 4.1 mit den REST-Pfaden
 * aus 8.2. Der Pass entsteht wie in der DPP-Ansicht der App aus Axon Core und der veröffentlichten
 * Konfiguration, kompakt (EN 18223, 5.2.2) oder voll (Anhang A). Die Doku hat keine Beschreibung der
 * API und nennt weder Normen noch Abschnitte; die Fundstellen stehen hier im Code.
 */

type StatusCode = 'ClientErrorBadRequest' | 'ClientErrorResourceNotFound' | 'ServerInternalError' | 'ServerErrorBadGateway';

const CODE_BY_STATUS: Record<number, StatusCode> = {
  400: 'ClientErrorBadRequest',
  404: 'ClientErrorResourceNotFound',
  500: 'ServerInternalError',
  502: 'ServerErrorBadGateway',
};

/** Höchstzahl der Produktkennungen in ReadDPPIdsByProductIds; jede kostet Aufrufe an Axon Core. */
export const MAX_PRODUCT_IDS = 100;

/** Result-Objekt aus EN 18222, 7.2 */
function result(code: StatusCode, text: string) {
  return { messages: [{ messageType: 'Error', code, text, timestamp: new Date().toISOString() }] };
}

function fail(reply: FastifyReply, status: number, text: string) {
  return reply.code(status).send(result(CODE_BY_STATUS[status] ?? 'ServerInternalError', text));
}

/**
 * Ob ein Aufruf ausdrücklich JSON verlangt (Content Negotiation nach EN 18216, Abschnitt 5): application/json
 * muss höher gewichtet sein als HTML. Der Platzhalter für alle Typen zählt nicht, ein Browser bekommt also die Seite.
 */
export function prefersJson(accept: string | undefined): boolean {
  const weight = new Map<string, number>();
  for (const part of (accept ?? '').split(',')) {
    const [type, ...params] = part.split(';').map((p) => p.trim().toLowerCase());
    if (!type) continue;
    const q = params.find((p) => p.startsWith('q='));
    const w = q ? Number(q.slice(2)) : 1;
    weight.set(type, Math.max(weight.get(type) ?? 0, Number.isFinite(w) ? w : 0));
  }
  const json = weight.get('application/json') ?? 0;
  return json > 0 && json > Math.max(weight.get('text/html') ?? 0, weight.get('application/xhtml+xml') ?? 0);
}

/** Einzelne Pfadteile, die der App oder den eigenen Schnittstellen gehören und keine Item-ID sind */
const NO_ITEM: readonly string[] = ['aas', 'backoffice', 'api', 'v1', 'swagger'];

/**
 * Item-ID aus den Adressen, unter denen die App ein Produkt oder seinen Pass zeigt: /<ItemID>, /at/<ItemID>,
 * /dpp?itemId= und /at/dpp?itemId=. Alles andere (Backoffice, Unterseiten, /aas) gehört nur der App,
 * und die Namen der eigenen Schnittstellen sind keine Item-IDs.
 */
export function itemIdFromViewerUrl(url: string): string | null {
  try {
    const u = new URL(url, 'http://viewer.invalid');
    const parts = u.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    if (parts.length === 2 && parts[0] === 'at') parts.shift();
    if (parts.length !== 1) return null;
    const [only] = parts as [string];
    if (only === 'dpp') return u.searchParams.get('itemId') || null;
    return NO_ITEM.includes(only) ? null : only;
  } catch {
    return null;
  }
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
  description: 'Result object with one or more messages',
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

const HEADER_EXAMPLE = {
  digitalProductPassportId: 'https://viewer.example.org/dpp?itemId=4711',
  uniqueProductIdentifier: 'https://viewer.example.org/4711',
  granularity: 'Item',
  dppSchemaVersion: 'ENXXX:v1.0',
  dppStatus: 'Active',
  lastUpdated: '2026-12-01T00:00:00Z',
  economicOperatorId: 'gxx:ppp456789',
  contentSpecificationIds: ['https://admin-shell.io/idta/nameplate/3/0/Nameplate'],
};

const passportSchema = {
  type: 'object',
  additionalProperties: true,
  description:
    'The passport header, followed by its content. In the compressed representation each content section is an object under its content specification identifier; in the full representation the sections are listed under `elements`.',
  properties: {
    digitalProductPassportId: { type: 'string', description: 'Identifier of the passport' },
    uniqueProductIdentifier: { type: 'string', description: 'Identifier of the product' },
    granularity: { type: 'string', enum: ['Model', 'Batch', 'Item', ''], description: 'Whether the passport covers a product model, a batch or a single item' },
    dppSchemaVersion: { type: 'string' },
    dppStatus: { type: 'string' },
    lastUpdated: { type: 'string', description: 'Time of the last change, UTC in ISO 8601' },
    economicOperatorId: { type: 'string', description: 'Identifier of the economic operator responsible for the product' },
    facilityId: { type: 'string', description: 'Identifier of the production facility, if given' },
    contentSpecificationIds: { type: 'array', items: { type: 'string' }, description: 'Content sections the passport contains' },
    elements: { type: 'array', items: { type: 'object', additionalProperties: true }, description: 'Content sections, full representation only' },
  },
  // benannte Beispiele je Darstellung; @fastify/swagger macht daraus die examples der Antwort
  'x-examples': {
    compressed: {
      summary: 'Compressed representation',
      value: { ...HEADER_EXAMPLE, 'https://admin-shell.io/idta/nameplate/3/0/Nameplate': { ManufacturerName: [{ value: 'Example Ltd.', language: 'en' }] } },
    },
    full: {
      summary: 'Full representation',
      value: {
        ...HEADER_EXAMPLE,
        elements: [
          {
            elementId: 'https://admin-shell.io/idta/nameplate/3/0/Nameplate',
            objectType: 'DataElementCollection',
            dictionaryReference: 'https://admin-shell.io/idta/nameplate/3/0/Nameplate',
            elements: [
              {
                elementId: 'ManufacturerName',
                objectType: 'MultiLanguageDataElement',
                dictionaryReference: '0173-1#02-AAO677#002',
                valueDataType: 'xs:string',
                value: [{ value: 'Example Ltd.', language: 'en' }],
              },
            ],
          },
        ],
      },
    },
  },
};

const errors = {
  400: { ...resultSchema, description: 'The request is invalid, for example an unknown representation or a malformed body.' },
  404: { ...resultSchema, description: 'No passport exists for this identifier.' },
  500: { ...resultSchema, description: 'The service is not ready, for example because no AAS server is configured.' },
  502: { ...resultSchema, description: 'The AAS server returned an error or did not respond in time.' },
};

const representationQuery = {
  type: 'object',
  properties: {
    representation: {
      type: 'string',
      enum: ['compressed', 'full'],
      default: 'compressed',
      description: '`compressed` returns values only, `full` adds type information to every data element.',
    },
  },
};

const REPRESENTATIONS: readonly string[] = ['compressed', 'full'];

const TAGS = ['Digital product passports'];

export interface DppApiOptions {
  store: ConfigStore;
  fetchImpl: FetchImpl;
}

/** Eigene Adresse des Viewers; gilt als ID-Domain, solange keine eingetragen ist (wie in der App). */
const originOf = (req: FastifyRequest) => `${req.protocol}://${req.host}`;

/**
 * Antwort für die Adressen der App, wenn der Aufruf JSON verlangt: derselbe Pass wie unter /v1, Fehler im
 * selben Result-Format. Die Adresse selbst ist die Kennung, ein Abgleich mit Pass-ID oder Produktkennung entfällt.
 */
export function passportResponder({ store, fetchImpl }: DppApiOptions) {
  return async (req: FastifyRequest, reply: FastifyReply, itemId: string) => {
    const representation = (req.query as { representation?: unknown }).representation ?? 'compressed';
    if (typeof representation !== 'string' || !REPRESENTATIONS.includes(representation)) return fail(reply, 400, 'querystring/representation must be equal to one of the allowed values');
    try {
      const p = await passportForItem(store.read().published, itemId, originOf(req), fetchImpl, representation as Representation);
      return reply.send(p.document);
    } catch (e) {
      if (e instanceof DppError) return fail(reply, e.status, e.message);
      req.log.error(e);
      return fail(reply, 500, 'Unexpected error.');
    }
  };
}

export async function dppApi(app: FastifyInstance, { store, fetchImpl }: DppApiOptions) {
  app.setErrorHandler((err: { validation?: unknown; message: string; statusCode?: number }, _req, reply) => {
    if (err.validation || err.statusCode === 400 || err.statusCode === 415) return fail(reply, 400, err.message);
    if (err instanceof DppError) return fail(reply, err.status, err.message);
    app.log.error(err);
    return fail(reply, 500, 'Unexpected error.');
  });

  const config = () => store.read().published;

  /** Pass eines Items bauen und prüfen, dass er zu der angefragten Kennung gehört. */
  async function passportFor(
    req: FastifyRequest<{ Querystring: { representation?: Representation } }>,
    itemId: string | null,
    matches: (meta: { passportId: string; productId: string }) => boolean,
  ) {
    if (!itemId) throw new DppError(404, 'No digital product passport exists for this identifier.');
    const p = await passportForItem(config(), itemId, originOf(req), fetchImpl, req.query.representation ?? 'compressed');
    if (!matches(p.meta)) throw new DppError(404, 'No digital product passport exists for this identifier.');
    return p.document!;
  }

  app.get<{ Params: { dppId: string }; Querystring: { representation?: Representation } }>(
    '/v1/dpps/:dppId',
    {
      schema: {
        tags: TAGS,
        operationId: 'ReadDPPById',
        summary: 'Read passport by ID',
        description: 'Returns the passport with the given passport identifier.',
        params: {
          type: 'object',
          required: ['dppId'],
          properties: { dppId: { type: 'string', description: 'Passport identifier, for example `https://viewer.example.org/dpp?itemId=4711`. Enter it as plain text; it is URL-encoded in the request path.' } },
        },
        querystring: representationQuery,
        response: { 200: { ...passportSchema, description: 'The passport' }, ...errors },
      },
    },
    async (req) => {
      const { dppId } = req.params;
      return passportFor(req, itemIdFromDppId(dppId), (m) => sameId(m.passportId, dppId));
    },
  );

  app.get<{ Params: { productId: string }; Querystring: { representation?: Representation } }>(
    '/v1/dppsByProductId/:productId',
    {
      schema: {
        tags: TAGS,
        operationId: 'ReadDPPByProductId',
        summary: 'Read passport by product identifier',
        description: 'Returns the current version of the passport for a unique product identifier.',
        params: {
          type: 'object',
          required: ['productId'],
          properties: { productId: { type: 'string', description: 'Unique product identifier, for example `https://viewer.example.org/4711`. Enter it as plain text; it is URL-encoded in the request path.' } },
        },
        querystring: representationQuery,
        response: { 200: { ...passportSchema, description: 'The current version of the passport' }, ...errors },
      },
    },
    async (req) => {
      const { productId } = req.params;
      return passportFor(req, itemIdFromProductId(productId), (m) => sameId(m.productId, productId));
    },
  );

  app.post<{ Body: string[]; Querystring: { limit?: number; cursor?: string } }>(
    '/v1/dppsByProductIds',
    {
      schema: {
        tags: TAGS,
        operationId: 'ReadDPPIdsByProductIds',
        summary: 'Resolve product identifiers to passport IDs',
        description: `Looks up the passports for a list of unique product identifiers and returns their passport identifiers. Identifiers without a passport are skipped. Up to ${MAX_PRODUCT_IDS} identifiers per request. With \`limit\`, the list is worked through in portions: each response covers the next identifiers of the request and names the position to continue from in the \`X-Next-Cursor\` header.`,
        querystring: {
          type: 'object',
          properties: {
            limit: { type: 'integer', minimum: 1, maximum: MAX_PRODUCT_IDS, description: 'Number of product identifiers to look up in this request. Without it, all are looked up.' },
            cursor: { type: 'string', minLength: 1, description: 'Position to continue from, taken from the `X-Next-Cursor` header of the previous response. Send the same list of identifiers again.' },
          },
        },
        body: {
          type: 'array',
          minItems: 1,
          maxItems: MAX_PRODUCT_IDS,
          items: { type: 'string', minLength: 1 },
          description: 'Unique product identifiers, not encoded',
          examples: [['https://viewer.example.org/4711', 'https://viewer.example.org/4712']],
        },
        response: {
          200: {
            description: 'Passport identifiers of all products that have one',
            type: 'array',
            items: { type: 'string' },
            headers: { 'X-Next-Cursor': { type: 'string', description: 'Value for `cursor` to fetch the next portion. Absent once the list is worked through.' } },
          },
          400: errors[400],
          500: errors[500],
          502: errors[502],
        },
      },
    },
    async (req, reply) => {
      const ids = [...new Set(req.body.map((s) => s.trim()).filter(Boolean))];
      // Der Cursor ist die Position in der bereinigten Liste; die Norm (4.5) lässt seine Form offen
      const { limit, cursor } = req.query;
      const start = cursor === undefined ? 0 : /^\d+$/.test(cursor) ? Number(cursor) : Number.NaN;
      if (cursor !== undefined && !(start < ids.length)) throw new DppError(400, 'querystring/cursor does not point into the list of product identifiers');
      const end = limit === undefined ? ids.length : Math.min(start + limit, ids.length);
      if (end < ids.length) reply.header('X-Next-Cursor', String(end));
      const cfg = config();
      const origin = originOf(req);
      const found = await mapLimit(ids.slice(start, end), AXON_CONCURRENCY, async (productId) => {
        const itemId = itemIdFromProductId(productId);
        if (!itemId) return null;
        try {
          const { meta } = await passportForItem(cfg, itemId, origin, fetchImpl, null);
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
