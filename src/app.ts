import multipart from '@fastify/multipart';
import type { PrismaClient } from '@prisma/client';
import Fastify from 'fastify';

import { env } from './config/env.js';
import { healthRoutes } from './modules/health/health.routes.js';
import { ingestionRoutes } from './modules/ingestion/ingestion.routes.js';
import { createStorageProvider } from './modules/storage/storage-provider.factory.js';
import type { StorageProvider } from './modules/storage/storage-provider.js';
import { uploadRoutes } from './modules/uploads/upload.routes.js';
import { registerPrisma } from './shared/db/prisma.js';
import { registerErrorHandler } from './shared/http/error-handler.js';
import { createLoggerOptions } from './shared/logging/logger.js';

export type BuildAppOptions = {
  prisma?: PrismaClient;
  storageProvider?: StorageProvider;
};

export async function buildApp(options: BuildAppOptions = {}) {
  const app = Fastify({
    logger: createLoggerOptions(),
    trustProxy: true,
  });

  registerErrorHandler(app);
  registerPrisma(app, options.prisma);

  await app.register(multipart, {
    limits: {
      files: 1,
      fileSize: env.MAX_UPLOAD_BYTES,
    },
  });
  await app.register(healthRoutes);
  await app.register(ingestionRoutes);
  await app.register(uploadRoutes, {
    storageProvider: options.storageProvider ?? createStorageProvider(),
  });

  return app;
}
