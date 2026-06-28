import type { FastifyPluginCallback } from 'fastify';
import { z } from 'zod';

import { ingestExtractedDocument } from './ingestion.service.js';

const ingestExtractedBodySchema = z.object({
  title: z.string().min(1),
  sourceUri: z.string().min(1).nullable().default(null),
  docType: z.string().min(1),
  version: z.string().min(1).optional(),
  accessScope: z.string().min(1).default('CEO'),
  sections: z
    .array(
      z.object({
        content: z.string().min(1),
        locator: z.string().min(1),
      }),
    )
    .min(1),
});

export const ingestionRoutes: FastifyPluginCallback = (app, _options, done) => {
  const unsafePipelineEnabled = process.env.ENABLE_UNSAFE_INGESTION_PIPELINE === 'true';

  app.post('/ingest', (_request, reply) =>
    reply.status(501).send({
      error: 'Not Implemented',
      message:
        'Multipart document ingestion is intentionally not enabled in the safe scaffold.',
    }),
  );

  app.post('/ingest/extracted', async (request, reply) => {
    if (!unsafePipelineEnabled) {
      return reply.status(501).send({
        error: 'Not Implemented',
        message:
          'Extracted document ingestion is intentionally disabled in the safe scaffold.',
      });
    }

    const body = ingestExtractedBodySchema.parse(request.body);
    const result = await ingestExtractedDocument(app.prisma, body);

    return reply.status(201).send({
      document_id: result.documentId,
      chunks: result.chunks,
    });
  });

  done();
};
