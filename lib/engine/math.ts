/**
 * Pure financial math for the Meridian case. Every function is deterministic
 * and depends only on CaseInputs. This module is the single source of truth
 * used by both case generation (validation) and grading.
 */
import type { CaseInputs } from "./types";

export const DELTAS = [0, 2, 4, 6, 8, 10] as const;
export const PROJECTION_MONTHS = 24;

export function netFloatPerAccount(c: CaseInputs): number {
  return (c.depositBalance * (c.floatYield - c.interestPaid)) / 12;
}

export function interchangePerAccount(c: CaseInputs): number {
  return c.cardSpend * c.interchangeRate;
}

export function grossRevPerAccount(c: CaseInputs): number {
  return c.subPrice + interchangePerAccount(c) + netFloatPerAccount(c);
}

export function contributionPerAccount(c: CaseInputs): number {
  return grossRevPerAccount(c) - c.varCost;
}

export function breakEvenAccounts(c: CaseInputs): number {
  return c.fixedOpex / contributionPerAccount(c);
}

export function lifetimeMonths(c: CaseInputs): number {
  return 1 / c.baseChurn;
}

/** Churn-perpetuity LTV (no discount): m / c. */
export function ltvUndiscounted(c: CaseInputs): number {
  return contributionPerAccount(c) / c.baseChurn;
}

/** Discounted churn-perpetuity LTV (closed form): m / (c + r). */
export function ltvDiscounted(c: CaseInputs): number {
  return contributionPerAccount(c) / (c.baseChurn + c.monthlyDiscount);
}

export function paybackMonths(c: CaseInputs): number {
  return c.cac / contributionPerAccount(c);
}

/**
 * 24-month discounted cumulative contribution under a subscription price
 * increase of `delta`. Raising price lifts per-account contribution by `delta`
 * but raises monthly churn convexly — price resistance accelerates, so the
 * added monthly churn is `elasticity * delta^2`. This erodes the account base
 * (and therefore all revenue lines) over time, producing a genuine interior
 * optimum: small increases are nearly free, large ones are punishing.
 */
export function addedChurn(elasticity: number, delta: number): number {
  return elasticity * delta * delta;
}

export function scenarioValue(
  c: CaseInputs,
  delta: number,
  elasticity: number = c.elasticity,
  months: number = PROJECTION_MONTHS,
): number {
  const churn = c.baseChurn + addedChurn(elasticity, delta);
  const contrib = contributionPerAccount(c) + delta; // only subscription changes
  let accounts = c.startAccounts;
  let total = 0;
  for (let t = 1; t <= months; t++) {
    accounts = accounts * (1 - churn) + c.grossAdds;
    total += (accounts * contrib) / Math.pow(1 + c.monthlyDiscount, t);
  }
  return total;
}

export function scenarioTable(c: CaseInputs): { delta: number; value: number }[] {
  return DELTAS.map((d) => ({ delta: d, value: scenarioValue(c, d) }));
}

export function optimalDelta(c: CaseInputs): number {
  return scenarioTable(c).reduce((best, cur) => (cur.value > best.value ? cur : best)).delta;
}

/**
 * Elasticity at which the optimal delta drops one notch to the next lower
 * option. As elasticity rises, higher price increases are penalized more, so
 * the optimum moves down. Found by bisection; returns null at a corner.
 */
export function elasticityThreshold(c: CaseInputs): number | null {
  const dStar = optimalDelta(c);
  const idx = DELTAS.indexOf(dStar as (typeof DELTAS)[number]);
  if (idx <= 0) return null;
  const dLower = DELTAS[idx - 1];
  const f = (e: number) => scenarioValue(c, dLower, e) - scenarioValue(c, dStar, e);
  if (f(c.elasticity) >= 0) return null; // dStar not actually winning over dLower
  let lo = c.elasticity;
  let hi = c.elasticity;
  let steps = 0;
  while (f(hi) < 0 && steps < 80) {
    hi = hi * 1.5 + 1e-6;
    steps++;
  }
  if (f(hi) < 0) return null;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
