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

## AI-resistance (honest deterrence, not a guarantee)

An LLM can do this arithmetic. We don't pretend otherwise — the signal comes from
**showing and defending your own reasoning**, not from blocking tools:

- **Per-candidate peppered seed** (`hash(SERVER_SECRET + email)`), stored server-side. This is **anti-collusion** — there's no shared answer key to pass around — not AI-proofing on its own.
- **The optimal price Δ varies per candidate** (`{$2,$4,$6,$8}`, seeded shuffle), so the single highest-weighted answer is never a memorizable constant.
- **"Show your work" is load-bearing** — the server re-evaluates each numeric cell's formula against your own seeded inputs and flags cells that are bare numbers or whose formula doesn't reproduce the value (catches out-of-band API submissions and pasted answers). Review-only, never auto-reject.
- **Judgment is where humans win** — Part 5 (defend your call, quantify the biggest risk, say when your call flips) is human-reviewed against a rubric and your own solved figures.
- **Server-authoritative** session, 2-hour deadline, idempotent submit; client never computes the official score; an in-progress exam can't be hijacked with just an email.
- **Humane, honest proctoring** — tab-switch / fullscreen / paste events are **recorded for human review only** (never blocked, never auto-reject). No keystroke or biometric capture.
- **Accessible** — labeled controls, threshold-only timer announcements, keyboard-operable, screen-reader friendly, with an accommodation path on every entry point.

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
npm test          # engine + formula + snapshot (no server)
npm run test:e2e  # end-to-end HTTP flow — needs `npm run dev` running with the same SERVER_SECRET
```

## Environment variables

| Var | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection (Vercel Postgres / Neon in prod) |
| `SERVER_SECRET` | prod: yes | Pepper mixed into per-candidate seeds. Required in production (throws if missing); in dev, a random per-process value is used when unset — never a shared constant |
| `SESSION_SECRET` | prod: yes | Signs candidate + admin cookies (same dev fallback behavior) |
| `ADMIN_PASSWORD` | prod: yes | Recruiter dashboard password (same dev fallback behavior) |
| `NEXT_PUBLIC_ACCOMMODATION_EMAIL` | no | Shown for accessibility requests |
| `BLOB_READ_WRITE_TOKEN` | no | Vercel Blob for resumes (falls back to local FS) |
| `RESEND_API_KEY`, `RECRUITER_EMAIL` | no | Optional email notifications |

## Deploy to Vercel

1. Import this repo in Vercel (framework auto-detected as Next.js). Set the **production branch** to `claude/tide-senior-homework-app-rje7o2`, or deploy it as a preview.
2. Add a **Vercel Postgres** (or Neon) store — it sets `DATABASE_URL` automatically.
3. Set `SERVER_SECRET`, `SESSION_SECRET`, `ADMIN_PASSWORD` (long random strings). Optional: `NEXT_PUBLIC_ACCOMMODATION_EMAIL`.
4. Deploy. Vercel runs the `vercel-build` script, which `prisma migrate deploy`s the schema automatically — no manual DB step. The recruiter dashboard is at `/admin` (password = `ADMIN_PASSWORD`).
5. (Optional) Add a **Vercel Blob** store → `BLOB_READ_WRITE_TOKEN` so resumes persist across deploys (without it, uploads use ephemeral local FS). Resumes are keyed with a 128-bit random path, dereferenced only server-side by the admin-gated download route; for strict PII handling, back it with a **private bucket / storage that supports ACLs**. Candidate deletion (admin detail → "Delete candidate data") removes the DB rows and the stored resume.

## Notes & responsible use

- AI-resistance is **deterrence, framed honestly** to candidates ("AI can compute these numbers; we score the reasoning you show and defend"). The strongest natural next step is a short **live case-defense** keyed to the candidate's own seeded numbers — this take-home is designed as the stage-1 filter that feeds it.
- Granular consent, an **automated-evaluation (AEDT) notice** on the apply screen, a working **deletion/erasure path**, PII-gated admin with `Content-Security-Policy`/`X-Frame-Options`/HSTS security headers, and an accessibility path are built in. For a public, scored hiring tool, have employment counsel review bias-audit/disclosure obligations (e.g. NYC Local Law 144) before launch.

### What changed in v1.1 (hardening)

Correctness/integrity: Δ\* now varies per candidate (was a constant $6); value cells only score when the chosen Δ is correct (closed a tolerance hole); server-side "show your work" verification; Part-4 now asks you to *quantify the error* (an independent computation). Security: fail-closed secrets, scheme-derived cookie `Secure`, security headers, bounded `utm`, admin brute-force caps, anti-hijack on `/start`, erasure path. A11y: labeled controls, threshold-only timer announcements, focus management, optional (not forced) fullscreen. Design: fluid type scale, elevation, distinct "compute" color for previews, richer motion. See `DECISIONS.md`.
