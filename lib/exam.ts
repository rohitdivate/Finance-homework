import type { CaseInputs, AnswerKey } from "./engine/types";
import { solve } from "./engine/solve";
import { fmtUSD, fmtNum, fmtPct } from "./utils";

export const EXAM_DURATION_MIN = 120;
export const DELTA_OPTIONS = [0, 2, 4, 6, 8, 10];

export type CellKind = "currency" | "currency0" | "number" | "percent" | "ratio" | "months" | "select";

export interface CellDef {
  key: AnswerKey;
  label: string;
  unit: string;
  kind: CellKind;
  bonus?: boolean;
  options?: { value: number; label: string }[];
}

export interface PartDef {
  id: number;
  title: string;
  estMinutes: number;
  intro: string;
  cells: CellDef[];
  flaw?: boolean;
  judgment?: boolean;
}

export interface DisplayInput {
  key: string; // formula variable name
  label: string;
  value: number; // raw value for formula evaluation
  display: string;
  note?: string;
}

export interface ClientCase {
  vars: Record<string, number>;
  inputs: DisplayInput[];
  flaw: { prompt: string; options: string[]; unit: string };
}

/** Maps engine inputs to candidate-facing variable names + formatted display. */
export function buildClientCase(c: CaseInputs): ClientCase {
  const inputs: DisplayInput[] = [
    { key: "accounts", label: "Active SMB accounts (today)", value: c.startAccounts, display: fmtNum(c.startAccounts) },
    { key: "price", label: "Monthly subscription price", value: c.subPrice, display: fmtUSD(c.subPrice, 0) },
    { key: "deposit", label: "Avg deposit balance / account", value: c.depositBalance, display: fmtUSD(c.depositBalance, 0) },
    { key: "floatYield", label: "Float yield earned (APY)", value: c.floatYield, display: fmtPct(c.floatYield, 2) },
    { key: "interestPaid", label: "Interest paid to customers (APY)", value: c.interestPaid, display: fmtPct(c.interestPaid, 2) },
    { key: "spend", label: "Card spend / account / month", value: c.cardSpend, display: fmtUSD(c.cardSpend, 0) },
    { key: "icRate", label: "Net interchange rate", value: c.interchangeRate, display: fmtPct(c.interchangeRate, 2) },
    { key: "churn", label: "Base monthly logo churn", value: c.baseChurn, display: fmtPct(c.baseChurn, 1) },
    { key: "cac", label: "Customer acquisition cost (CAC)", value: c.cac, display: fmtUSD(c.cac, 0) },
    { key: "varCost", label: "Variable cost to serve / account / mo", value: c.varCost, display: fmtUSD(c.varCost, 2) },
    { key: "fixedOpex", label: "Fixed operating cost / month", value: c.fixedOpex, display: fmtUSD(c.fixedOpex, 0) },
    { key: "adds", label: "Gross new accounts / month", value: c.grossAdds, display: fmtNum(c.grossAdds) },
    { key: "discount", label: "Monthly discount rate", value: c.monthlyDiscount, display: fmtPct(c.monthlyDiscount, 2) },
    {
      key: "elasticity",
      label: "Churn price-resistance",
      value: c.elasticity,
      display: c.elasticity.toFixed(6),
      note: "added monthly churn = elasticity × Δ²",
    },
    {
      key: "rolloutCost",
      label: "One-time price-change rollout cost",
      value: c.implementationCost,
      display: fmtUSD(c.implementationCost, 0),
    },
  ];
  const vars: Record<string, number> = {};
  for (const i of inputs) vars[i.key] = i.value;

  const flaw = solve(c).flaw;
  return { vars, inputs, flaw: { prompt: flaw.prompt, options: flaw.options, unit: flaw.unit } };
}

export const PARTS: PartDef[] = [
  {
    id: 1,
    title: "Unit economics",
    estMinutes: 15,
    intro:
      "Build Meridian's per-account monthly economics. Net float income is earned on deposits at the float yield, **net of interest paid to customers**: balance × (float yield − interest paid) ÷ 12. Contribution is total revenue per account less the variable cost to serve. Break-even is the number of active accounts whose contribution covers fixed operating cost.",
    cells: [
      { key: "netFloat", label: "Net float income / account / month", unit: "$", kind: "currency" },
      { key: "interchange", label: "Interchange revenue / account / month", unit: "$", kind: "currency" },
      { key: "grossRev", label: "Total revenue / account / month", unit: "$", kind: "currency" },
      { key: "contribution", label: "Contribution / account / month", unit: "$", kind: "currency" },
      { key: "breakEven", label: "Break-even active accounts", unit: "accounts", kind: "currency0" },
    ],
  },
  {
    id: 2,
    title: "LTV, CAC & payback",
    estMinutes: 15,
    intro:
      "Expected lifetime is 1 ÷ monthly churn. Use the churn-perpetuity convention: **undiscounted LTV = contribution ÷ churn**, and **discounted LTV = contribution ÷ (churn + monthly discount rate)**. Compute LTV/CAC using the *discounted* LTV. Payback is CAC ÷ monthly contribution.",
    cells: [
      { key: "lifetime", label: "Expected customer lifetime", unit: "months", kind: "months" },
      { key: "ltvUndisc", label: "Undiscounted LTV", unit: "$", kind: "currency0" },
      { key: "ltvDisc", label: "Discounted LTV", unit: "$", kind: "currency0" },
      { key: "ltvCac", label: "LTV / CAC (discounted)", unit: "x", kind: "ratio" },
      { key: "payback", label: "CAC payback", unit: "months", kind: "months" },
    ],
  },
  {
    id: 3,
    title: "The pricing decision",
    estMinutes: 50,
    intro:
      "Meridian may raise the subscription price by Δ ∈ {$0, $2, $4, $6, $8, $10}. Higher price lifts contribution by exactly Δ per account, but **price resistance is convex**: monthly churn becomes base + elasticity × Δ². Project the account base forward for **24 months** using accountsₜ = accountsₜ₋₁ × (1 − churn) + gross adds (t = 1…24), and value the stream as the **discounted** cumulative contribution Σ (accountsₜ × contributionΔ) ÷ (1 + discount)ᵗ. Choose the Δ that maximizes it. Then compute **the difference between your optimal Δ's discounted 24-month contribution and the value at Δ=$10** (the cost of the naive max-price call). (Stretch) The change carries a **one-time rollout cost**; report the **net value of moving to your optimal Δ versus status quo (Δ=$0), after that cost** — and consider whether it's even worth doing.",
    cells: [
      {
        key: "optimalDelta",
        label: "Optimal price increase Δ",
        unit: "$",
        kind: "select",
        options: DELTA_OPTIONS.map((d) => ({ value: d, label: `$${d}` })),
      },
      { key: "optimalValue", label: "Discounted 24-mo contribution at optimum", unit: "$", kind: "currency0" },
      { key: "naiveCost", label: "Optimum minus the value at Δ=$10", unit: "$", kind: "currency0" },
      { key: "netUplift", label: "Net value of optimal Δ vs status quo, after rollout cost", unit: "$", kind: "currency0", bonus: true },
    ],
  },
  {
    id: 4,
    title: "Spot the flaw",
    estMinutes: 15,
    intro:
      "A board deck reports a figure incorrectly. Identify the flaw and provide the corrected value for your case.",
    cells: [
      { key: "flawChoice", label: "Which line is wrong?", unit: "", kind: "select" },
      { key: "flawCorrected", label: "Corrected value", unit: "", kind: "currency" },
    ],
    flaw: true,
  },
  {
    id: 5,
    title: "Defend your call",
    estMinutes: 10,
    intro:
      "Your CEO reviews your Part 3 recommendation and says: “I don't believe the churn elasticity — defend your recommendation or revise it.” In a few sentences, make your case using your own numbers. Reference the magnitudes that matter and what would change your mind. (This answer is read by a human, not auto-graded.)",
    cells: [],
    judgment: true,
  },
];

export function partById(id: number): PartDef | undefined {
  return PARTS.find((p) => p.id === id);
}
