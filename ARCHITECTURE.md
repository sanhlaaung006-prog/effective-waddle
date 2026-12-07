# TutorTwin — Architecture and Codebase Memory

> **Purpose:** durable, implementation-grounded project memory. Use this document to understand what exists, how data moves, where to make changes, and which capabilities are still incomplete. It is intentionally more detailed than the user-facing `README.md`.
>
> **Source of truth:** the repository at the reviewed commit wins over this document. Update this file in the same change that alters architecture, routes, schemas, persistence, generation, assessment, providers, offline behavior, or tests.

## 0. Review baseline and status language

| Field | Value |
| --- | --- |
| Reviewed branch | `arena/b75052ca-effective-waddle` |
| Reviewed implementation commit | `a73eb84492f42b27ba6a86f6cd7cb255e8d14a12` (`a73eb84`, “Generate practice from the learner profile”) |
| Review date | 2026-12-07 UTC |
| Working tree at review start | Clean; this document was added afterward |
| Application | TutorTwin `0.3.0`, a static React/TypeScript single-page application |
| Backend / Rust service | **None present** |
| Verification performed | `npm test`, `npm run build`, source/config inspection, and production-preview HTTP checks |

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
| Curriculum | In-code TypeScript content projected into versioned package/question schemas |
| Generation | Seeded, on-device, profile-aware generators with schema validation |
| Marking | Pure deterministic TypeScript; safe recursive-descent math parser; no `eval` or LLM |
| Retrieval | On-device overlapping text chunks and a cached lexical inverted index |
| AI | Provider-independent interface; keyless Pollinations default, offline mode, optional OpenAI-compatible custom provider |
| Offline | Service worker shell/assets plus curriculum and local data in the application bundle/storage |
| Mobile | Capacitor configuration present; no generated `android/` or `ios/` project |
| Tests | Vitest: **48 tests in 13 files**, plus SSR smoke tests |
| CI | GitHub Actions on Node 22: `npm ci`, `npm test`, `npm run build` |

### 1.2 Runtime layers

```text
Browser / Capacitor WebView
│
├─ React shell and feature routes
│  ├─ Home, Learn, Quiz, Revision, Mistakes, Exam, Analytics
│  ├─ Tutor, Library, Flashcards, Characters, Settings
│  └─ Orbital navigation, command menu, theme, toasts, error boundaries
│
├─ Educational domain
│  ├─ Curriculum + objective/question registry        data/
│  ├─ Seeded generation                               lib/generation/
│  ├─ Deterministic evaluation                        lib/assessment/
│  ├─ Mastery, scheduling, recommendations, exams     features/learning/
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
Saved LearningSnapshot + LearningPreferences
                  │
                  ▼
          buildLearnerProfile()
                  │
                  ▼
  generateLearningSession()/generateExamSession()
                  │
          validateQuestion()/Bank()
                  │
                  ▼
           QuestionRenderer
                  │
                  ▼
           evaluateResponse()
                  │
                  ▼
 recordAttempt() → applyAttempt()
                  │
       ┌──────────┼───────────┬─────────────┐
       ▼          ▼           ▼             ▼
  objective    mistakes    XP/streaks    review schedule
  mastery                              and recommendations
       │                                      │
       └──────────────► next profile ◄────────┘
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
- An `ErrorBoundary` keyed by `location.pathname`, so a route failure is isolated and resets on navigation.
- `Suspense` with a skeleton page loader.
- A wildcard redirect to `/`.

`AppShell` hides the ordinary top bar and orbital navigation on `/tutor`, producing the full-screen chat workspace. It also scrolls to the top on pathname changes, handles `Ctrl/Cmd+K`, and shows theme, AI chat, search, and provider-mode controls.

### 3.3 Route inventory

| Route | Feature component | Actual behavior |
| --- | --- | --- |
| `/` | `features/home/HomePage.tsx` | Greeting, qualification selection, continue recommendation, mastery/daily goal, revision/mistakes/exam/analytics cards, companion, subject catalogue |
| `/learn` | `LearnPage` → `SubjectPicker` | Qualification switch and subject grid |
| `/learn/subject/:subjectId` | `LearnPage` → `SubjectTopics` | Subject details and topic choices |
| `/learn/:topicId` | `LearnPage` → `LessonView` | Eight-stage generated lesson |
| `/quiz` | `QuizPage` → `QuizPicker` | Qualification switch and subject grid |
| `/quiz/subject/:subjectId` | `QuizPage` → `QuizSubject` | Topic choices for generated practice |
| `/quiz/:topicId` | `QuizPage` → `QuizRunner` | Generated quiz; `?mode=revision` selects revision mode |
| `/cards` | `FlashcardsPage` | Curriculum-derived flashcard deck, flip, shuffle, known markers |
| `/revision` | `RevisionPage` | Due/upcoming/weak objective queues and revision launcher |
| `/mistakes` | `MistakesPage` | Saved mistakes, retry, resolution, tutor handoff |
| `/exam` | `ExamPage` | Setup, timed generated examination, navigator, flags, review |
| `/analytics` | `AnalyticsPage` | XP, streak, seven-day activity, subject/objective mastery, achievements |
| `/characters` | `CharactersPage` | Character inspector, six expressions, selection, SVG/sheet/JSON downloads |
| `/library` | `LibraryPage` | Paste/text-file ingestion, document list, lexical passage search |
| `/tutor` | `TutorPage` | Full-screen persistent chat, provider state, thinking/progress, stop/cancel |
| `/settings` | `SettingsPage` | Provider, theme, companion, goal, exports, deletion, Capacitor hints |
| `*` | `Navigate` | Replace navigation to `/` |

Nested subject/topic selection uses reusable `StudyCatalog`/`CatalogDialog` components rather than separate route trees.

### 3.4 Navigation systems

**Orbital navigation — `components/layout/OrbitalNav.tsx`**

- Uses the nine primary entries in `NAV_ITEMS`.
- Hold for 190 ms to open the arc, sweep toward a destination, release to navigate.
- Angular proximity selects a destination; radius changes at mobile/tablet/desktop breakpoints.
- Tap toggles the same menu. Keyboard activation, arrow-key focus movement, Escape, menu roles, and current-page semantics remain available.
- Secondary destinations (mistakes, analytics, characters) are exposed through search, home cards, or settings rather than the orb.

**Command menu — `components/layout/CommandMenu.tsx`**

- Opens with `Ctrl/Cmd+K` or the top-bar search button.
- Searches static actions and topic title/subject/board/code.
- Uses a native dialog, keyboard arrows/Enter/Escape, and `aria-activedescendant`.
- It is navigation/search, not a natural-language command executor.

**Other shell primitives**

- `navigation.ts`: active-route resolution.
- `Icon.tsx`, `PageHeader.tsx`, `ProgressRing.tsx`: shared visual primitives.
- `ToastContext.tsx`: transient feedback.
- `ThemeContext.tsx`: dark/light mode and browser theme color.

### 3.5 Visual/accessibility architecture

- `src/styles.css` and `src/learning.css` hold global tokens and feature styling; there is no CSS-in-JS runtime or component CSS module system.
- Absolute dark is the default; an optional light theme is restored from `tt_theme_v1`.
- Character color is the deliberate exception to the otherwise neutral interface.
- The app includes visible focus styles, skip link, semantic dialogs/menus, responsive layouts, `prefers-contrast: more`, and `prefers-reduced-motion` handling.
- Space Grotesk and JetBrains Mono are loaded from Google Fonts with local/system fallbacks.

---

## 4. Curriculum and educational content model

### 4.1 Actual content inventory

The values below were derived from the current `SUBJECTS`, `ALL_TOPICS`, `LEARNING_OBJECTIVES`, and `QUESTION_BANK`, not from product plans.

| Subject ID | Qualification / label | Topics |
| --- | --- | ---: |
| `igcse-maths` | IGCSE · Mathematics · Cambridge 0580 | 5 |
| `igcse-cs` | IGCSE · Computer Science · Cambridge 0478 | 5 |
| `igcse-physics` | IGCSE · Physics · Cambridge 0625 | 4 |
| `igcse-chemistry` | IGCSE · Chemistry · Cambridge 0620 | 4 |
| `ged-maths` | GED · Mathematical Reasoning | 4 |
| `ged-science` | GED · Science | 4 |
| `ged-rla` | GED · Reasoning Through Language Arts | 4 |
| **Total** | **7 subjects** | **30 topics** |

There are **150 learning objectives** (one per topic key point) and **100 reference questions** in `QUESTION_BANK`: three legacy multiple-choice questions per topic plus supplemental structured-question examples.

### 4.2 Base source model — `src/data/curriculum.ts`

`Subject` contains:

```text
id, board, name, code, icon, color, description, topics[]
```

`Topic` contains:

```text
id, title, summary, keyPoints[], formulas[], example, quiz[]
```

`example` is an authored worked example (`question`, `working[]`, `answer`). `quiz` is a legacy fixed multiple-choice bank. `ALL_TOPICS` flattens subjects into `{ subject, topic }` pairs used throughout the app.

This file remains the editable content source for lessons, RAG, flashcards, objectives, and reference questions. It is not fetched from a CMS and is not a runtime-importable JSON package.

### 4.3 Derived registry — `src/data/curriculum-registry.ts`

The registry projects base content into stricter educational contracts.

**Curriculum structures**

- `LearningObjective`: stable `id`, `topicId`, statement, order.
- `CurriculumLesson`: ID, topic, objective IDs, stage list.
- `CurriculumUnit`: ID, title, topic/objective references.
- `CurriculumPackage`: schema version, qualification/board/subject metadata, syllabus year/period, source references, review status, authoring decision, units.
- `AssessmentQuestion`: discriminated union of seven question types.
- `QuestionResponse`: matching response union.

**Stable ID rules**

```text
objective:  <topicId>-lo-<keyPointIndex + 1>
question:   <topicId>-q-<legacyQuizIndex + 1>
generated:  generated:<topicId>:<sanitizedSeedSuffix>:<index>:<templateId>
package:    curriculum-<subjectId>-v1
lesson:     lesson-<topicId>
unit:       <subjectId>-unit-core
```

**Derived collections and helpers**

- `CURRICULUM_PACKAGES`
- `LEARNING_OBJECTIVES`
- `LESSONS`
- `QUESTION_BANK`
- `findQuestion`, `findObjective`, `questionsForTopic`, `questionsForSubject`, `objectivesForTopic`
- `validateQuestion`, `validateQuestionBank`
- `exportCurriculumBundle()`

### 4.4 Verification is deliberately incomplete

Every current package has:

```text
schemaVersion: 1
version: "authored-v1"
syllabusYear: null
applicableExaminationPeriod: null
sourceReferences: []
contentReviewStatus: "unverified"
authoringDecision: original content; official syllabus alignment pending document-level review
```

Generated and reference questions are likewise `unverified` with empty source references. `validateQuestion` enforces structural integrity; it does **not** prove official syllabus alignment, pedagogical quality, or external factual correctness. A question marked `verified` must have at least one source reference, but no current question/package is promoted to verified.

Do not invent an exam year, paper specification, grade boundary, or official source to fill these fields. Add reviewed source metadata only after real document-level verification.

### 4.5 Hierarchy: implemented shape versus missing detail

The requested conceptual hierarchy is partially represented:

```text
qualification / board
  → subject
    → one generated “Core learning sequence” unit
      → topic
        → key-point-derived learning objectives
          → derived lesson stages
            → generated/reference questions
```

Important limitations:

- There is no separate syllabus-version entity beyond package metadata.
- There is one generated unit per subject; units are not independently authored.
- There is no prerequisite graph. Recommendations use topic order and the immediately previous topic within a subject as a heuristic.
- `LESSONS` describes eight stages, but `LearnPage` uses its own matching `LESSON_STAGES` constant rather than reading `LESSONS`.
- Lesson exercises are selected from a generated session by array position; stages do not have independently authored exercise IDs.
- `topic.quiz` remains for exports, tests, and resolving older saved questions. Live lessons, quizzes, revision, and examinations use the generator.

### 4.6 Question schema and validation

All seven types share `id`, qualification, subject/topic/objective IDs, difficulty 1–5, prompt, explanation, hints, estimated seconds, marks, source references, and verification status.

| Type | Type-specific answer data |
| --- | --- |
| `multiple-choice` | `options[]`, `correctIndex` |
| `multiple-select` | `options[]`, `correctIndices[]` |
| `true-false` | `correctAnswer: boolean` |
| `numeric` | `correctAnswer`, absolute `tolerance`, optional `unit` / `acceptedUnits` |
| `short-text` | `acceptedAnswers[]` |
| `matching` | `prompts[]`, `options[]`, `correctMatches[]` |
| `ordering` | `items[]`, `correctOrder[]` |

`validateQuestion` checks identifier/prompt/objective/topic/subject/board relationships, whole positive marks, difficulty range, explanation, hints, verification/source consistency, option bounds, numeric finiteness/tolerance, and matching/ordering shape. `validateQuestionBank` additionally rejects duplicate IDs.

Validation is a publication gate, not a proof of answer correctness. Semantic objective alignment still depends on generator discipline and tests.

---

## 5. Profile-driven generation

### 5.1 Main files

| Path | Responsibility |
| --- | --- |
| `lib/generation/question-generator.ts` | Session/exam orchestration, objective targeting, difficulty, requested type, validation gate |
| `lib/generation/question-utils.ts` | Seed hashing/RNG, IDs, question constructors, distractor utilities |
| `lib/generation/math-generator.ts` | Specialized number, algebra, geometry, trigonometry, statistics generation |
| `lib/generation/cs-generator.ts` | Data representation, algorithms, programming, Boolean logic |
| `lib/generation/science-generator.ts` | Physics, chemistry, scientific method, selected GED physical science |
| `lib/generation/concept-generator.ts` | Curriculum-grounded fallback questions from objectives/key points |
| `features/learning/profile.ts` | Learner-profile derivation from saved evidence/preferences |

### 5.2 Public generation API

```ts
createLearningSessionSeed(scope, nonce?)

generateLearningSession({
  topicId,
  profile,
  seed,
  count?,          // default profile.questionCount, clamped to 1–12
  mode?,           // "lesson" | "quiz" | "revision" | "exam"
})

generateExamSession({
  subjectId,
  profile,
  seed,
  count?,          // default 10; at least one per topic; maximum 20
})
```

`GeneratedLearningSession` includes `id`, `seed`, `generatedAt`, topic/subject/qualification, questions, target objective IDs, human-readable reasons, a profile summary, and the actual difficulty range. `GeneratedExamSession` embeds questions, reasons, and profile summary.

### 5.3 Learner-profile inputs

`buildLearnerProfile(snapshot, preferences, now)` derives:

- Qualification and daily XP goal from preferences.
- Accuracy over the last 30 attempts using partial marks.
- Independence: fraction of recent attempts with zero hints.
- Hint reliance and median answer time.
- Average recent difficulty and a challenge level from 1–5.
- Objective and topic mastery for the whole catalogue.
- Due, weak, unresolved-mistake, and recently practiced objective IDs.
- Recent question IDs and recent prompt text.
- Strength/focus topic IDs.
- Preferred question-type order based on challenge level.
- Session question count, derived from daily goal and clamped to 4–8.

The challenge level starts at 2 with fewer than three recent attempts, then adjusts for recent accuracy, independence, and average difficulty. It is evidence-derived rather than a manually selected level.

**Boundary:** `qualification` is profile metadata and influences UI defaults; generation itself is scoped by the caller’s `topicId` or `subjectId`. It is not an independent authorization/filter that prevents generating another subject.

### 5.4 Learning-session algorithm

1. Resolve the topic through `ALL_TOPICS`; reject unknown topics.
2. Derive `count` and create one seeded PRNG (`mulberry32`-style state update after FNV-1a seed hashing).
3. Rank all objectives for the topic with `objectiveScore`:
   - Base `100 - mastery`.
   - `+70` for an unresolved-mistake objective.
   - `+55` for a due objective.
   - `+40` for a weak objective.
   - `-18` for a recently practiced objective.
   - `+20` when objective mastery is zero.
   - A small deterministic seed/objective tie-breaker.
4. Repeat the ranked objective list to fill the requested count.
5. For each item:
   - Start from `profile.challengeLevel`.
   - Lower one level when existing mastery is 1–39; raise one at 85+.
   - Add seeded variation from `[-1, 0, 0, 0, 1]` and clamp to 1–5.
   - Choose a requested question type from the profile’s preferred order, rotating by index and normally avoiding the previous type.
   - Build a `GenerationContext` with subject, topic, objective, difficulty, type, seed, index, RNG, and profile.
6. Run specialized generators, accepting the first result with no `validateQuestion` errors. Exceptions/invalid outputs are skipped.
7. If no specialized result is valid, generate a concept question and require it to validate. If even that fails, throw; there is no unvalidated publication path.
8. Re-roll up to three times when a prompt duplicates another prompt in the session or appears in `profile.recentPrompts`. Finite conceptual banks may still repeat after retries.
9. Run `validateQuestionBank` on the full set, derive actual objective/difficulty metadata, and return the session.

`recentQuestionIds` and `recentPrompts` are profile fields, but only prompts are used for exclusion. Generated IDs are not a global uniqueness mechanism across separate sessions.

### 5.5 Specialized generators and fallback

| Dispatcher | Topics handled directly |
| --- | --- |
| `generateMathQuestion` | `m-numbers`, `g-fractions`, `m-algebra`, `g-algebra`, `m-geometry`, `g-geometry`, `m-trig`, `m-stats`, `g-data` |
| `generateComputerScienceQuestion` | `cs-data`, `cs-algorithms`, `cs-programming`, `cs-logic` |
| `generateScienceQuestion` | `p-motion`, `p-energy`, `p-electricity`, `p-waves`, `c-atoms`, `c-acids`, `c-organic`, `gs-method`, and selected `gs-physical` objectives |
| `generateConceptQuestion` | Fallback for all other topics and for specialized branches that choose conceptual content |

Concept generation can produce multiple-choice, multiple-select, true/false, or matching questions using real objective statements and key points from other topics as distractors. Topics without a specialized branch—for example RLA, `c-bonding`, `cs-systems`, `gs-life`, and `gs-earth`—therefore still receive generated, curriculum-grounded questions rather than fixed demo prompts.

**Type request is not a guarantee.** `questionTypeFor` requests a type, but each specialized function decides what it can construct:

- `numericByRequestedType` returns multiple-choice only when requested; otherwise it returns numeric.
- Boolean CS generation supports multiple-choice, short-text, and true/false.
- Concept generation handles multiple-select, true/false, matching, and otherwise multiple-choice.
- There is no live ordering-question constructor, even though the schema, renderer, evaluator, and reference bank support ordering.

Consequently a profile can request `ordering` or another unsupported format and receive a different valid format. Do not describe every requested format as honored.

### 5.6 Validation and fail-closed behavior

Every candidate is checked before use and the full session is checked again. This blocks malformed options, missing objectives, invalid marks/difficulty, missing hints/explanations, cross-subject IDs, and duplicate session IDs.

The generator does not independently prove that a generated prompt’s answer is pedagogically correct. The current broad test exercises the question’s own stored answer through the deterministic evaluator; structural checks and self-consistency are stronger than semantic review.

### 5.7 Determinism and reproducibility

- `hashSeed` + `seededRandom` make the same seed, profile, topic, count, and code path reproduce the same question IDs and prompts.
- Fresh UI seeds use `Date.now()` plus `Math.random()`, so normal retries produce fresh content.
- Question IDs include a sanitized/truncated seed suffix plus item index and template ID.
- Sessions remain stable while mounted even though answering updates the profile, because the lesson/quiz `useMemo` dependencies intentionally exclude the changing profile.
- A reload or newly mounted screen creates a new seed. The seed is **not** stored in the URL or a persistent session index, so the UI does not offer seed replay.
- `generatedAt` naturally differs between runs even when question content is reproduced.
- Re-rolls and provider code changes can alter what a seed produces; reproducibility is not a cross-version content compatibility guarantee.

### 5.8 Examination composition

`generateExamSession`:

1. Resolves the subject.
2. Ranks topics by low mastery plus due/mistake weighting based on objective-ID prefixes.
3. Allocates one question per topic, then distributes remaining slots round-robin through the ranked topic list.
4. Calls `generateLearningSession` per topic with a topic-specific seed.
5. Shuffles all questions with the exam RNG and slices to the requested count.

The UI requests ten questions. The actual count is clamped to at least the number of subject topics and at most 20. It is a generated original practice paper, not an official board paper.

### 5.9 Where generated content is used

| Surface | Generation behavior |
| --- | --- |
| Lesson | Five questions per topic/session. Demonstration uses index 4, guided 0, independent 1, application 3, assessment `min(2, last)` |
| Quiz | One profile-generated set, default count from profile; retry generates a new seed/set |
| Revision | Same `QuizRunner` with `mode=revision`; fresh retrieval values and `revision` attempt source |
| Examination | Ten requested questions across subject topics; stable only after `startExam` stores them in page state |
| Mistake notebook | Does not generate a new variation; retries the exact saved question snapshot/reference |
| Flashcards | Not generated by this engine; derived from topic key points/formulas |

Lesson, quiz, and exam views expose “Why these questions?”/profile explanations based on session reason strings. Reasons describe objective targeting, mistakes, due retrieval, weak areas, profile accuracy/independence, and fresh-value generation.

### 5.10 Persistence of generated content

There is no standalone generated-session database. Persistence happens through learning evidence:

- Every attempt stores question ID, type, correctness/marks, answer and correct-answer labels, hints, duration, difficulty, source, generated flag, and prompt snapshot.
- An incorrect question stores a full `question` snapshot on `MistakeRecord`.
- An `ExamResult` stores generated `questions`, responses, flags, marks, and timing.
- A quiz session’s seed, reasons, profile summary, and unanswered set are not persisted as a reusable session.
- Reloading the mistake notebook can retry a generated question even though it is no longer in the in-memory generated session.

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
- Ordering with accessible up/down buttons rather than drag-only interaction.
- Disabled/evaluated states and correct-answer indicators.

`EvaluationFeedback` adds the explanation, correct answer when needed, and optional companion reaction. Lesson/quiz/mistake flows call `evaluateResponse` directly and then pass the same result into the learning engine. Exam submission evaluates every response again to build marks and review.

### 6.5 Assessment boundaries

- No LLM is used for marking.
- No official grade boundaries, board-specific mark schemes, rubric-scored essays, handwritten math recognition, or human moderation are present.
- Short-text matching is intentionally narrow (case/whitespace normalization only).
- Numeric tolerance is absolute, not relative or significant-figure aware.
- The parser is an arithmetic/expression evaluator, not a computer-algebra system; symbolic equivalence and multi-step algebraic transformations are not supported.

---

## 7. Learner model, adaptation, revision, mistakes, and analytics

### 7.1 Learning snapshot

`features/learning/engine.ts` defines the versioned local learning record:

```text
LearningSnapshot
├─ schemaVersion: 1
├─ objectives: Record<objectiveId, ObjectiveMastery>
├─ attempts: LearningAttempt[]                 (latest 2,000)
├─ mistakes: Record<questionId, MistakeRecord>
├─ lessons: Record<topicId, LessonCompletion>
├─ lessonXpAwards: topicId[]
├─ xpByDate: Record<localDate, xp>
├─ totalXp
└─ examResults: ExamResult[]                   (latest 20)
```

`normalizeLearningSnapshot` validates/clamps persisted data and supplies defaults. It is a defensive normalizer, not a general multi-version migration framework.

`ObjectiveMastery` stores attempts, correct/incorrect counts, earned/possible marks, independent attempts, recent boolean results, hints, time, unique question IDs, delayed-recall counters, review stage/interval/due date, successful/failed recalls, and last difficulty.

### 7.2 Attempt transaction

`applyAttempt(snapshot, input)` is the central pure update:

1. Calls `evaluateResponse` again; callers cannot supply arbitrary marks.
2. Treats `revision` and `mistake-notebook` sources as delayed-recall evidence.
3. Updates objective counters and recent results.
4. Schedules the next review.
5. Builds the durable attempt, answer labels, question type, generated flag, and prompt snapshot.
6. Creates/updates a mistake on incorrect answers; resolves an existing mistake on a later correct answer.
7. Awards XP by difficulty/source/partial credit and updates daily and total XP.
8. Returns a new snapshot without mutating the input.

`LearningDataContext.recordAttempt` sends this update through the hydration-safe snapshot queue.

### 7.3 Mastery calculation

`calculateMastery` is an explainable heuristic, not raw percent correct and not IRT/BKT. Its components are:

| Component | Weight / behavior |
| --- | --- |
| Recency-weighted recent correctness | 0.30 |
| Historical earned/possible marks | 0.18 |
| Historical accuracy × difficulty factor | 0.18 |
| Independent correctness | 0.14 |
| Delayed-recall correctness | 0.12 |
| Unique-question diversity (capped at five) | 0.08 |
| Hint penalty | Up to 0.16 subtracted |

Additional behavior:

- Evidence multiplier grows from 0.5 toward 1 over six attempts.
- Difficulty factor ranges from 0.72 at difficulty 1 to 1.00 at difficulty 5.
- A ceiling depends on last difficulty and attempt count.
- The result is clamped to 0–100 and rounded.
- Neutral defaults are used when independent/delayed evidence does not yet exist.
- `recentResults` stores full-correct booleans; partial marks remain represented in historical earned/possible marks.

**Precision caveat:** delayed recall is source-classified. An immediate retry from the mistake notebook counts as delayed recall just as a scheduled revision does; elapsed time since the previous attempt is not checked. `lastDifficulty` is the latest question’s difficulty, not a long-run average despite local variable names such as `averageDifficulty`.

### 7.4 Spaced repetition

Review stages use:

```text
0, 1, 3, 7, 14, 30, 60 days
```

- Correct: advance a stage; hinted correct answers use half the base interval, minimum one day.
- Incorrect: move back one stage, interval zero, due in ten minutes.
- Completing a lesson schedules objectives without an existing next review for one day.
- `retentionEstimate` is an exponential estimate based on interval and elapsed time.
- `dueObjectives` / `upcomingObjectives` drive the revision queue.

This is an interpretable interval scheduler, not FSRS/SM-2 and not a fitted forgetting model.

### 7.5 Recommendations

`buildRecommendations` produces at most eight topic-deduplicated recommendations:

- Due revision has highest priority, increasing with overdue days.
- Attempted topics below 50 mastery recommend relearning; if the immediately previous topic is weak, it can recommend that prerequisite instead.
- 50–69 recommends guided practice.
- 70–84 recommends independent practice.
- 85+ recommends mixed examination.
- Untouched topics receive lower-priority start-lesson recommendations.

Each recommendation includes a reason and route. Home shows the primary recommendation plus additional options. Recommendations are global; the home board switch does not filter the recommendation list by qualification.

### 7.6 Mistake notebook

- Keyed by question ID, so repeated errors update one record.
- Stores first/last wrong timestamps, wrong count, last answer, resolution state, resolution attempts, and a full question snapshot when available.
- A correct retry resolves it; another later error reopens it.
- `questionFor(mistake)` uses the embedded snapshot first, then `findQuestion` for older/static questions.
- Retry uses the same deterministic evaluator and records a `mistake-notebook` attempt.
- “Ask tutor” passes a help-without-giving-the-answer prompt to `/tutor`.

### 7.7 Lessons, XP, streaks, achievements

- Lesson completion is also mirrored in legacy `tt_completed_v1` for catalogue progress.
- First completion awards 20 XP; `lessonXpAwards` prevents farming the same topic after uncomplete/recomplete.
- Removing completion removes the lesson record but does not revoke XP.
- Attempt XP is 2 for an incorrect answer, partial XP for partial credit, or `8 + 2×difficulty` plus source bonuses for correct answers.
- Streaks are based on local calendar days with positive XP; today may be absent while a streak from yesterday remains active.
- Six achievements are computed from actual lesson count, correct attempts, XP, streak, strong objectives, and exam count.
- Analytics displays these saved values, not simulated dashboard data.

### 7.8 Examination subsystem

`features/exam/ExamPage.tsx` plus `engine.ExamResult` provide:

- Subject selection across all seven subjects.
- Ten requested generated questions.
- Fixed 15-minute countdown based on a deadline timestamp.
- Previous/next navigation, question grid, jump to unanswered, flags, answered counts.
- `beforeunload` warning while active.
- Automatic submission at zero and explicit finish.
- One final batch of attempts; duration is distributed evenly across questions.
- Full question/response snapshots, score, percentage, topic breakdown, answer review, and companion reaction.
- Exam results persist in the learning snapshot (latest 20).

Missing official-exam features include board-specific duration/sections/navigation rules, grade thresholds, calculator/formula-booklet rules, accommodations, paper versioning, resumable in-progress exams, and seed/session metadata in `ExamResult`. Reloading during an active exam loses the in-progress paper and answers.

---

## 8. Persistence and data lifecycle

### 8.1 Storage map

| Data | Mechanism / key | Notes |
| --- | --- | --- |
| Learning snapshot | IndexedDB `tutortwin-learning` v1, store `records`, key `learning-snapshot-v1` | Authoritative objectives, attempts, mistakes, lessons, XP, exams |
| IndexedDB fallback | LocalStorage `tt_idb_fallback_v1:<key>` plus in-memory map | Used when IndexedDB open/read/write/delete fails |
| Completed topics | LocalStorage `tt_completed_v1` | Legacy/catalogue completion mirror |
| Best quiz percentages | `tt_quizbest_v1` | Topic best score |
| Known flashcards | `tt_cards_v1` | Known card IDs |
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

After hydration, each snapshot change writes the entire snapshot record. This is simple and consistent for a local single-user app, but it is not an append-only event log and does not provide multi-tab conflict resolution.

### 8.4 Limits and cleanup

- Attempts are truncated to 2,000; exams to 20.
- Objective aggregates and mistakes retain longer-lived information even after raw attempts fall away.
- Chat normalization retains at most 60 sessions, sorted by update time. Individual conversation length and imported-document size have no explicit application quota.
- LocalStorage writes fail quietly; imported large libraries can therefore be session-usable but not durable.
- `clearStudyData` clears learning IndexedDB and known LocalStorage keys, then reloads.
- There is no cross-tab storage event synchronization.

### 8.5 Export and import reality

Settings can download:

- `tutortwin-learning-record.json`: the current snapshot.
- `tutortwin-curriculum-v1.json`: packages, objectives, lessons, and reference questions.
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
SHELL_CACHE   = tutortwin-shell-v4
RUNTIME_CACHE = tutortwin-runtime-v4
```

- Precaches root/index, manifest, icons, and the four character assets. Individual cache-add failures are tolerated.
- Install calls `skipWaiting`; activate removes old cache names and claims clients.
- Same-origin GET navigations try network first and cache the latest `/index.html`, falling back to cached index/root offline.
- Other same-origin GETs use cache-first with a network fill into the runtime cache.
- Cross-origin requests, including Google Fonts and AI endpoints, bypass the service worker.

Hashed JavaScript/CSS are runtime-cached as requested rather than all listed at install. A first successful online visit is needed before a fully offline reload can be relied upon. Not every lazily loaded route/asset is guaranteed precached before it has been visited.

### 10.3 Offline capabilities and limits

Available after assets/data are present locally:

- Curriculum browsing, lesson stages, generated practice, deterministic marking, mastery updates, revision, mistakes, examinations, analytics, characters, and curriculum RAG.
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
| `src/app/smoke.test.tsx` | 3 | SSR rendering of home, lesson/quiz, revision, mistakes, exam, analytics, settings, characters |
| `src/lib/generation/question-generator.test.ts` | 5 | Seed repeatability/freshness, difficulty adaptation, mistake targeting, exam composition, all-topic generated validation/marking |
| `src/features/learning/engine.test.ts` | 8 | Snapshot normalization, mastery evidence/hints, mistakes, scheduling/recommendations, lessons/XP/streak, achievements/exams, mastery ceiling |
| `src/lib/assessment/evaluator.test.ts` | 5 | Safe math, injection rejection, numeric units/tolerance, multi-select and matching/ordering partial credit |
| `src/lib/rag.test.ts` | 5 | Tokenization, chunking, curriculum retrieval, reasoning heuristic, cached retrieval over 1,500 paper chunks |
| `src/data/curriculum-registry.test.ts` | 3 | Stable IDs, all seven types, package verification honesty |
| `src/data/curriculum.test.ts` | 2 | Unique subject/topic IDs and legacy quiz integrity |
| `src/features/tutor/chat-history.test.ts` | 5 | History normalization/limits, titles/previews, token reveal behavior |
| `src/features/tutor/providers.test.ts` | 2 | Provider request construction/error behavior |
| `src/features/tutor/tutor.service.test.ts` | 2 | Private two-layer routing and public-free one-pass default |
| `src/features/settings/ai-settings.test.ts` | 3 | Settings normalization/mode behavior |
| `src/features/characters/characters.test.tsx` | 4 | Character definitions, all 18 SVG states, preference validation, static assets |
| `src/components/layout/navigation.test.ts` | 1 | Active navigation on nested routes |
| **Total** | **48** | **13 files** |

The all-topic generation test creates eight questions for each of 30 topics (240 generated instances), validates each against the registry, and marks its stored correct response through the real evaluator. This is self-consistency coverage, not independent mathematical review.

### 12.2 Commands run during this review

`npm test`:

```text
Test Files  13 passed (13)
Tests       48 passed (48)
```

`npm run build`:

```text
tsc --noEmit  → passed
vite build    → passed, 94 modules transformed
```

A production Vite preview was started on port 5174 because port 5173 was already occupied. HTTP checks returned 200 for all primary routes, nested lesson/quiz examples, manifest, service worker, all character SVGs/sheet, and icons. The temporary preview process was then stopped.

### 12.3 Not verified by this review

- Interactive browser behavior, visual layout, touch hold-and-sweep, keyboard flows, animations, or mobile WebView behavior.
- Actual offline installation/reload in a browser, service-worker upgrade behavior, or an APK build.
- Live calls to Pollinations or any private provider. Provider tests use mocks/local expectations.
- Official syllabus accuracy, generated-question semantic correctness across every random seed, or real examination equivalence.
- Cross-browser IndexedDB/LocalStorage quota behavior and multi-tab consistency.
- Performance with thousands of full papers in real browser storage; the RAG test uses 1,500 small synthetic chunks.
- Accessibility audit beyond source inspection and SSR/unit checks.

Do not convert these into claims without adding and running the relevant test.

---

## 13. Capability status matrix

| Capability | Status | Current reality |
| --- | --- | --- |
| Static student web app | **Implemented** | React SPA with lazy routes and static hosting config |
| GED + IGCSE original curriculum | **Implemented, content unverified** | Seven subjects, 30 topics, 150 objectives; no official source-year verification |
| Versioned curriculum packages | **Partial** | Schema/version/export exist; no package importer or multi-version loader |
| Structured lesson stages | **Implemented** | Eight UI stages; lesson metadata and UI stage constants are duplicated |
| Profile-driven generated practice | **Implemented** | Seeded specialized/concept generation across lessons, quizzes, revision, exams |
| All requested question formats honored | **Partial** | Schema supports seven; live generation does not guarantee requested type and has no ordering constructor |
| Deterministic assessment | **Implemented** | Seven types, safe math parser, partial credit, tolerance, no LLM/eval |
| Rubric/essay/official mark schemes | **Absent** | Short text is exact-match; no human/rubric grading system |
| Evidence-based learner model | **Implemented heuristic** | Recency, marks, difficulty, independence, hints, diversity, source-based delayed recall |
| Adaptive recommendations | **Implemented heuristic** | Explainable mastery/due/prerequisite/exam routes |
| Spaced repetition | **Implemented heuristic** | Fixed expanding intervals and retention estimate; not FSRS/SM-2 |
| Mistake notebook | **Implemented** | Exact saved question retry and resolution |
| Examination simulator | **Partial** | Timed original generated practice; fixed generic rules, no official paper specification |
| Analytics and gamification | **Implemented local** | Derived from real saved activity; no remote cohort analytics |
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

1. **Official verification is outstanding.** Packages and questions intentionally say `unverified`; no official source references, syllabus years, or examination periods are populated.
2. **Generation type requests are not guaranteed.** Add explicit type-aware dispatch or narrow the profile’s preferred types to what each generator actually supports.
3. **No live ordering generator exists.** Either add one or stop advertising ordering as a generated format.
4. **Some synthetic objective remapping is semantically risky.** `gs-physical` changes objective order for specialized science generation while retaining the original objective ID. Review generated prompt/objective alignment and add independent expected-answer fixtures.
5. **Self-marking tests are not independent truth checks.** Add golden tests that assert known prompt values/answers rather than only feeding the question’s own answer back into the evaluator.
6. **Delayed recall is source-based, not elapsed-time-based.** Consider recording last-attempt time/interval and only counting genuinely delayed evidence.
7. **Static lesson completion and evidence mastery are separate signals.** A learner can mark a lesson complete without proving mastery; UI mostly communicates this, but future flows should make the distinction explicit.
8. **Exam constraints are generic.** Do not imply official GED/IGCSE timing, navigation, or grading until a verified specification is encoded per paper.

### 14.2 Persistence and production readiness

1. **No restore path.** Add validated learning/curriculum import with versioning before presenting exports as backups.
2. **No formal migrations.** `schemaVersion` exists, but normalization defaults missing/old data rather than executing versioned migrations.
3. **Whole-snapshot writes and no multi-tab coordination.** Consider an operation log, BroadcastChannel, or server sync only when the product needs them.
4. **Storage quotas are not surfaced.** Large libraries/chats can exceed LocalStorage silently. Move bulky documents/chat out of LocalStorage or report quota failures.
5. **Browser-held provider keys are not production secret management.** Introduce a backend proxy only if private provider support must be exposed publicly.
6. **No accounts, authorization, cloud backup, audit trail, or per-user server isolation.**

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
4. Add generation fuzz tests across many seeds/types with independently calculated answers and objective-alignment assertions.
5. Add bundle/performance budgets and measure low-end mobile devices.

---

## 15. How to extend the system safely

### 15.1 Add a subject or topic

1. Edit `src/data/curriculum.ts` with stable unique IDs, original content, key points, formulas, example, and at least one legacy quiz item.
2. Decide whether generated questions should use a specialized generator or concept fallback.
3. Add objective-level generation rules where needed; do not hardcode questions inside a lesson component.
4. Add/adjust `QUESTION_BANK` supplemental fixtures if a new question format needs coverage.
5. Run curriculum, registry, generation, and rendering tests.
6. Update this document’s inventory, generator matrix, and verification claims.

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

1. Add a pure function/test in `features/learning/engine.ts` before changing UI.
2. Preserve normalization/clamping and deterministic behavior.
3. Explain which evidence changes and why; update mastery/recommendation descriptions.
4. Consider existing snapshot compatibility and add a real migration if semantics or shape change.
5. Avoid silently treating a manual setting as demonstrated mastery.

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
| Curriculum content | `src/data/curriculum.ts` | `curriculum-registry.ts`, `features/learn/LearnPage.tsx` |
| Generated practice | `lib/generation/question-generator.ts` | `question-utils.ts`, specialized generators, `features/learning/profile.ts` |
| Deterministic marking | `lib/assessment/evaluator.ts` | `components/assessment/QuestionRenderer.tsx` |
| Student model | `features/learning/engine.ts` | `LearningDataContext.tsx`, `profile.ts` |
| Recommendations/revision | `engine.ts` (`buildRecommendations`, `dueObjectives`) | `features/revision/RevisionPage.tsx`, `features/home/HomePage.tsx` |
| Mistakes | `engine.ts` (`applyAttempt`) | `features/mistakes/MistakesPage.tsx` |
| Examinations | `features/exam/ExamPage.tsx` | `generateExamSession`, `addExamResult`, `evaluateResponse` |
| Tutor | `features/tutor/tutor.service.ts` | `providers.ts`, `TutorSessionContext.tsx`, `TutorPage.tsx` |
| Retrieval | `lib/rag.ts` | `state/StudyDataContext.tsx`, `features/library/LibraryPage.tsx` |
| Persistence | `lib/storage/indexed-db.ts` | `LearningDataContext.tsx`, `hooks/useLocalStorage.ts` |
| PWA/mobile | `public/sw.js`, `public/manifest.webmanifest` | `lib/pwa.ts`, `capacitor.config.ts` |
| Characters | `features/characters/character-data.ts` | `StudyCharacters.tsx`, `CharactersPage.tsx`, `public/characters/` |
| Styling | `src/styles.css` | `src/learning.css`, `state/ThemeContext.tsx` |
| Tests/CI | `src/**/*.test.ts(x)` | `.github/workflows/ci.yml`, `package.json` |

---

## 17. Documentation maintenance protocol

Treat this file as part of the implementation, not as a release-note snapshot.

### Update it in the same change when you:

- Add/remove/rename a route, feature module, provider, storage key, question type, or public domain function.
- Change generation inputs, target scoring, type selection, validation, exam composition, or seed behavior.
- Change mastery weights, delayed-recall semantics, review intervals, recommendations, XP, or mistake resolution.
- Change persistence shape, retention limits, export/import behavior, service-worker caches, or native packaging.
- Add official curriculum sources or change verification status.
- Add browser/E2E/offline/native/provider tests or materially change the test count.

### Keep these sections honest

1. **Review baseline:** record the new commit and date after verifying it.
2. **Inventory:** update subject/topic/objective/question counts from source, not estimates.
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
2. Generated questions must pass `validateQuestion`/`validateQuestionBank` before reaching a renderer.
3. Learning marks must come from `evaluateResponse`, never a component-provided score.
4. Persistent generated questions must remain reviewable through attempt/mistake/exam snapshots.
5. A provider failure must return a visible error or offline fallback, never fabricated success.
6. Curriculum verification status must survive generation and export.
7. New qualification/board/subject support must not require changing evaluator or renderer contracts.
8. Offline learning must continue without provider keys or network access once assets are available.
9. No Rust gateway, public credential store, or unsafe dynamic-code evaluation belongs in the current architecture.

## Appendix B — Glossary

| Term | Meaning here |
| --- | --- |
| Objective | A stable, key-point-derived learning outcome used by generation and mastery |
| Evidence | A saved evaluated attempt and its marks, hints, difficulty, timing, source, and question identity |
| Mastery | The engine’s 0–100 heuristic estimate, not an official grade |
| Challenge level | Profile-derived 1–5 difficulty driver |
| Delayed recall | Attempts from revision/mistake sources in the current implementation |
| Seed | Input to deterministic on-device question generation |
| Reference question | A fixed `QUESTION_BANK` item used for exports/tests/legacy resolution, not live generated practice |
| Layer 1 / Layer 2 | Fast draft / optional reasoning-refinement provider calls |
| RAG | Retrieval of local curriculum/document chunks for tutor context; not model training |
| Offline tutor | Deterministic curriculum/retrieval-based answer generator, not a local LLM |
| Shell cache | Install-time PWA assets; runtime cache holds subsequently requested same-origin assets |
| Unverified content | Original authored material without completed document-level official-source review |