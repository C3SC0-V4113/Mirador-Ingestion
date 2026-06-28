import { env } from '../../../config/env.js';
import { createOpenAiEmbeddingProvider } from './openai-embedding-provider.js';
import { createStubEmbeddingProvider } from './stub-embedding-provider.js';

export const EMBEDDING_DIMENSIONS = 1536;

export type EmbeddingProvider = {
  embed(texts: string[]): Promise<number[][]>;
};

export function createEmbeddingProvider(): EmbeddingProvider {
  if (env.EMBEDDING_PROVIDER === 'openai') {
    return createOpenAiEmbeddingProvider();
  }

  return createStubEmbeddingProvider();
}
