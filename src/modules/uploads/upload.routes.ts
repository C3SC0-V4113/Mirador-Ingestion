import type { FastifyPluginCallback } from 'fastify';

import type { StorageProvider } from '../storage/storage-provider.js';

export type UploadRoutesOptions = {
  storageProvider: StorageProvider;
};

export const uploadRoutes: FastifyPluginCallback<UploadRoutesOptions> = (
  app,
  options,
  done,
) => {
  app.post('/uploads', async (request, reply) => {
    if (!request.isMultipart()) {
      return reply.status(415).send({
        error: 'Unsupported Media Type',
        message: 'Upload requests must use multipart/form-data.',
      });
    }

    const file = await request.file();

    if (file === undefined) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Expected exactly one uploaded file.',
      });
    }

    const storedFile = await options.storageProvider.storeFile({
      stream: file.file,
      filename: file.filename,
      contentType: file.mimetype,
    });

    return reply.status(201).send({
      sourceUri: storedFile.sourceUri,
      metadata: {
        key: storedFile.key,
        filename: storedFile.filename,
        contentType: storedFile.contentType,
        sizeBytes: storedFile.sizeBytes,
      },
    });
  });

  done();
};
