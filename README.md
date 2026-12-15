# SpeakFlow — Real-World Spoken English Studio

Personal web app for building **natural English conversation fluency**, **speaking reflexes**, and **everyday vocabulary** — focused on how people actually talk in real life (zero stiff TOEFL textbook English).

Inspired by the strongest speaking mechanics of **Speak**, **ELSA Speak**, **Pimsleur**, **LingQ**, **Duolingo**, and **Babbel** — combined into one 100% local, zero-backend studio.

## Content Scale (Ready Offline Out-of-the-Box)

- **150 Full Natural Conversations** across 25 everyday themes (~2,200+ bilingual dialogue lines, ~32,000+ words) with natural casual Bahasa Indonesia translations, highlighted spoken chunks, cultural notes, and key-chunk breakdowns.
- **1,000 Quick Real-Life Conversations** across 20 everyday situations (~3,200+ bite-sized 3–4 turn casual exchanges) with hands-free page cruising and shadowing pauses.
- **24 Modern Bilingual Short Stories** (~10,000+ words) across Slice of Life, Funny Mishaps, Travel & Places, and Work & Modern Life — magazine-grade serif reading (`Newsreader`), audio read-aloud, interactive glossaries, and **Retell Aloud** recording prompts.
- **1,200+ Natural Phrase, Chunk & Vocab Bank** across 12 practical categories (Small Talk, Fillers & Reactions, Phrasal Verbs, Casual Slang, Work & Tech, Opinions, Emotions, Storytelling, Food & Social, Travel & Adulting, Expressive Idioms) — plus **"+ Add My Phrase"** so you can keep growing it forever without editing code.
- **30 Spoken Grammar & Indoglish-to-Native Guides** covering reductions (`gonna`, `wanna`, `kinda`), softeners, fillers, casual ellipsis, and common Indonesian-to-English traps (*"Thanks before"*, *"I'm still OTW"*, *"Can I ask something?"*, etc.).
- **60 Solo Speaking / Monologue Prompts** with target natural chunks, follow-up questions, sample casual openers, and local voice recording.

## Key Learning Features

1. **Interactive Dialogue Studio (Speak & Babbel inspired)**
   - **Listen All**: Plays full conversations with distinct natural voices for Speaker A and Speaker B.
   - **Shadowing Mode**: Plays each line and automatically pauses with a live countdown bar so you repeat aloud immediately.
   - **Roleplay Mode**: Play as Speaker A or Speaker B while the app speaks the other role.
   - **3 Bilingual Modes**: `EN + ID`, `Blur ID` (tap to check meaning), and `Speak from ID` (hide English and actively speak from Indonesian!).
2. **Word-by-Word Speech Clarity Check (ELSA inspired)**
   - Optional browser mic check highlights every recognized word in green vs missed words in rose so you spot pronunciation bottlenecks instantly.
3. **Hands-Free Reflex Mode (Pimsleur inspired)**
   - Rapid-fire timed recall: shows an Indonesian cue → 4-second countdown ("Say it aloud!") → auto-plays native English twice → advances hands-free across 2,200+ phrases & quick exchanges.
4. **Chunk Sentence Builder & Daily XP Goal (Duolingo inspired)**
   - Build real casual sentences from shuffled tiles, track Daily XP goals, speaker ranks, and streaks.
5. **SM-2 Spaced Repetition Flashcards + Local Voice Recorder**
   - Save any conversation line, quick exchange, story vocab, or phrase to your SRS deck, record your own voice locally (`MediaRecorder`), and export/import full progress backups as JSON.

## Quick Start

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Deploy to Vercel

This repo is pre-configured for **Vercel** via `vercel.json` (Vite framework preset, Edge CDN caching for `/data/*.json`, and SPA rewrites).

1. Open [vercel.com/new](https://vercel.com/new) and import `snz4869/english`.
2. Keep the auto-detected **Vite** settings (`npm run build` → `dist`) and click **Deploy**.
3. Every `git push` to `main` automatically updates your live app over HTTPS (which also enables browser microphone features on mobile & desktop).
