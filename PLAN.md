# Plan de construcción — `mirador-ingestion`

> Documento de arranque en frío. Este repo empieza **vacío**. Leé este plan entero
> antes de escribir código. Las rutas a otros proyectos son absolutas (Windows,
> `E:\Repositorios\...`).

## 1. Qué es y por qué existe

Mirador es un chatbot ejecutivo para un CEO. Para responder preguntas documentales
(políticas, procesos, manuales) usa **RAG**: recupera fragmentos de documentos por
similitud semántica y los cita. Para que eso funcione, los documentos tienen que estar
**troceados, embebidos y guardados** en la base vectorial.

`mirador-ingestion` (ESTE repo) es el servicio que hace eso: toma documentos
(**PDF, Word, PPTX, Excel, Markdown…**), los **trocea** (chunking), genera **embeddings**
y los **inserta** en la tabla `document_chunks` de la base de `mirador-core`.

> Mentalidad clave: esto **no es magia nueva**. `mirador-core` ya tiene la lógica de
> ingesta en un script de un solo uso (`scripts/ingest-knowledge.ts`). Este servicio es
> **ese script convertido en servicio asíncrono y multi-formato**. Andá a leerlo primero.

### Cómo funciona el RAG (contexto mínimo)

- Un **embedding** es un vector de 1536 números que representa el *significado* de un
  texto (lo produce el modelo `text-embedding-3-small` de OpenAI).
- Textos con significado parecido → vectores que apuntan en direcciones parecidas
  (**similitud coseno**).
- Tu trabajo termina cuando cada documento quedó como filas en `document_chunks`, cada
  una con su `content` (texto), su `embedding` (vector) y su `locator` (de qué sección
  salió → la futura cita). El core hace la búsqueda; vos solo poblás la tabla.

## 2. Repos de referencia (leelos antes de codear)

- **`E:\Repositorios\chat-core`** — dueño del esquema y de la lógica que vas a reusar:
  - `scripts/ingest-knowledge.ts` — **la ingesta actual de un solo uso**. Tu base
    conceptual: chunkear → `embeddings.embed(...)` → `insertDocumentWithChunks(...)`.
  - `src/modules/knowledge/knowledge.repositories.ts` — `insertDocumentWithChunks` y el
    INSERT con cast `$N::vector`. **Copiá este patrón de inserción exacto** (las columnas
    `vector` no se escriben por el cliente tipado de Prisma, sino con SQL parametrizado).
  - `src/modules/knowledge/embeddings/` — `EmbeddingProvider` (OpenAI + stub). Reusá la
    misma idea y **el mismo modelo**.
  - `prisma/schema.prisma` — modelos `Document` y `DocumentChunk` (mirá los campos y
    enums `DocumentStatus`).
  - `docs/adrs/0009-adopt-knowledge-layer-rag-retrieval-with-citations.md` — el diseño
    de la capa de conocimiento.

## 3. Decisiones de arquitectura ya tomadas (no re-litigar)

1. **Stack:** Node 22 + TypeScript + Fastify + Prisma (mismo stack que el core). pnpm.
2. **Embeddings:** OpenAI `text-embedding-3-small` (1536 dims). **DEBE ser idéntico al
   del core.** Si cambia el modelo o las dimensiones, el retrieval del core deja de
   funcionar y hay que **reingestar todo**.
3. **Extracción multi-formato:** usar **`officeparser`** (npm). Parsea PDF, DOCX, PPTX,
   XLSX, ODT, ODP, ODS, RTF, CSV, MD, HTML, y **trae chunking RAG nativo** por límites
   naturales (párrafos, headings, páginas, slides, hojas). Una sola dependencia cubre
   todo lo que se pidió. (Alternativa: `office-text-extractor`, que combina `mammoth` +
   `pdf-parse` + `xlsx`. Verificá la versión y API actuales antes de fijar.)
4. **Cola:** tabla en **PostgreSQL** (la misma base), no Redis ni Cloudflare Queues, para
   el MVP (lo pide el checkpoint del proyecto).
5. **Storage de archivos fuente:** **Cloudflare R2** (S3-compatible) en la versión
   avanzada; en el MVP alcanza con upload directo o una carpeta local.

## 4. DECISIÓN ABIERTA que debés resolver primero (con un ADR)

**¿Cómo escribe la ingesta en `document_chunks`?** Dos opciones, con tradeoff real:

- **A — Escritura directa a la DB del core** (rol `mirador_app`, reusando
  `insertDocumentWithChunks`). Más simple y rápido. Contra: dos servicios con acceso de
  escritura a la misma base → acoplamiento de esquema (`document_chunks`/`documents` son
  del core; vos las escribís pero no las migrás).
- **B — Vía un endpoint interno nuevo del core** (p. ej. `POST /internal/core/documents`
  que reciba el documento ya chunkeado+embebido y haga el insert). Mantiene **una sola
  frontera de DB**. Contra: hay que agregar ese endpoint en `mirador-core`.

**Recomendación:** empezá con **A** para el MVP (velocidad), y registrá un ADR dejando
**B** como evolución cuando el sistema madure. La tabla `ingestion_jobs` (la cola) **sí**
es 100% tuya: la creás y migrás vos, en la misma base.

## 5. El pipeline (modelo mental)

```text
Documento (.pdf/.docx/.pptx/...) 
   → [storage: R2 o local]
   → [cola: fila PENDING en ingestion_jobs]
   → WORKER:
        1. baja el archivo
        2. extrae texto + estructura      (officeparser)
        3. trocea en chunks con locator   (chunking RAG)
        4. embebe cada chunk              (OpenAI, 1536 dims)
        5. INSERT en documents + document_chunks  (cast $N::vector)
        6. marca document.status = INDEXED y job = DONE
```

## 6. Nivel BÁSICO (MVP funcional)

Objetivo: ingerir un archivo multi-formato y dejarlo consultable por el core, **sin cola**
(procesamiento síncrono) para arrancar.

1. `pnpm init`; deps: `fastify`, `@prisma/client`, `@prisma/adapter-pg`, `pg`,
   `officeparser`, `openai`, `zod`. dev: `prisma`, `typescript`, `tsx`, `vitest`, `eslint`.
2. `tsconfig.json` y estructura de módulos copiando el estilo de
   `E:\Repositorios\chat-core` (Fastify en `app.ts`, entrypoint `server.ts`, env con zod).
3. Prisma: apuntá a la **misma base** que el core. Para el MVP, **no migres** `documents`/
   `document_chunks` (son del core); solo creá tu tabla `ingestion_jobs`. Usá el cliente
   con `@prisma/adapter-pg` (mirá `src/shared/db/prisma.ts` del core).
4. Extracción: una función `extractDocument(filePath): { sections: {content, locator}[] }`
   usando `officeparser` (su salida AST / RAG chunks ya te da secciones con título).
5. Embeddings: copiá el `EmbeddingProvider` OpenAI del core
   (`src/modules/knowledge/embeddings/openai-embedding-provider.ts`).
6. Inserción: copiá `insertDocumentWithChunks` de
   `src/modules/knowledge/knowledge.repositories.ts` (con el INSERT `$N::vector`).
7. Endpoint `POST /ingest` (multipart) que reciba UN archivo, ejecute el pipeline
   síncrono y devuelva `{ document_id, chunks }`. Más un `GET /health`.
8. Verificación: subí un PDF y un DOCX; confirmá filas en `document_chunks` con embeddings;
   levantá `mirador-core` y preguntá algo cuyo contenido esté en el doc → debe citarlo.

## 7. Nivel AVANZADO (producción)

1. **Cola asíncrona:** tabla `ingestion_jobs` (`id, source_uri, status: PENDING|PROCESSING|
   DONE|FAILED, error, attempts, created_at, updated_at`). El `POST /ingest` encola y
   responde `202`; un **worker** (loop que poll-ea, o BullMQ+Redis si escalás) procesa.
2. **Cloudflare R2** como origen de archivos: subí los documentos a R2 y guardá su
   `source_uri`; el worker los baja con `@aws-sdk/client-s3` apuntado al endpoint de R2.
3. **Multi-formato completo** con `officeparser` (PDF, DOCX, PPTX, XLSX, ODT, …) +
   manejo de errores por formato (archivos corruptos → job `FAILED` con motivo).
4. **Idempotencia y dedupe:** `content_hash` (sha256) por documento y por chunk (el
   esquema ya los tiene). Reingesta: borrá la versión previa del mismo `source_uri`/título
   antes de insertar (como hace `scripts/ingest-knowledge.ts`).
5. **Chunking configurable:** tamaño objetivo y overlap; respetar límites naturales
   (secciones/slides). `officeparser` ofrece estrategias RAG; ajustá según calidad de
   retrieval.
6. **`access_scope`** por documento (hoy el core usa `'CEO'`); parametrizalo.
7. **Reintentos** con backoff y límite de `attempts`; dead-letter para los que fallan.
8. **Observabilidad:** logs estructurados (Pino, como el core), métrica de jobs/min,
   tiempo de embedding.
9. **Deploy Railway** (`railway.json`, Nixpacks) en el mismo proyecto/región que el core;
   misma base. Si creás `ingestion_jobs`, corré su migración en el `startCommand`.

## 8. Contrato con el esquema del core (crítico)

- **`documents`**: `title`, `source_uri`, `doc_type`, `version`, `content_hash`,
  `access_scope`, `status` (`PENDING`/`INDEXED`/`FAILED`), `indexed_at`.
- **`document_chunks`**: `document_id`, `chunk_index`, `content`, `embedding vector(1536)`,
  `token_count`, `locator`, `content_hash`.
- **El embedding se inserta con SQL parametrizado** `... VALUES (..., $N::vector, ...)`,
  pasando el vector como literal `"[v1,v2,...]"` (ver `toVectorLiteral` en el core). El
  cliente tipado de Prisma **no** puede escribir columnas `vector`.
- Marcá `status = 'INDEXED'` solo cuando todos los chunks se insertaron bien.

## 9. Variables de entorno

| Variable | Descripción |
| --- | --- |
| `DATABASE_URL_APP` | Conexión RW a la base del core (escribe `documents`/`document_chunks`) |
| `DATABASE_URL_MIGRATION` | Si creás `ingestion_jobs`, para correr su migración |
| `OPENAI_API_KEY` | Para los embeddings |
| `EMBEDDING_PROVIDER` / `EMBEDDING_MODEL` | `openai` / `text-embedding-3-small` (¡idéntico al core!) |
| `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET` | Solo nivel avanzado (R2) |
| `PORT` | Railway lo inyecta |

## 10. Verificación end-to-end

- `POST /ingest` con un **PDF**, un **DOCX** y un **PPTX** → cada uno genera filas en
  `document_chunks` con embeddings de 1536 dims.
- `documents.status = 'INDEXED'`.
- Reingesta del mismo archivo → no duplica (idempotencia por `content_hash`).
- En `mirador-core`, una pregunta documental sobre el contenido → respuesta con `citations`
  que apuntan al documento y su `locator`.

## 11. Convenciones

- Documentación en español técnico (igual que el ecosistema Mirador).
- Identificadores, comentarios de código y UI strings en inglés.
- Un ADR por decisión estructural; empezá con el ADR de la **decisión abierta** (sección 4).
- Verificá versiones actuales de `officeparser` y del SDK antes de fijarlas.
