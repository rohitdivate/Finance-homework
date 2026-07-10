/**
 * Per-candidate case generation. Inputs are rounded once here so the displayed
 * values are exactly what the grader expects. Most inputs are drawn from
 * realistic ranges; the churn price-elasticity is *constructed* to guarantee a
 * strictly-interior, well-separated Part-3 optimum (the alternative — rejection
 * sampling a naturally rare interior optimum — is far too sparse). Remaining
 * joint constraints (positive contribution, netted float, sane LTV/CAC and
 * payback) are enforced by rejection.
 */
import { makeRng, type Rng } from "./seed";
import type { CaseInputs } from "./types";
import * as M from "./math";

export const CASE_VERSION = "case-1.1.0";

function randIn(rng: Rng, min: number, max: number): number {
  return min + (max - min) * rng();
}
function roundTo(x: number, step: number): number {
  return Math.round(x / step) * step;
}

// elasticity search grid (added monthly churn = elasticity * delta^2)
const E_MIN = 0.00005;
const E_MAX = 0.0005;
const E_STEPS = 140;
const E_ROUND = 0.000005;

function optimalDeltaAt(c: CaseInputs, e: number): number {
  let best: number = M.DELTAS[0];
  let bestVal = -Infinity;
  for (const d of M.DELTAS) {
    const v = M.scenarioValue(c, d, e);
    if (v > bestVal) {
      bestVal = v;
      best = d;
    }
  }
  return best;
}

/**
 * Choose an elasticity that makes an interior delta the clear winner. The
 * winning elasticities for each delta form contiguous intervals (argmax falls
 * monotonically as elasticity rises); we take the midpoint of the target's
 * interval to maximize separation.
 *
 * The preference `order` is a per-candidate shuffle of the interior deltas
 * {2,4,6,8} (derived from the case seed) so the optimal Δ is NOT a constant
 * across candidates — otherwise the single highest-weighted answer would be a
 * memorizable value, defeating per-candidate uniqueness and AI-resistance.
 */
function pickElasticity(c: CaseInputs, order: number[]): number | null {
  const grid: number[] = [];
  const amax: number[] = [];
  for (let i = 0; i <= E_STEPS; i++) {
    const e = E_MIN + ((E_MAX - E_MIN) * i) / E_STEPS;
    grid.push(e);
    amax.push(optimalDeltaAt({ ...c, elasticity: e }, e));
  }
  for (const target of order) {
    const idx = amax.map((d, i) => (d === target ? i : -1)).filter((i) => i >= 0);
    if (idx.length >= 4) {
      const mid = idx[Math.floor(idx.length / 2)];
      return roundTo(grid[mid], E_ROUND);
    }
  }
  return null;
}

/** Fisher-Yates shuffle driven by the case RNG — deterministic per seed. */
function shuffle<T>(rng: Rng, arr: readonly T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function drawRaw(rng: Rng): CaseInputs {
  return drawBase(rng);
}

function drawBase(rng: Rng): CaseInputs {
  const startAccounts = roundTo(randIn(rng, 30000, 80000), 1000);
  const subPrice = roundTo(randIn(rng, 12, 26), 1);
  const depositBalance = roundTo(randIn(rng, 4000, 11000), 100);
  const floatYield = roundTo(randIn(rng, 0.04, 0.052), 0.0005);
  const interestPaid = roundTo(randIn(rng, 0.005, floatYield - 0.022), 0.0005);
  const cardSpend = roundTo(randIn(rng, 1200, 3000), 50);
  const interchangeRate = roundTo(randIn(rng, 0.0095, 0.013), 0.0001);
  const baseChurn = roundTo(randIn(rng, 0.02, 0.034), 0.001);
  const cac = roundTo(randIn(rng, 150, 340), 5);
  const varCost = roundTo(randIn(rng, 5, 12), 0.5);
  const grossAdds = roundTo(baseChurn * startAccounts * randIn(rng, 0.85, 1.2), 100);
  const monthlyDiscount = roundTo(randIn(rng, 0.008, 0.015), 0.0005);
  const flawType = Math.min(2, Math.floor(rng() * 3));

  const base: CaseInputs = {
    startAccounts,
    subPrice,
    depositBalance,
    floatYield,
    interestPaid,
    cardSpend,
    interchangeRate,
    baseChurn,
    cac,
    varCost,
    grossAdds,
    elasticity: 0,
    monthlyDiscount,
    implementationCost: 0,
    flawType,
    fixedOpex: 0,
  };

  const contrib = M.contributionPerAccount(base);
  const targetBreakEven = roundTo(randIn(rng, 9000, 22000), 500);
  base.fixedOpex = roundTo(contrib * targetBreakEven, 1000);
  return base;
}

function draw(rng: Rng): CaseInputs | null {
  const base = drawBase(rng);
  // Per-candidate preference order over interior deltas so Δ* varies by seed.
  const order = shuffle(rng, [2, 4, 6, 8]);
  const e = pickElasticity(base, order);
  if (e == null) return null;
  base.elasticity = e;
  // One-time rollout cost, sized against the uplift of the optimal Δ over status
  // quo so the net-of-cost call is a genuine judgment (sometimes not worth it).
  const optDelta = M.optimalDelta(base);
  const grossUplift = M.scenarioValue(base, optDelta) - M.scenarioValue(base, 0);
  base.implementationCost = Math.max(50000, roundTo(grossUplift * randIn(rng, 0.45, 1.35), 25000));
  return base;
}

function isValid(c: CaseInputs): boolean {
  const contrib = M.contributionPerAccount(c);
  if (!(contrib > 8)) return false;
  if (c.floatYield - c.interestPaid < 0.02) return false;

  const ltvCac = M.ltvDiscounted(c) / c.cac;
  if (ltvCac < 3 || ltvCac > 14) return false;

  const payback = M.paybackMonths(c);
  if (payback < 2 || payback > 18) return false;
  if (payback >= M.lifetimeMonths(c)) return false;

  const be = M.breakEvenAccounts(c);
  if (be < 6000 || be > c.startAccounts * 0.85) return false;

  // Part 3: strictly interior, unimodal, well-separated optimum.
  const table = M.scenarioTable(c);
  const vals = table.map((t) => t.value);
  const max = table.reduce((a, b) => (b.value > a.value ? b : a));
  if (max.delta === 0 || max.delta === 10) return false;

  const sorted = [...vals].sort((a, b) => b - a);
  if ((sorted[0] - sorted[1]) / sorted[0] < 0.004) return false; // beat 2nd best ≥0.4%

  const peak = vals.indexOf(sorted[0]);
  for (let i = 1; i <= peak; i++) if (vals[i] <= vals[i - 1]) return false;
  for (let i = peak + 1; i < vals.length; i++) if (vals[i] >= vals[i - 1]) return false;

  // The elasticity back-solve (stretch cell) must have a well-defined answer.
  if (M.elasticityThreshold(c) == null) return false;

  return true;
}

/** Diagnostics: returns the first failing constraint name, or "ok". */
export function validateReason(c: CaseInputs): string {
  const contrib = M.contributionPerAccount(c);
  if (!(contrib > 8)) return "contrib";
  if (c.floatYield - c.interestPaid < 0.02) return "spread";
  const ltvCac = M.ltvDiscounted(c) / c.cac;
  if (ltvCac < 3 || ltvCac > 14) return "ltvCac:" + ltvCac.toFixed(1);
  const payback = M.paybackMonths(c);
  if (payback < 2 || payback > 18) return "payback:" + payback.toFixed(1);
  if (payback >= M.lifetimeMonths(c)) return "payback>life";
  const be = M.breakEvenAccounts(c);
  if (be < 6000 || be > c.startAccounts * 0.85) return "breakEven";
  const table = M.scenarioTable(c);
  const vals = table.map((t) => t.value);
  const max = table.reduce((a, b) => (b.value > a.value ? b : a));
  if (max.delta === 0 || max.delta === 10) return "corner:" + max.delta;
  const sorted = [...vals].sort((a, b) => b - a);
  if ((sorted[0] - sorted[1]) / sorted[0] < 0.004) return "separation";
  const peak = vals.indexOf(sorted[0]);
  for (let i = 1; i <= peak; i++) if (vals[i] <= vals[i - 1]) return "unimodal";
  for (let i = peak + 1; i < vals.length; i++) if (vals[i] >= vals[i - 1]) return "unimodal";
  if (M.elasticityThreshold(c) == null) return "no-threshold";
  return "ok";
}

export function drawOne(rng: Rng): CaseInputs | null {
  return draw(rng);
}

/** Deterministically generate a valid case from a numeric seed. */
export function generateCase(seedNum: number): CaseInputs {
  const base = seedNum >>> 0;
  for (let attempt = 0; attempt < 4000; attempt++) {
    const rng = makeRng((base + attempt * 0x9e3779b1) >>> 0);
    const c = draw(rng);
    if (c && isValid(c)) return c;
  }
  throw new Error(`Could not generate a valid case for seed ${seedNum}`);
}
