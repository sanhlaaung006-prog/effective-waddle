# 🎓 TutorTwin — GED & IGCSE Study Agent

A studying web app with a **two-layer AI tutor**, curriculum lessons, quizzes and flashcards —
built mobile-first so it wraps into an **Android APK** with Capacitor. Stack: React + TypeScript
+ Vite, no backend required for the MVP (everything runs on-device).

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build -> dist/
```

## What's inside

| Screen | What it does |
| --- | --- |
| **Home** | Progress stats, subject cards (IGCSE / GED toggle), continue-learning |
| **Learn** | 6 subjects · 25 topics with key points, must-know formulas, worked examples |
| **Quiz** | Topic quizzes (75 questions) with instant feedback + explanations, best-score tracking |
| **Cards** | Flashcards auto-generated from key points & formulas, shuffle, mark-known |
| **AI Tutor** | Two-layer agent chat (see below) with visible routing steps & sources |
| **Library** | Import past papers/notes (.txt/.md or paste) → chunked, indexed, retrievable (RAG) |
| **Settings** | AI provider setup, API key, model names, Deep Mode, connection test |

Progress, imported papers and settings persist on-device via `localStorage`.

## The two-layer AI tutor

```
Student asks a question
        │
        ▼
┌─────────────────────────────────────────────┐
│  Retrieval (on-device RAG)                  │
│  curriculum + imported papers → top chunks  │
└─────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────┐
│  LAYER 1 · Fast model (cheap/small)         │
│  • answers everyday recall/homework checks  │
│  • flags hard problems with ROUTE:REASONING │
└─────────────────────────────────────────────┘
        │  only if flagged / looks multi-step / Deep Mode on
        ▼
┌─────────────────────────────────────────────┐
│  LAYER 2 · Reasoning model                  │
│  • verifies the draft, teaches step-by-step │
│  • explains WHY each step works             │
└─────────────────────────────────────────────┘
```

Provider-agnostic: anything speaking the OpenAI `/chat/completions` API works —
OpenAI, DeepSeek, OpenRouter, Gemini (OpenAI-compatible endpoint), or a local Ollama.
Configure in **Settings** (base URL, key, both model names). With no key, the tutor falls
back to a built-in offline knowledge base over the curriculum — fully functional with zero setup.

> ⚠️ **Prototype security note:** browser-direct calls are fine for personal use. A shipped
> APK must never embed a personal API key — Phase 2 adds a small backend proxy that holds
> keys server-side, enforces per-user limits, and avoids browser CORS problems.

## "Train a model on thousands of papers" — the honest version

Fine-tuning a language model on past papers is slow, expensive, quickly outdated, and past
papers are copyrighted exam material. The industry-standard approach (used by real AI tutors)
is **RAG — Retrieval-Augmented Generation**:

1. Papers are **chunked** (~800 chars with overlap) and indexed — done instantly on-device here.
2. At question time, the most relevant chunks are retrieved and handed to the AI as context.
3. The tutor answers *from your papers* and can show its sources.

Same teaching effect, updates in seconds, works offline. If usage later justifies it,
**Phase 4** fine-tunes a small model on Q&A *distilled* from the reasoning model over your
own materials (your generated content, not copied papers) for cheap offline answers.

## Android APK (Capacitor)

Already configured (`capacitor.config.ts`, app id `com.tutortwin.study`). The sandbox has no
Android SDK, so generate the native project on your machine:

```bash
npm install
npm run cap:add-android   # once — creates android/
npm run cap:sync          # build web app + sync into Android project
npm run cap:open          # Android Studio → Build → Build APK(s)
```

## Roadmap

- **Phase 1 (this):** Web MVP — curriculum, quizzes, flashcards, RAG library, two-layer tutor, Capacitor-ready.
- **Phase 2:** Backend — accounts, embeddings + vector search (real semantic retrieval),
  key-safe provider proxy, usage limits, sync across devices.
- **Phase 3:** Ship the APK (internal testing → Play Store), push notifications for study reminders.
- **Phase 4 (optional):** Fine-tune a small offline model distilled from the reasoning layer;
  expand subject coverage (IGCSE English, Biology, Computer Science; more GED practice sets).

## Project structure

```
index.html                  Vite entry
capacitor.config.ts         APK wrapping config
src/
  main.tsx                  React root
  App.tsx                   All screens (home/learn/quiz/cards/tutor/library/settings)
  styles.css                Mobile-first design system (sidebar desktop, tab bar mobile)
  data/curriculum.ts        Original GED & IGCSE-aligned content: 6 subjects, 25 topics, 75 quiz questions
  lib/rag.ts                Chunking, keyword retrieval, offline tutor
  lib/ai.ts                 Two-layer agent (fast → reasoning routing), provider presets
  lib/store.ts              localStorage-backed state hook
```

Curriculum content in `data/curriculum.ts` is original study material written for TutorTwin
and aligned to Cambridge IGCSE (0580/0625/0620) and GED syllabi — it is not copied exam content.
