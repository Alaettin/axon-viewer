import type { FastifyInstance, FastifyReply } from 'fastify';

/**
 * DPP-API nach EN 18222:2026, die drei unbedingten Pflichtaufrufe aus Abschnitt 4.1
 * mit den REST-Pfaden aus 8.2. Vorerst Platzhalter: jede Anfrage gibt 501 ServerNotImplemented.
 */

type StatusCode = 'ClientErrorBadRequest' | 'ServerNotImplemented';

/** Result-Objekt aus Abschnitt 7.2 */
function result(code: StatusCode, text: string) {
  return { messages: [{ messageType: 'Error', code, text, timestamp: new Date().toISOString() }] };
}

function notImplemented(reply: FastifyReply, method: string) {
  return reply.code(501).send(result('ServerNotImplemented', `${method} is not implemented yet.`));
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
  description: 'Digital product passport per EN 18223 (not yet delivered)',
  additionalProperties: true,
};

const errors = {
  400: { ...resultSchema, description: 'ClientErrorBadRequest' },
  501: { ...resultSchema, description: 'ServerNotImplemented: placeholder, not implemented yet' },
};

const TAGS = ['DPP Life Cycle API'];

export async function dppApi(app: FastifyInstance) {
  app.setErrorHandler((err: { validation?: unknown; message: string; statusCode?: number }, _req, reply) => {
    if (err.validation || err.statusCode === 400 || err.statusCode === 415) {
      return reply.code(400).send(result('ClientErrorBadRequest', err.message));
    }
    throw err;
  });

  app.get(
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
        response: { 200: { ...passportSchema, description: 'The passport' }, ...errors },
      },
    },
    (_req, reply) => notImplemented(reply, 'ReadDPPById'),
  );

  app.get(
    '/v1/dppsByProductId/:productId',
    {
      schema: {
        tags: TAGS,
        operationId: 'ReadDPPByProductId',
        summary: 'ReadDPPByProductId',
        description: 'EN 18222, 4.3: returns the current active passport, latest version, for a product identifier (EN 18219).',
        params: {
          type: 'object',
          required: ['productId'],
          properties: { productId: { type: 'string', description: 'Unique product identifier, percent-encoded' } },
        },
        response: { 200: { ...passportSchema, description: 'The latest version of the passport' }, ...errors },
      },
    },
    (_req, reply) => notImplemented(reply, 'ReadDPPByProductId'),
  );

  app.post(
    '/v1/dppsByProductIds',
    {
      schema: {
        tags: TAGS,
        operationId: 'ReadDPPIdsByProductIds',
        summary: 'ReadDPPIdsByProductIds',
        description: 'EN 18222, 4.5: resolves a set of product identifiers to the identifiers of their passports.',
        body: {
          type: 'array',
          minItems: 1,
          items: { type: 'string', minLength: 1 },
          description: 'Unique product identifiers',
        },
        response: {
          200: { description: 'Passport identifiers of all matches', type: 'array', items: { type: 'string' } },
          ...errors,
        },
      },
    },
    (_req, reply) => notImplemented(reply, 'ReadDPPIdsByProductIds'),
  );
}
