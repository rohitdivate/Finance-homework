/** Per-candidate seeded inputs for the Meridian SMB neobank case. */
export interface CaseInputs {
  startAccounts: number; // active SMB accounts at t0
  subPrice: number; // monthly subscription price, $
  depositBalance: number; // avg deposit balance per account, $
  floatYield: number; // annual APY Meridian earns on deposits (decimal)
  interestPaid: number; // annual interest paid to customers (decimal)
  cardSpend: number; // card spend per account per month, $
  interchangeRate: number; // net interchange rate (decimal)
  baseChurn: number; // base monthly logo churn (decimal)
  cac: number; // customer acquisition cost, $
  varCost: number; // variable cost to serve per account per month, $
  fixedOpex: number; // monthly fixed opex, $ total
  grossAdds: number; // gross new accounts added per month
  elasticity: number; // convex churn coefficient (added churn = elasticity·Δ²)
  monthlyDiscount: number; // monthly discount rate (decimal)
  implementationCost: number; // one-time $ cost to roll out a price increase
  flawType: number; // which Part-4 flaw this candidate sees (0..2)
}

export interface ScenarioPoint {
  delta: number;
  value: number;
}

export interface Flaw {
  type: number;
  prompt: string;
  options: string[];
  correctIndex: number;
  correctedValue: number;
  unit: string;
  hint: string;
}

export interface Solution {
  netFloatPerAccount: number;
  interchangePerAccount: number;
  grossRevPerAccount: number;
  contributionPerAccount: number;
  breakEvenAccounts: number;
  lifetimeMonths: number;
  ltvUndiscounted: number;
  ltvDiscounted: number;
  ltvCac: number;
  paybackMonths: number;
  optimalDelta: number;
  optimalValue: number; // discounted 24-mo cumulative contribution at optimum
  naiveCost: number; // optimalValue - value at delta=$10 (the naive max-price choice)
  statusQuoValue: number; // discounted 24-mo contribution at delta=$0
  netUplift: number; // (optimalValue - statusQuoValue) - implementationCost
  elasticityBackSolve: number; // churn elasticity at which Δ* drops one notch
  flaw: Flaw;
  scenarioTable: ScenarioPoint[];
}

/** Flat map of candidate numeric answers, keyed by cell id. */
export type Answers = Partial<Record<AnswerKey, number>>;

export type AnswerKey =
  | "netFloat"
  | "interchange"
  | "grossRev"
  | "contribution"
  | "breakEven"
  | "lifetime"
  | "ltvUndisc"
  | "ltvDisc"
  | "ltvCac"
  | "payback"
  | "optimalDelta"
  | "optimalValue"
  | "naiveCost"
  | "netUplift"
  | "flawChoice"
  | "flawCorrected";

export interface CellGrade {
  key: AnswerKey;
  got: number | null;
  expected: number;
  correct: boolean;
  credit: number; // 0..weight
  weight: number;
}

export interface GradeResult {
  total: number; // 0..100 (auto-graded)
  bonus: number; // stretch points (elasticity back-solve)
  parts: { p1: number; p2: number; p3: number; p4: number };
  cells: CellGrade[];
  caseVersion: string;
  engineVersion: string;
}
