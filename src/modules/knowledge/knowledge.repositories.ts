import type { PrismaClient } from '@prisma/client';

export type IngestChunkInput = {
  chunkIndex: number;
  content: string;
  tokenCount: number;
  locator: string;
  contentHash: string;
  embedding: number[];
};

export type IngestDocumentInput = {
  title: string;
  sourceUri: string | null;
  docType: string;
  version: string;
  contentHash: string;
  accessScope: string;
  chunks: IngestChunkInput[];
};

export type KnowledgeRepository = {
  insertDocumentWithChunks(input: IngestDocumentInput): Promise<string>;
};

function toVectorLiteral(embedding: number[]): string {
  return `[${embedding.join(',')}]`;
}

export function createKnowledgeRepository(prisma: PrismaClient): KnowledgeRepository {
  return {
    async insertDocumentWithChunks(input) {
      return prisma.$transaction(async (tx) => {
        const documents = await tx.$queryRawUnsafe<{ id: string }[]>(
          `INSERT INTO documents
             (id, title, source_uri, doc_type, version, content_hash, access_scope, status, indexed_at, created_at)
           VALUES
             (gen_random_uuid(), $1, $2, $3, $4, $5, $6, 'INDEXED', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
           RETURNING id`,
          input.title,
          input.sourceUri,
          input.docType,
          input.version,
          input.contentHash,
          input.accessScope,
        );

        const documentId = documents[0]?.id;

        if (documentId === undefined) {
          throw new Error('Core document insert did not return an id.');
        }

        for (const chunk of input.chunks) {
          await tx.$executeRawUnsafe(
            `INSERT INTO document_chunks
               (id, document_id, chunk_index, content, token_count, locator, content_hash, embedding, created_at)
             VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7::vector, CURRENT_TIMESTAMP)`,
            documentId,
            chunk.chunkIndex,
            chunk.content,
            chunk.tokenCount,
            chunk.locator,
            chunk.contentHash,
            toVectorLiteral(chunk.embedding),
          );
        }

        return documentId;
      });
    },
  };
}
