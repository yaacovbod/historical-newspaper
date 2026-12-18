# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Purpose & Audience

"מחולל העיתון ההיסטורי" helps Israeli high school students (Bagrut, flexible matriculation program) write the articles of a historical newspaper project from sources they paste in. The teacher is the owner. Quality bar: the "קול הלב" student newspaper (Canva design "קול הלב"), whose articles are used as style examples in the prompts.

## Commands

```bash
npm run dev      # Start dev server (http://localhost:3000)
npm run build    # Production build
npm run lint     # ESLint check
npx tsc --noEmit # Type check
```

No test suite exists. Prompt changes are verified by running the real prompt builders against real student sources (see "Testing prompt changes").

## Stack

Next.js 16.2 App Router, React 19, Tailwind 4, Clerk v7 (auth), Redis via `ioredis`, Gemini REST API via raw `fetch` (no AI SDK). Deployed on Vercel; pushing to `main` deploys production.

## Environment Variables

```
GEMINI_API_KEY        # Google Gemini API key (Default Gemini Project, prepaid billing)
GEMINI_MODEL          # Optional model id, default gemini-4-hydrogen. Set in Vercel to switch models without code changes
REDIS_URL             # Redis connection string (ioredis)
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
CLERK_SECRET_KEY
STUDENT_ACCESS_CODE   # Optional. When set, new users must enter it at /access
```

## Model & Cost

- Model: `gemini-4-hydrogen`, thinking level left at its default (high). Chosen over `gemini-4-carbon` after a side-by-side test: similar quality, about 3x cheaper, about 2.7x faster. `gemini-2.5-pro` was shut down on 2026-12-01 (requests were silently routed to `gemini-3.8-flash`).
- `medium` thinking was tested and rejected: it produced vague multi-page citations and anachronisms.
- Typical cost per article: $0.10-0.19 (thinking tokens dominate, billed as output). Roughly 70-90 NIS per class of 30 students x 5 articles, before refinements.
- The Google project has a monthly spend cap. When it is hit, every request returns 429 "exceeded its monthly spending cap" and the live site stops generating until the cap is raised at ai.studio/spend.

## User Flow

The generation experience lives in a single client component (`src/app/page.tsx`) with a stage machine:

`cluster` → `select` (article type) → `form` → `loading` → `result`

1. Pick one of 3 curriculum clusters (`src/lib/clusters.ts`, each with its own concept list)
2. Pick an article type: `news`, `secondary`, or `editorial`
3. Fill the matching form (`NewsForm`, `SecondaryForm`, `EditorialForm`)
4. `POST /api/generate` builds the prompt and calls Gemini
5. The result is shown; the student can save it (`POST /api/articles`) or refine it (`POST /api/refine`)

The form stays mounted (hidden) during `loading`, so an error returns the student to a filled form instead of losing pasted sources.

Secondary article genres (`subGenre`): `interview`, `opinion`, `background`. The "letter to the editor" genre was removed at the teacher's request and replaced by `background` (the history of a place, person or organization tied to the main event, e.g. the Bnot Yaakov bridge in an issue on the Night of the Bridges). Opinion pieces require a "my stance" field (`stance`).

## AI Layer

- `src/lib/prompts.ts`: `buildNewsPrompt`, `buildSecondaryPrompt`, `buildEditorialPrompt` return `{ system, user }`. Secondary genre instructions live in `SUB_GENRE_INSTRUCTIONS` and per-genre style examples in `STYLE_EXAMPLES`.
- `src/lib/gemini.ts`: model id, endpoint URL (key sent in the `x-goog-api-key` header), and `extractText` (joins all non-thought text parts).
- `src/lib/clean-article.ts`: `cleanArticle` strips list markers and stray asterisks and turns spaced em/en dashes into commas. Formatting is enforced here, not by asking the model, to save thinking tokens.
- `src/lib/refusal.ts`: `isRefusal` detects a model refusal (user-directed meta language only). `/api/generate` returns 422, does not count it toward the quota, and the page does not save it.
- `src/lib/limits.ts`: server-side length limits (sources 40,000 chars, short fields 300, notes 250, up to 4 concepts, editorial up to 4 secondary articles of 20,000 chars, refine article 20,000). The browser limits alone can be bypassed.

### Prompt design decisions (teacher-approved, keep them)

- Priority order in every prompt: accuracy first, then detail selection / voice, then completeness. Omitting a fact is fine; adding one is an error.
- `NO_INFERENCE_RULE`: no motives, merged facts, causal links or generalizations that the source does not state; do not guess garbled OCR.
- Write from inside the time of the event: later research is a factual base only, its hindsight becomes open questions; articles end on the open dilemma. Interviewees and background articles never mention events after the issue date.
- `PAGE_NUMBER_RULE`: cite `(author, year, p. X)` when the source shows page numbers; a "עמוד: N" marker after a passage belongs to that passage; never invent pages. Chapters in edited volumes cite the chapter author, or `(Editor (עורך), year, p.)`.
- `CONCEPTS_RULE`: concepts are curriculum terms and may frame the article even if the sources do not use those words, but no facts may be attached to them. Added after the model refused to write when a concept was missing from the sources.
- `NO_REFUSAL_RULE`: always write from what the sources contain.
- Opinion: the student's stance is kept even when the sources lean the other way; opposing evidence goes into the counterargument.
- Interview: 4-5 pairs, bold one-line questions without labels or citations, 2-4 sentence answers, 300-450 words.
- Editorial: the editors live at the time of the articles (implications are about their own society then), and it has no parenthetical citations; it refers to the articles themselves.
- Self-check lists are kept to 3 questions; each extra check raises thinking cost.
- Style examples come from "קול הלב" with student names removed. Some were trimmed or edited; each edit is noted in a comment above the example.

## Data Layer (`src/lib/redis.ts`)

Redis via `ioredis` (singleton on `globalThis`):

- `article:{userId}:{timestamp}`: JSON blob with title, content, articleType, clusterTitle
- `user:{userId}:articles`: list of timestamps (ordering)
- `articles_count:{userId}`: generation counter, max 5 per user, enforced in `/api/generate`. Incremented only after a successful, non-refusal result.

The admin email in `src/app/api/generate/route.ts` bypasses the quota.

## Auth (`src/proxy.ts`)

Clerk middleware. Public: `/sign-in`, `/sign-up`, `/terms`, `/accessibility`. Every other route requires sign-in, then a `terms_accepted` cookie (`/terms-accept`), then an `access_verified` cookie (`/access`, checked against `STUDENT_ACCESS_CODE`).

## Pages

- `/`: main generator (client component)
- `/my-articles`, `/my-articles/[id]`: saved articles
- `/guide`: usage guide for students
- `/sign-in`, `/sign-up`: Clerk
- `/terms`, `/terms-accept`, `/access`, `/accessibility`

## Testing prompt changes

Run the real builders from `src/lib/prompts.ts` against real student sources with `npx tsx`, at least twice per change (thinking tokens vary a lot between runs, so one run says little about cost). Check every citation and page number against the source, check the time perspective, and record thinking tokens from `usageMetadata.thoughtsTokenCount`. Never test with invented sources.

## הנחיות משותפות
ההנחיות הכלליות לעבודה בכל הפרויקטים נמצאות בקובץ @CLAUDE.shared.md
