import { describe, it, expect } from "vitest";
import { makeRng } from "@/lib/engine/seed";
import { generateCase } from "@/lib/engine/case";
import { solve } from "@/lib/engine/solve";
import { grade } from "@/lib/engine/grade";
import { deriveSeed, caseForEmail, solveForEmail } from "@/lib/engine";
import * as M from "@/lib/engine/math";
import type { Answers } from "@/lib/engine/types";

const SECRET = "test-pepper-secret";
const N = 12000;

function seeds(n: number): number[] {
  const rng = makeRng(987654321);
  return Array.from({ length: n }, () => Math.floor(rng() * 0xffffffff) >>> 0);
}

describe("seeding", () => {
  it("is deterministic for the same email+secret", () => {
    const a = deriveSeed("Jane.Doe@Example.com ", SECRET);
    const b = deriveSeed("jane.doe@example.com", SECRET);
    expect(a).toBe(b);
  });
  it("changes with the secret pepper", () => {
    expect(deriveSeed("x@y.com", "s1")).not.toBe(deriveSeed("x@y.com", "s2"));
  });
});

describe("case generation invariants", () => {
  const all = seeds(N).map((s) => generateCase(s));

  it("generates a valid case for every seed", () => {
    expect(all.length).toBe(N);
  });

  it("every case has positive contribution and netted float", () => {
    for (const c of all) {
      expect(M.contributionPerAccount(c)).toBeGreaterThan(4);
      expect(c.floatYield - c.interestPaid).toBeGreaterThanOrEqual(0.018);
    }
  });

  it("LTV/CAC and payback land in believable bands", () => {
    for (const c of all) {
      const ltvCac = M.ltvDiscounted(c) / c.cac;
      expect(ltvCac).toBeGreaterThanOrEqual(3);
      expect(ltvCac).toBeLessThanOrEqual(14);
      const payback = M.paybackMonths(c);
      expect(payback).toBeGreaterThanOrEqual(2);
      expect(payback).toBeLessThan(M.lifetimeMonths(c));
    }
  });

  it("Part-3 optimum is strictly interior, unimodal and well-separated", () => {
    for (const c of all) {
      const table = M.scenarioTable(c);
      const vals = table.map((t) => t.value);
      const opt = M.optimalDelta(c);
      expect(opt).toBeGreaterThan(0);
      expect(opt).toBeLessThan(10);
      const sorted = [...vals].sort((a, b) => b - a);
      expect((sorted[0] - sorted[1]) / sorted[0]).toBeGreaterThanOrEqual(0.004);
      const peak = vals.indexOf(sorted[0]);
      for (let i = 1; i <= peak; i++) expect(vals[i]).toBeGreaterThan(vals[i - 1]);
      for (let i = peak + 1; i < vals.length; i++) expect(vals[i]).toBeLessThan(vals[i - 1]);
    }
  });

  it("optimal Δ varies across candidates (not a memorizable constant)", () => {
    const counts: Record<number, number> = {};
    for (const c of all) {
      const d = M.optimalDelta(c);
      counts[d] = (counts[d] ?? 0) + 1;
    }
    const interior = [2, 4, 6, 8];
    // every interior Δ should occur, and none should dominate (>70%).
    for (const d of interior) expect(counts[d] ?? 0).toBeGreaterThan(0);
    const max = Math.max(...interior.map((d) => counts[d] ?? 0));
    expect(max / N).toBeLessThan(0.7);
  });

  it("elasticity threshold exists and flips the optimum down one notch", () => {
    for (const c of all.slice(0, 3000)) {
      const e = M.elasticityThreshold(c);
      expect(e).not.toBeNull();
      const dStar = M.optimalDelta(c);
      const idx = M.DELTAS.indexOf(dStar as (typeof M.DELTAS)[number]);
      const dLower = M.DELTAS[idx - 1];
      // just above threshold, the lower delta should win
      const justAbove = (e as number) * 1.02 + 1e-7;
      const vLower = M.scenarioValue(c, dLower, justAbove);
      const vStar = M.scenarioValue(c, dStar, justAbove);
      expect(vLower).toBeGreaterThan(vStar);
    }
  });
});

describe("determinism / parity", () => {
  it("generateCase is byte-stable across runs", () => {
    for (const s of seeds(500)) {
      expect(JSON.stringify(generateCase(s))).toBe(JSON.stringify(generateCase(s)));
    }
  });
  it("solve is byte-stable across runs", () => {
    for (const s of seeds(500)) {
      const c = generateCase(s);
      expect(JSON.stringify(solve(c))).toBe(JSON.stringify(solve(c)));
    }
  });
});

describe("grading", () => {
  it("awards full auto-grade + bonus for exact correct answers", () => {
    for (const s of seeds(1000)) {
      const c = generateCase(s);
      const sol = solve(c);
      const answers: Answers = {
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
        netUplift: sol.netUplift,
        flawChoice: sol.flaw.correctIndex,
        flawCorrected: sol.flaw.correctedValue,
      };
      const g = grade(c, answers);
      expect(g.total).toBe(100);
      expect(g.bonus).toBe(10);
    }
  });

  it("tolerates honest two-decimal rounding without losing points", () => {
    const c = generateCase(424242);
    const sol = solve(c);
    const r2 = (x: number) => Math.round(x * 100) / 100;
    const answers: Answers = {
      netFloat: r2(sol.netFloatPerAccount),
      interchange: r2(sol.interchangePerAccount),
      grossRev: r2(sol.grossRevPerAccount),
      contribution: r2(sol.contributionPerAccount),
      breakEven: Math.round(sol.breakEvenAccounts),
      lifetime: r2(sol.lifetimeMonths),
      ltvUndisc: Math.round(sol.ltvUndiscounted),
      ltvDisc: Math.round(sol.ltvDiscounted),
      ltvCac: r2(sol.ltvCac),
      payback: r2(sol.paybackMonths),
      optimalDelta: sol.optimalDelta,
      optimalValue: Math.round(sol.optimalValue),
      naiveCost: Math.round(sol.naiveCost),
      netUplift: Math.round(sol.netUplift),
      flawChoice: sol.flaw.correctIndex,
      flawCorrected: r2(sol.flaw.correctedValue),
    };
    const g = grade(c, answers);
    expect(g.total).toBe(100);
  });

  it("gives zero for empty answers and partial for partial", () => {
    const c = generateCase(7);
    const sol = solve(c);
    expect(grade(c, {}).total).toBe(0);
    const g = grade(c, { contribution: sol.contributionPerAccount });
    expect(g.total).toBeGreaterThan(0);
    expect(g.total).toBeLessThan(100);
  });

  it("rejects the naive max-price answer on Part 3 delta", () => {
    const c = generateCase(31337);
    const sol = solve(c);
    const g = grade(c, { optimalDelta: 10 });
    const deltaCell = g.cells.find((x) => x.key === "optimalDelta")!;
    expect(sol.optimalDelta).not.toBe(10);
    expect(deltaCell.correct).toBe(false);
  });

  it("does not award value credit when the chosen Δ is wrong (closes the tolerance hole)", () => {
    for (const s of seeds(500)) {
      const c = generateCase(s);
      const sol = solve(c);
      const table = [...sol.scenarioTable].sort((a, b) => b.value - a.value);
      const runnerUp = table[1]; // wrong Δ, but its value is within the tolerance band
      const g = grade(c, { optimalDelta: runnerUp.delta, optimalValue: runnerUp.value });
      const ov = g.cells.find((x) => x.key === "optimalValue")!;
      expect(ov.correct).toBe(false);
      expect(g.parts.p3).toBe(0);
    }
  });
});

describe("email convenience helpers", () => {
  it("caseForEmail and solveForEmail are stable", () => {
    const c1 = caseForEmail("vp@meridian.test", SECRET);
    const c2 = caseForEmail("VP@Meridian.test", SECRET);
    expect(JSON.stringify(c1)).toBe(JSON.stringify(c2));
    expect(solveForEmail("vp@meridian.test", SECRET).optimalDelta).toBe(solve(c1).optimalDelta);
  });
});
