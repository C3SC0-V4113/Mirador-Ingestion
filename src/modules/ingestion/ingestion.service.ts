import type { PrismaClient } from '@prisma/client';

import { sha256 } from '../../shared/crypto/sql-hash.js';
import { createEmbeddingProvider } from '../knowledge/embeddings/embedding-provider.js';
import {
  createKnowledgeRepository,
  type IngestChunkInput,
} from '../knowledge/knowledge.repositories.js';

export type IngestDocumentRequest = {
  title: string;
  sourceUri: string | null;
  docType: string;
  version?: string;
  accessScope?: string;
  sections: {
    content: string;
    locator: string;
  }[];
};

export async function ingestExtractedDocument(prisma: PrismaClient, input: IngestDocumentRequest) {
  const embeddings = createEmbeddingProvider();
  const repository = createKnowledgeRepository(prisma);
  const vectors = await embeddings.embed(input.sections.map((section) => section.content));
  const rawContent = input.sections.map((section) => section.content).join('\n\n');

  const chunks: IngestChunkInput[] = input.sections.map((section, index) => ({
    chunkIndex: index,
    content: section.content,
    tokenCount: Math.ceil(section.content.length / 4),
    locator: section.locator,
    contentHash: sha256(section.content),
    embedding: vectors[index] ?? [],
  }));

  const documentId = await repository.insertDocumentWithChunks({
    title: input.title,
    sourceUri: input.sourceUri,
    docType: input.docType,
    version: input.version ?? '1',
    contentHash: sha256(rawContent),
    accessScope: input.accessScope ?? 'CEO',
    chunks,
  });

  return {
    documentId,
    chunks: chunks.length,
  };
}
