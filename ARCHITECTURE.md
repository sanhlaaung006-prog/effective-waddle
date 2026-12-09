# OpenStart — Architecture and Codebase Memory

> **Current product direction (2026-12-09):** the application is now **OpenStart**, a live
> university-course discovery product for middle-grade, high-school and returning self-learners.
> `README.md` is the current product and source overview. The learning-engine details below remain
> as implementation history and reference. The deployed architecture is no longer static-only:
> `api/catalog.ts` runs the server-side catalogue aggregator and `server/` contains the MIT, Harvard,
> Yale and Stanford adapters. The reading pivot adds `/read`, `api/mit-rag.ts`, MIT HTML/PDF ingestion,
> a source-attributed on-device RAG library and Caveman plain-language tutoring. Foundation chapters
> and learner progress stay local-first.

> **Purpose:** durable, implementation-grounded project memory. Use this document to understand what exists, how data moves, where to make changes, and which capabilities are still incomplete. It is intentionally more detailed than the user-facing `README.md`.
>
> **Source of truth:** the repository at the reviewed commit wins over this document. Update this file in the same change that alters architecture, routes, schemas, persistence, generation, assessment, providers, offline behavior, or tests.

## 0. Review baseline and status language

| Field | Value |
| --- | --- |
| Reviewed branch | `arena/b75052ca-effective-waddle` |
| Reviewed implementation base | `a73eb84492f42b27ba6a86f6cd7cb255e8d14a12` (`a73eb84`, “Generate practice from the learner profile”) |
| Adaptive-engine milestone | The working tree reviewed here replaces key-point objectives, weighted mastery, fixed stages, and fixed revision intervals |
| Review date | 2026-12-07 UTC |
| Application | TutorTwin `0.3.0`, a static React/TypeScript single-page application |
| Backend / Rust service | **None present** |
| Verification performed | `npm test`, `npm run build`, source inspection, generated-contract sweeps, and production-preview HTTP checks |

Status terms used below:

- **Implemented** — source exists and the described path was inspected.
- **Partial** — useful implementation exists, but there is an explicit limitation.
- **Absent / Missing** — no implementation was found in the reviewed tree.
- **Unverified** — content or behavior has not been established against an external/official source or a runtime test. In particular, unverified curriculum is not official syllabus verification.
- **Reported but uninspected** — a historical claim that has not been checked against this tree. No capability is included in this document on that basis alone; historical reports were used as leads and then checked against source or explicitly left in the “not verified” section.
- **Placeholder** — a UI affordance or schema position that exists without the claimed behavior. Input-field placeholder text does not count as a placeholder feature. No major surface is classified as a placeholder at this baseline.

Historical reports are not treated as evidence. The verification section separates commands actually run during this review from checks that still need browser or external-service coverage.

---

## 1. System at a glance

TutorTwin is an online-first, local-first learning application. All educational logic runs in the browser: curriculum lookup, profile-driven question generation, deterministic marking, mastery estimation, spaced scheduling, recommendation, examination composition, lexical RAG, and persistence. A network is needed only for online AI providers and first-time asset delivery. There is no application server.

### 1.1 Quick facts

| Concern | Current implementation |
| --- | --- |
| UI | React 19, TypeScript strict mode, React Router 7 |
| Build | Vite 6; `tsc --noEmit` followed by `vite build` |
| Entry | `index.html` → `src/main.tsx` → `src/app/App.tsx` |
| Routing | Browser history SPA with lazy feature routes and host rewrites |
| State | React contexts plus reducer-like pure update functions in `features/learning/engine.ts` |
| Structured learning data | IndexedDB database `tutortwin-learning`, with a LocalStorage/memory fallback |
| Lightweight preferences | Versioned LocalStorage keys |
| Curriculum | In-code resources plus an authored skill graph with prerequisites, blueprints, mastery requirements, and provenance |
| Generation | Seeded, skill-targeted, profile-aware generators with independent answer validation |
| Learner model | Bayesian acquisition/uncertainty plus per-skill half-life retention; canonical event replay |
| Marking | Pure deterministic TypeScript; safe recursive-descent math parser; no `eval` or LLM |
| Retrieval | On-device overlapping text chunks and a cached lexical inverted index |
| AI | Provider-independent interface; keyless Pollinations default, offline mode, optional OpenAI-compatible custom provider |
| Offline | Service worker shell/assets plus curriculum and local data in the application bundle/storage |
| Mobile | Capacitor configuration present; no generated `android/` or `ios/` project |
| Tests | Vitest: **93 tests in 20 files**, plus 5,000+ generated-contract checks |
| CI | GitHub Actions on Node 22: `npm ci`, `npm test`, `npm run build` |

### 1.2 Runtime layers

```text
Browser / Capacitor WebView
│
├─ React shell and feature routes
│  ├─ Home, Learn, Quiz, Mistakes, Exam, Analytics
│  ├─ Tutor, Library, Characters, Settings
│  └─ Orbital navigation, command menu, theme, toasts, error boundaries
│
├─ Educational domain
│  ├─ Curriculum resources + versioned skill graph    data/ + domain/learning/
│  ├─ Bayesian acquisition + half-life retention      domain/learning/model.ts
│  ├─ Policy, decisions, adaptive lessons             domain/learning/*.ts
│  ├─ Seeded skill-targeted generation                lib/generation/
│  ├─ Deterministic evaluation + answer verification lib/assessment/ + lib/generation/
│  ├─ Event-sourced projections and recommendations   features/learning/
│  └─ Shared question renderer                        components/assessment/
│
├─ AI and retrieval
│  ├─ Curriculum/library chunk construction           lib/rag.ts
│  ├─ Provider adapters                               features/tutor/providers.ts
│  ├─ Two-layer orchestration                         features/tutor/tutor.service.ts
│  └─ Persistent chat sessions                        features/tutor/*
│
└─ Persistence / delivery
   ├─ IndexedDB + LocalStorage fallback               lib/storage/indexed-db.ts
   ├─ LocalStorage study/chat/preferences             state/ + hooks/
   ├─ Service worker + manifest                       public/
   └─ Static host or Capacitor wrapper                vercel.json / capacitor.config.ts
```

### 1.3 Core learning loop

```text
Canonical events + LearningSnapshot + LearningPreferences
                  │
                  ▼
          buildLearnerProfile()
                  │
                  ▼
        rankLearningCandidates()
        prerequisite readiness · expected gain · retention risk
                  │
                  ▼
       planSessionTargets()/buildLessonPlan()
                  │
                  ▼
  generateLearningSession()/generateExamSession()
                  │
       validateQuestion() + validateIndependentAnswer()
                  │
                  ▼
           QuestionRenderer
                  │
                  ▼
           evaluateResponse()
                  │
                  ▼
       versioned assessment event
                  │
                  ▼
 projectLearningEvents() ──► next profile
       │
       ├─ Bayesian acquisition and uncertainty
       ├─ half-life retention and next review
       ├─ mistakes, XP, lessons, exam projections
       └─ persisted explainable policy decisions
```

No server call, model inference, or simulated progress is required for this loop.

---

## 2. Repository, build, deployment, and CI

### 2.1 Important root files

| Path | Responsibility |
| --- | --- |
| `package.json` | Dependencies and development/build/test/Capacitor scripts |
| `package-lock.json` | Reproducible npm dependency lock |
| `vite.config.ts` | React plugin; development/preview bind to `0.0.0.0:5173`; preview/dev host allowlist |
| `tsconfig.json` | Strict TypeScript, ES2020, DOM, bundler resolution, no emit |
| `index.html` | Root document, manifest/icons, early theme restoration, font links, SPA mount |
| `capacitor.config.ts` | App ID `com.tutortwin.study`, `webDir: dist`, Android scheme `https` |
| `vercel.json` | Rewrite all paths to `index.html` for client-side routing |
| `public/_redirects` | Equivalent static-host SPA fallback |
| `.github/workflows/ci.yml` | Test and production build on pushes and pull requests |
| `.gitignore` | Excludes dependencies, `dist`, native generated projects, logs, local files |
| `README.md` | Product/setup overview and concise architecture summary |
| `ARCHITECTURE.md` | This living implementation reference |

`dist/` is generated and ignored. `node_modules/` is present in the workspace but ignored. `design/` contains no source files at the reviewed baseline. There is no Dockerfile, server entry, database migration directory, environment-variable schema, native Android project, native iOS project, or Rust manifest.

### 2.2 Commands

```bash
npm install
npm run dev          # Vite development server on 0.0.0.0:5173
npm test             # Vitest once
npm run test:watch   # Vitest watch mode
npm run build        # tsc --noEmit + production assets in dist/
npm run preview      # production preview on 0.0.0.0:5173
npm run cap:add-android
npm run cap:sync     # build + cap sync android
npm run cap:open
```

The Capacitor commands require an appropriate local Android/JDK/Android Studio environment. They have not been run in this review.

### 2.3 Deployment model

- The production output is static HTML, CSS, JavaScript, SVGs, icons, `manifest.webmanifest`, and `sw.js`.
- SPA rewrites are required for deep links such as `/learn/g-fractions`.
- Service-worker registration is production-only (`import.meta.env.PROD`).
- Google Fonts are linked from `index.html`; they are not bundled into the application.
- Vercel and generic static rewrite configuration are present. No vendor-specific server runtime is required.

### 2.4 CI coverage

CI installs with `npm ci`, runs unit/SSR tests, then type-checks and builds. There is no separate lint step, browser E2E suite, Lighthouse/PWA audit, service-worker test, native build, or deployment workflow.

---

## 3. Bootstrap, providers, routes, and navigation

### 3.1 Bootstrap and provider order

`src/main.tsx` registers the service worker, imports global styles, and mounts:

```text
StrictMode
└─ BrowserRouter
   └─ ThemeProvider
      └─ ToastProvider
         └─ LearningDataProvider
            └─ StudyDataProvider
               └─ TutorSessionProvider
                  └─ App
```

This order is significant:

- `LearningDataProvider` owns the authoritative learning snapshot and derives the learner profile, recommendations, due count, XP, streak, weak count, and mistake count.
- `StudyDataProvider` consumes learning actions to synchronize legacy lesson-completion state and learning XP.
- `TutorSessionProvider` consumes study/library/settings state to answer using the current chunks and provider settings.

`ThemeProvider` also has an inline early-theme script in `index.html` to reduce theme flash. The default is dark.

### 3.2 Lazy routes and fallback behavior

`src/app/App.tsx` lazily imports every feature page. Each navigation is wrapped by:

- `AppShell` for common chrome and navigation.
- A location-keyed `route-stage` in `AppShell`: the incoming route materialises with an opacity, translation and focus transition. Reduced-motion preferences collapse the animation duration.
- An `ErrorBoundary` keyed by the displayed pathname, so a route failure is isolated and resets on navigation.
- `Suspense` with a skeleton page loader.
- A wildcard redirect to `/`.

`AppShell` hides the ordinary top bar and orbital navigation on `/tutor` and `/learn/:topicId`, producing full-screen chat and lesson workspaces. It also scrolls to the top on pathname changes, handles `Ctrl/Cmd+K`, and shows theme, AI chat, search, and provider-mode controls outside focus mode.

### 3.3 Route inventory

| Route | Feature component | Actual behavior |
| --- | --- | --- |
| `/` | `features/home/HomePage.tsx` | Greeting, qualification selection, continue recommendation, mastery/daily goal, revision/mistakes/exam/analytics cards, companion, subject catalogue |
| `/learn` | `LearnPage` → `SubjectPicker` | Qualification switch and subject grid |
| `/learn/subject/:subjectId` | `LearnPage` → `SubjectTopics` | Animated winding learning path with completion, current-node, mastery and review states |
| `/learn/:topicId` | `LearnPage` → `LessonView` | Full-screen interactive lesson: mission, micro-step model, practice, independent checks and celebration |
| `/quiz` | `QuizPage` → `QuizPicker` | Qualification switch and subject grid |
| `/quiz/subject/:subjectId` | `QuizPage` → `QuizSubject` | Topic choices for generated practice |
| `/quiz/:topicId` | `QuizPage` → `QuizRunner` | Generated quiz; `?mode=revision` selects the internal smart-review mode |
| `/mistakes` | `MistakesPage` | Saved mistakes, retry, resolution, tutor handoff |
| `/exam` | `ExamPage` | Setup, timed generated examination, navigator, flags, review |
| `/analytics` | `AnalyticsPage` | XP, streak, activity, success/confidence/recall/coverage, policy audit, achievements |
| `/characters` | `CharactersPage` | Character inspector, six expressions, selection, SVG/sheet/JSON downloads |
| `/generator` | `GeneratorPage` | Procedural content lab: topic/skill targeting, seeded operators, themes, formats, live verified preview and JSON export |
| `/library` | `LibraryPage` | Paste/text-file ingestion, document list, lexical passage search |
| `/tutor` | `TutorPage` | Full-screen persistent chat, provider state, thinking/progress, stop/cancel |
| `/settings` | `SettingsPage` | Provider, theme, companion, goal, exports, deletion, Capacitor hints |
| `*` | `Navigate` | Replace navigation to `/` |

Nested subject/topic selection uses reusable `StudyCatalog`/`CatalogDialog` components rather than separate route trees.

### 3.4 Navigation systems

**Orbital navigation — `components/layout/OrbitalNav.tsx`**

- Uses the ten primary entries in `NAV_ITEMS`, including the procedural content lab.
- Hold for 190 ms to open the arc, sweep toward a destination, release to navigate.
- Angular proximity selects a destination; radius changes at mobile/tablet/desktop breakpoints.
- Tap toggles the same menu. Keyboard activation, arrow-key focus movement, Escape, menu roles, and current-page semantics remain available.
- Secondary destinations (mistakes, analytics, characters) are exposed through search, home cards, or settings rather than the orb.

**Command menu — `components/layout/CommandMenu.tsx`**

- Opens with `Ctrl/Cmd+K` or the top-bar search button.
- Searches static actions and topic title/subject/board/code.
- Uses a native dialog, keyboard arrows/Enter/Escape, and `aria-activedescendant`.
- It is navigation/search, not a natural-language command executor.

**Command rail — `components/layout/AppShell.tsx`**

- Desktop layouts use a persistent icon rail with active-route energy markers, hover/focus labels and a direct AI-tutor action.
- Mobile/tablet layouts hide the rail and preserve the top bar plus orbital navigation.
- Immersive tutor and focused lesson routes hide all ordinary chrome.

**Other shell primitives**

- `navigation.ts`: active-route resolution.
- `Icon.tsx`, `PageHeader.tsx`, `ProgressRing.tsx`: shared visual primitives.
- `ToastContext.tsx`: transient feedback.
- `ThemeContext.tsx`: dark/light mode and browser theme color.

### 3.5 Visual/accessibility architecture

- `src/styles.css`, `src/learning.css` and `src/futuristic.css` hold global tokens and feature styling; there is no CSS-in-JS runtime or component CSS module system.
- The Prism visual system uses flat violet-dark or soft-light surfaces, 1px borders and a pink-led multicolor palette, a grouped desktop sidebar and a persistent mobile tab bar. It deliberately contains no decorative gradient declarations.
- A light spectrum theme is restored from `tt_theme_v1`; the same structure and motion apply in both themes.
- The app includes visible focus styles, skip link, semantic dialogs/menus, responsive layouts, `prefers-contrast: more`, and `prefers-reduced-motion` handling.
- Route transitions, staged surfaces, orbital navigation, path feedback and tactile assessment states provide motion without changing the underlying navigation or assessment contracts.

---

## 4. Curriculum, skill graph, and educational content

### 4.1 Actual content inventory

The current inventory is derived from `SUBJECTS`, `ALL_TOPICS`, `SKILLS`, and `QUESTION_BANK`:

| Subject ID | Qualification / label | Topics | Authored skills |
| --- | --- | ---: | ---: |
| `igcse-maths` | IGCSE · Mathematics · Cambridge 0580 | 5 | 25 |
| `igcse-cs` | IGCSE · Computer Science · Cambridge 0478 | 5 | 25 |
| `igcse-physics` | IGCSE · Physics · Cambridge 0625 | 4 | 20 |
| `igcse-chemistry` | IGCSE · Chemistry · Cambridge 0620 | 4 | 20 |
| `ged-maths` | GED · Mathematical Reasoning | 4 | 20 |
| `ged-science` | GED · Science | 4 | 20 |
| `ged-rla` | GED · Reasoning Through Language Arts | 4 | 20 |
| **Total** | **7 subjects** | **30 topics** | **150 skills** |

`QUESTION_BANK` contains 100 reference questions used by exports, tests, older saved records, and the mistake notebook. Live lesson, quiz, revision, and exam sessions use generated items. `LEARNING_OBJECTIVES` remains only as a compatibility projection of the skill graph; it is no longer a key-point-derived learning model.

### 4.2 Lesson resources versus learning contracts

`src/data/curriculum.ts` remains the editable source for presentation resources:

```text
Subject: id, board, name, code, icon, color, description, topics[]
Topic:   id, title, summary, keyPoints[], formulas[], example, quiz[]
```

Those fields provide lesson prose, worked examples, RAG text, reference questions, and catalogue content. They are **not** the adaptive learner model. In particular:

- `keyPoints` never become mastery objectives.
- `topic.quiz` is not the live practice generator.
- Lesson completion is instructional progress, not evidence of mastery.
- A topic can have several independently assessable skills.

This separation is intentional: instructional resources can be revised without changing stable skill IDs or invalidating learner evidence.

### 4.3 Versioned skill graph — `src/domain/learning/skills.ts`

`SKILL_GRAPH_SCHEMA_VERSION = 1`. Every `SkillDefinition` contains:

```text
SkillDefinition
├─ id, slug, version, qualification, subjectId, topicId
├─ title
├─ performance          observable, independently assessable performance
├─ teachingFocus        short instructional focus
├─ prerequisites[]      stable skill IDs, possibly across topics
├─ misconceptions[]     id, label, remediation
├─ blueprints[]         task contracts
├─ mastery              explicit evidence requirements
└─ provenance           package/version/origin/review/source metadata
```

A `TaskBlueprint` has a stable ID, task kind (`retrieval`, `procedural`, `application`, or `discrimination`), allowed formats, difficulty bounds, an independent-scorability flag, and an evidence requirement. Default blueprints are:

```text
<skillId>.retrieval
<skillId>.procedural
<skillId>.application
```

Mastery requirements include minimum independent successes, distinct items, delayed recalls, difficulty, target success probability, and retention target. These requirements are consumed by the learner model; they are not descriptive text alone.

`validateSkillGraph()` checks duplicate IDs, topic/subject consistency, performance completeness, independently scorable blueprints, evidence requirements, provenance, missing prerequisites, cycles, and topic coverage. It validates the authored graph, not official syllabus alignment.

**Stable IDs**

```text
skill:      <topicId>.<skill-slug>
blueprint:  <skillId>.<blueprint-kind>
package:    curriculum-<subjectId>-v1
generated:  generated:<topicId>:<sanitizedSeedSuffix>:<index>:<templateId>
```

IDs must remain stable when lesson prose changes. `migrateLegacyObjectiveId()` maps historical `<topicId>-lo-<n>` IDs conservatively to the topic's authored skills for migration only.

### 4.4 Provenance and verification are deliberately incomplete

Each skill records original authorship and an explicit review state:

```text
schemaVersion: 1
packageId: curriculum-<subjectId>-v1
origin: original-authored
syllabusVerification: pending
sourceReferenceIds: []
```

Curriculum packages likewise use `syllabusYear: null`, `applicableExaminationPeriod: null`, empty source references, and `contentReviewStatus: "unverified"`. Generated and reference questions are unverified with empty source references.

`validateQuestion` proves structural integrity. It does not prove official alignment or external factual correctness. Do not invent an examination year, paper specification, grade boundary, or official source. Promote content to `verified` only after real document-level review and source metadata.

### 4.5 Registry projections — `src/data/curriculum-registry.ts`

The registry projects authored content into application-facing contracts:

- `CURRICULUM_PACKAGES`: versioned qualification/board/subject/unit/topic/skill packages.
- `LEARNING_OBJECTIVES`: deprecated compatibility view over `SKILLS`.
- `LESSONS`: topic resources with `skillIds` and `instructionalModel: "adaptive-v1"`.
- `QUESTION_BANK`: reference questions with stable `skillId` targets.
- `exportCurriculumBundle()`: schema version, skill-graph version/errors, packages, skills, lessons, and reference questions.

`AssessmentQuestion` is a discriminated union of seven formats. All questions share stable qualification/subject/topic/skill IDs, optional blueprint and policy version, difficulty 1–5, prompt, explanation, hints, estimated seconds, marks, source references, verification status, and an independent answer contract for generated items.

### 4.6 Question schema and validation

| Type | Type-specific answer data |
| --- | --- |
| `multiple-choice` | `options[]`, `correctIndex` |
| `multiple-select` | `options[]`, `correctIndices[]` |
| `true-false` | `correctAnswer: boolean` |
| `numeric` | `correctAnswer`, absolute `tolerance`, optional `unit` / `acceptedUnits` |
| `short-text` | `acceptedAnswers[]` |
| `matching` | `prompts[]`, `options[]`, `correctMatches[]` |
| `ordering` | `items[]`, `correctOrder[]` |

`validateQuestion` checks identifier and graph relationships, marks, difficulty, blueprint existence and allowed format, explanation, hints, verification/source consistency, answer bounds, numeric finiteness/tolerance, and matching/ordering shape. `validateQuestionBank` adds duplicate-ID detection.

Generated items also pass `validateIndependentAnswer()`: an answer contract must agree with the serialized key, reconstruct a full-credit response through the deterministic marker, and ensure a deliberately wrong response does not receive full credit.

---

## 5. Adaptive generation and policy architecture

### 5.1 Main files

| Path | Responsibility |
| --- | --- |
| `domain/learning/skills.ts` | Versioned skill graph, prerequisites, blueprints, mastery requirements, provenance |
| `domain/learning/model.ts` | Bayesian acquisition, uncertainty, half-life retention, evidence-level requirements |
| `domain/learning/policy.ts` | Candidate generation, expected gain, constraints, session planning, decisions |
| `domain/learning/lesson-policy.ts` | Evidence-branching instructional sequence |
| `lib/generation/question-generator.ts` | Session/exam orchestration and publication gates |
| `lib/generation/infinite-generator.ts` | Seeded operator pipeline: scenario synthesis, format morphing, transfer extension, dual-task fusion and expression trees |
| `lib/generation/independent-validation.ts` | Independent answer-contract verification before publication |
| `lib/generation/question-utils.ts` | Seeded RNG, IDs, question constructors, distractors |
| `lib/generation/math-generator.ts` | Mathematics specialists registered by skill prefix/ID |
| `lib/generation/cs-generator.ts` | Computer Science specialists registered by skill ID |
| `lib/generation/science-generator.ts` | Physics, chemistry, and science specialists |
| `lib/generation/concept-generator.ts` | Skill-contract generation for qualitative subjects |
| `features/learning/profile.ts` | Learner-profile projection over canonical evidence |

### 5.2 Public generation API

```ts
createLearningSessionSeed(scope, nonce?)

generateLearningSession({
  topicId,
  profile,
  seed,
  count?,             // default profile.questionCount, clamped to 1–12
  mode?,              // "lesson" | "quiz" | "revision" | "exam"
  requiredSkillIds?,  // policy/retention evidence constraints
  variation?,         // { mode?, auto?, operators?, theme?, scenarioOverride?, format? }
})

generateQuestionForTarget({
  topicId,
  skillId,
  profile,
  seed,
  index?,
  difficulty?,
  blueprintId?,
  type?,
  policyDecision?,
  variation?,
})

generateExamSession({
  subjectId,
  profile,
  seed,
  count?,             // default 10; at least one per topic; maximum 20
  variation?,
})
```

Sessions contain `targetSkillIds`, compatibility `targetObjectiveIds`, versioned `policyDecisions`, human-readable reasons, a profile summary, actual difficulty range, estimated workload seconds and `variationMode`. Every adaptive question can carry the exact decision that selected it. `generateQuestionForTarget` supports direct lesson/mastery-check targets without allowing topic-ID dispatch.

`variation` controls the procedural pipeline. The default `"infinite"` mode auto-composes compatible operators with seeded randomness. `"standard"` exposes base specialist items. Callers may also provide an explicit operator list, a sanitized theme/scene, a requested response format, or deterministic seeds. No LLM is involved in this variation layer.

### 5.3 Learner-profile inputs

`buildLearnerProfile(snapshot, preferences, now)` exposes separate signals rather than one opaque level:

- Per-skill posterior state (`skillStates`), success estimate, confidence, and recall.
- Topic and subject aggregates for display only.
- Due, weak, unresolved-mistake, recent-skill, recent-question, and recent-prompt IDs.
- Recent accuracy, independence, hint reliance, and median response time.
- Evidence coverage and secure-skill count.
- Qualification and daily goal.
- Session workload (`questionCount`, derived from the daily goal and clamped to 4–8).
- Generator-facing preferred formats and actual profile version.

Qualification is profile metadata and a UI default; the caller's topic/subject still scopes generation.

### 5.4 Candidate policy and session planning

`rankLearningCandidates()` evaluates authored skills using the learner model. For each skill it computes:

- Prerequisite readiness and unmet prerequisite IDs.
- Acquisition gap and posterior uncertainty.
- Retention risk from the current half-life state.
- Diversity need from distinct prior items.
- Recency penalty.
- Expected learning gain and a deterministic seed tie-breaker.
- An action (`lesson`, `guided-practice`, `practice`, `revision`, `challenge`, or `exam`), reason, route, and evidence summary.

`planSessionTargets()` then applies constraints while filling a session:

1. Required evidence skills are honored first, subject to session capacity.
2. Expected-gain ranking chooses the next action.
3. Repeated use of one skill incurs an explicit diversity penalty.
4. Consecutive repetition incurs a separate penalty.
5. Recent evidence reduces immediate reselection.
6. Task kind selects a retrieval/procedural/application blueprint.
7. Difficulty targets an approximately 75% latent-success band and is clamped to the blueprint's bounds.
8. Requested question formats are constrained by both blueprint and registered generator capability.
9. Session workload records task count and transparent estimated minutes from per-task estimates.

Every `PolicyDecisionRecord` stores policy version, selected skill/action, reason, constraints, and the top candidate scores with expected gain, success, recall, confidence, unmet prerequisites, and session constraint notes. It is persisted with assessment events.

### 5.5 Generation is skill-based, not topic-dispatched

Specialist registrations are keyed by stable skill IDs/prefixes:

- Mathematics prefixes cover IGCSE and GED number, algebra, geometry, trigonometry, statistics/data.
- Computer Science prefixes cover data, algorithms, programming, logic, and systems.
- Science registrations cover physics, chemistry, and GED science skills.
- Qualitative skills use the authored performance graph and never a lesson paragraph as a mastery objective.

If a skill is registered to a specialist, the specialist must produce that exact skill. A generic concept item cannot silently replace it. `generateValidated()` verifies the returned skill ID before publication.

Freshness retries keep the policy-selected skill and blueprint. They vary seeded parameters and, where allowed, format; they do not silently assess a different performance to avoid a repeated prompt.

### 5.5.1 Open-ended operator pipeline

`infinite-generator.ts` composes transformations after specialist generation rather than replacing the curriculum or assessment model:

| Operator | Variation mechanism | Correctness boundary |
| --- | --- | --- |
| `scenario` | Seeded actor/setting/object/mission synthesis plus optional sanitized theme/scene | Framing changes only; task and answer key stay intact |
| `representation` | Numeric, multiple-choice and true/false format morphing | Only blueprint-allowed formats with an exact answer-contract equivalent |
| `extension` | Parameterised scale/shift transfer after a numerical solution | Unitless numerical tasks only in automatic composition |
| `fusion` | Combines two generated numerical results from the same skill | Unitless numerical tasks; source IDs and marks are retained |
| `expression` | Recursive expression-tree generation for order of operations | Evaluated by the generator and independently re-marked before publication |

The pipeline records a descriptive `generationTrace` (engine, seed, operators, base/source IDs and scenario label). Traces are never used as answer keys. Each transformed candidate must pass the same publication gate; an incompatible transformation is skipped or fails closed to the already validated base. Unit-bearing quantities are not automatically fused or shifted. This gives effectively unbounded seeded variation while preserving curriculum alignment and deterministic marking.

`features/generator/GeneratorPage.tsx` exposes the pipeline as the Content Lab with live previews, answer reveals and verified JSON export.

### 5.6 Difficulty, format, and independent answer validation

Difficulty is derived from learner ability, blueprint bounds, and retention state—not random challenge levels. Format selection rotates deterministically within allowed formats and avoids the immediately previous format where possible.

Publication is fail-closed:

1. Generate with the registered specialist or skill-contract generator.
2. Require the requested skill ID.
3. Run `validateQuestion()` and the task-blueprint contract.
4. Run `validateIndependentAnswer()`:
   - answer verification agrees with the serialized answer key;
   - reconstructed correct response receives full deterministic credit;
   - deliberately wrong response does not receive full credit.
5. Throw if any check fails. There is no fallback to an unvalidated item.
6. Validate every procedural transformation independently; skip an unsafe optional transform and fall back to the validated base item rather than publishing a damaged assessment.

An exhaustive generation contract test crosses every skill, blueprint, difficulty band, and multiple seeds (more than 5,000 generated instances) and runs the same publication checks.

### 5.7 Determinism and reproducibility

- FNV-1a seed hashing feeds a seeded PRNG.
- The same seed, learner state, blueprint, and generation path produce the same questions.
- New session seeds produce fresh parameters.
- The session orchestrator avoids recent prompt text and duplicate prompt/format signatures.
- Generated question IDs include topic, seed, index, and template.
- `Date.now()` supplies session metadata/nonce when callers request a fresh session; it is not a hidden difficulty input.

### 5.8 Examination composition

`generateExamSession()` starts with subject-wide policy candidates, applies a coverage constraint so every topic receives an item, then allocates remaining slots by expected value with repetition and concentration penalties. It creates per-topic adaptive sessions, shuffles with the exam seed, and returns exactly the requested bounded count.

The exam uses original generated practice under a generic 15-minute timer. It is not an official board paper or grade-boundary simulation. Every question retains its skill target and policy decision.

### 5.9 Where generated content is used

- **Learn:** `buildLessonPlan()` selects skill-specific model/guided/independent/mastery targets; `generateQuestionForTarget()` renders each target with its policy decision.
- **Quiz:** `generateLearningSession()` builds a profile-constrained set; “Why these questions?” exposes reasons and policy version.
- **Smart review:** the same generator runs in the internal `revision` mode with due/retention constraints and fresh items; there is no separate Revision screen.
- **Mistakes:** the saved question snapshot is retried with deterministic marking.
- **Exam:** `generateExamSession()` samples the subject under coverage/policy constraints.

### 5.10 Persistence of generated content

Attempt events retain the full question and response snapshots, answer labels, score, skill ID, source, duration, hints, policy version, and any attached policy decision. Mistake records retain the generated question for later review. Rebuilding the snapshot therefore preserves deterministic re-marking and auditability even when a later session would generate different values.

---
## 6. Deterministic assessment engine

### 6.1 Evaluation contract

`src/lib/assessment/evaluator.ts` exports:

```ts
evaluateMathExpression(input: string): number
evaluateResponse(question, response): EvaluationResult
responseLabel(question, response): string
correctAnswerLabel(question): string
formatMarks(value): string
```

`EvaluationResult` contains `correct`, `score`, `maxScore`, `normalizedAnswer`, and `feedback`. A missing or type-mismatched response scores zero rather than throwing.

### 6.2 Marking rules

| Type | Rule |
| --- | --- |
| Multiple-choice | Full marks only for the exact correct index |
| Multiple-select | `marks × max(0, (hits - misses) / correctCount)`; exact selection required for `correct` |
| True/false | Exact boolean match |
| Numeric | Parse safe math input, strip recognized unit, compare using absolute tolerance |
| Short-text | Trim, lowercase, collapse whitespace; exact membership in accepted answers |
| Matching | Requires complete response; partial credit by position |
| Ordering | Partial credit by correctly positioned items |

Numeric parsing supports decimal numbers, fractions, mixed numbers, `+ - * / ^ %`, parentheses, `sqrt(...)`, `pi`/`π`, `×`, `÷`, and `−`. Unit matching uses the question unit and accepted units. `%` is treated as a postfix divide-by-100 operator, not modulo.

### 6.3 Safe math parser

The tokenizer rejects unsupported characters. A recursive-descent parser implements:

```text
expression  := term (("+" | "-") term)*
term        := unary (("*" | "/") unary)*
power       := postfix ("^" unary)?
unary       := ("+" | "-") unary | power
postfix     := primary ("%")*
primary     := number | "pi" | "sqrt" "(" expression ")" | "(" expression ")"
```

Results must be finite. The parser does not call `eval`, construct a `Function`, or execute imported/user text. Unsupported input returns an invalid-answer response through `evaluateResponse`.

### 6.4 Shared renderer and feedback

`components/assessment/QuestionRenderer.tsx` renders all seven formats for lessons, quizzes, mistakes, and examinations. It supports:

- Radio/pressed/selected states and correct/wrong styling.
- Text numeric and short-answer fields.
- Matching selects.
- Ordering by drag-and-drop with accessible up/down buttons as the non-drag fallback.
- Disabled/evaluated states and correct-answer indicators.

`EvaluationFeedback` adds the explanation, correct answer when needed, and optional companion reaction. Lesson/quiz/mistake flows call `evaluateResponse` for immediate feedback; `applyAttempt` then re-marks the saved response before appending canonical evidence. Exam submission evaluates every response again to build marks and review.

`validateIndependentAnswer()` is the publication-side companion to this evaluator. It uses the same deterministic marker but requires a separately supplied answer contract, ensuring a generator cannot publish an item merely because its serialized key self-consistently marks itself.

### 6.5 Assessment boundaries

- No LLM is used for marking.
- No official grade boundaries, board-specific mark schemes, rubric-scored essays, handwritten math recognition, or human moderation are present.
- Short-text matching is intentionally narrow (case/whitespace normalization only).
- Numeric tolerance is absolute, not relative or significant-figure aware.
- The parser is an arithmetic/expression evaluator, not a computer-algebra system; symbolic equivalence and multi-step algebraic transformations are not supported.

---

## 7. Learner model, adaptation, revision, mistakes, and analytics

### 7.1 Versioned, event-sourced learning snapshot

`features/learning/engine.ts` defines the local record:

```text
LearningSnapshot
├─ schemaVersion: 2
├─ events: LearningEvent[]                 canonical append-only history
├─ skills: Record<skillId, SkillState>     rebuildable acquisition/retention projection
├─ attempts: LearningAttempt[]             derived, latest 2,000 for rendering
├─ policyDecisions: PolicyDecisionRecord[] derived, latest 200
├─ mistakes: Record<questionId, MistakeRecord>
├─ lessons: Record<topicId, LessonCompletion>
├─ lessonXpAwards: topicId[]
├─ xpByDate: Record<localDate, xp>
├─ totalXp
└─ examResults: ExamResult[]               latest 20
```

Every canonical event has its own `schemaVersion: 1` envelope. The snapshot schema and event schema are versioned independently. `normalizeLearningSnapshot` accepts pre-envelope events as legacy input, upgrades them to event schema 1, rejects unknown future event contracts, and rebuilds all derived state from canonical events. Arbitrary legacy mastery percentages are deliberately discarded.

`projectLearningEvents(events)` is a deterministic projection. Replaying the same events rebuilds skill state, attempts, mistakes, XP, lessons, policy decisions, and exams. Event IDs are idempotency keys, so duplicate delivery cannot double-count evidence. Canonical events are not truncated; only rendering-oriented attempt/decision projections are bounded.

### 7.2 Attempt transaction

`applyAttempt(snapshot, input)` is the central pure update:

1. Calls `evaluateResponse` again; callers cannot supply arbitrary marks.
2. Resolves the stable `skillId` from the question, rejecting unknown targets.
3. Creates a versioned assessment event containing question/response snapshots, answer labels, source, hints, duration, difficulty, policy version, and optional decision.
4. Updates the per-skill Bayesian acquisition and half-life state from that event.
5. Creates/updates a mistake on incorrect answers; resolves it on a later correct answer.
6. Awards XP by difficulty/source/partial credit and updates daily and total XP.
7. Appends the event and recomputes projections without mutating the input.

`LearningDataContext.recordAttempt` sends this update through the hydration-safe snapshot queue. Lesson completion is a separate `lesson` event and never modifies skill mastery.

### 7.3 Probabilistic acquisition model

`domain/learning/model.ts` uses an inspectable one-parameter Bayesian item-response update:

- `theta` is latent ability; `variance` is posterior uncertainty.
- Prior variance and elapsed-time process noise prevent old evidence from becoming absolute certainty.
- Item location is derived from difficulty 1–5.
- A Laplace/Newton update uses score fraction and item information.
- Hint-assisted evidence has lower weight; repeated copies also have lower weight.
- Distinct question IDs, independent successes, demonstrated difficulty, and delayed recalls are tracked separately.
- Partial credit contributes fractional evidence without being counted as a full-correct demonstration.

`estimateMastery()` reports:

- Success probability on a medium-difficulty independent task.
- Current retrievability and recall probability.
- A 95% interval and confidence label derived from interval width/evidence count.
- Evidence counts, half-life, next review, and an evidence level.

No evidence returns zero/not-started rather than a fabricated probability. The UI displays success, confidence, recall, coverage, and instructional completion as separate values.

### 7.4 Evidence-based mastery levels

`SkillDefinition.mastery` supplies explicit requirements. A level cannot be reached from an arbitrary weighted score:

- **Emerging:** some evidence exists.
- **Developing:** at least two observations with probability above the developing band.
- **Secure:** sufficient evidence count, independent successes, distinct items, demonstrated difficulty, delayed recalls, credible-bound threshold, and current retrievability.
- **Robust:** stricter evidence and credible-bound requirements plus sustained delayed recall and retrievability.

Repeated copies of one item cannot satisfy diversity. Lesson completion cannot satisfy independent evidence. Analytics subject summaries show secure-skill count and sample coverage alongside success probability rather than relabeling a percentage as mastery.

### 7.5 Per-skill half-life retention

Each skill has its own memory state:

```text
halfLifeDays, nextReviewAt, successfulRecalls, failedRecalls,
delayedRecallAttempts, delayedRecallCorrect, lastEvidenceAt
```

- First successful evidence initializes a short half-life.
- Genuinely delayed successful recalls lengthen the half-life according to elapsed spacing and independence.
- Failure shortens the half-life and schedules a ten-minute relearning check.
- Same-session answers do not count as delayed recall.
- `retrievabilityAt()` uses exponential forgetting: `2^(-elapsedDays / halfLifeDays)`.
- `reviewDelayMs()` schedules the next review from the skill's retention target rather than a fixed ladder.
- `nextReviewDue()` honors an explicit relearning/review deadline; retention target is the fallback for older state.

There is no `1, 3, 7, 14, 30, 60` interval sequence. `dueSkills()` and the revision page use the same per-skill schedule. Upcoming reviews, due reviews, success probability, and confidence remain separate displays.

### 7.6 Adaptive recommendations

`buildRecommendations()` projects the top policy candidates into at most eight topic-deduplicated recommendations. Each includes:

- Selected skill/action/route.
- Policy version and expected gain.
- Human-readable reason.
- Success probability, recall probability, confidence, evidence count, and unmet prerequisites.

Home uses this policy rather than threshold-only topic labels. Smart review recommendations route directly into generated quiz sessions; there is no separate Revision screen. The qualification switch filters review/analytics coverage; global home recommendations still reflect the complete learner state.

### 7.7 Evidence-branching lesson policy

`domain/learning/lesson-policy.ts` replaces a fixed lesson-stage list with a plan built from the same policy:

1. Performance goal for the selected skill.
2. Optional prerequisite gate when supporting evidence is insecure.
3. Optional no-hint diagnostic when existing evidence is uncertain.
4. Optional instructional model when the learner is new or the model is weak.
5. Optional guided practice with hint support.
6. Independent practice without hints.
7. Optional transfer/application in a new context.
8. Two-item mastery check.
9. Evidence summary and half-life next step.

A failed mastery check inserts a remediation model and a fresh, lower-difficulty check. Lesson steps carry the policy decision that selected each target. A learner can continue past a prerequisite gate; it is an instructional recommendation, not an arbitrary content lock.

### 7.8 Mistake notebook

- Keyed by question ID; repeated errors update one record.
- Stores first/last wrong timestamps, wrong count, last answer, resolution state, resolution attempts, and full generated question when available.
- A correct retry resolves it; a later error reopens it.
- Retry uses the same deterministic evaluator and appends `mistake-notebook` evidence.
- “Ask tutor” requests help without giving the answer.

### 7.9 Lessons, XP, streaks, achievements

- Lesson completion is mirrored in `tt_completed_v1` for catalogue progress.
- First completion awards 20 XP; `lessonXpAwards` prevents farming after uncomplete/recomplete.
- Removing completion does not revoke XP or assessment evidence.
- Attempt XP is 2 for an incorrect answer, scaled for partial credit, or `8 + 2×difficulty` plus source bonuses for correct answers.
- Streaks use local calendar days with positive XP.
- Achievements use actual lessons, correct attempts, XP, streak, evidence-based secure skills, and exams.
- Analytics computes these values from projections, not simulated dashboard data.

### 7.10 Examination subsystem

`features/exam/ExamPage.tsx` and `ExamResult` provide:

- Subject selection across all seven subjects.
- Ten requested generated questions with per-topic coverage and adaptive allocation.
- Fixed 15-minute deadline-based countdown.
- Previous/next navigation, question grid, jump to unanswered, flags, answered counts.
- `beforeunload` warning while active.
- Automatic submission at zero and explicit finish.
- One final batch of assessment events; duration is distributed evenly.
- Full question/response snapshots, score, percentage, topic breakdown, answer review, and companion reaction.

Exam results persist in the snapshot (latest 20). Missing official-exam features remain: board-specific rules/timing, grade thresholds, calculator/formula-booklet policies, accommodations, paper versioning, resumable in-progress exams, and seed/session metadata in `ExamResult`.

---
## 8. Persistence and data lifecycle

### 8.1 Storage map

| Data | Mechanism / key | Notes |
| --- | --- | --- |
| Learning snapshot | IndexedDB `tutortwin-learning` v1, store `records`, key `learning-snapshot-v2` | Canonical events plus rebuildable skill/attempt/mistake/lesson/XP/exam projections; reads v1 for migration |
| IndexedDB fallback | LocalStorage `tt_idb_fallback_v1:<key>` plus in-memory map | Used when IndexedDB open/read/write/delete fails |
| Completed topics | LocalStorage `tt_completed_v1` | Legacy/catalogue completion mirror |
| Best quiz percentages | `tt_quizbest_v1` | Topic best score |
| Legacy flashcard data | `tt_cards_v1` | Cleared with local data; the card surface has been removed |
| Imported documents | `tt_docs_v1` | Full text and chunks |
| Current AI settings | `tt_settings_v3` | Normalized on read/write; v2 read as migration source |
| Theme | `tt_theme_v1` | Also read early in `index.html` |
| Learning preferences | `tt_learning_preferences_v1` | Qualification, daily goal, companion, onboarding |
| Chat history | `tt_chat_history_v1` | Up to 60 sessions |

There is no cookie session, remote database, auth token, cloud sync, or encrypted local store.

### 8.2 IndexedDB behavior

`lib/storage/indexed-db.ts` exposes `readRecord`, `writeRecord`, `deleteRecord`, and `clearLearningDatabase`. It lazily opens one database connection and creates a single key-value object store.

If IndexedDB is unavailable or an operation fails, reads/writes fall back to LocalStorage and memory. This improves resilience but does not guarantee durable fallback if storage quota is exhausted.

### 8.3 Hydration-safe writes

`LearningDataProvider` starts with an empty snapshot and `hydrated=false`. User actions before hydration are queued as update functions, replayed over the loaded snapshot, and then persisted. This prevents an early answer from being overwritten by the initial read.

After hydration, each snapshot change writes the entire snapshot record. The record's canonical `events` array is append-only and replayable, but the storage mechanism itself replaces one IndexedDB value; it is not a separate append-only database log and does not provide multi-tab conflict resolution.

### 8.4 Limits and cleanup

- Canonical events are not truncated. Replaying them rebuilds all learning state.
- Rendering projections retain the latest 2,000 attempts and 200 policy decisions; exams retain the latest 20.
- Skill aggregates, mistakes, and lessons retain longer-lived information even when older attempts fall out of the rendering projection.
- Chat normalization retains at most 60 sessions, sorted by update time. Individual conversation length and imported-document size have no explicit application quota.
- LocalStorage writes fail quietly; imported large libraries can therefore be session-usable but not durable.
- `clearStudyData` clears learning IndexedDB and known LocalStorage keys, then reloads.
- There is no cross-tab storage event synchronization.

### 8.5 Export and import reality

Settings can download:

- `tutortwin-learning-record.json`: the current snapshot including canonical events.
- `tutortwin-curriculum-v1.json`: packages, skill graph, adaptive lesson metadata, and reference questions.
- Character SVGs, the vector sheet, and cast JSON from the character studio.

There is no UI or API to import a learning-record backup, restore it, import a curriculum package, or merge cloud data. Exports are therefore backup/inspection artifacts, not a complete round-trip migration system.

---

## 9. RAG, AI providers, two-layer tutoring, and chat

### 9.1 Document ingestion and retrieval — `src/lib/rag.ts`

**Curriculum chunks**

`curriculumChunks()` creates one retrievable chunk per topic containing subject/code, title, summary, key points, formulas, and worked example. These are always available offline.

**Imported documents**

`StudyDataContext.addDocument` calls `chunkText(clean)` with defaults of approximately 800 characters and 120-character overlap, preferring sentence/word boundaries. The original text and chunks are stored in `tt_docs_v1`.

**Lexical index**

- Tokenization lowercases, strips punctuation, removes short tokens and stopwords.
- A `WeakMap<Chunk[], LexicalIndex>` caches term postings by chunk-array identity.
- `StudyDataContext` memoizes `allChunks = curriculumChunks + imported chunks` on `docs`.
- Queries use token postings, a small length weight, and a title boost.
- Retrieval defaults: four chunks for tutor, five for library search, three for offline answers.

This avoids rescanning every chunk’s text for each query, but retrieval remains lexical. Query evaluation still scans vocabulary terms for substring matches. There are no embeddings, semantic vectors, OCR, PDF parser, Web Worker indexing, or server vector database.

### 9.2 Provider configuration — `features/settings/ai-settings.ts`

| Mode | Implementation | Default / caveat |
| --- | --- | --- |
| `free` | Pollinations Classic anonymous endpoint | Default; no key; best-effort and rate-limited |
| `offline` | Local curriculum/imported notes | No provider request |
| `custom` | User-selected OpenAI-compatible endpoint | Optional; API key if required; direct browser request |

Custom presets include OpenAI, DeepSeek, OpenRouter, Gemini’s OpenAI-compatible endpoint, and a custom/local server. Settings are normalized and retired/malformed connection values fall back to `free`.

`isTutorOnline` describes whether the selected mode is configured for online use; it is not a live network connectivity check. The top-bar “Online” state must not be interpreted as a successful provider health check.

### 9.3 Provider adapter — `features/tutor/providers.ts`

`TutorProvider` is the provider-independent boundary:

```ts
interface TutorProvider {
  id: string;
  name: string;
  isPublicFree: boolean;
  complete(request): Promise<string>;
  testConnection(model?): Promise<string>;
}
```

`OpenAICompatibleProvider`:

- Calls `<baseUrl>/chat/completions`.
- Sends an Authorization bearer header only when a key exists.
- Uses a 45-second default timeout, caller abort propagation, and structured errors.
- Distinguishes rate limiting (402/429), oversized context (413), and other HTTP failures.
- Tests via `/models` when possible, falling back to a minimal completion.

`PollinationsFreeProvider`:

- Tries the documented OpenAI-compatible endpoint first.
- Falls through to the documented plain-text endpoint for non-rate-limit failures.
- Surfaces 402/413/429 rather than retrying around limits.
- Uses its models endpoint for connection testing.

There is no credential rotation, quota evasion, private endpoint discovery, or server credential store.

### 9.4 Two-layer orchestration — `features/tutor/tutor.service.ts`

`askTutor` receives the question, settings, retrieved chunks, progress callback, and abort signal.

1. Build a context block from retrieved chunks. Public-free context is capped at 6,000 characters; other providers at 24,000.
2. Layer 1 asks the fast model to answer and emit `ROUTE:REASONING` on the first line if deeper work is needed.
3. Strip the routing marker and inspect both the marker and `needsReasoning(question)`.
4. Use Layer 2 when Deep Mode is enabled or when automatic routing is allowed on a private provider.
5. Public free mode defaults to one pass because immediate anonymous follow-up calls are unreliable; Deep Mode can still request a second pass.
6. Layer 2 receives the draft and retrieved context, corrects/refines the teaching answer, and produces the final result.
7. If Layer 2 fails, return the Layer 1 draft with a warning.

The result records answer, high-level steps, `layersUsed` 1/2, model labels, sources, and optional warning. It does not expose private model chain-of-thought; “steps” are orchestration/progress messages.

### 9.5 Offline tutor and failure fallback

Offline mode and online-provider failure both use `offlineAnswer`:

- Searches curriculum/imported chunks and direct topic text.
- If a topic matches, returns summary, key points, formulas, worked example, and a practice pointer.
- If only documents match, returns relevant excerpts.
- If nothing matches, says so and points to built-in topics/library/settings.

An online error appends an offline-fallback answer with the provider error as a warning. The UI does not pretend the online request succeeded.

### 9.6 Chat session architecture

`TutorSessionContext` owns:

- Persistent normalized chat history and active session.
- Provider request abort controller.
- Loading, elapsed time, high-level progress, and streaming-display state.
- Send, cancel, create, select, delete, and clear operations.

`chat-history.ts` supplies normalization, title/preview generation, sorting, limits, and the token-reveal helper. Important behavior:

- Up to 60 sessions are stored locally.
- The first user question becomes the title; previews come from the latest message.
- The welcome message is generated in memory and not saved.
- New/select/delete/clear are blocked during an active request.
- Stop aborts both provider work and response reveal. Partial streamed content is saved with a stopped warning when available.
- If the provider fails, an offline-fallback answer is saved with the error warning.
- Messages render as React text split by newlines, not raw HTML/Markdown execution.

### 9.7 “Streaming” is a local reveal, not network token streaming

The provider returns a complete answer. `revealTokens` then reveals whitespace-preserving tokens at `STREAM_TOKENS_PER_SECOND = 16`, abortably, so a 16-token/second UI is a controlled display rate rather than SSE/WebSocket inference streaming.

The full-screen UI shows elapsed thinking time, safe progress, a stop button, answer trace, and the final provider/offline label. Lesson, quiz, mistake, and result screens can pass a prompt through router state; `TutorPage` places it in the composer rather than auto-sending it.

### 9.8 Privacy and security boundaries

- Free-mode questions and retrieved notes are sent to the public Pollinations service; the UI discloses this.
- Custom browser-held API keys are stored in LocalStorage and are suitable only for a user-owned prototype/device model. A public multi-user deployment needs a backend proxy and proper secret management.
- Custom direct requests may be constrained by provider CORS policy.
- No private keys are embedded in source or public Vite environment variables.
- Imported content and model output are rendered as text, not executable HTML.
- There is no server-side rate limiting, abuse protection, audit logging, account isolation, or encrypted sync.

---

## 10. PWA, offline operation, and mobile suitability

### 10.1 Manifest and registration

`public/manifest.webmanifest` declares standalone display, root scope/start URL, black theme/background, education/productivity categories, and 192/512 PNG plus SVG icons.

`src/lib/pwa.ts` registers `/sw.js` only in production and only when service workers exist. Failure is non-fatal to the online app.

### 10.2 Service worker

`public/sw.js` uses:

```text
SHELL_CACHE   = tutortwin-shell-v6
RUNTIME_CACHE = tutortwin-runtime-v6
```

- Precaches root/index, manifest, icons, and the four character assets. Individual cache-add failures are tolerated.
- Install calls `skipWaiting`; activate removes old cache names and claims clients.
- Same-origin GET navigations try network first and cache the latest `/index.html`, falling back to cached index/root offline.
- Other same-origin GETs use cache-first with a network fill into the runtime cache.
- Cross-origin requests, including Google Fonts and AI endpoints, bypass the service worker.

Hashed JavaScript/CSS are runtime-cached as requested rather than all listed at install. A first successful online visit is needed before a fully offline reload can be relied upon. Not every lazily loaded route/asset is guaranteed precached before it has been visited.

### 10.3 Offline capabilities and limits

Available after assets/data are present locally:

- Curriculum browsing, adaptive lessons, generated practice, deterministic marking, evidence projections, half-life revision, mistakes, examinations, analytics, characters, and curriculum RAG.
- Local chat history and offline tutor.
- Lesson completion and learning-record writes.

Not available offline:

- Online provider calls and first-time remote font fetching.
- New application deployments until the service worker/cache updates.
- Any future cloud sync/account functionality.

The service worker version must be bumped when its cache strategy or precache list changes. Hashed asset updates otherwise rely on the navigation/runtime caching flow.

### 10.4 Capacitor boundary

Capacitor 7 dependencies and `capacitor.config.ts` are present, with `dist` as the web directory. The app is a static frontend suitable for a WebView. No native plugins, native projects, deep-link handling, native storage adapter, push notifications, or APK build output exist at the baseline.

---

## 11. Study companions and editable character assets

### 11.1 Runtime system

`features/characters/character-data.ts` defines:

| Character | Role | Palette tokens |
| --- | --- | --- |
| Milo | Learning guide | `ink`, `primary`, `soft`, `paper` |
| Nori | Mathematics companion | Same four-token contract |
| Bit | Computing companion | Same four-token contract |

Six moods exist per character: `idle` (Ready), `wave` (Hello), `thinking`, `focused`, `happy` (Correct), and `celebrate` (Milestone). Preference normalization falls back to Milo for invalid IDs.

`StudyCharacters.tsx` constructs accessible inline SVG avatars using a shared 140×140 viewBox, character-specific shapes, CSS-variable palettes, facial/arm state, and a small mood badge. These live React vectors are used for home, feedback, quiz/exam results, and settings.

### 11.2 Studio and static assets

`CharactersPage` provides:

- Character roster and inspector.
- Live expression previews.
- Persistent companion selection through learning preferences.
- Individual SVG download.
- Full vector-sheet link/download.
- Cast JSON export with metadata, palettes, states, and asset paths.
- Links to settings.

Static assets in `public/characters/`:

- `milo.svg`, `nori.svg`, `bit.svg`
- `tutortwin-character-sheet.svg` with 18 named expression groups

The sheet and standalone SVGs are the editable/importable deliverables. They are repository-native SVGs, **not artwork authored directly inside Forma**, which was unavailable. Tests check the files exist, include TutorTwin metadata, avoid live CSS-variable references, and contain every character/mood ID.

### 11.3 Reactions are evidence-driven

Examples include companion mood based on learning history/due/mistakes, correct/partial/incorrect feedback, and score-based quiz/exam reactions. Character presentation does not itself create XP, progress, mastery, or AI success.

---

## 12. Test architecture and verification performed

### 12.1 Test inventory

| Test file | Tests | Coverage |
| --- | ---: | --- |
| `src/app/smoke.test.tsx` | 3 | SSR rendering of home, interactive learning path/lesson/quiz, revision, mistakes, exam, analytics, settings, characters |
| `src/lib/generation/generation-contracts.test.ts` | 1 | Exhaustive skill/blueprint/difficulty/seed publication sweep, 5,000+ independent-answer checks |
| `src/lib/generation/question-generator.test.ts` | 5 | Seed repeatability/freshness, policy decisions, difficulty adaptation, mistake targeting, exam composition, all-topic generated validation/marking |
| `src/lib/generation/infinite-generator.test.ts` | 9 | Seeded open-ended scenarios, expression trees, representation/answer preservation, fail-closed transforms, sanitisation, standard/infinite modes, all-topic operator validation |
| `src/features/learning/engine.test.ts` | 18 | Event replay/migration, schema versions, non-truncated history, policy audit persistence, uncertainty, hints, mistakes, half-life scheduling, lessons/XP/streak, achievements/exams |
| `src/domain/learning/model.test.ts` | 9 | Bayesian direction/uncertainty, difficulty/hints/repeats, mastery evidence requirements, half-life growth/failure/relearning due time |
| `src/domain/learning/calibration.test.ts` | 1 | Synthetic latent-ability recovery, Brier score and reliability-bin regression |
| `src/domain/learning/policy.test.ts` | 6 | Candidate evidence, prerequisites, retention risk, constraints, diversity, required skills, deterministic decisions |
| `src/domain/learning/lesson-policy.test.ts` | 4 | New/secure learner branching, target-decision audit, deterministic adaptive lesson plans |
| `src/lib/assessment/evaluator.test.ts` | 5 | Safe math, injection rejection, numeric units/tolerance, multi-select and matching/ordering partial credit |
| `src/lib/rag.test.ts` | 5 | Tokenization, chunking, curriculum retrieval, reasoning heuristic, cached retrieval over 1,500 paper chunks |
| `src/data/curriculum-registry.test.ts` | 4 | Stable skill IDs, all seven types, acyclic graph, package verification honesty |
| `src/data/curriculum.test.ts` | 2 | Unique subject/topic IDs and legacy quiz integrity |
| `src/features/tutor/chat-history.test.ts` | 5 | History normalization/limits, titles/previews, token reveal behavior |
| `src/features/tutor/providers.test.ts` | 2 | Provider request construction/error behavior |
| `src/features/tutor/tutor.service.test.ts` | 2 | Private two-layer routing and public-free one-pass default |
| `src/features/settings/ai-settings.test.ts` | 3 | Settings normalization/mode behavior |
| `src/features/characters/characters.test.tsx` | 4 | Character definitions, all 18 SVG states, preference validation, static assets |
| `src/components/layout/navigation.test.ts` | 1 | Active navigation on nested routes |
| **Total** | **89** | **19 files** |

The exhaustive publication test crosses all 150 skills and their blueprints/difficulty bands with eight seeds per combination. It validates the graph contract, blueprint/format/difficulty, independent answer contract, and deterministic full-credit/wrong-answer behavior. This is substantially stronger than feeding a serialized key back into its own marker, but it is still generated-contract verification rather than independent human pedagogical review.

### 12.2 Commands run during this review

`npm test`:

```text
Test Files  19 passed (19)
Tests       89 passed (89)
```

`npm run build`:

```text
tsc --noEmit  → passed
vite build    → passed
```

A development Vite preview was started on port 5174. HTTP 200 was returned for `/`, `/learn`, `/learn/subject/igcse-maths`, `/learn/g-fractions`, `/quiz`, `/quiz/g-fractions`, `/generator`, `/tutor`, and `/settings`. Route/SSR tests cover the adaptive UI shell and content lab; interactive browser behavior remains a separate gap.

### 12.3 Not verified by this review

- Interactive browser behavior, visual layout, touch hold-and-sweep, keyboard flows, animations, or mobile WebView behavior.
- Actual offline installation/reload in a browser, service-worker upgrade behavior, or an APK build.
- Live calls to Pollinations or any private provider. Provider tests use mocks/local expectations.
- Official syllabus accuracy or real examination equivalence.
- Every possible random seed; the exhaustive suite uses eight seeds per skill/blueprint/difficulty and fails closed at runtime outside that sample.
- Cross-browser IndexedDB/LocalStorage quota behavior and multi-tab consistency.
- Performance with thousands of full papers in real browser storage; the RAG test uses 1,500 small synthetic chunks.
- Accessibility audit beyond source inspection and SSR/unit checks.

Do not convert these into claims without adding and running the relevant test.

---
## 13. Capability status matrix

| Capability | Status | Current reality |
| --- | --- | --- |
| Static student web app | **Implemented** | React SPA with lazy routes and static hosting config |
| GED + IGCSE original curriculum | **Implemented, content unverified** | Seven subjects, 30 topics, 150 authored skills; no official source-year verification |
| Versioned skill graph | **Implemented** | Prerequisites, misconceptions, task blueprints, evidence requirements, provenance, cycle/coverage validation |
| Versioned curriculum packages | **Partial** | Schema/version/export exist; no package importer or multi-version loader |
| Adaptive lesson policy | **Implemented** | Evidence-dependent diagnosis, prerequisite, model, guided/independent practice, transfer, mastery checks, remediation |
| Interactive learning experience | **Implemented** | Winding subject path, focused lesson chrome, directional/route transitions, reveal-based instruction, tactile answers, instant feedback and completion celebration |
| Profile-driven generated practice | **Implemented** | Seeded skill-targeted generation across lessons, quizzes, revision, exams |
| Open-ended procedural generation | **Implemented** | Seeded scenario/format/expression/extension/fusion operators, generation traces, fail-closed validation and a user-facing Content Lab |
| All requested question formats honored | **Partial** | Live generation supports six formats under blueprint constraints; no ordering generator, and specialists may return another allowed format |
| Independent answer publication gate | **Implemented** | Generated items require a separate answer contract and deterministic full/wrong-answer checks |
| Deterministic assessment | **Implemented** | Seven types, safe math parser, partial credit, tolerance, no LLM/eval |
| Rubric/essay/official mark schemes | **Absent** | Short text is exact-match; no human/rubric grading system |
| Probabilistic learner model | **Implemented, not externally calibrated** | Bayesian acquisition/uncertainty and distinct-evidence requirements; not a clinically/officially validated psychometric model |
| Adaptive recommendations | **Implemented** | Prerequisite-aware expected-gain policy with explainable decisions |
| Spaced repetition | **Implemented, inspectable heuristic** | Per-skill half-life and explicit relearning deadlines; not FSRS or a fitted population model |
| Event replay and versioned migrations | **Implemented local** | Canonical events, deterministic projections, snapshot v1→v2 migration, event schema envelope |
| Mistake notebook | **Implemented** | Exact saved question retry and resolution |
| Examination simulator | **Partial** | Timed original generated practice; fixed generic rules, no official paper specification |
| Analytics and gamification | **Implemented local** | Separate success/confidence/recall/coverage/progress values from real saved activity |
| Two-layer AI tutor | **Implemented** | RAG-first provider orchestration; private auto-routing and optional Deep Mode |
| Keyless routine tutoring | **Implemented, external dependency** | Pollinations best-effort/rate-limited; offline fallback |
| Offline curriculum tutoring | **Implemented** | Lexical/topic-based local answer, not a local LLM |
| RAG over notes/papers | **Partial** | Text-only local lexical retrieval; no PDF/OCR/embeddings/vector DB |
| Persistent chat | **Implemented local** | Up to 60 sessions, thinking/stop/local 16-token/second reveal |
| PWA/offline shell | **Implemented, runtime audit pending** | Manifest/service worker/assets; browser offline flow not exercised here |
| Accounts/cloud sync/backend | **Absent** | No server or auth code |
| Secure server-held provider credentials | **Absent** | Optional browser-held keys only; production proxy still needed |
| Character system | **Implemented** | Three React/static SVG characters, six states, studio and persistence |
| Direct Forma authoring | **Absent / unavailable** | Editable SVG and importable sheet are the replacement deliverable |
| Capacitor packaging | **Partial** | Config/dependencies only; no generated native project |
| Data export | **Implemented local JSON** | Learning/curriculum/cast exports |
| Data restore/import | **Absent** | No learning/curriculum JSON import path |
| Rust gateway | **Absent** | Must not be reintroduced; current architecture is frontend-only |

---

## 14. Known gaps and engineering priorities

These are observations from the current source, not a claim that every item must be fixed immediately.

### 14.1 Correctness and educational integrity

1. **Official verification is outstanding.** Packages, skills, and questions intentionally say unverified/pending; no official source references, syllabus years, or examination periods are populated.
2. **No live ordering generator exists.** The schema/renderer/marker support ordering, but generated sessions should not claim it until an independently validated constructor is registered.
3. **Specialist type requests are constrained, not absolute.** Runtime validation prevents out-of-blueprint publication, but a caller requesting an unsupported format may receive another allowed format.
4. **Qualitative tasks measure recognition of performance contracts.** RLA and other non-specialist skills use authored-performance questions; they do not yet assess full essays, open explanations, or complex constructed performances.
5. **Independent answer contracts are not human subject review.** They catch key/marker disagreement and some distractor defects, but not every semantic, factual, or pedagogical error.
6. **The learner model is not empirically calibrated on real learners.** Bayesian updates and half-life growth have synthetic recovery/Brier/reliability regression coverage, but population calibration, fairness analysis, and predictive validation remain future work.
7. **Exam constraints are generic.** Do not imply official GED/IGCSE timing, navigation, or grading until a verified specification is encoded per paper.
8. **Home recommendations remain global.** Qualification-specific filtering exists in revision/analytics, but the home recommendation list is not yet filtered by the selected board.

### 14.2 Persistence and production readiness

1. **No restore path.** Add validated learning/curriculum import with versioning before presenting exports as backups.
2. **Migrations are normalization-based.** v1→v2 and legacy event migrations are explicit and tested, but there is no standalone migration runner, dry-run report, or rollback artifact.
3. **Whole-snapshot writes and no multi-tab coordination.** Canonical events are append-only semantically, but one IndexedDB value is replaced. Consider an operation log, BroadcastChannel, or server sync when needed.
4. **Storage quotas are not surfaced.** Large event histories/libraries/chats can exceed LocalStorage fallback silently. Move bulky data out of LocalStorage or report quota failures.
5. **Browser-held provider keys are not production secret management.** Introduce a backend proxy only if private provider support must be exposed publicly.
6. **No accounts, authorization, cloud backup, server audit trail, or per-user server isolation.**

### 14.3 Retrieval and AI

1. Lexical retrieval has no semantic understanding; embeddings/vector storage remain a future adapter.
2. Indexing/chunking runs on the main thread and is synchronous; large real paper collections need workers and incremental indexing.
3. Only `.txt`, `.md`, and `.text` are accepted; PDF/DOCX/OCR/paper metadata pipelines are absent.
4. Provider “online” state is configuration state, not health.
5. Pollinations has no production SLA and public-mode content leaves the device.
6. The response display is local pacing, not real streaming inference.

### 14.4 UX and verification

1. Add browser E2E tests for generated lesson/quiz/exam flows, reload persistence, mistakes, revision, settings, and mobile navigation.
2. Add an offline test that installs the service worker, revisits deep links offline, and verifies an upgrade.
3. Add accessibility checks for dialogs, orbital navigation, question types, feedback, and contrast.
4. Add golden semantic fixtures and real-user calibration studies in addition to generated-contract sweeps.
5. Add bundle/performance budgets and measure low-end mobile devices.

---

## 15. How to extend the system safely

### 15.1 Add a subject or topic

1. Edit `src/data/curriculum.ts` with stable unique IDs and original lesson resources/examples.
2. Add stable skills to `SKILL_SEEDS` in `domain/learning/skills.ts`: observable performance, prerequisites, misconception, blueprints, mastery requirements, and provenance.
3. Register specialist generation by stable skill ID/prefix, or deliberately use the qualitative skill-contract generator. Never dispatch by lesson prose or topic key points.
4. Add reference fixtures if a new question format needs coverage.
5. Extend the exhaustive generation contract and graph validation expectations.
6. Run curriculum, graph, generation, policy, replay, and rendering tests.
7. Update this document’s inventory, generator matrix, and verification claims.

### 15.2 Add a question type

1. Add the type to `QuestionType`, the `AssessmentQuestion` union, and `QuestionResponse`.
2. Extend `validateQuestion` with all structural/bounds checks.
3. Extend `evaluateResponse`, `responseLabel`, and `correctAnswerLabel`.
4. Extend `QuestionRenderer` and response-readiness/blank-response helpers in lesson, quiz, and exam.
5. Add a deterministic generator constructor and make type selection aware of it.
6. Add independent correct/incorrect/partial/malformed tests.
7. Ensure persistence/export/normalization handles the new response shape.

### 15.3 Add a provider

1. Implement `TutorProvider` or use `OpenAICompatibleProvider`.
2. Add a normalized preset/settings entry without putting secrets in source or public environment variables.
3. Preserve timeout, abort, clear error, and offline fallback behavior.
4. Add provider tests with mocked fetch; do not require a real key in CI.
5. Document data leaving the device, rate-limit behavior, and whether automatic Layer 2 is safe.

### 15.4 Change the learning model or scheduler

1. Put acquisition/retention/policy behavior in `src/domain/learning/` with deterministic unit tests before changing UI.
2. Preserve canonical event replay; derived projections must be rebuildable from the same events.
3. Explain which evidence changes and why; update mastery/policy/recommendation descriptions and decision records.
4. If event or snapshot semantics change, bump the relevant schema and add a migration test against old fixtures.
5. Never treat lesson completion or a manual setting as demonstrated mastery.
6. Keep the half-life scheduler, policy constraints, and calibration limitations inspectable.

### 15.5 Change persistence

1. Bump the storage key or IndexedDB version deliberately.
2. Write an explicit migration and test it against old fixtures.
3. Keep pending-update/hydration behavior intact.
4. Define retention, quota failure, export/restore, and deletion behavior.
5. Update the storage map and capability status in this file.

### 15.6 Change offline/PWA behavior

1. Update `public/sw.js` and bump cache names.
2. Decide whether new assets belong in the install-time shell or runtime cache.
3. Test online first visit, offline deep-link reload, and upgrade from the previous worker.
4. Keep cross-origin provider/font behavior explicit.
5. Update manifest/icons/Capacitor docs if packaging changes.

---

## 16. Key-file navigation index

| Area | Start here | Then inspect |
| --- | --- | --- |
| App startup | `src/main.tsx` | `src/app/App.tsx`, `components/layout/AppShell.tsx` |
| Curriculum resources | `src/data/curriculum.ts` | `curriculum-registry.ts`, `features/learn/LearnPage.tsx` |
| Interactive learning | `features/learn/LearnPage.tsx` | `LessonExperience.tsx`, `QuestionRenderer.tsx`, `learning.css` |
| Skill graph | `src/domain/learning/skills.ts` | `model.ts`, `policy.ts`, `lesson-policy.ts` |
| Generated practice | `lib/generation/question-generator.ts` | `independent-validation.ts`, specialist generators, `features/learning/profile.ts` |
| Deterministic marking | `lib/assessment/evaluator.ts` | `components/assessment/QuestionRenderer.tsx`, `lib/generation/independent-validation.ts` |
| Student model | `features/learning/engine.ts` | `domain/learning/model.ts`, `LearningDataContext.tsx`, `profile.ts` |
| Recommendations/smart review | `domain/learning/policy.ts` (`rankLearningCandidates`, `dueSkills`) | `engine.ts` (`buildRecommendations`), direct quiz-session handoff |
| Mistakes | `engine.ts` (`applyAttempt`) | `features/mistakes/MistakesPage.tsx` |
| Examinations | `features/exam/ExamPage.tsx` | `generateExamSession`, `addExamResult`, `evaluateResponse` |
| Tutor | `features/tutor/tutor.service.ts` | `providers.ts`, `TutorSessionContext.tsx`, `TutorPage.tsx` |
| Retrieval | `lib/rag.ts` | `state/StudyDataContext.tsx`, `features/library/LibraryPage.tsx` |
| Persistence | `lib/storage/indexed-db.ts` | `LearningDataContext.tsx`, `hooks/useLocalStorage.ts` |
| PWA/mobile | `public/sw.js`, `public/manifest.webmanifest` | `lib/pwa.ts`, `capacitor.config.ts` |
| Characters | `features/characters/character-data.ts` | `StudyCharacters.tsx`, `CharactersPage.tsx`, `public/characters/` |
| Styling | `src/futuristic.css` | `src/styles.css`, `src/learning.css`, `state/ThemeContext.tsx` |
| Procedural content lab | `features/generator/GeneratorPage.tsx` | `lib/generation/infinite-generator.ts`, `question-generator.ts` |
| Tests/CI | `src/**/*.test.ts(x)` | `.github/workflows/ci.yml`, `package.json` |

---

## 17. Documentation maintenance protocol

Treat this file as part of the implementation, not as a release-note snapshot.

### Update it in the same change when you:

- Add/remove/rename a route, feature module, provider, storage key, question type, or public domain function.
- Change generation inputs, target scoring, type selection, validation, exam composition, or seed behavior.
- Change acquisition/retention semantics, mastery evidence requirements, delayed-recall rules, policy weights/constraints, lesson branching, recommendations, XP, or mistake resolution.
- Change persistence shape, retention limits, export/import behavior, service-worker caches, or native packaging.
- Add official curriculum sources or change verification status.
- Add browser/E2E/offline/native/provider tests or materially change the test count.

### Keep these sections honest

1. **Review baseline:** record the new commit and date after verifying it.
2. **Inventory:** update subject/topic/skill/question counts from source, not estimates.
3. **Capability matrix:** distinguish implemented, partial, absent, and unverified.
4. **Verification:** list only commands actually run and identify what remains untested.
5. **Known gaps:** remove resolved gaps and add newly discovered ones.
6. **Extension guides/key-file index:** keep navigation paths current.

### Writing rules

- Prefer a path plus function name over vague statements such as “the AI handles it.”
- Never describe a package/question as official or verified without real source metadata.
- Never describe a requested generator type as guaranteed if the implementation can fall back.
- Never describe local reveal as network streaming, configured online state as connectivity, or exports as restorable backups.
- Keep `README.md` focused on users/setup; keep this file focused on maintainers and future agents.

### Minimum documentation check before finishing a future milestone

```bash
git status --short --branch
npm test
npm run build
```

Then update this document with the new commit, behavior, test results, and remaining gaps. Commit the documentation with the code change it describes.

---

## Appendix A — Short dependency rules

1. UI components may call contexts and pure domain helpers; domain engines must not import React.
2. Generated questions must pass `validateQuestion` and `validateIndependentAnswer` before reaching a renderer.
3. Learning marks must come from `evaluateResponse`, never a component-provided score or an LLM.
4. Persistent generated questions must remain reviewable through attempt/mistake/exam snapshots.
5. A provider failure must return a visible error or offline fallback, never fabricated success.
6. Curriculum verification status must survive generation and export.
7. New qualification/board/subject support must not require changing evaluator or renderer contracts.
8. Offline learning must continue without provider keys or network access once assets are available.
9. No Rust gateway, public credential store, or unsafe dynamic-code evaluation belongs in the current architecture.

## Appendix B — Glossary

| Term | Meaning here |
| --- | --- |
| Skill | A stable authored performance with prerequisites, task blueprints, mastery requirements, and provenance |
| Evidence | A versioned evaluated assessment event with marks, hints, difficulty, timing, source, question snapshot, and skill identity |
| Mastery estimate | A probabilistic success estimate with uncertainty and separate evidence-level requirements; not an official grade |
| Retention | A per-skill half-life estimate and next-review schedule; not a fixed interval ladder |
| Policy decision | A versioned record of candidate scores, constraints, selected action, and reason |
| Delayed recall | Evidence separated from the previous attempt by enough elapsed time; same-session retries do not qualify |
| Seed | Input to deterministic on-device question generation |
| Reference question | A fixed `QUESTION_BANK` item used for exports/tests/legacy resolution, not live generated practice |
| Layer 1 / Layer 2 | Fast draft / optional reasoning-refinement provider calls |
| RAG | Retrieval of local curriculum/document chunks for tutor context; not model training |
| Offline tutor | Deterministic curriculum/retrieval-based answer generator, not a local LLM |
| Shell cache | Install-time PWA assets; runtime cache holds subsequently requested same-origin assets |
| Unverified content | Original authored material without completed document-level official-source review |