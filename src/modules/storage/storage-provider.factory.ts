import { env } from '../../config/env.js';
import { LocalStorageProvider } from './local-storage-provider.js';
import { R2StorageProvider } from './r2-storage-provider.js';
import type { StorageProvider } from './storage-provider.js';

export function createStorageProvider(): StorageProvider {
  if (env.STORAGE_PROVIDER === 'local') {
    return new LocalStorageProvider(env.LOCAL_STORAGE_DIR);
  }

  return new R2StorageProvider({
    accountId: env.R2_ACCOUNT_ID!,
    accessKeyId: env.R2_ACCESS_KEY_ID!,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
    bucket: env.R2_BUCKET!,
  });
}
