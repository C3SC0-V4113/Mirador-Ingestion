import 'dotenv/config';

import { z } from 'zod';

const emptyStringToUndefined = (value: unknown) => (value === '' ? undefined : value);
const openAiKeyPlaceholderPrefix = 'REPLACE_WITH_';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().min(1).default('0.0.0.0'),
    PORT: z.coerce.number().int().positive().default(3001),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    DATABASE_URL_APP: z
      .url()
      .default('postgresql://mirador_app:mirador_app_dev@localhost:5432/mirador_core'),
    DATABASE_URL_MIGRATION: z
      .url()
      .default('postgresql://postgres:postgres@localhost:5432/mirador_core'),
    EMBEDDING_PROVIDER: z.enum(['openai', 'stub']).default('stub'),
    EMBEDDING_MODEL: z.string().min(1).default('text-embedding-3-small'),
    OPENAI_API_KEY: z.preprocess(emptyStringToUndefined, z.string().min(1).optional()),
    OPENAI_BASE_URL: z.preprocess(emptyStringToUndefined, z.url().optional()),
    STORAGE_PROVIDER: z.enum(['local', 'r2']).default('local'),
    LOCAL_STORAGE_DIR: z.string().min(1).default('.data/uploads'),
    MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(10 * 1024 * 1024),
    R2_ACCOUNT_ID: z.preprocess(emptyStringToUndefined, z.string().min(1).optional()),
    R2_ACCESS_KEY_ID: z.preprocess(emptyStringToUndefined, z.string().min(1).optional()),
    R2_SECRET_ACCESS_KEY: z.preprocess(emptyStringToUndefined, z.string().min(1).optional()),
    R2_BUCKET: z.preprocess(emptyStringToUndefined, z.string().min(1).optional()),
  })
  .superRefine((value, ctx) => {
    const hasPlaceholderKey = value.OPENAI_API_KEY?.startsWith(openAiKeyPlaceholderPrefix) ?? false;

    if (value.EMBEDDING_PROVIDER === 'openai' && value.OPENAI_API_KEY === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['OPENAI_API_KEY'],
        message: 'OPENAI_API_KEY is required when EMBEDDING_PROVIDER is "openai".',
      });
    }

    if (value.EMBEDDING_PROVIDER === 'openai' && hasPlaceholderKey) {
      ctx.addIssue({
        code: 'custom',
        path: ['OPENAI_API_KEY'],
        message: 'OPENAI_API_KEY must be a real key, not the .env.example placeholder.',
      });
    }

    if (value.STORAGE_PROVIDER === 'r2') {
      for (const key of ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET'] as const) {
        if (value[key] === undefined) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: `${key} is required when STORAGE_PROVIDER is "r2".`,
          });
        }
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

export const env = envSchema.parse(process.env);
