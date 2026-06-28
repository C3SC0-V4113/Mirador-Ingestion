import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';

import { env } from '../../config/env.js';

declare module 'fastify' {
  interface FastifyInstance {
    prisma: PrismaClient;
  }
}

export function createPrismaClient(connectionString: string) {
  const adapter = new PrismaPg({ connectionString });

  return new PrismaClient({ adapter });
}

export function registerPrisma(app: FastifyInstance, prismaClient?: PrismaClient) {
  const prisma = prismaClient ?? createPrismaClient(env.DATABASE_URL_APP);

  app.decorate('prisma', prisma);

  if (prismaClient === undefined) {
    app.addHook('onClose', async () => {
      await prisma.$disconnect();
    });
  }
}
