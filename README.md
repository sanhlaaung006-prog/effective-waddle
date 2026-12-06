# TutorTwin

An online-first, dark-by-default study platform for GED and IGCSE students. It combines focused
lessons, quizzes, flashcards, a searchable paper library and a two-layer AI tutor. The MVP runs as
a static React application; provider keys are optional.

## Quick start

```bash
npm install
npm run dev          # local development on port 5173
npm run build        # TypeScript check + production build in dist/
npm run preview      # preview the production build
npm test             # core regression tests
npm run gateway:dev  # optional Rust provider gateway (requires cargo)
```

`dist/` can be deployed to any static web host. Online accounts, cloud sync and a secure AI proxy
are the next platform phase.

## Tutor connections

TutorTwin is keyless by default. Settings offers three modes:

1. **Free online (default):** Pollinations Classic, an anonymous public text endpoint. No account
   or API key is required. The adapter calls its OpenAI-compatible chat endpoint and can fall back
   to its documented plain-text endpoint. This service is best-effort, rate-limited and intended for
   prototypes, so the UI shows a clear notice and falls back to the local tutor on failure.
2. **Offline only:** answers from the built-in curriculum and imported documents without network
   requests.

## Rust provider gateway

`server/` contains an async Rust gateway for provider orchestration. It is the production path for
server-managed private keys: the browser calls `/api/tutor`, and the gateway handles provider
selection, health, timeouts, concurrency limits and two-layer routing. Private keys are read only
from server environment variables; they are never accepted from or returned to the browser.

```bash
cd server
cp .env.example .env
cargo run
```

Set `VITE_TUTORTWIN_GATEWAY_URL` when building the web app to make the Rust gateway the default
connection. Without it, the app continues to work in browser keyless/free or offline mode.

The gateway rotates across configured provider routes for health-based failover. It does not harvest
credentials or retry a rate-limited provider to evade its limits. See `server/README.md` for the API
and private-provider configuration.
3. **Private provider (optional):** OpenAI-compatible hosted or local endpoints. API key fields are
   hidden unless this mode is selected. Browser-held keys are for prototypes only; a public launch
   should move provider calls behind a server-side proxy.

Do not enter personal information into public AI endpoints. Verify important answers with a
textbook or teacher. The public endpoint's current limits are documented by
[Pollinations](https://github.com/pollinations/pollinations/blob/master/APIDOCS.md).

## Two-layer tutor

1. Retrieve relevant chunks from the curriculum and imported library.
2. Layer 1 produces a fast draft and may flag a problem for deeper work.
3. Layer 2 checks and expands the answer when Deep Mode is enabled or automatic routing is
   available on the configured provider.

Private providers can route hard questions automatically. The anonymous public endpoint uses one
pass by default because its cooldown makes immediate follow-up requests unreliable; Deep Mode can
still request a second pass, with a graceful Layer 1 fallback. If the online provider fails, the
conversation continues with the offline knowledge base instead of breaking the screen.

## Scalable architecture

The original single-file UI has been split into route-level features and shared services:

```text
src/
  app/                    Router, lazy loading and route error isolation
  components/
    layout/               Application shell and navigation
    ui/                   Reusable SVG icons
  features/
    home/                 Home route
    learn/                Lessons and topic navigation
    quiz/                 Quiz state and scoring
    flashcards/           Deck generation, shuffling and revision
    tutor/                Provider adapters, two-layer service, chat session
    library/              Document ingestion and retrieval testing
    settings/             Connection modes and provider configuration
  state/                  Theme, study data and persistence providers
  config/                 Public build-time configuration
  hooks/                  Reusable hooks
  lib/                    RAG engine and shared utilities
  data/                   Curriculum source of truth
```

Key design choices:

- **URL-based routes** with lazy-loaded feature bundles.
- **Provider interfaces** so new AI services can be added without rewriting tutor UI.
- **Central study-data context** with versioned storage keys and one document-ingestion pipeline.
- **Persistent tutor session** across route changes.
- **Error boundaries per route** so a feature failure does not blank the entire app.
- **Unit tests** for curriculum integrity, RAG retrieval, settings defaults and provider behavior.
- **Design tokens** for dark/light themes and reduced-motion support.
- **No gradients and no emoji-based UI icons.**

## Theme

Dark is the default. The boot script applies the saved theme before React renders to avoid a flash;
the theme control in the sidebar, mobile header and Settings switches to light mode and persists
the choice locally.

## Data and retrieval

Imported text is split into overlapping chunks and indexed in the browser. Retrieval uses keyword
scoring today; the service boundary allows embeddings and a vector database to replace it later.
Progress, imported documents and settings use versioned `localStorage` keys.

Curriculum content is original study material aligned to Cambridge IGCSE (0580/0625/0620) and GED
syllabi, not copied exam content.

## Roadmap

1. **Web MVP (current):** dark responsive app, local progress, keyless online tutor and offline fallback.
2. **Online platform:** deploy the Rust gateway; add authentication, database, cloud sync,
   embeddings, per-user quotas, observability and usage analytics.
3. **Mobile packaging (later):** wrap the validated product with Capacitor. Configuration is already
   present in `capacitor.config.ts`.
4. **Optional model work:** expand original content and evaluate a distilled model if usage justifies it.

## Mobile packaging, when needed

```bash
npm run cap:add-android   # once, on a machine with Android Studio
npm run cap:sync
npm run cap:open
```
