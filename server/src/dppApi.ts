import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { itemIdFromDppId, itemIdFromProductId, type Representation } from '@axon-viewer/shared';
import type { FetchImpl } from './axonClient';
import { AXON_CONCURRENCY, DppError, mapLimit, passportForItem } from './dppService';
import type { ConfigStore } from './store';

/**
 * DPP-API nach EN 18222:2026, die drei unbedingten Pflichtaufrufe aus Abschnitt 4.1 mit den REST-Pfaden
 * aus 8.2. Der Pass entsteht wie in der DPP-Ansicht der App aus Axon Core und der veröffentlichten
 * Konfiguration, kompakt (EN 18223, 5.2.2) oder voll (Anhang A). Die Texte der Doku nennen bewusst
 * keine Abschnitte; die Fundstellen stehen hier im Code.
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

/** Beschreibung der API auf der Swagger-Seite; nennt die Normen einmal, ohne Abschnitte. */
export const API_DESCRIPTION = [
  'Read access to the digital product passports (DPP) published by this Axon Viewer.',
  'The API implements the mandatory read operations of EN 18222 and returns passports in the data format of EN 18223.',
  "Each passport is assembled on request from the product's asset administration shell and the published viewer configuration.",
  '',
  '**Representations**',
  '',
  '- `compressed` (default): each data element appears under its identifier with its value only.',
  '- `full`: each data element also states its type, its dictionary reference and its data type. Nested content is listed under `elements`, data types use XML Schema notation such as `xs:string`.',
  '',
  'Errors are returned as a result object with one or more messages.',
].join('\n');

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

const TAGS = ['Digital product passports'];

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
          properties: { dppId: { type: 'string', description: 'Passport identifier, URL-encoded, e.g. `https%3A%2F%2Fviewer.example.org%2Fdpp%3FitemId%3D4711`' } },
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
          properties: { productId: { type: 'string', description: 'Unique product identifier, URL-encoded, e.g. `https%3A%2F%2Fviewer.example.org%2F4711`' } },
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

  app.post<{ Body: string[] }>(
    '/v1/dppsByProductIds',
    {
      schema: {
        tags: TAGS,
        operationId: 'ReadDPPIdsByProductIds',
        summary: 'Resolve product identifiers to passport IDs',
        description: `Looks up the passports for a list of unique product identifiers and returns their passport identifiers. Identifiers without a passport are skipped. Up to ${MAX_PRODUCT_IDS} identifiers per request.`,
        body: {
          type: 'array',
          minItems: 1,
          maxItems: MAX_PRODUCT_IDS,
          items: { type: 'string', minLength: 1 },
          description: 'Unique product identifiers, not encoded',
          examples: [['https://viewer.example.org/4711', 'https://viewer.example.org/4712']],
        },
        response: {
          200: { description: 'Passport identifiers of all products that have one', type: 'array', items: { type: 'string' } },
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
