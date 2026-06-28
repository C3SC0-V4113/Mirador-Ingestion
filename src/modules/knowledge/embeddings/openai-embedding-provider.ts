import OpenAI from 'openai';

import { env } from '../../../config/env.js';
import type { EmbeddingProvider } from './embedding-provider.js';

export function createOpenAiEmbeddingProvider(): EmbeddingProvider {
  const client = new OpenAI({ apiKey: env.OPENAI_API_KEY, baseURL: env.OPENAI_BASE_URL });

  return {
    async embed(texts) {
      if (texts.length === 0) {
        return [];
      }

      const response = await client.embeddings.create({
        model: env.EMBEDDING_MODEL,
        input: texts,
      });

      return response.data.map((item) => item.embedding);
    },
  };
}
