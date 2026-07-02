/** Computes the full, deterministic answer key for a candidate's case. */
import type { CaseInputs, Solution, Flaw } from "./types";
import * as M from "./math";

function buildFlaw(c: CaseInputs): Flaw {
  const net = M.netFloatPerAccount(c);
  const gross = (c.depositBalance * c.floatYield) / 12;
  switch (c.flawType) {
    case 0:
      return {
        type: 0,
        prompt:
          "The board deck reports monthly float income per account by applying the gross deposit yield to the average balance. Identify the wrong line, then quantify: by how much does the deck OVERSTATE monthly float income per account?",
        options: [
          "Interchange is double-counted",
          "Float income ignores interest paid to customers (not netted)",
          "Subscription revenue is understated",
          "Variable cost to serve is overstated",
        ],
        correctIndex: 1,
        // Error size (gross − net), distinct from the graded netFloat cell.
        correctedValue: gross - net,
        unit: "$ / account / mo (overstatement)",
        hint: `The deck used gross float of $${gross.toFixed(2)} instead of the netted figure; report the overstatement.`,
      };
    case 1:
      return {
        type: 1,
        prompt:
          "The deck reports customer LTV as contribution divided by churn, with no discounting, and uses it in an LTV/CAC of " +
          (M.ltvUndiscounted(c) / c.cac).toFixed(2) +
          "x. Identify the flaw, then quantify: by how many DOLLARS does ignoring the time value of money overstate LTV?",
        options: [
          "LTV should use revenue, not contribution",
          "LTV ignores the time value of money (no discount rate applied)",
          "Churn should be annual, not monthly",
          "CAC should be excluded from the ratio",
        ],
        correctIndex: 1,
        // Overstatement = undiscounted − discounted, distinct from the ltvDisc cell.
        correctedValue: M.ltvUndiscounted(c) - M.ltvDiscounted(c),
        unit: "$ (LTV overstatement)",
        hint: "Compare undiscounted LTV (m/churn) with discounted LTV (m/(churn+r)); report the gap.",
      };
    default:
      return {
        type: 2,
        prompt:
          "The deck computes CAC payback as CAC divided by monthly REVENUE per account. Identify the flaw, then quantify: by how many MONTHS does that understate the true payback?",
        options: [
          "Payback should divide by contribution per account, not revenue",
          "Payback should use annual revenue",
          "Payback should add fixed opex per account",
          "Payback should be multiplied by churn",
        ],
        correctIndex: 0,
        // Understatement = correct payback (contribution) − naive payback (revenue),
        // distinct from the graded payback cell.
        correctedValue: M.paybackMonths(c) - c.cac / M.grossRevPerAccount(c),
        unit: "months (understated)",
        hint: "True payback recovers CAC from contribution; the naive version uses gross revenue. Report the difference.",
      };
  }
}

export function solve(c: CaseInputs): Solution {
  const table = M.scenarioTable(c);
  const dStar = M.optimalDelta(c);
  const valAt = (d: number) => table.find((t) => t.delta === d)!.value;

  return {
    netFloatPerAccount: M.netFloatPerAccount(c),
    interchangePerAccount: M.interchangePerAccount(c),
    grossRevPerAccount: M.grossRevPerAccount(c),
    contributionPerAccount: M.contributionPerAccount(c),
    breakEvenAccounts: M.breakEvenAccounts(c),
    lifetimeMonths: M.lifetimeMonths(c),
    ltvUndiscounted: M.ltvUndiscounted(c),
    ltvDiscounted: M.ltvDiscounted(c),
    ltvCac: M.ltvDiscounted(c) / c.cac,
    paybackMonths: M.paybackMonths(c),
    optimalDelta: dStar,
    optimalValue: valAt(dStar),
    naiveCost: valAt(dStar) - valAt(10),
    statusQuoValue: valAt(0),
    netUplift: valAt(dStar) - valAt(0) - c.implementationCost,
    elasticityBackSolve: M.elasticityThreshold(c) ?? c.elasticity,
    flaw: buildFlaw(c),
    scenarioTable: table,
  };
}
