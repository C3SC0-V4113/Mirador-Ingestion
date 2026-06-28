import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type { Readable } from 'node:stream';

import type { StorageProvider, StoreFileInput, StoredFile } from './storage-provider.js';

export type R2StorageProviderOptions = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
};

function safeFilename(filename: string) {
  return path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_');
}

export class R2StorageProvider implements StorageProvider {
  private readonly client: S3Client;

  constructor(private readonly options: R2StorageProviderOptions) {
    this.client = new S3Client({
      endpoint: `https://${options.accountId}.r2.cloudflarestorage.com`,
      region: 'auto',
      credentials: {
        accessKeyId: options.accessKeyId,
        secretAccessKey: options.secretAccessKey,
      },
      forcePathStyle: true,
    });
  }

  async storeFile(input: StoreFileInput): Promise<StoredFile> {
    const chunks: Buffer[] = [];
    let sizeBytes = 0;

    for await (const chunk of input.stream as Readable) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      chunks.push(buffer);
      sizeBytes += buffer.length;
    }

    const key = `${new Date().toISOString().slice(0, 10)}/${randomUUID()}-${safeFilename(input.filename)}`;

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.options.bucket,
        Key: key,
        Body: Buffer.concat(chunks),
        ContentType: input.contentType,
      }),
    );

    return {
      sourceUri: `r2://${this.options.bucket}/${key}`,
      key,
      filename: input.filename,
      contentType: input.contentType,
      sizeBytes,
    };
  }
}
