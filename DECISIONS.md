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

## Known follow-ups (not blocking v1)
- Optional Resend abandoner/completer emails are scaffolded via env but not wired into a cron.
- Accessibility: data is selectable + labeled; a full screen-reader audit and an explicit "request accessible variant" form are recommended before a large public launch.
- Consider an honorarium / "exam after first conversation" gate for very senior funnels (business decision, not built).
