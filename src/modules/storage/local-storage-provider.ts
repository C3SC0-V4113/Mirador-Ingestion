import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { randomUUID } from 'node:crypto';

import type { StorageProvider, StoreFileInput, StoredFile } from './storage-provider.js';

function safeFilename(filename: string) {
  return path.basename(filename).replace(/[^a-zA-Z0-9._-]/g, '_');
}

function createObjectKey(filename: string) {
  return `${new Date().toISOString().slice(0, 10)}/${randomUUID()}-${safeFilename(filename)}`;
}

export class LocalStorageProvider implements StorageProvider {
  constructor(private readonly baseDir: string) {}

  async storeFile(input: StoreFileInput): Promise<StoredFile> {
    const key = createObjectKey(input.filename);
    const targetPath = path.join(this.baseDir, key);
    await mkdir(path.dirname(targetPath), { recursive: true });

    let sizeBytes = 0;
    input.stream.on('data', (chunk: Buffer) => {
      sizeBytes += chunk.length;
    });

    await pipeline(input.stream, createWriteStream(targetPath));

    return {
      sourceUri: `local://${key}`,
      key,
      filename: input.filename,
      contentType: input.contentType,
      sizeBytes,
    };
  }
}
