# OpenStart

**Open university learning for every starting point.** OpenStart is a live discovery app for
self-learners who left school, including middle-grade, high-school and returning learners. It reads
current public course metadata from MIT, Harvard, Yale and Stanford, normalises it into one searchable
catalogue and links every entry back to the university. It does not generate course claims, bypass a
login or pretend that a snapshot is live.

The learning side is built for sustained reading rather than gamified missions. MIT OpenCourseWare
can be read as a long-form book, with chapter navigation, PDF text extraction, adjustable type and
source-linked citations. **Caveman**, the optional AI tutor, explains difficult passages in short,
natural sentences with an everyday example. A local retrieval-augmented generation (RAG) pipeline
chunks MIT readings and personal notes on the device, retrieves the relevant passages and shows the
source instead of hiding it. No account is required.

## Quick start

```bash
npm install
npm run dev      # Vite app plus local /api/catalog and /api/mit-rag adapters
npm run build    # TypeScript check + production build in dist/
npm run preview  # preview the production build
npm test         # regression tests
```

The Vite development plugin and the Vercel functions share the same aggregation and MIT ingestion
code. On Vercel, deploy the repository so the static app, `api/catalog` and `api/mit-rag` are
published together. A static-only host can still serve foundation chapters and previously saved
courses, but it cannot provide live catalogue sync or fetch new MIT text. The UI exposes failures and
offers a retry instead of showing an empty catalogue.

## Live university sources

| University | Source used | Method and cache |
|---|---|---|
| MIT OpenCourseWare | [MIT Learn public learning-resource API](https://api.learn.mit.edu/api/v1/learning_resources/) | JSON API, filtered by subject and course type |
| Harvard University | [Harvard Professional & Lifelong Learning free catalogue](https://pll.harvard.edu/catalog/free) and [CS50 AP](https://cs50.harvard.edu/ap/) | Public catalogue metadata and links |
| Yale University | [Open Yale Courses](https://oyc.yale.edu/courses) | Public course table and original links |
| Stanford University | [Stanford Online free courses](https://online.stanford.edu/explore) | Public catalogue metadata and links |

Requests identify OpenStart, use timeouts, run in parallel and are cached for twelve hours. Each
course keeps its source name, source URL, original course URL and last-seen timestamp. A failure is
reported per source; successful sources can still be used when another one is unavailable. If every
source fails and no previous sync exists, the app shows a small **clearly labelled starter snapshot**
of real public courses. A refresh forces a new server sync.

Readiness labels (`Middle-grade start`, `High-school stretch`, `University bridge`) are OpenStart
guidance, not university admissions rules. Availability, price and prerequisites must always be
confirmed on the source page. University names describe the content source and do not imply
endorsement or accreditation.

## Learner experience

- **Discover:** search live courses and filter by university, subject and starting point. Sort by
  match, title or institution, then open a course guide with a direct path to the original material.
- **Choose a starting point:** middle school, high school and returning-to-learning modes change
  recommendations without locking any course.
- **Read a real book:** the Reading Room turns foundation topics into full chapters with a table of
  contents, worked examples, reading time and next-chapter navigation. There is no quiz gate.
- **Read MIT properly:** the MIT Reader follows the course menu, extracts HTML and PDF text, keeps
  the original URL and licence attached, and supports focus mode, text sizing and next/previous
  chapter navigation.
- **Ground the tutor:** “Index 6 readings for Caveman” builds an on-device retrieval library from
  MIT text. Add a single page by highlighting a passage or saving it from the reader.
- **Keep a humane path:** save courses, mark them complete and export the plan. No account, streak
  pressure or leaderboard is required.
- **Understand the source:** the Live Sources screen shows each adapter's status, course count,
  cache policy and failure message.
- **Ask for help:** Caveman answers from retrieved passages, labels source links, and says when the
  supplied reading does not contain the answer. Public AI endpoints are best-effort; verify
  important answers at the university source.

## Interaction and visual system

- **Hold-and-sweep navigation:** hold the floating orb, sweep toward a destination and release. A
  normal tap and keyboard navigation remain available. The orb stays anchored while held and the
  destination arc clears the mobile tab bar.
- **Fast command search:** `Ctrl/Cmd + K` finds live courses, foundation lessons and app screens.
- **Prism/OpenStart workspace:** a labelled desktop sidebar, contextual top bar and conventional
  mobile tabs use flat pink, purple, blue, cyan, yellow and orange accents. There are no decorative
  gradients.
- **Motion with meaning:** route transitions, staged course cards, tactile controls, animated learning
  paths and lesson-step movement are reduced-motion aware.
- **Local persistence:** learning evidence, saved courses, notes, chat history and preferences stay
  in this browser. Exports contain validated JSON and external records are checked before use.

The retained learning engine includes deterministic assessment, evidence-based skill acquisition,
spaced retrieval, misconception-aware feedback, seeded question generation and independent answer
validation. Former Card and Revision product surfaces remain removed.

## Tutor connections

OpenStart’s tutor is keyless by default. Settings offers three modes:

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

For the complete implementation-grounded codebase review, module/data-flow maps, capability gaps, extension guidance, and maintenance rules, see **[ARCHITECTURE.md](./ARCHITECTURE.md)**. Update that living reference whenever architecture, schemas, persistence, generation, providers, offline behavior, or verification changes.

```text
src/
  app/                    Router, lazy loading, route error isolation and smoke tests
  components/
    assessment/           Shared structured-question renderer and feedback
    layout/               Top bar, orbital navigation and route metadata
    study/                Subject/topic catalogues and accessible picker dialog
    ui/                   Reusable SVG icons and page headers
  domain/
    learning/             Skill graph, Bayesian/half-life model, policy, adaptive lessons
  features/
    home/                 Adaptive study dashboard and explainable recommendations
    learn/                Evidence-branching adaptive lessons
    quiz/                 Deterministic generated practice and smart review mode
    generator/            Procedural content lab and verified JSON export
    mistakes/             Error notebook and retry workflow
    exam/                 Timed examination simulator and review
    analytics/            Mastery, activity and achievement views
    characters/           Original SVG companions, expressions and character studio
    tutor/                Provider adapters, two-layer service and persistent chat history
    library/              Document ingestion and passage retrieval
    learning/             Student model, recommendations, achievements and context
    settings/             Connection, theme, goal and data controls
  state/                  Theme, toast, study data and learning providers
  hooks/                  Reusable hooks
  lib/
    assessment/           Safe math parser and deterministic evaluator
    storage/              IndexedDB persistence with a graceful fallback
    rag.ts                Document indexing and retrieval
  data/                   Curriculum packages, skill projections and question bank
public/
  characters/            Editable character SVGs and the importable vector sheet
```

Key design choices:

- **URL-based routes** with lazy-loaded feature bundles and beginner-friendly selection steps.
- **Provider interfaces** so new AI services can be added without rewriting tutor UI.
- **Versioned curriculum hierarchy:** qualification → board → subject → unit → topic → skill →
  task blueprint → question. Packages carry schema versions and explicit verification status rather
  than inventing syllabus years, papers or official endorsements.
- **IndexedDB learning record:** canonical assessment/lesson/exam events rebuild skill acquisition,
  retention, attempts, mistakes, policy decisions, lesson completion, XP, streaks and exam results.
  Snapshot and event schemas have explicit migrations. LocalStorage is reserved for lightweight
  preferences and legacy study data.
- **Central study-data context** with versioned storage keys and one document-ingestion pipeline.
- **Settings normalization** so retired or malformed persisted values cannot break the app.
- **Persistent tutor conversations** with on-device history, generated titles and deletion controls.
- **Error boundaries per route** so a feature failure does not blank the entire app.
- **Installable offline shell:** a versioned service worker caches the application, curriculum and
  character assets; lesson completion and assessments work without a network.
- **Unit and rendering tests** for curriculum integrity, question validation, safe mathematical
  marking, mastery evidence, revision, mistakes, RAG, settings, providers, chat and page rendering.
- **Design tokens** for flat colourful dark and light interfaces, grouped navigation, self-hosted typography, no decorative gradients, and reduced-motion support.
- **No emoji-based UI icons.**

## Visual system

TutorTwin uses the Prism visual system: flat violet-charcoal or soft-white surfaces, crisp
borders, compact typography and a colourful pink-led palette. Blue, purple, cyan, yellow and orange
distinguish subjects, tools and progress without relying on decorative gradients. A labelled
desktop sidebar organises Study, Practice and Workspace destinations; on mobile, a persistent tab
bar and orbital More control do the same job. Inter Variable and JetBrains Mono Variable are
self-hosted, so the interface also renders correctly offline. Route, card, lesson and character
motion respect reduced-motion preferences.

## Study companions and editable artwork

The Study Crew uses a shared 140 × 140 SVG artboard, a consistent ink outline and four editable
colour tokens per character: `ink`, `primary`, `soft` and `paper`. Milo guides the next learning
step, Nori supports mathematics and Bit supports computing. Each has ready, hello, thinking,
focused, correct and milestone states. Character reactions are tied to real evaluation, hint,
lesson and examination state rather than simulated progress.

Open **Study companions** from search or Settings to preview expressions, choose a companion,
download an individual SVG or export cast metadata. `public/characters/` contains:

- `milo.svg`, `nori.svg` and `bit.svg` — standalone editable vector artwork with named groups.
- `tutortwin-character-sheet.svg` — all three characters and all 18 expressions, including palette
  tokens and layer names, suitable as a Forma or Figma import starting point.

The artwork was created as repository-native SVG. It was not generated inside Forma, and no
external character IP, stock illustration or raster image service is used.

## Data and retrieval

Imported text is split into overlapping chunks and indexed in the browser, so large paper libraries
are retrieved rather than used for model training. Retrieval uses keyword scoring today; the service
boundary allows embeddings and a vector database to replace it later. Imported documents and chat
history use versioned local storage; structured learning evidence uses IndexedDB.

Curriculum content is original study material for Cambridge IGCSE and GED, including Mathematical
Reasoning and Computer Science, not copied exam content. Official syllabus alignment is explicitly
marked unverified until document-level review is completed. New curriculum packages and question
banks validate before publication.

## Roadmap

1. **Adaptive web MVP (current):** versioned skill graph, evidence-branching lessons, Bayesian and
   half-life learner model, deterministic assessment, policy decisions, local event replay, exam
   simulation, analytics, original study companions, installable offline support and a keyless
   online tutor.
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