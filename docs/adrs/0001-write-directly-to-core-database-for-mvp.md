# ADR 0001: Write directly to the core database for the MVP

## Status

Accepted

## Context

`mirador-ingestion` needs to persist extracted document chunks and embeddings so
`mirador-core` can retrieve them through the existing RAG layer.

The ingestion service has two viable integration paths:

- Write directly to the same PostgreSQL database tables owned by `mirador-core`
  (`documents` and `document_chunks`).
- Send already extracted and embedded document data to an internal `mirador-core`
  endpoint, letting the core service own all writes to its tables.

For the MVP, the repository plan prioritizes delivering a working ingestion path
quickly while preserving the exact vector insertion behavior already used by the
core service.

## Decision

For the MVP, `mirador-ingestion` will write directly to the core database using a
read/write application role and the same SQL vector insertion pattern used by
`mirador-core`.

`mirador-ingestion` will own and migrate only ingestion-specific tables, such as
`ingestion_jobs`. It will not migrate `documents` or `document_chunks`; those
remain owned by `mirador-core`.

## Consequences

### Positive

- Fastest path to a functional ingestion MVP.
- Avoids adding an internal core API before the ingestion workflow is proven.
- Reuses the existing `document_chunks.embedding` insertion pattern with
  parametrized SQL and explicit `::vector` casting.

### Negative

- Couples `mirador-ingestion` to the core database schema.
- Requires careful coordination if `mirador-core` changes `documents` or
  `document_chunks`.
- Gives two services write access to the same database boundary.

## Follow-up

When the ingestion workflow stabilizes, revisit an internal `mirador-core`
endpoint so the core service can become the only writer to its own domain tables.
