import type { Readable } from 'node:stream';

export type StoreFileInput = {
  stream: Readable;
  filename: string;
  contentType: string;
};

export type StoredFile = {
  sourceUri: string;
  key: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
};

export interface StorageProvider {
  storeFile(input: StoreFileInput): Promise<StoredFile>;
}
