# Meridian — Strategic Finance Director Assessment

A polished, link-shareable take-home that screens **Director of Strategic Finance**
candidates on real financial-modeling skill, critical thinking, and systems
thinking — not Excel trivia. Built like a product, deployable on Vercel.

Each candidate gets a **uniquely seeded** SMB-neobank case (so there's no shared
answer key), builds the model **in-browser** with live formulas, and is
**auto-graded deterministically** — plus one human-reviewed judgment prompt.

## What it tests

A connected, driver-based model for the fictional neobank "Meridian":

1. **Unit economics** — interchange, net float (yield − interest paid), contribution, break-even.
2. **LTV / CAC / payback** — undiscounted vs **discounted** LTV (`contribution / (churn + r)`).
3. **The pricing decision** — a 24-month discounted account roll-forward where price
   resistance is **convex** (`added churn = elasticity · Δ²`), producing a genuine
   interior optimum; plus the "cost of the naive Δ=$10" and a stretch elasticity back-solve.
4. **Spot the flaw** — a seeded board-deck error to identify and quantify.
5. **Defend your call** — a short, human-reviewed judgment prompt (not auto-graded).

## Anti-cheat (deterrence, not a guarantee)

- **Per-candidate peppered seed** (`hash(SERVER_SECRET + email)`), stored server-side — inputs can't be enumerated or shared.
- **Work captured** — formulas, not just final numbers; gated step-by-step (advance on completion, never reveals correctness).
- **Server-authoritative** session, 2-hour deadline, idempotent submit; client never computes the official score.
- **Humane proctoring** — paste/copy disabled with a friendly notice, tab-switch/fullscreen counts, server timing — surfaced to recruiters as **review-only flags** (never auto-reject). No keystroke/biometric capture.
- **Accessible** — data is readable, selectable, screen-reader friendly with an accommodation path.

## Tech

Next.js (App Router) · TypeScript · Tailwind v4 · Prisma · PostgreSQL · Vitest.
The finance **engine is pure and DB-free** (`lib/engine/*`) with tests proving
determinism, valid economics, and grader correctness across 12k+ seeds.

## Local development

```bash
# 1. Postgres (any 16+). Create a database and set DATABASE_URL in .env
cp .env.example .env        # then edit values

# 2. Install + schema
npm install
npm run db:push

# 3. Run
npm run dev                 # http://localhost:3000
```

Key routes: `/` landing · `/sample` free puzzle · `/apply` · `/exam` · `/done` ·
`/admin` (recruiter, password = `ADMIN_PASSWORD`).

### Tests

```bash
npm test                                  # engine + formula + snapshot (no server)
npx vitest run tests/e2e.smoke.ts         # end-to-end (needs dev server running)
```

## Environment variables

| Var | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection (Vercel Postgres / Neon in prod) |
| `SERVER_SECRET` | yes | Pepper mixed into per-candidate seeds — keep secret |
| `SESSION_SECRET` | yes | Signs candidate + admin cookies |
| `ADMIN_PASSWORD` | yes | Recruiter dashboard password |
| `NEXT_PUBLIC_ACCOMMODATION_EMAIL` | no | Shown for accessibility requests |
| `BLOB_READ_WRITE_TOKEN` | no | Vercel Blob for resumes (falls back to local FS) |
| `RESEND_API_KEY`, `RECRUITER_EMAIL` | no | Optional email notifications |

## Deploy to Vercel

1. Push this repo and import it in Vercel.
2. Add a **Vercel Postgres** (or Neon) store → `DATABASE_URL`.
3. Add a **Vercel Blob** store → `BLOB_READ_WRITE_TOKEN` (resumes persist; without it, uploads use ephemeral local FS).
4. Set `SERVER_SECRET`, `SESSION_SECRET`, `ADMIN_PASSWORD` (long random strings).
5. Build runs `prisma generate`; run `prisma migrate deploy` (or `prisma db push`) once against the prod DB.

## Notes & responsible use

- AI-resistance is **deterrence**, framed honestly to candidates ("AI gives you no edge — we grade your reasoning against your own numbers").
- Granular consent (data storage + proctoring), retention/deletion, PII-gated admin, and an accessibility path are built in. For a public, scored hiring tool, have employment counsel review bias-audit/disclosure obligations (e.g. NYC Local Law 144) before launch.
