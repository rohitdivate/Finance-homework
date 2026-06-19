/**
 * End-to-end smoke test against a running dev server. Not part of the default
 * `vitest run` (filename lacks .test.ts); run explicitly with:
 *   npx vitest run tests/e2e.smoke.ts
 * Requires the app on http://localhost:3000 and the same SERVER_SECRET.
 */
import { describe, it, expect } from "vitest";
import { deriveSeed } from "@/lib/engine/seed";
import { generateCase } from "@/lib/engine/case";
import { solve } from "@/lib/engine/solve";

// Note: Vite inlines process.env.* in test transform, so keep BASE a literal.
const BASE = "http://localhost:3000";
const SECRET = process.env.SERVER_SECRET ?? "dev-pepper-change-in-prod-1f3a9c";

function cookieFrom(res: Response, name: string): string | null {
  const all = res.headers.getSetCookie?.() ?? [];
  for (const c of all) {
    if (c.startsWith(name + "=")) return c.split(";")[0];
  }
  return null;
}

describe("e2e candidate flow", () => {
  it("start → submit grades to 100/+10 for perfect answers", async () => {
    const email = `smoke_${Date.now()}@test.dev`;

    const start = await fetch(`${BASE}/api/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Smoke Test", email, consentData: true, consentProctor: true }),
    });
    expect(start.status).toBe(200);
    const sess = cookieFrom(start, "m_sess");
    expect(sess).toBeTruthy();

    const sol = solve(generateCase(deriveSeed(email, SECRET)));
    const answers = {
      netFloat: sol.netFloatPerAccount,
      interchange: sol.interchangePerAccount,
      grossRev: sol.grossRevPerAccount,
      contribution: sol.contributionPerAccount,
      breakEven: sol.breakEvenAccounts,
      lifetime: sol.lifetimeMonths,
      ltvUndisc: sol.ltvUndiscounted,
      ltvDisc: sol.ltvDiscounted,
      ltvCac: sol.ltvCac,
      payback: sol.paybackMonths,
      optimalDelta: sol.optimalDelta,
      optimalValue: sol.optimalValue,
      naiveCost: sol.naiveCost,
      elasticityThreshold: sol.elasticityThreshold,
      flawChoice: sol.flaw.correctIndex,
      flawCorrected: sol.flaw.correctedValue,
    };

    const submit = await fetch(`${BASE}/api/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: sess! },
      body: JSON.stringify({ answers, judgmentText: "Defending with my numbers." }),
    });
    expect(submit.status).toBe(200);
    const result = await submit.json();
    expect(result.autoScore).toBe(100);
    expect(result.bonus).toBe(10);

    // idempotent re-submit
    const again = await fetch(`${BASE}/api/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: sess! },
      body: JSON.stringify({ answers: {} }),
    });
    const r2 = await again.json();
    expect(r2.autoScore).toBe(100);
  });

  it("rejects double registration after completion", async () => {
    const email = `dup_${Date.now()}@test.dev`;
    const c = { "Content-Type": "application/json" };
    const s1 = await fetch(`${BASE}/api/start`, {
      method: "POST",
      headers: c,
      body: JSON.stringify({ name: "Dup", email, consentData: true, consentProctor: true }),
    });
    const sess = cookieFrom(s1, "m_sess")!;
    await fetch(`${BASE}/api/submit`, {
      method: "POST",
      headers: { ...c, Cookie: sess },
      body: JSON.stringify({ answers: {} }),
    });
    const s2 = await fetch(`${BASE}/api/start`, {
      method: "POST",
      headers: c,
      body: JSON.stringify({ name: "Dup", email, consentData: true, consentProctor: true }),
    });
    expect(s2.status).toBe(409);
  });
});
