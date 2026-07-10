# Design decisions & trade-offs

Captured during the build, including the 6-reviewer council (Finance, Eng,
Front-end, Design, Growth, CEO) that shaped v2 of the plan.

## Product / hiring signal
- **Deterministic auto-grade + one human-reviewed judgment prompt** (Part 5). Keeps the user's "deterministic, not open-ended" requirement while addressing the CEO/Finance concern that pure arithmetic grading under-measures Director-level judgment. Auto-grade is the objective score; Part 5 is read by a human and never auto-graded.
- **Public funnel kept**, but with a free `/sample` puzzle first (trust-builder, junior filter, viral loop) and **progressive PII capture** — name + email to start, LinkedIn + resume gated at the end before the result/badge.
- **Private percentile + share-the-fact badge**; no public score leaderboard (avoids gaming/leakage).

## Finance modeling
- **Convex churn elasticity** (`added churn = elasticity · Δ²`). Linear elasticity produced only corner optima (Δ=0 or $10) — knife-edge and not gradeable. Convex price resistance is economically sound and yields a genuine, well-separated **interior** optimum.
- **Elasticity is constructed, not rejection-sampled** — the interior-optimum elasticity band is naturally narrow, so we pick the midpoint of the widest interior interval (maximizes separation). All other inputs are rejection-sampled for joint feasibility.
- **Lower per-account contribution** (lean neobank profile) so the price lever is material and LTV/CAC (3–14×) and payback (2–18 mo) land in believable bands.
- **Discounted LTV closed form** `m/(c+r)` (and undiscounted `m/c`) — both deterministic; the discounted version is the rigorous Director-level convention.
- **Part-3 chosen Δ graded on exact argmax** (not tolerance) to avoid two deltas both "passing"; case generation enforces ≥0.4% separation from the runner-up.

## Engineering / integrity
- **Postgres everywhere** (dropped the SQLite-dev idea) so dev exercises the real schema.
- **Peppered seed stored server-side** (`hash(SERVER_SECRET + normalizedEmail)`); never derived client-side → inputs not enumerable/forgeable.
- **Round inputs once at generation**; display == grade (no display-time rounding) so honest candidates never fail on precision.
- **Server-authoritative**: signed session cookie bound to the submission via a token hash; idempotent submit with a `STARTED→SUBMITTED` state machine; server deadline; client never sends the official score.
- **Telemetry is untrusted** → review-only flags, never auto-reject. **No keystroke/biometric capture** (BIPA/GDPR risk). Trustworthy signal is server-stamped timing.
- **Admin auth in Node-runtime layout/route handlers** (not Edge middleware, which lacks `node:crypto`). Resume download is admin-gated, magic-byte sniffed, randomized key, `Content-Disposition: attachment`.
- **Engine is pure & DB-free** with a committed seed snapshot so any drift fails loudly.

## Front-end / design
- **Editorial-fintech** system (warm paper light marketing, deep ink-green dark exam), Fraunces display + tabular mono numerals — deliberately *not* default shadcn.
- **Spreadsheet-lite model builder**: formula cells (`=spend*icRate`), a persistent seeded-inputs reference, an in-app calculator and scratchpad, and a Part-3 roll-forward worksheet driven by the candidate's own scenario churn/contribution — so paste-blocking never traps an honest modeler.
- **Calm, non-pulsing timer**; humane fullscreen banner (no harsh auto-flag on exit); autosave with a "Saving/Saved" indicator and refresh recovery; auto-submit at timeout.

## v1.1 hardening (post-review)

A multi-agent review (finance, security, a11y, adversarial-AI, design) plus hands-on QA surfaced real defects; the load-bearing ones were verified empirically before fixing.

### Correctness & grading integrity
- **Δ\* was a constant $6 for every seed.** `pickElasticity` iterated a fixed target order `[6,4,8,2]` and took the first qualifying interval, so the single highest-weighted cell was memorizable (verified: 4000/4000 seeds → $6). Fixed by deriving a per-seed shuffle of `{2,4,6,8}`; distribution now spreads across all four, asserted by a regression test.
- **The `optimalValue`/`naiveCost` tolerance (2%) exceeded the guaranteed scenario separation (0.4%),** so a candidate who picked the *runner-up* Δ but valued it correctly still banked the points (verified: runner-up value inside tol in 4000/4000 seeds). Fixed by gating those value cells on the chosen Δ being correct (`requiresDelta`); honest candidates are unaffected.
- **Part 4 asked for a corrected value numerically identical to an earlier graded cell.** It now asks candidates to *quantify the error* (gross−net float, LTV overstatement, payback understatement) — an independent computation.
- Engine/case versions bumped to `1.1.0` and the seed snapshot regenerated (protects anyone mid-exam on the old engine).

### AI-resistance — reframed honestly
- **Seeding is anti-collusion, not AI-proofing.** A stated-formula computation over visible inputs is exactly what an LLM does best; hiding formulas would only punish honest candidates (the model knows the conventions anyway). So the signal moved to: (1) per-candidate Δ\*, (2) **server-side formula verification** — every numeric cell is re-derived from the candidate's own formula against their seeded inputs; bare numbers / mismatches become review-only flags, making "show your work" load-bearing against pasted answers and out-of-band API submits; (3) a **judgment-weighted Part 5** (defend the call, quantify the dominant rate/NIM risk, state the elasticity at which the call flips) reviewed by a human against a rubric and the true figures.
- Candidate-facing copy corrected from "AI gives you no edge" to the honest "AI can compute these; we assess the reasoning you show and defend."
- **Proctoring downgraded to honest, review-only telemetry.** Client-side paste/copy/context-menu blocking was security theater (trivially bypassed) and hurt assistive tech — now events are recorded for human review, not blocked.

### The Part-3 worksheet — a deliberate balance
The roll-forward worksheet still computes the discounted 24-month total for the *selected* Δ, because that is legitimate modeling (you build the model, it computes the NPV — exactly what a spreadsheet does; paste-blocking is gone but retyping into Excel is still friction we shouldn't force). What we removed was the **giveaway**: the placeholders that spelled out the exact churn/contribution formulas, and the redundant `elasticity × Δ²` note in the inputs panel. Candidates must now derive the model structure themselves; the worksheet then evaluates it. We deliberately did **not** add an NPV-vs-Δ chart (a design suggestion) because visualizing the hump would hand over the optimum.

### Security
- **Fail-closed secrets:** `SERVER_SECRET`/`SESSION_SECRET`/`ADMIN_PASSWORD` are required in production (throw at boot); dev uses a random per-process value when unset instead of a shared constant (which previously let anyone forge an admin cookie / precompute a candidate's seed).
- Cookie `Secure` now derives from the request scheme, not `NODE_ENV` (HTTPS previews/staging get Secure cookies).
- Security response headers (CSP with `frame-ancestors 'none'`, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, HSTS); `unsafe-eval` is dev-only for HMR.
- `utm` is now bounded; admin login has a per-IP + global brute-force cap and prefers platform-trusted client-IP headers.
- **Anti-hijack:** an email-only `/start` can no longer reset/overwrite an in-progress exam that has saved work unless the caller holds the matching session cookie.
- Resume PII: the installed `@vercel/blob` only supports public access, so keys stay 128-bit-random and server-only; a private bucket is recommended for production (documented). A working **erasure path** (admin delete → cascades DB rows + resume) honors the deletion consent.

### Accessibility & compliance
- All exam controls are label-associated; formula results/errors use `role=status`; the ticking timer is `aria-live=off` with **threshold-only** announcements (30/10/5/1 min); focus moves to the part heading on change; the stepper has `aria-current`/locked semantics and a larger hit target.
- Fullscreen is now **optional** (a checkbox), not forced on Begin; refresh/crash mid-exam resumes without dumping to the preflight gate; light-theme `--warn` darkened for AA contrast.
- An **automated-evaluation (AEDT) notice** (NYC LL144-style) is shown on the apply screen with retention + accommodation/bias-audit contact.

### Design system
Fluid `clamp()` type scale + variable Fraunces optical sizing; radius + elevation scales; a distinct neutral **`--compute`** color for live `= value` previews (green now means genuine success only); tabular-lining `.num` for money; a disciplined motion layer (all under `prefers-reduced-motion`).

## Known follow-ups (not blocking)
- **Live case-defense round** keyed to the candidate's own numbers is the highest-value next step (the research consensus for senior-finance AI-resistance); this take-home is the stage-1 filter for it.
- Durable rate limiting (Upstash/Redis) for multi-instance deployments; deeper resume validation + malware scanning; private-bucket resume storage.
- Finance ceiling: a rate/NIM sensitivity *cell*, cohort-retention LTV, and acquisition-side elasticity would raise realism (currently rate risk is a Part-5 judgment prompt).
- Optional Resend abandoner/completer emails are scaffolded via env but not wired into a cron.
