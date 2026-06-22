# Simple Sentence v2

Frictionless Japanese vocabulary mining webapp — built for one person (me) to learn Japanese without friction.

Replaces the Flutter/Android app with a browser-based tool. Everything lives in your browser's IndexedDB. No server needed beyond the LLM proxy.

## Features

- **Word Lookup** — search 17,501 common Japanese words from JMdict. Instant, no API call needed.
- **LLM Enrichment** — optional: send a word to your LLM for richer definitions, example sentences, pitch accent, nuance notes.
- **Multiple Card Variations** — LLM generates 3 flashcard variations (simple / natural / authentic) per word. Pick the best one.
- **Built-in SRS** — SM-2 spaced repetition algorithm. Review cards daily with 6-grade ratings. No AnkiDroid dependency.
- **Paste-to-Mine** — drop a paragraph of Japanese text, LLM extracts all words, bulk-add them to your review queue.
- **TTS** — one-click audio playback for any sentence using browser SpeechSynthesis.
- **Dashboard** — streak counter, weekly review chart, JLPT distribution, daily stats.
- **Bunny theme** — chaotic bunny mascot with states, carrot counter, emoji celebrations.

## Tech Stack

- **Next.js 16** (App Router, Turbopack)
- **Tailwind CSS** — all styling
- **Dexie.js** — IndexedDB wrapper (all data client-side)
- **JMdict** — 17,501 common words bundled as static JSON (1.8 MB)
- **SM-2** — spaced repetition algorithm

## Getting Started

```bash
npm install
npm run dev
```

Open http://localhost:3456.

### Configure LLM

Click the gear icon (⚙️) → set your OpenAI-compatible API URL, key, and model. The app works without it (dictionary lookup + Quick Add), but LLM enrichment, card variations, and paste-to-mine need it.

### Rebuild the Dictionary

The dictionary is pre-built and checked in. To rebuild from source:

```bash
npx tsx scripts/build-dict.ts
```

This downloads JMdict, parses it, and writes `public/dict.json`.

## Project Structure

```
src/
  lib/
    types.ts       — TypeScript interfaces
    db.ts          — Dexie.js IndexedDB schema
    srs.ts         — SM-2 algorithm
    dict.ts        — dictionary search
    tts.ts         — browser SpeechSynthesis
  app/
    page.tsx       — main app shell (tab navigation)
    layout.tsx     — root layout
    globals.css    — bunny theme
    api/llm/
      route.ts     — LLM proxy (POST /api/llm)
  components/
    BunnyMascot.tsx
    LookupTab.tsx
    ReviewTab.tsx
    MineTab.tsx
    DashboardTab.tsx
    SettingsModal.tsx
public/
  dict.json        — 17,501 JMdict entries
scripts/
  build-dict.ts    — dictionary builder
```

## Deploy

```bash
npm run build
```

Deploy to Vercel with one click. The only server-side route is `/api/llm` (a serverless function). Everything else is static.

## Data

All your cards, SRS states, settings, and stats live in your browser's IndexedDB under the database name `simple-sentence-v2`. No data leaves your browser except LLM API calls (which go through the server-side proxy, keeping your API key safe).
