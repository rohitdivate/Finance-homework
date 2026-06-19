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
          "The board deck reports monthly float income per account by applying the gross deposit yield to the average balance. Which line is wrong, and what is the corrected monthly net float income per account?",
        options: [
          "Interchange is double-counted",
          "Float income ignores interest paid to customers (not netted)",
          "Subscription revenue is understated",
          "Variable cost to serve is overstated",
        ],
        correctIndex: 1,
        correctedValue: net,
        unit: "$ per account / month",
        hint: `The deck used gross float of $${gross.toFixed(2)}; the correct figure nets interest paid to customers.`,
      };
    case 1:
      return {
        type: 1,
        prompt:
          "The deck reports customer LTV as contribution divided by churn, with no discounting, and uses it in an LTV/CAC of " +
          (M.ltvUndiscounted(c) / c.cac).toFixed(2) +
          "x. Which is the flaw, and what is the corrected (discounted) LTV?",
        options: [
          "LTV should use revenue, not contribution",
          "LTV ignores the time value of money (no discount rate applied)",
          "Churn should be annual, not monthly",
          "CAC should be excluded from the ratio",
        ],
        correctIndex: 1,
        correctedValue: M.ltvDiscounted(c),
        unit: "$ LTV",
        hint: "Discounted churn-perpetuity LTV = contribution / (churn + monthly discount rate).",
      };
    default:
      return {
        type: 2,
        prompt:
          "The deck computes CAC payback as CAC divided by monthly revenue per account. Which is the flaw, and what is the corrected payback in months?",
        options: [
          "Payback should divide by contribution per account, not revenue",
          "Payback should use annual revenue",
          "Payback should add fixed opex per account",
          "Payback should be multiplied by churn",
        ],
        correctIndex: 0,
        correctedValue: M.paybackMonths(c),
        unit: "months",
        hint: "Payback must recover CAC from contribution (net of cost to serve), not gross revenue.",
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
    flaw: buildFlaw(c),
    scenarioTable: table,
  };
}
