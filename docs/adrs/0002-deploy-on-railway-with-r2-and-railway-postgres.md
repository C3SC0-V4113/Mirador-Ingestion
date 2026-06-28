# ADR 0002: Deploy ingestion on Railway with R2 and Railway Postgres

## Status

Accepted

## Context

`mirador-ingestion` needs a deployment shape that can receive raw source files, keep those files outside the application container, and write ingestion metadata into the same PostgreSQL database already used by `mirador-core`.

The next slice must remain testable without an OpenAI API key, so upload/storage must be independent from embedding generation.

## Decision

Deploy `mirador-ingestion` as a Node.js service on Railway.

Use Cloudflare R2 as the durable object store for raw uploaded source files. In production, set `STORAGE_PROVIDER=r2` and configure the R2 S3-compatible endpoint through `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_BUCKET`. The service uses endpoint `https://<R2_ACCOUNT_ID>.r2.cloudflarestorage.com` and S3 region `auto`.

Use the existing Railway Postgres database already used by `mirador-core` as the database connection for this service. `DATABASE_URL_APP` points at the application role for runtime access. `DATABASE_URL_MIGRATION` is reserved for migration commands.

Schema ownership remains split by service boundary:

- `mirador-core` owns migrations for `documents` and `document_chunks`.
- `mirador-ingestion` owns only ingestion-specific tables, such as `ingestion_jobs`.

## Consequences

- Railway runs the Node service and exposes `/health` for deployment health checks.
- Cloudflare R2 stores raw uploaded files independently from Railway's ephemeral filesystem.
- Local development and tests use `STORAGE_PROVIDER=local` and do not require external services.
- Uploading a file does not enqueue embeddings and does not call OpenAI.
- MAX_UPLOAD_BYTES caps accepted multipart file size; the default is 10 MiB for safe local and R2 buffering behavior.

