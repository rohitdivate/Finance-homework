import { describe, it, expect } from "vitest";
import { auditFormulas } from "@/lib/review";
import { buildClientCase } from "@/lib/exam";
import { generateCase } from "@/lib/engine/case";
import { solve } from "@/lib/engine/solve";
import type { Answers } from "@/lib/engine/types";

describe("auditFormulas (show-your-work integrity)", () => {
  const c = generateCase(12345);
  const vars = buildClientCase(c).vars;
  const s = solve(c);

  it("does NOT flag worksheet-derived Part-3 cells or the Part-3 delta helper", () => {
    const cells: Answers = {
      // honest formula cell
      netFloat: s.netFloatPerAccount,
      // worksheet outputs + helper — bare numbers are expected here
      optimalValue: s.optimalValue,
      naiveCost: s.naiveCost,
      netUplift: s.netUplift,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      scenarioDelta: s.optimalDelta as any,
      // the "quantify the error" cell (multi-step, often calculator) — not audited
      flawCorrected: s.flaw.correctedValue,
    };
    const formulas = { netFloat: "=deposit*(floatYield-interestPaid)/12", scenarioDelta: String(s.optimalDelta) };
    const audit = auditFormulas(vars, cells, formulas);
    expect(audit.noFormulaCells).toEqual([]);
    expect(audit.inconsistentCells).toEqual([]);
  });

  it("flags a Part-1/2 cell submitted as a bare number (no work shown)", () => {
    const audit = auditFormulas(vars, { contribution: s.contributionPerAccount } as Answers, {});
    expect(audit.noFormulaCells).toContain("contribution");
  });

  it("flags a formula that does not reproduce the submitted number", () => {
    const audit = auditFormulas(
      vars,
      { payback: 999 } as Answers,
      { payback: "=cac/churn" }, // wrong formula, wrong value
    );
    expect(audit.inconsistentCells).toContain("payback");
  });
});
