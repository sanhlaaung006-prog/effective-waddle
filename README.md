# TutorTwin

An online-first, absolute-dark study platform for GED and IGCSE students. TutorTwin combines
short lessons, focused quizzes, flashcards, a personal study library and a two-layer AI tutor.
The product is a static React application with on-device progress and an offline tutor; provider
keys are optional.

## Quick start

```bash
npm install
npm run dev      # development on port 5173
npm run build    # TypeScript check + production build in dist/
npm run preview  # preview the production build
npm test         # regression tests
```

`dist/` can be deployed to any static web host. The architecture stays frontend-only until real
accounts, cloud sync or server-managed provider credentials are required. There is no Rust service
or separate backend to run.

## A codified study experience

- **Hold-and-sweep navigation:** hold the floating orb, sweep toward a destination and release.
  A normal tap opens the same menu; keyboard navigation and visible destinations remain available.
- **Fast command search:** press `Ctrl/Cmd + K` to find any lesson or jump to a study screen.
- **Absolute-dark visual system:** a black and graphite monochrome interface with fine grid lines,
  JetBrains Mono metadata, high-contrast type and no colored theme accents.
- **Full-screen AI workspace:** open AI chat from the top bar or navigation. The chat takes over
  the viewport, keeps a persistent local conversation archive, shows a live thinking state and
  reveals answers at 16 tokens per second. Stop or start a new conversation at any time.
- **Considered feedback:** skeleton loading, toast confirmations, drag-and-drop imports, 3D
  flashcards and polished transitions make the app feel responsive without adding noise.
- **Beginner-friendly catalogues:** choose a board, then a subject, then a short topic card. Dense
  descriptions, technical labels and long dropdowns are kept out of the main study flow.
- **Focused study screens:** lessons, quizzes and flashcards each have one primary task and clear
  next steps.
- **Reduced-motion support:** transitions respect the operating system preference.

## Tutor connections

TutorTwin is keyless by default. Settings offers three modes:

1. **Free online (default):** Pollinations Classic, an anonymous public text endpoint. No account
   or API key is required. The adapter calls its OpenAI-compatible chat endpoint and can fall back
   to its documented plain-text endpoint. This service is best-effort and rate-limited, so the UI
   shows a clear notice and falls back to the local tutor on failure.
2. **Offline only:** answers from the built-in curriculum and imported documents without network
   requests.
3. **Private provider (optional):** an OpenAI-compatible hosted or local endpoint. Provider and
   model fields appear only when this advanced mode is selected. Browser-held keys are for
   prototypes only; a public launch should put private provider calls behind a backend proxy.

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
still request a second pass, with a graceful Layer 1 fallback. Requests are cancellable, time out
cleanly and fall back to the offline knowledge base instead of leaving the UI waiting indefinitely.

Answers appear through a controlled 16-token-per-second renderer rather than arriving as one large
block. A thinking bubble exposes safe high-level progress (retrieval, provider and generation), not
private model reasoning. Conversations and their titles are saved in this browser and can be
reopened or deleted from the full-screen chat history.

## Architecture

```text
src/
  app/                    Router, lazy loading and route error isolation
  components/
    layout/               Top bar, orbital navigation and route metadata
    study/                Subject/topic catalogues and accessible picker dialog
    ui/                   Reusable SVG icons and page headers
  features/
    home/                 Study overview and quick actions
    learn/                Subject picker, topic picker and lesson flow
    quiz/                 Quiz picker, state and scoring
    flashcards/           Deck generation, shuffling and revision
    tutor/                Provider adapters, two-layer service and persistent chat history
    library/              Document ingestion and passage retrieval
    settings/             Connection modes and provider configuration
  state/                  Study data and persistence providers
  hooks/                  Reusable hooks
  lib/                    RAG engine and shared utilities
  data/                   Curriculum source of truth
```

Key design choices:

- **URL-based routes** with lazy-loaded feature bundles and beginner-friendly selection steps.
- **Provider interfaces** so new AI services can be added without rewriting tutor UI.
- **Central study-data context** with versioned storage keys and one document-ingestion pipeline.
- **Settings normalization** so retired or malformed persisted values cannot break the app.
- **Persistent tutor conversations** with on-device history, generated titles and deletion controls.
- **Error boundaries per route** so a feature failure does not blank the entire app.
- **Unit tests** for curriculum integrity, RAG retrieval, settings defaults, provider behavior and chat streaming.
- **Design tokens** for the monochrome dark interface, codified typography and reduced-motion support.
- **No emoji-based UI icons.**

## Visual system

TutorTwin is intentionally absolute dark: true-black backgrounds, graphite surfaces, white type and
neutral status accents. There is no light mode or colored theme. Hairline edges, subtle grids,
monospaced labels and small technical markers provide the cybernetic character without compromising
readability. Higher-contrast system preferences receive stronger borders automatically.

## Data and retrieval

Imported text is split into overlapping chunks and indexed in the browser. Retrieval uses keyword
scoring today; the service boundary allows embeddings and a vector database to replace it later.
Progress, imported documents, settings and chat history use versioned `localStorage` keys.

Curriculum content is original study material aligned to Cambridge IGCSE (0580/0625/0620) and GED
syllabi, not copied exam content.

## Roadmap

1. **Web MVP (current):** responsive study app, local progress, keyless online tutor and offline
   fallback.
2. **Online platform:** authentication, database, cloud sync, embeddings, observability and a
   server-side private-provider proxy only when those features are needed.
3. **Mobile packaging (later):** wrap the validated product with Capacitor. Configuration is already
   present in `capacitor.config.ts`.
4. **Optional model work:** expand original content and evaluate a distilled model if usage justifies
   it.

## Mobile packaging, when needed

```bash
npm run cap:add-android   # once, on a machine with Android Studio
npm run cap:sync
npm run cap:open
```