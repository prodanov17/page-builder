# Project Review and Thesis Roadmap

> Working analysis, not the final thesis title or submission abstract. Those should be written only after the scope is approved.
>
> Review date: 17 September 2026

## 1. Executive assessment

This repository is a functional prototype of a browser-based visual page builder. It already demonstrates a useful amount of frontend engineering: a component tree, recursive rendering, schema-driven property controls, nested containers, layer management, undo/redo, autosave, local project management, preview, reusable sections, JSON import/export, and static HTML export.

In its current form, it is a good course project or proof of concept, but not yet a complete production system or a sufficiently deep final thesis by itself. The strongest extension is not to add many more property controls. It is to turn the editor into an **AI-assisted, versioned website creation and publishing platform**.

The recommended scope is:

1. Stabilize and consolidate the existing editor.
2. Introduce a canonical, versioned document schema shared by the editor, AI service, persistence, and publisher.
3. Add an AI copilot that converts natural-language requests into validated, previewable, undoable editor operations.
4. Add backend project/version persistence and a real publish lifecycle with shareable URLs and rollback.
5. Evaluate the AI pipeline for validity, task completion, latency, and required human correction.

That scope preserves the substantial frontend work already completed while adding backend architecture, applied AI, validation, security, deployment, and an academically defensible evaluation.

In English, “дипломска работа” is usually **bachelor's thesis**, **graduation thesis**, or **final-year project**, depending on the university's official terminology. “I am defending my bachelor's thesis” is the natural phrase if this is the final work for a bachelor's degree.

## 2. What the project currently does

### User-facing functionality

| Area | Current capability | Status |
|---|---|---|
| Home | Create a project, open projects, or import project JSON | Working |
| Projects | List locally saved projects ordered by modification date | Working, browser-local only |
| Editor | Add text, button, image, input, icon, and container elements | Working |
| Composition | Nest elements inside containers and add prebuilt sections | Working, with limitations |
| Layers | Select, rename, collapse, navigate, reorder, and delete elements | Working |
| Properties | Edit content, dimensions, spacing, colors, typography, layout, and image fields | Working |
| History | Undo and redo editor state | Present, needs correction and bounds |
| Clipboard | Copy, cut, paste, and duplicate component trees | Present |
| Persistence | Autosave projects to browser `localStorage` | Working, with conflicting save paths |
| Preview | Open a route without the editor panels | Working, not fully clean/read-only |
| Export | Download project JSON or a single HTML file | Present, HTML output is limited |
| Import | Import project JSON | Present, validation is insufficient |
| Publishing | Menu items and button are visible | Placeholder; no implementation |
| AI generation | None | Not implemented |
| Accounts/cloud sync | None | Not implemented |
| Tests/CI | None found | Not implemented |

### Included reusable content

The project ships with four prebuilt component trees:

- Navbar
- Footer
- Hero section
- Cards section

These are stored as JSON strings, parsed, validated superficially, assigned fresh IDs, and inserted into the page.

## 3. Repository map

```text
page-builder/
├── docs/
│   ├── pagebuilder-slides.pdf       Existing 8-page presentation
│   ├── project_report.pdf           Existing 28-page implementation report
│   └── PROJECT_REVIEW_AND_THESIS_ROADMAP.md
├── public/                           Static public assets
├── src/
│   ├── builder-elements/            Renderable primitives
│   │   ├── ButtonElement.tsx
│   │   ├── ContainerElement.tsx     Recursively renders nested children
│   │   ├── GridElement.tsx          Unfinished and not registered
│   │   ├── IconElement.tsx
│   │   ├── ImageElement.tsx
│   │   ├── InputElement.tsx
│   │   ├── TextElement.tsx
│   │   └── componentMap.ts          Type-to-React-component registry
│   ├── components/                  Editor interface
│   │   ├── EditorLayout.tsx         Menubar/sidebar/canvas/properties shell
│   │   ├── ComponentsList.tsx       Hierarchical layers panel
│   │   ├── PropertiesEditor.tsx     Active schema-driven inspector
│   │   ├── CommandPallette.tsx      Primitive element palette
│   │   ├── PrebuiltComponents.tsx   Reusable section palette
│   │   ├── Sidebar.tsx
│   │   ├── Menubar.tsx
│   │   └── ui/                      Shared UI primitives
│   ├── config/
│   │   └── elementSchemas.ts        Older, unused, currently broken schema design
│   ├── data/
│   │   └── documentRepository.ts    `localStorage` project repository
│   ├── hooks/
│   │   ├── useBuilder.ts            Main editor state and mutations
│   │   ├── useAutoSave.ts           Debounced project autosave
│   │   ├── useDocumentActions.tsx   Save/import/export commands
│   │   ├── useGlobalKeybinds.ts     Keyboard shortcuts
│   │   ├── useBrowserZoom.ts        Whole-document browser zoom
│   │   └── useDebounce.ts
│   ├── pages/
│   │   ├── Home.tsx                 Entry/create/import screen
│   │   ├── ProjectsList.tsx         Local projects screen
│   │   ├── Project.tsx              Editor orchestration
│   │   └── Preview.tsx              Read-only-style preview route
│   ├── renderer/
│   │   ├── CanvasRenderer.tsx       Interactive renderer
│   │   └── ExportRenderer.tsx       Export renderer
│   ├── types/ and utils/            Types, schemas, palette, templates, validation
│   ├── App.tsx                      Route definitions
│   └── main.tsx                     Application entry point
├── package.json
├── package-lock.json
├── vite.config.ts
└── tsconfig*.json
```

The application has approximately 5,500 lines of TypeScript/TSX/CSS in `src`.

## 4. Current architecture

### Runtime flow

```text
Browser route
   │
   ├── Home / ProjectsList
   │      └── documentRepository ──> localStorage
   │
   └── Project editor
          ├── useBuilder ──> Builder state + history
          ├── palette/prebuilt JSON ──> add component tree
          ├── PropertiesEditor ──> update component/page props
          ├── ComponentsList ──> select/rename/reorder/delete
          ├── CanvasRenderer ──> componentMap ──> React elements
          ├── useAutoSave ──> documentRepository ──> localStorage
          └── useDocumentActions
                 ├── JSON download/import
                 └── ExportRenderer ──> serialized HTML download
```

### Current document model

```ts
interface Builder {
  id: string;
  name: string;
  components: Component[];
  styles: Record<string, string | number>;
}

interface Component {
  id: string;
  name?: string;
  type: "button" | "input" | "container" | "text" | "image" | "icon";
  props: Record<string, string | number | boolean | null | undefined>;
  placement?: { order?: number; alignSelf?: string };
  children?: Component[];
}
```

This tree model is the project's central abstraction. It is a good foundation for AI generation because the AI does not need to write React code. It only needs to create or edit a constrained document.

### Architectural strengths

- The document is independent from most editor UI, making alternate persistence and AI editing possible.
- Recursive components support reusable nested layouts.
- The renderer registry provides a clear extension point for new component types.
- The active property editor is data-driven rather than a separate hard-coded form per element.
- Editor and export rendering are separated conceptually.
- State changes are centralized enough to evolve into transactions/commands.
- Prebuilt component trees provide useful examples and future AI building blocks.

## 5. Technical audit

### Verification results

Commands were run from a clean dependency installation based on `package-lock.json`.

| Check | Result |
|---|---|
| `npm run build` | Passes because it runs Vite only |
| Production bundle | JS 1,258.15 kB minified / 286.30 kB gzip; Vite warns that the chunk exceeds 500 kB |
| `npm run lint` | Fails with 9 errors and 1 warning |
| `npx tsc -b` | Fails with numerous type errors |
| Test discovery | No test/spec files found |
| `npm audit` | 16 findings: 1 low, 2 moderate, 12 high, 1 critical |

The Git history explicitly removed the TypeScript check from the build to allow deployment. This means a green Vite build currently does not mean the codebase is type-correct.

The audit findings include both direct and transitive development/runtime packages. Direct dependencies reported include the locked versions of `react-router-dom` and Vite. Some advisories concern capabilities this SPA does not use, but the lockfile still needs a controlled upgrade and re-test rather than ignoring the report.

### Highest-priority correctness issues

1. **The canonical type system is fragmented.** `src/types/builder.ts` and `src/utils/types.ts` define overlapping builder/component types. The active editor schema, old `elementSchemas`, palette defaults, render components, and component map can disagree. This is the main cause of the failed type check.

2. **Two schema systems exist.** `src/utils/editor-schema.tsx` drives the actual properties panel. `src/config/elementSchemas.ts` is unused, incomplete, and fails TypeScript. The system should have one component registry containing type, defaults, validation, inspector controls, and renderer metadata.

3. **Save behavior is inconsistent.** Autosave writes through `documentRepository` using `builder_doc_<id>`, while the File > Save action and Ctrl/Cmd+S write a separate global `builderState` key that the normal project loader does not use. A user can receive “Project Saved!” without using the same storage path as the open project.

4. **New Page can detach state from the URL.** From an existing `/project/:projectId`, reset creates and immediately saves a document with a new ID, but the route remains on the old ID. Later saves can create confusing duplicate/orphan project entries.

5. **Editor import can also detach identity.** Home-page import assigns a fresh ID, but editor import replaces state without full validation, ID normalization, repository persistence, or navigation to the imported ID.

6. **Undo history is not robust.** Initialization can add duplicate snapshots, history is unbounded, and state changes are recorded as whole documents. AI edits need explicit transaction boundaries so one AI request is one undo step.

7. **Grid is dead/incomplete code.** `GridElement.tsx` references missing types and is absent from the domain union, palette, and component map.

8. **Container targeting state is unfinished.** `targetParentIdForNewComponent` is set and displayed in debug output but not actually consumed when adding an element. Selection happens to cover the empty-container flow, but the separate targeting concept is incomplete.

### Product and publishing gaps

- A “project” contains only one page; it is currently a page builder, not yet a website builder.
- Published state, publication versions, slugs, URLs, rollback, and unpublish do not exist.
- The Publish buttons, Project Settings, grid/outlines toggles, and help items are placeholders.
- HTML export is a snapshot of inline-styled markup. Buttons have no configurable links/actions, forms do not submit, SEO metadata is missing, assets remain remote URLs, and responsive breakpoints are not modeled.
- Empty-canvas and empty-container editor messages can appear in preview/export-related rendering paths.
- There is no media upload/library, asset ownership, or broken-image handling.
- No authentication, authorization, server persistence, sharing, or cloud synchronization exists.
- Imported JSON is not deeply validated, versioned, migrated, size-limited, or checked against allowed component properties.
- Arbitrary style values and external URLs will need allowlisting/sanitization before documents become public.

### UX, maintainability, and performance gaps

- The editor uses fixed-width side panels and is primarily a desktop interface.
- Whole-body CSS `zoom` is nonstandard and scales editor chrome together with the canvas.
- Responsive page modes (desktop/tablet/mobile) and breakpoint-specific values are absent.
- There is no direct drag-and-drop/reparent interaction; ordering is mainly button-based.
- Importing all Lucide icons through `* as Icons` likely contributes significantly to the large bundle.
- Routes are not lazy-loaded or split into chunks.
- Debug `console.log` calls remain in frequently rendered UI.
- The README contains only author names and provides no setup, architecture, commands, or limitations.
- There is no automated test pyramid, CI quality gate, error boundary, telemetry, or structured error handling.

## 6. Recommended thesis-level product

### Product definition

Build an AI-assisted low-code website platform where a user can:

1. Create a site manually or describe it in natural language.
2. Let the AI create an initial structured site or propose changes to the current one.
3. Inspect a change summary/diff before applying it.
4. Continue editing visually with deterministic controls.
5. Preview desktop, tablet, and mobile layouts.
6. Publish a version to a stable public URL.
7. Make later changes, republish, and roll back to an earlier version.

This is more coherent than adding disconnected advanced features. The core theme is **human-AI collaboration over a constrained visual document model**.

### Recommended project model

Move from a single `Builder` page to a versioned site model:

```ts
interface SiteDocument {
  schemaVersion: 1;
  id: string;
  ownerId: string;
  name: string;
  pages: PageDocument[];
  theme: ThemeTokens;
  assets: AssetReference[];
  createdAt: string;
  updatedAt: string;
}

interface PageDocument {
  id: string;
  name: string;
  slug: string;
  seo: { title: string; description: string };
  root: ComponentNode[];
  styles: ResponsiveStyleMap;
}
```

Add `schemaVersion` immediately. It permits imports, stored projects, AI output, and old documents to be migrated safely as the model changes.

The first new component capabilities should support real websites rather than decorative complexity:

- Links and button actions (`href`, target, page navigation)
- Headings and semantic text levels
- Form configuration and a safe submission target
- Responsive values/breakpoints
- Site navigation across pages
- SEO metadata
- Uploaded asset references

## 7. AI site-building architecture

### Key recommendation

Keep the editor frontend-first, but do **not** call an AI provider directly from browser code and do not trust raw model output. Add a small server-side AI gateway.

```text
User prompt + current document
              │
              ▼
      AI generation endpoint
      ├── authentication/rate limit
      ├── prompt/context builder
      ├── model-provider adapter
      └── structured-output request
              │
              ▼
      Candidate edit operations
              │
      ┌───────┴────────┐
      │ schema validate │
      │ semantic checks │
      │ sanitize URLs   │
      │ repair/retry    │
      └───────┬────────┘
              ▼
        Client-side preview
       accept / reject / edit
              │
              ▼
   One transactional state update
       + one undo history entry
```

### Full-state generation versus edit operations

The two approaches should both exist, but for different cases.

**Full document generation** is appropriate when the canvas is empty. The model can generate a complete `SiteDocument` or page tree, which is then validated and normalized before preview.

**Operation generation** is safer for an existing site. Instead of reconstructing everything, the model returns a constrained list such as:

```json
{
  "summary": "Add a dark hero section and change the primary color",
  "operations": [
    {
      "op": "insert",
      "parentId": "page-root",
      "index": 0,
      "component": { "type": "container", "props": {}, "children": [] }
    },
    {
      "op": "setThemeToken",
      "token": "color.primary",
      "value": "#6d28d9"
    }
  ]
}
```

Use a small operation vocabulary:

- `insert`
- `updateProps`
- `remove`
- `move`
- `replaceSubtree`
- `setPageProperties`
- `setThemeToken`
- `createPage`

Each operation must be checked for existing IDs, valid parent/child relationships, allowed props, size/depth limits, valid URLs, and safe style values. IDs should be created by application code, not trusted from the model.

This design has four important benefits:

- The model cannot silently erase unrelated work.
- A human-readable diff can be shown before applying changes.
- One request can become one atomic undo/redo transaction.
- Operation success and failure can be measured during evaluation.

### Is this really an “agent”?

A single prompt that returns one JSON object is structured generation, not much of an agent. To justify the term “agent,” give it a bounded tool loop:

- `inspect_document`
- `find_components`
- `apply_operations_to_draft`
- `validate_draft`
- `render_preview` (optional screenshot later)
- `finish_with_proposal`

The agent may inspect, propose, validate, and repair, but it should not publish without a separate explicit user action. This is bounded agency with a clear safety boundary.

### Backend runtime choice

| Choice | Advantages | Costs | Recommendation |
|---|---|---|---|
| TypeScript/Node.js serverless function | Shares types and validation with React; simplest Vercel deployment; least glue code | Long agent runs must fit function constraints | **Selected: best fit for this codebase and deployment target** |
| Python service | Strong AI ecosystem and convenient experiment/evaluation tooling | Duplicates models unless generated from one JSON Schema; separate runtime and deployment | Valid alternative, but unnecessary for the approved scope |
| Browser directly to AI provider | No backend to operate | Exposes or mishandles secrets, weak rate/cost control, provider coupling, limited validation/auditing | Do not use as the primary design |

The approved implementation uses TypeScript/Node.js serverless functions. This keeps the document types, JSON Schema validation, operation definitions, and tests in the same language as the editor. Python would not improve model output by itself and would add a second model/type implementation without a requirement that justifies it.

### API key modes

Support two modes behind the same gateway interface:

1. **Hosted key (recommended default for the university demo):** the application owner configures the provider key as a sensitive server environment variable. Add per-user/request quotas and rate limits.
2. **Bring your own key (optional):** the browser sends the key to the gateway for that request only over HTTPS. The server keeps it only in request memory, never logs it, never returns it, and never stores it in browser persistence or the database.

BYOK reduces your model bill but does not eliminate the backend: the gateway is still needed for validation, provider abstraction, rate limiting, and consistent behavior. If permanent BYOK storage is ever added, it requires encryption with a managed key system and a deletion/rotation workflow; that is unnecessary for the first thesis version.

### Minimum AI endpoint contract

```text
POST /api/agent/runs
Request:  prompt, currentDocument, selectedComponentId?, mode, providerConfig?
Response: runId, summary, operations, warnings, validationResult, usage

POST /api/agent/runs/:id/apply
Request:  accepted operation indexes / edited operations
Response: new project version
```

Streaming status is a good enhancement, but a queued multi-agent system is not required. A reliable single bounded agent is easier to defend and evaluate.

## 8. Publishing design

There are two separate deployment problems:

1. Deploying the **builder application** itself.
2. Publishing the **sites created by users**.

They do not need to use the same mechanism.

### Recommended user-site publishing flow

For the first complete version, do not create a new Vercel project for every user site. Treat a publication as an immutable artifact:

```text
Editable project
    │ Publish
    ▼
Validate document ──> render clean HTML/CSS/metadata
    │
    ├── save immutable publication artifact
    ├── save version + checksum + timestamp in database
    └── point site's active version to the artifact
                               │
                               ▼
                    https://app-domain/sites/my-slug
```

Required publication records:

```text
sites:         id, project_id, slug, active_publication_id, custom_domain?
publications:  id, site_id, project_version_id, artifact_url, checksum, created_at
```

This gives stable URLs, atomic publish, rollback, publication history, and provider independence. Generated artifacts can initially live in database/object storage and be served through the backend or CDN. “Unpublish” only clears the active version; it does not destroy history.

Creating one external deployment per site through the Vercel REST API can be an optional advanced adapter. Vercel supports programmatic deployments and domain operations, but per-site projects add provider tokens, quotas, failure recovery, domain verification, cleanup, and tighter vendor coupling. That complexity is useful only after the provider-independent publication model works.

### Hosting options for the builder and AI service

Prices and product limits change; the figures below were checked on the review date and should be rechecked before deployment.

| Option | Shape | Strengths | Weaknesses | Fit |
|---|---|---|---|---|
| Vercel only | Vite frontend + Node.js Functions + managed DB/storage | Fastest setup, shared TypeScript types, Git previews, automatic scaling, one platform | Function time/runtime constraints, provider coupling, multiple external managed services; Hobby is for personal non-commercial use | **Selected for implementation** |
| Vercel + managed application host | Vite on Vercel; separate Node.js service; managed Postgres/object storage | Conventional long-running API and clean frontend/backend boundary | Two deployments, CORS, separate logs/config, possible free-tier cold starts | Alternative if function limits become blocking |
| One self-hosted VPS | Docker Compose: reverse proxy + frontend + Node.js API + PostgreSQL, optional object storage | Full control, predictable architecture, portable, demonstrates DevOps and can host publication artifacts directly | You own patching, firewall, TLS, backups, monitoring, process health, and incident recovery | Best if operations are intentionally part of the thesis |
| Cloudflare stack | Worker + static assets + storage/services | Strong global static delivery and integrated full-stack primitives | Requires platform-specific adaptation from the selected Vercel design | Viable alternative, not selected |

As a current price reference for the alternatives, Render lists free web-service compute with limitations and a paid 512 MB service at USD 7/month. DigitalOcean lists basic virtual machines from USD 4/month (512 MiB) and USD 6/month (1 GiB). A 1 GiB instance is a more realistic minimum than 512 MiB for a reverse proxy, application API, and database, though production sizing must be measured.

### Deployment recommendation

Use this sequence:

1. **Development and first defense demo:** Vercel for the React app and TypeScript/Node.js functions; PostgreSQL for persistence; object storage only if image upload/publication artifacts require it.
2. **Portability demonstration:** keep the domain logic framework-independent and include a local development setup.
3. **Optional comparison chapter/demo:** document how the same API could move to a conventional Node.js server or VPS if function constraints become relevant.

This keeps the first implementation simple without making VPS administration a prerequisite for finishing the product.

## 9. Proposed target architecture

```text
┌──────────────────────────────── React/Vite editor ────────────────────────────────┐
│ Visual canvas │ Layers │ Inspector │ AI chat/diff │ Responsive preview │ Publish │
└───────────────────────────────┬────────────────────────────────────────────────────┘
                                │ HTTPS API
                 ┌──────────────┴──────────────┐
                 │ Node.js serverless API       │
                 │ auth / projects / versions  │
                 │ AI gateway / validation     │
                 │ publishing / rate limits    │
                 └───────┬───────────┬─────────┘
                         │           │
               ┌─────────▼───┐   ┌───▼─────────────────┐
               │ PostgreSQL  │   │ AI provider adapter │
               │ documents   │   │ hosted key or BYOK  │
               │ versions    │   └─────────────────────┘
               │ publications│
               └───────┬─────┘
                       │
               ┌───────▼────────────────┐
               │ Static artifact/assets │
               │ object storage or disk │
               └────────────────────────┘
```

Suggested backend modules:

```text
api/
├── agent.ts            AI generation endpoint
├── projects.ts         Project and version operations
└── publications.ts     Publish, rollback, and unpublish
src/server/
├── domain/             Canonical operations and validation rules
├── schemas/            Shared JSON Schemas and TypeScript types
├── services/           AI orchestration and publishing
├── providers/          Model-provider adapters
└── persistence/        Database repositories
tests/
└── server/             API, validation, and service tests
```

## 10. Complexity that adds academic value

Prioritize complexity that can be explained, tested, and measured.

### Must have

- Canonical schema with migrations and strict validation
- Correct type-checking, linting, and CI
- Backend persistence with project version history
- AI full-generation and edit-operation workflows
- Diff/accept/reject and transactional undo for AI changes
- Public site URL, publish versions, unpublish, and rollback
- Security controls: secret handling, rate limits, payload/depth limits, URL/style sanitization
- Unit, integration, and end-to-end tests for core workflows
- Architecture, threat model, deployment, and evaluation documentation

### Strong additions

- Multi-page projects and internal navigation
- Responsive breakpoint editing
- Authentication and per-user project ownership
- Asset upload/library
- Provider-independent AI adapter
- Dockerized local environment
- Accessibility checks for generated pages

### Optional only after the core is reliable

- Custom domains
- Vercel deployment adapter per published site
- AI screenshot/vision feedback loop
- Drag-and-drop reparenting
- Real-time collaborative editing
- Template marketplace

Avoid adding collaboration, payments, custom domains, multiple autonomous agents, and a plugin marketplace all at once. Breadth without reliability will weaken the final demonstration.

## 11. Evaluation plan for the thesis

The AI feature becomes academically stronger when it is evaluated rather than merely demonstrated.

Create a fixed benchmark of approximately 20–30 tasks across categories:

- Generate a landing page from an empty project.
- Add a hero section without changing the footer.
- Change theme colors across a site.
- Create a second page and link to it.
- Make a section responsive.
- Modify one selected component.
- Handle an impossible or ambiguous request safely.

Compare **full-state regeneration** with **operation-based editing** on:

- Schema-valid output rate
- Successful application rate
- Unintended component deletion/change count
- Task completion score using a written rubric
- Number of manual corrections needed
- Latency
- Input/output tokens or estimated model cost
- User acceptance/rejection rate

Useful experimental claim to test:

> Constrained operation-based generation produces safer and more locally accurate edits to existing visual documents than complete document regeneration.

The result does not need to prove that AI is always better. A clear method, honest failure analysis, and reproducible results are more defensible.

## 12. Implementation roadmap

### Phase 0 — Baseline and scope lock

- Decide whether the target is single-page publishing or a true multi-page site builder. Multi-page is recommended.
- Record a short screen capture and sample JSON from the current version as the baseline.
- Turn this review into issues/milestones.

### Phase 1 — Stabilize the current editor ✅ Completed

- Merge duplicate builder/component types.
- Remove the unused schema system or replace both systems with one registry.
- Fix TypeScript and lint failures; restore `tsc` to the build/CI gate.
- Update dependencies and resolve the audit findings.
- Unify manual save and autosave through one repository.
- Correct reset/import identity behavior.
- Bound and test history; make transactions explicit.
- Remove or fully integrate Grid.
- Add unit tests for recursive tree operations and document validation.
- Add route-level lazy loading and replace the all-icons import.

**Exit criterion:** build, type-check, lint, tests, and dependency audit policy pass in CI.

### Phase 2 — Canonical model and backend persistence ✅ Completed

- Add schema versioning and migrations.
- Add pages, slugs, theme tokens, SEO, actions/links, and responsive values.
- Build TypeScript/Node.js project/version APIs and PostgreSQL persistence.
- Add authentication or, at minimum, a clearly scoped single-user demo mode.
- Keep local storage as an offline cache, not the source of truth.

**Exit criterion:** projects survive browser/device changes and every save creates a recoverable version under a clear policy.

### Phase 3 — AI copilot ⏭️ Next

- Implement provider adapter and server-side secret handling.
- Define JSON Schema for full documents and edit operations.
- Build prompt/context assembly with document size limits.
- Validate, normalize, and optionally repair model output.
- Add AI panel, diff preview, accept/reject, and one-step undo.
- Add hosted-key mode first; add session-only BYOK if time allows.
- Log non-sensitive run metadata for evaluation.

**Exit criterion:** benchmark prompts produce valid proposals; invalid output never directly mutates stored project state.

### Phase 4 — Publishing

- Build a clean deterministic renderer independent of editor affordances.
- Add publication artifacts, stable slugs, version history, rollback, and unpublish.
- Add link behavior, metadata, responsive CSS, and asset handling.
- Add public-route caching and isolation/sanitization tests.

**Exit criterion:** a generated site can be edited, published, opened from another browser, updated, and rolled back.

### Phase 5 — Evaluation and defense preparation

- Run the fixed AI benchmark and analyze results.
- Record deployment cost/latency observations.
- Add end-to-end tests for create → AI edit → manual edit → publish → rollback.
- Write architecture decisions, threat model, limitations, and future work.
- Prepare a live demo with a prerecorded fallback.

## 13. Suggested demonstration scenario

1. Sign in and create an empty project.
2. Prompt: “Create a responsive portfolio site for a software engineering student.”
3. Review the AI's operation summary and accept it.
4. Manually change one component in the property editor.
5. Prompt: “Add a projects section above the contact section; do not change the hero.”
6. Show that the diff touches only the intended subtree.
7. Undo and redo the complete AI transaction.
8. Preview desktop and mobile modes.
9. Publish and open the public URL in a separate browser/private window.
10. Change the site, publish a second version, then roll back to version one.

This scenario demonstrates frontend editing, structured AI, safety, backend persistence, responsive rendering, and publishing in one coherent story.

## 14. Approved implementation direction

The approved baseline is:

1. **Backend language:** TypeScript/Node.js serverless functions sharing schemas with the React editor.
2. **Primary deployment:** Vercel for the application and API functions.
3. **Document scope:** multi-page websites with responsive behavior.
4. **Identity scope:** project ownership through authenticated users, with the exact authentication provider selected during implementation.
5. **AI credentials:** hosted key for the main demonstration, with session-only BYOK as an optional mode.

The proposed university title and short submission summary are stored separately in `docs/THESIS_SUBMISSION_SUMMARY.md`.

## 15. Sources for deployment decisions

- [Vercel documentation for Vite projects](https://vercel.com/docs/frameworks/frontend/vite)
- [Vercel Functions runtimes](https://vercel.com/docs/functions/runtimes)
- [Vercel REST API for programmatic deployments and domains](https://vercel.com/docs/rest-api)
- [Vercel deployment methods](https://vercel.com/docs/deployments/overview)
- [Vercel sensitive environment variables](https://vercel.com/docs/environment-variables/sensitive-environment-variables)
- [Vercel pricing](https://vercel.com/pricing)
- [Render pricing](https://render.com/pricing)
- [DigitalOcean Droplet pricing](https://www.digitalocean.com/pricing/droplets)
- [Cloudflare Workers static assets](https://developers.cloudflare.com/workers/static-assets/)
- [Cloudflare Pages custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)
