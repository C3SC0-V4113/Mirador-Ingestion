import type { FastifyInstance } from 'fastify';
import { ZodError } from 'zod';

export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid request payload.',
        issues: error.issues,
      });
    }

    app.log.error({ error }, 'Unhandled request error');

    return reply.status(500).send({
      error: 'Internal Server Error',
      message: 'Unexpected ingestion service error.',
    });
  });
}
