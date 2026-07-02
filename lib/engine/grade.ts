/**
 * Deterministic, server-side grading. Intermediate cells use rounding-safe
 * tolerance bands so an honest candidate never fails on precision. The Part-3
 * chosen delta and the Part-4 flaw choice are graded on exact match.
 */
import type { CaseInputs, Answers, AnswerKey, GradeResult, CellGrade } from "./types";
import { solve } from "./solve";
import { CASE_VERSION } from "./case";

export const ENGINE_VERSION = "engine-1.1.0";

interface CellSpec {
  key: AnswerKey;
  expected: number;
  weight: number;
  mode: "tol" | "exact";
  relTol?: number;
  absTol?: number;
  part: 1 | 2 | 3 | 4;
  bonus?: boolean;
  /** Only award credit if the candidate's optimalDelta is also correct. The
   * guaranteed scenario separation (~0.4%) is narrower than the value tolerance,
   * so the runner-up Δ's value would otherwise fall inside the band — meaning a
   * wrong Δ could still earn the value points. Gating closes that hole. */
  requiresDelta?: boolean;
}

function within(got: number, expected: number, relTol: number, absTol: number): boolean {
  const diff = Math.abs(got - expected);
  return diff <= absTol || diff <= Math.abs(expected) * relTol;
}

export function buildCellSpecs(c: CaseInputs): CellSpec[] {
  const s = solve(c);
  return [
    // Part 1 — unit contribution (20)
    { key: "netFloat", expected: s.netFloatPerAccount, weight: 5, mode: "tol", relTol: 0.015, absTol: 0.05, part: 1 },
    { key: "interchange", expected: s.interchangePerAccount, weight: 4, mode: "tol", relTol: 0.015, absTol: 0.05, part: 1 },
    { key: "grossRev", expected: s.grossRevPerAccount, weight: 4, mode: "tol", relTol: 0.015, absTol: 0.05, part: 1 },
    { key: "contribution", expected: s.contributionPerAccount, weight: 4, mode: "tol", relTol: 0.015, absTol: 0.05, part: 1 },
    { key: "breakEven", expected: s.breakEvenAccounts, weight: 3, mode: "tol", relTol: 0.02, absTol: 50, part: 1 },
    // Part 2 — LTV / CAC / payback (20)
    { key: "lifetime", expected: s.lifetimeMonths, weight: 3, mode: "tol", relTol: 0.015, absTol: 0.2, part: 2 },
    { key: "ltvUndisc", expected: s.ltvUndiscounted, weight: 4, mode: "tol", relTol: 0.015, absTol: 1, part: 2 },
    { key: "ltvDisc", expected: s.ltvDiscounted, weight: 5, mode: "tol", relTol: 0.015, absTol: 1, part: 2 },
    { key: "ltvCac", expected: s.ltvCac, weight: 4, mode: "tol", relTol: 0.02, absTol: 0.05, part: 2 },
    { key: "payback", expected: s.paybackMonths, weight: 4, mode: "tol", relTol: 0.02, absTol: 0.2, part: 2 },
    // Part 3 — pricing decision (40 core + 10 bonus)
    { key: "optimalDelta", expected: s.optimalDelta, weight: 16, mode: "exact", part: 3 },
    { key: "optimalValue", expected: s.optimalValue, weight: 12, mode: "tol", relTol: 0.02, absTol: 1000, part: 3, requiresDelta: true },
    { key: "naiveCost", expected: s.naiveCost, weight: 12, mode: "tol", relTol: 0.04, absTol: 1000, part: 3, requiresDelta: true },
    { key: "netUplift", expected: s.netUplift, weight: 10, mode: "tol", relTol: 0.03, absTol: 1500, part: 3, bonus: true, requiresDelta: true },
    // Part 4 — spot & quantify the flaw (20)
    { key: "flawChoice", expected: s.flaw.correctIndex, weight: 8, mode: "exact", part: 4 },
    { key: "flawCorrected", expected: s.flaw.correctedValue, weight: 12, mode: "tol", relTol: 0.02, absTol: 0.05, part: 4 },
  ];
}

export function grade(c: CaseInputs, answers: Answers): GradeResult {
  const specs = buildCellSpecs(c);
  const cells: CellGrade[] = [];
  const parts = { p1: 0, p2: 0, p3: 0, p4: 0 };
  let total = 0;
  let bonus = 0;

  // Did the candidate pick the correct optimal Δ? Value cells depend on it.
  const deltaSpec = specs.find((sp) => sp.key === "optimalDelta")!;
  const deltaAns = answers.optimalDelta;
  const deltaCorrect =
    typeof deltaAns === "number" &&
    Number.isFinite(deltaAns) &&
    Math.round(deltaAns) === Math.round(deltaSpec.expected);

  for (const spec of specs) {
    const got = answers[spec.key];
    const has = typeof got === "number" && Number.isFinite(got);
    let correct = false;
    if (has) {
      const matches =
        spec.mode === "exact"
          ? Math.round(got) === Math.round(spec.expected)
          : within(got, spec.expected, spec.relTol ?? 0.015, spec.absTol ?? 0.05);
      correct = matches && (!spec.requiresDelta || deltaCorrect);
    }
    const credit = correct ? spec.weight : 0;
    cells.push({
      key: spec.key,
      got: has ? (got as number) : null,
      expected: spec.expected,
      correct,
      credit,
      weight: spec.weight,
    });
    if (spec.bonus) {
      bonus += credit;
    } else {
      total += credit;
      parts[`p${spec.part}` as keyof typeof parts] += credit;
    }
  }

  return {
    total: Math.round(total * 10) / 10,
    bonus: Math.round(bonus * 10) / 10,
    parts,
    cells,
    caseVersion: CASE_VERSION,
    engineVersion: ENGINE_VERSION,
  };
}
