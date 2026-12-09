# TutorTwin

An online-first adaptive learning and examination-preparation platform for GED and IGCSE students.
TutorTwin combines structured lessons, a deterministic assessment engine, an evidence-based student
model, spaced revision, a mistake notebook, examination simulation, a personal study library and a
two-layer AI tutor. The product is a static React application with local-first persistence and an
offline curriculum; provider keys are optional.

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
- **Prism workspace:** a labelled desktop sidebar, compact contextual header and conventional
  mobile tab bar make the learning structure visible. Flat surfaces, crisp borders and a playful
  pink, purple, blue, cyan and yellow palette replace the former green command-centre treatment.
  The orbital hold-and-sweep control remains as the mobile “More” menu on touch, pointer and keyboard.
- **Full-screen AI workspace:** open AI chat from the top bar or navigation. The chat takes over
  the viewport, keeps a persistent local conversation archive, shows a live thinking state and
  renders answers progressively. Stop or start a new conversation at any time.
- **Interactive learning paths:** subjects open into an animated node map, and lessons use a
  focused Duolingo-style flow: short missions, tap-to-reveal worked examples, misconception
  reveals, instant answer feedback and celebratory completion rather than long text lectures.
- **Motion with meaning:** route exits/entries, directional lesson-step transitions, animated
  progress, tactile answer states and staggered path nodes keep learners oriented. Reduced-motion
  preferences disable nonessential animation.
- **Considered feedback:** skeleton loading, toast confirmations, drag-and-drop imports, tactile
  answer states and polished transitions make the app feel responsive without adding noise.
- **Beginner-friendly catalogues:** choose a board, then a subject, then a short topic card. Dense
  descriptions, technical labels and long dropdowns are kept out of the main study flow.
- **Evidence-branching lessons:** diagnosis, prerequisite support, instructional models, guided
  practice, independent evidence, transfer and mastery checks are assembled from the learner's
  evidence. Lesson completion records progress; it does not manufacture mastery.
- **Profile-generated practice:** a versioned skill graph drives lesson, quiz, revision and
  examination questions from prerequisites, uncertainty, expected learning gain, retention risk,
  unresolved mistakes and workload constraints. Seeded generators produce fresh values, contexts
  and distractors. Every question passes structural and independent answer-contract validation
  before use. Repeating a seed reproduces the same paper for review.
- **Open-ended procedural content lab:** scenario synthesis, format morphing, transfer extensions,
  same-skill numerical fusion and recursive expression trees create effectively unbounded practice
  from authored skills. Operators are seeded, inspectable and independently validated; unsafe
  optional transformations fail closed to the verified base item. The Content Lab exposes themes,
  formats, operator pipelines and verified JSON export without using an LLM.
- **Deterministic assessment:** multiple-choice, multiple-select, true/false, numeric, short-text,
  matching and ordering questions share validated schemas and safe marking. Mathematical input uses
  a recursive-descent parser, never JavaScript `eval` or an LLM. Generated questions use exactly the
  same deterministic marking path as every other question.
- **Probabilistic learner model:** Bayesian acquisition tracks difficulty, hints, independence,
  repeats and uncertainty. Separate evidence requirements prevent a high percentage or repeated
  copies from being presented as secure mastery.
- **Per-skill spaced revision and mistakes:** individual half-life schedules use actual elapsed
  recall, not a fixed interval ladder; incorrect answers enter a notebook until a correct retry
  resolves them.
- **Examination simulator:** timed original practice with flagging, question navigation, deterministic
  marking and skill-level review. It is not presented as an official examination paper.
- **Real analytics and milestones:** activity, XP, streaks, achievements, success probability,
  confidence, retention and instructional progress are derived only from saved evidence.
- **Original study companions:** Milo, Nori and Bit are editable vector characters with six
  learning-state expressions. The chosen companion appears in lessons, feedback and milestones;
  the character studio provides standalone SVGs, a vector sheet and cast metadata for design work.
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