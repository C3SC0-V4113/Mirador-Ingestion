# Deployment

`mirador-ingestion` is deployed as a Node.js service on Railway.

## Runtime topology

- **Railway service**: runs this Fastify application.
- **Railway Postgres**: existing database shared with `mirador-core`.
- **Cloudflare R2**: durable storage for raw uploaded source files.

## Environment files

Use `.env.example` as the source template for local development and Railway
environment variables.

This project does **not** include `.dev.vars.example` because it is not a
Cloudflare Workers/Wrangler runtime. The service uses Cloudflare R2 through the
S3-compatible API from Node.js, so the same variables from `.env.example` apply
locally and in Railway.

If a future Worker is added, create a separate `.dev.vars.example` for that
Worker only.

## Local development

Use local file storage by default:

```env
STORAGE_PROVIDER=local
LOCAL_STORAGE_DIR=.data/uploads
EMBEDDING_PROVIDER=stub
```

This mode lets `/uploads` be tested without Cloudflare R2 or OpenAI.

## Railway production

Set these variables in Railway:

```env
NODE_ENV=production
STORAGE_PROVIDER=r2
DATABASE_URL_APP=<existing mirador-core Railway Postgres app connection>
DATABASE_URL_MIGRATION=<Railway Postgres migration connection>
R2_ACCOUNT_ID=<cloudflare-account-id>
R2_ACCESS_KEY_ID=<r2-access-key-id>
R2_SECRET_ACCESS_KEY=<r2-secret-access-key>
R2_BUCKET=<r2-bucket-name>
EMBEDDING_PROVIDER=stub
OPENAI_API_KEY=<set later when enabling real embeddings>
```

Keep `EMBEDDING_PROVIDER=stub` until real embeddings are intentionally enabled.

## Database ownership

`mirador-core` owns migrations for:

- `documents`
- `document_chunks`

`mirador-ingestion` owns migrations only for ingestion-specific tables, such as:

- `ingestion_jobs`

This service may write to `documents` and `document_chunks` during ingestion, but
it does not own or migrate those tables.

## Verification

Before deploying, run:

```bash
pnpm typecheck
pnpm build
pnpm test
```

The `/health` endpoint is configured as the Railway health check in
`railway.json`.
