# Development Continuation Guide

This document is the operational handoff for continuing the page-builder thesis project. It records the current implementation state, local setup, architectural rules, verification commands, known limitations, and the recommended order for the remaining work.

## 1. Current status

Phases 1 and 2 of the roadmap are implemented.

### Phase 1 — editor stabilization

- One canonical component and builder type system
- One schema-driven property editor
- Strict TypeScript, ESLint, tests, build, and CI gates
- Validated import, clipboard, and persistence boundaries
- Corrected reset and import identity handling
- Bounded undo/redo history
- Recursive component-tree tests
- Route-level code splitting
- Explicit icon registry instead of importing the full icon package
- Removed unused Grid and duplicate legacy schema/type files

### Phase 2 — canonical site model and persistence

- Schema-versioned `SiteDocument`
- Transparent migration of legacy single-page documents
- Multi-page projects with unique slugs
- Per-page SEO metadata and responsive overrides
- Site theme tokens and asset-reference model
- Semantic text elements and link/button actions
- PostgreSQL project and immutable version storage
- Project CRUD and version-history Node.js API functions
- Rollback that creates a new version instead of overwriting history
- Remote-first persistence with browser storage as an offline cache
- Explicit single-user demonstration mode
- Docker Compose PostgreSQL configuration
- Vercel route and environment configuration

The next planned milestone is Phase 3: constrained AI-assisted site generation and editing.

## 2. Requirements

- Node.js 22.12 or newer
- npm
- Docker and Docker Compose for local PostgreSQL
- A Vercel account/CLI or another way to run the serverless functions locally
- A PostgreSQL database for full-stack operation

## 3. Initial setup

Install exact dependencies:

```bash
npm ci
```

Create the local environment file:

```bash
cp .env.example .env.local
```

Default local database values:

```dotenv
DATABASE_URL=postgres://page_builder:page_builder@localhost:5432/page_builder
DEMO_USER_ID=demo-user
```

Do not commit `.env.local`, provider keys, database credentials, or deployment tokens.

## 4. Running locally

### Frontend-only mode

```bash
npm run dev
```

This is useful for canvas work. The application falls back to its validated browser cache, but remote saves and version history will report that the backend is unavailable.

### Full-stack mode

Start PostgreSQL:

```bash
docker compose up -d postgres
```

Then run the frontend and API functions:

```bash
npx vercel dev
```

The API creates the required tables idempotently. The corresponding migration is also recorded in `server/migrations/001_projects.sql` for managed databases and manual deployments.

Stop the local database without deleting its data:

```bash
docker compose stop postgres
```

Use `docker compose down` only when the containers and network should be removed. Do not add `-v` unless the local PostgreSQL volume should intentionally be deleted.

## 5. Quality and verification

Run the complete quality gate before every push:

```bash
npm run check
npm audit --audit-level=high
git diff --check
```

The normal test run skips the PostgreSQL integration test when `DATABASE_URL` is absent. Run it explicitly against the local database with:

```bash
DATABASE_URL=postgres://page_builder:page_builder@localhost:5432/page_builder \
  npm run test -- src/server/persistence/postgresProjectRepository.integration.test.ts
```

Current verified baseline:

- TypeScript passes
- ESLint passes
- 18 regular tests pass
- PostgreSQL create/version/restore/delete integration test passes
- Production Vite build passes
- npm reports no known vulnerabilities

## 6. Architecture map

### Client and editor

- `src/pages/Project.tsx` coordinates site state, the active page, editor state, autosave, page management, history access, and preview navigation.
- `src/hooks/useBuilder.ts` owns page-level component mutations and bounded undo/redo history.
- `src/components/PageTabs.tsx` manages page selection, page creation/deletion, version listing, and rollback.
- `src/components/PropertiesEditor.tsx` edits component properties, page metadata, responsive overrides, and theme values.
- `src/renderer/CanvasRenderer.tsx` renders editable content.
- `src/renderer/ExportRenderer.tsx` renders content without editor controls.

### Canonical domain

- `src/types/builder.ts` contains the shared component, page, theme, asset, and site contracts.
- `src/domain/siteDocument.ts` contains document factories, slug handling, page/editor adapters, and the legacy migration.
- `src/utils/validators.ts` is the trust boundary for documents and component trees. Imported, cached, clipboard, API, and future model output must pass validation.

### Persistence

- `src/data/documentRepository.ts` is the client persistence gateway. The backend is authoritative; local storage is an offline cache.
- `api/projects.ts` exposes project list/get/create/save/delete operations.
- `api/project-versions.ts` exposes version history and restore operations.
- `src/server/persistence/postgresProjectRepository.ts` implements transactional PostgreSQL persistence and checksum-based version creation.
- `server/migrations/001_projects.sql` records the database schema.

### Deployment

- `vercel.json` preserves React Router routes on Vercel.
- `.env.example` documents required server configuration.
- `compose.yaml` provides a reproducible local PostgreSQL instance.

## 7. Data-model invariants

Preserve these rules while extending the system:

1. `schemaVersion` is mandatory. Add a migration before changing the stored shape incompatibly.
2. A site always contains at least one page.
3. Page IDs and slugs are unique within a site.
4. Component IDs are unique within a page tree.
5. Component depth, count, properties, style values, and URLs remain bounded and validated.
6. The browser never sends an unvalidated document directly into editor state.
7. The backend assigns the active demo owner; it does not trust an owner supplied by the browser.
8. A changed save creates one immutable version. Timestamp-only changes do not create versions.
9. Restore creates a new current version and never rewrites historical rows.
10. Local storage is a cache. A cached project missing on the server is promoted with `POST` on its next successful synchronization.

## 8. Save and version lifecycle

```text
Editor change
  → page builder state merged into SiteDocument
  → debounced autosave
  → validated browser cache write
  → PUT /api/projects
      → existing project: compare canonical checksum
      → changed content: transactionally append version and update current project
      → unchanged content: keep current version
      → missing project: client retries as POST (offline-created project)
```

The checksum canonicalizes object-key order and excludes the root `updatedAt` field. This prevents opening or timestamping an unchanged project from manufacturing history.

## 9. Single-user demonstration mode

Phase 2 intentionally uses a fixed `DEMO_USER_ID`. This is acceptable only for a scoped university demonstration.

Before enabling public multi-user access:

- Select an authentication provider.
- Verify an authenticated server-side identity on every API request.
- Replace `demoOwnerId()` with the verified identity.
- Add ownership and unauthorized-access integration tests.
- Add login/logout/session-expiry user interfaces.
- Decide how existing `demo-user` projects will be migrated or assigned.

Do not accept a user ID from request headers or request bodies as authentication.

## 10. Phase 3 implementation plan

Implement the AI feature as a constrained proposal system, not as direct document mutation.

### 10.1 Shared operation model

Add a discriminated `SiteOperation` union with a deliberately small vocabulary:

- `insert`
- `updateProps`
- `remove`
- `move`
- `replaceSubtree`
- `setPageProperties`
- `setThemeToken`
- `createPage`

Create pure functions for operation validation, application to a draft, human-readable summaries, and before/after diffs. Application must be atomic: either every accepted operation succeeds or none are committed.

Suggested locations:

```text
src/domain/operations/
├── types.ts
├── validateOperation.ts
├── applyOperations.ts
├── summarizeOperations.ts
└── *.test.ts
```

### 10.2 Provider-independent gateway

Add a server-only provider interface. Provider keys must never be bundled into the Vite client or stored in project JSON/local storage.

Suggested locations:

```text
src/server/ai/
├── provider.ts
├── promptBuilder.ts
├── structuredOutput.ts
├── runAgent.ts
└── providers/
    └── selectedProvider.ts
api/agent-runs.ts
```

The first endpoint should accept:

- Prompt
- Current validated document
- Active page and optional selected component
- `generate` or `edit` mode
- Optional session-only provider key

It should return a proposal containing:

- Run ID
- Summary
- Validated operations or candidate document
- Warnings
- Validation result
- Non-sensitive usage and latency metadata

### 10.3 Safety limits

Enforce limits before sending context and again before accepting output:

- Prompt length
- Document byte size
- Page/component count
- Tree depth
- Operation count
- Allowed property names and values
- Safe link/image URL schemes
- Existing target and parent IDs
- Valid parent/child relationships
- Generated ID replacement by application-owned IDs

Invalid output must never alter editor state or reach PostgreSQL.

### 10.4 Proposal interface

Add an editor panel with:

- Prompt input
- Generation/edit mode
- Current scope indicator
- Loading and retry states
- Operation summary
- Before/after diff
- Warnings and validation errors
- Accept/reject controls
- Optional per-operation selection

Accepting a proposal should produce one editor transaction and one undo entry. Rejecting it should leave the document unchanged.

### 10.5 Phase 3 tests and exit criteria

Required tests:

- Every operation type
- Atomic failure behavior
- Invalid/missing IDs
- Duplicate IDs and unsafe URLs
- Oversized documents/operation lists
- Provider errors, timeouts, malformed JSON, and schema-invalid output
- Accept creates one undo step
- Reject creates no state change or project version

Phase 3 is complete when benchmark prompts return previewable valid proposals and invalid provider output cannot mutate editor or stored state.

## 11. Phase 4 implementation plan

Publishing must remain independent of the AI provider and editor UI.

### Recommended model

Add `sites` and `publications` tables. Each publication is immutable and references the project version from which it was generated. A site points to one active publication.

Suggested API capabilities:

- Publish current project version
- List publication history
- Roll back the active publication
- Unpublish without deleting history
- Resolve a public site by stable slug

Suggested public route:

```text
/sites/:siteSlug/:pageSlug?
```

Build deterministic HTML/CSS/metadata artifacts from the canonical document. Do not serialize editor DOM, selection outlines, event handlers, or debugging controls.

Phase 4 tests should cover sanitization, deterministic rendering, internal navigation, responsive CSS, metadata, publish/rollback atomicity, caching, and isolation between site owners.

## 12. Phase 5 and thesis evidence

Keep implementation evidence while building:

- Architecture diagrams
- Schema and migration decisions
- Threat model and mitigations
- Benchmark prompts and expected outcomes
- Schema-valid proposal rate
- Successful operation-application rate
- Unintended change count
- Human correction count
- Acceptance/rejection rate
- Latency and token/cost observations
- Screenshots of diff, version history, responsive preview, and publishing
- Known failures and honest limitations

The central experiment should compare full-document regeneration with constrained operation-based editing of an existing site.

## 13. Known limitations and follow-up notes

- Authentication is fixed single-user demo mode.
- Asset references exist in the model, but upload/object-storage workflows are not implemented.
- Responsive editing currently exposes page-level overrides; component-level responsive controls still need UI and renderer support.
- HTML export is page-oriented. Multi-page downloadable artifact generation belongs with publishing.
- Preview navigation is an application preview route, not a public published site.
- API-level rate limiting and request logging are not implemented yet.
- Database schema setup is idempotent at runtime; a formal migration runner should be added before multiple production migrations exist.
- User-facing conflict resolution for simultaneous edits from multiple devices is not implemented. PostgreSQL serialization prevents version-number races, but the last accepted complete document becomes current.
- The Vitest dependency currently emits a Node deprecation warning about `module.register()`; tests still pass. Recheck after future dependency updates.

## 14. Recommended next work session

1. Start PostgreSQL and run the full-stack application.
2. Manually verify create, edit, second page, browser refresh, version history, and restore.
3. Define and test the `SiteOperation` union without adding any provider call.
4. Add atomic draft application and diff generation.
5. Add the AI endpoint behind a provider interface.
6. Add the proposal UI only after the operation layer is independently reliable.
7. Run the complete quality gate and PostgreSQL integration test.
8. Update this document and the roadmap when the phase exit criterion is met.

## 15. Deployment checklist

- Configure `DATABASE_URL` as a server-side secret.
- Configure `DEMO_USER_ID` for the demonstration environment.
- Run `npm run check` and the database integration test.
- Apply or verify the database schema.
- Confirm `/project/*`, `/preview/*`, `/api/projects`, and `/api/project-versions` routes.
- Create a project, edit from one browser, and open it in another browser.
- Restore an earlier version and confirm a new version is appended.
- Verify `.env*`, provider keys, database URLs, and tokens are absent from Git.
- Record a short fallback demonstration before the thesis defense.
