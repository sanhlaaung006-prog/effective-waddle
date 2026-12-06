# TutorTwin

An online-first study platform for GED and IGCSE students: focused lessons, topic quizzes,
flashcards, a searchable paper library, and a two-layer AI tutor. Built with React, TypeScript
and Vite. The browser app runs without a backend; production accounts, cloud sync and secure AI
proxying are the next phase.

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build -> dist/
npm run preview    # preview the production build
```

`dist/` is a static site and can be deployed to Vercel, Netlify, Cloudflare Pages or any static
host. A custom domain and HTTPS come from the host.

## Product areas

| Screen | Purpose |
| --- | --- |
| Home | Progress overview, subject selection and continue-learning |
| Learn | 6 subjects and 25 topics with key points, formulas and worked examples |
| Quiz | 75 topic questions with instant feedback, explanations and best scores |
| Cards | Revision cards generated from key points and formulas |
| AI Tutor | Fast-layer answers with automatic escalation to a reasoning layer |
| Library | Import `.txt`, `.md` or pasted notes, chunk them and test retrieval |
| Settings | Provider selection, API keys, models, Deep Mode and connection testing |

Progress, documents and settings persist in `localStorage` on the current device.

## Two-layer tutor

1. The student asks a question.
2. On-device retrieval selects relevant curriculum and imported-library chunks.
3. Layer 1, a fast model, answers routine questions.
4. If the question is flagged as difficult, looks multi-step, or Deep Mode is enabled,
   Layer 2, a reasoning model, verifies the draft and produces a clearer step-by-step answer.

Any provider with an OpenAI-compatible `/chat/completions` API can be configured: OpenAI,
DeepSeek, OpenRouter, Gemini's compatible endpoint, or a local Ollama instance. With no provider
configured, a built-in offline tutor answers from the curriculum.

**Security note:** browser-direct provider calls are suitable for a personal prototype. Before a
public launch, move provider calls behind a server-side proxy. Never ship a shared or personal
API key in public client code.

## Papers: retrieval first, training later

TutorTwin uses retrieval-augmented generation (RAG) rather than fine-tuning on past papers:

1. Imported text is split into overlapping chunks and indexed immediately.
2. A question retrieves the most relevant chunks.
3. Those chunks become context for the tutor, which can show its sources.

This is fast, updatable and avoids treating copyrighted exam papers as training data. A later
phase can fine-tune a small model on original question-answer pairs distilled from the reasoning
layer if real usage justifies the cost.

## Design

- Neutral surfaces, one functional blue accent, no gradients and no emoji-based icons.
- Inline SVG iconography and Inter typography.
- Restrained page, message, hover and progress transitions.
- Responsive desktop sidebar and mobile bottom navigation.
- Reduced-motion support via `prefers-reduced-motion`.

## Roadmap

1. **Web MVP (current):** static online study app, local progress, RAG library and two-layer tutor.
2. **Online platform:** deploy publicly; add authentication, a database, cloud sync, embeddings,
   semantic search, a secure AI proxy, rate limits and analytics.
3. **Mobile packaging (later):** wrap the validated web product with Capacitor for Android.
   Configuration is already present in `capacitor.config.ts`.
4. **Optional model work:** expand original content and evaluate a distilled offline model.

## Mobile packaging, when needed

The Android wrapper is intentionally secondary to the online product. On a machine with Android
Studio, run:

```bash
npm run cap:add-android   # once
npm run cap:sync          # build web app and sync into Android
npm run cap:open          # Android Studio -> Build APK
```

## Project structure

```text
index.html                  Vite entry
capacitor.config.ts         Optional Android packaging config
src/
  main.tsx                  React root
  App.tsx                   Application screens and state
  styles.css                Design tokens, responsive layout and motion
  components/Icon.tsx       Inline SVG icon set
  data/curriculum.ts        Original GED and IGCSE-aligned curriculum
  lib/rag.ts                Chunking, retrieval and offline tutor
  lib/ai.ts                 Provider presets and two-layer tutor routing
  lib/store.ts              localStorage-backed state hook
```

Curriculum content is original study material aligned to Cambridge IGCSE (0580/0625/0620) and
GED syllabi. It is not copied exam content.
