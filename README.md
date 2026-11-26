# Page Builder

A browser-based visual page builder built with React, TypeScript, and Vite. It represents a page as a validated component tree that can be edited visually, saved locally, previewed, imported/exported as JSON, and exported as static HTML.

## Current features

- Text, button, image, input, icon, and nested container elements
- Schema-driven property editor
- Hierarchical layers panel with rename and reorder controls
- Reusable navbar, hero, cards, and footer sections
- Undo and redo history
- Debounced project autosave in browser storage
- Project list, preview route, JSON import/export, and HTML export
- Keyboard shortcuts and clipboard operations
- Recursive validation for imported documents and components

## Development

Requirements: Node.js 22.12 or newer and npm.

```bash
npm ci
npm run dev
```

The following commands are available:

```bash
npm run typecheck  # TypeScript project check
npm run lint       # ESLint
npm test           # Vitest regression suite
npm run build      # Type-check and create the production bundle
npm run check      # Run the complete local quality gate
```

## Architecture

- `src/types/builder.ts` defines the canonical builder document and renderer contract.
- `src/hooks/useBuilder.ts` owns editor state, tree mutations, and bounded history.
- `src/data/documentRepository.ts` validates and persists local projects.
- `src/renderer/` separates interactive canvas rendering from exported output.
- `src/builder-elements/` contains the registered visual primitives.
- `src/utils/editor-schema.tsx` drives the component properties interface.

The detailed project assessment and implementation roadmap are available in [docs/PROJECT_REVIEW_AND_THESIS_ROADMAP.md](docs/PROJECT_REVIEW_AND_THESIS_ROADMAP.md).

The complete setup, architecture handoff, implementation notes, known limitations, and next-phase checklist are in [docs/CONTINUATION_GUIDE.md](docs/CONTINUATION_GUIDE.md).

## Current scope

The editor now uses a versioned, multi-page site schema and a Node.js serverless API backed by PostgreSQL. Each changed save creates an immutable project version; older versions can be restored as a new version. Browser storage is retained only as an offline cache. AI-assisted editing and published hosting remain planned for later implementation phases.

## Backend persistence

Copy `.env.example` to `.env.local` and set `DATABASE_URL`. The API runs in an explicitly scoped single-user demonstration mode controlled by `DEMO_USER_ID`; production authentication and user ownership are a later hardening step.

For a local PostgreSQL instance:

```bash
docker compose up -d postgres
```

Run the complete Vercel-style frontend and API locally with `npx vercel dev`. `npm run dev` still starts the frontend alone; in that mode, saves remain available in the browser cache and report that remote sync is unavailable. Database tables are created idempotently by the API, and the equivalent SQL is recorded in `server/migrations/001_projects.sql`.

The version policy is deliberate: an autosave creates a new immutable version only when its document checksum differs from the current version. Restoring history never overwrites an old record; it creates a new current version containing the restored document.

## Authors

- Трајче Проданов — 221164
- Раде Перовановиќ — 221018
