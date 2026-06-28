import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { PrismaClient } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { buildApp } from './app.js';
import { LocalStorageProvider } from './modules/storage/local-storage-provider.js';

const prismaStub = {} as PrismaClient;

describe('app', () => {
  it('serves the health endpoint', async () => {
    const app = await buildApp({ prisma: prismaStub });

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/health',
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        status: 'ok',
        service: 'mirador-ingestion',
      });
    } finally {
      await app.close();
    }
  });

  it('stores one uploaded file with the local storage provider', async () => {
    const storageDir = await mkdtemp(path.join(tmpdir(), 'mirador-ingestion-'));
    const app = await buildApp({
      prisma: prismaStub,
      storageProvider: new LocalStorageProvider(storageDir),
    });
    const boundary = '----mirador-ingestion-test-boundary';
    const fileContent = 'hello from a local upload';
    const payload = Buffer.from(
      [
        `--${boundary}`,
        'Content-Disposition: form-data; name="file"; filename="sample.txt"',
        'Content-Type: text/plain',
        '',
        fileContent,
        `--${boundary}--`,
        '',
      ].join('\r\n'),
    );

    try {
      const response = await app.inject({
        method: 'POST',
        url: '/uploads',
        headers: {
          'content-type': `multipart/form-data; boundary=${boundary}`,
        },
        payload,
      });

      expect(response.statusCode).toBe(201);
      const body = response.json<{
        sourceUri: string;
        metadata: {
          key: string;
          filename: string;
          contentType: string;
          sizeBytes: number;
        };
      }>();

      expect(body.sourceUri).toBe(`local://${body.metadata.key}`);
      expect(body.metadata.filename).toBe('sample.txt');
      expect(body.metadata.contentType).toBe('text/plain');
      expect(body.metadata.sizeBytes).toBe(Buffer.byteLength(fileContent));

      const storedContent = await readFile(path.join(storageDir, body.metadata.key), 'utf8');
      expect(storedContent).toBe(fileContent);
    } finally {
      await app.close();
      await rm(storageDir, { recursive: true, force: true });
    }
  });
});
