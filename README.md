# NVIDIA Ecosystem Ramp-Up

A source-backed, start-to-finish curriculum for understanding NVIDIA as a business, platform, ecosystem, and AI-infrastructure company, with an optional networking-diagnostics engineering track.

## Learning path

1. Start with `content/B0 - NVIDIA Business in One Page.md`.
2. Follow the numbered business path on `content/index.md`.
3. Add C1–C7 when technical networking depth is useful.
4. Finish with `content/E1 - Business Familiarity Capstone.md`.

The content was last fact-checked on **2026-08-20**. `content/Sources & Freshness.md` explains the source hierarchy, current baseline, known limits, and refresh triggers.

## Local development

Requirements: Node.js 22+ and npm 10.9+.

```bash
npm ci
npm run validate
npx quartz build --serve
```

`npm run validate` runs TypeScript and formatting checks, verifies internal wikilinks and dashboard chapter slugs, and performs a production build.

The generated site is written to `public/`. Study progress is stored only in the browser's local storage.

## Structure

- `content/` — curriculum and primary-source notes.
- `quartz/` — Quartz site generator plus the custom progress dashboard.
- `quartz.config.ts` and `quartz.layout.ts` — site configuration and layout.

This repository is educational material, not financial advice. Product roadmaps and preliminary specifications can change; verify time-sensitive claims before reusing them.
