import { describe, it, expect } from "vitest";
import { evalFormula, tryEval } from "@/lib/formula";

describe("formula evaluator", () => {
  const v = { price: 20, spend: 2000, icRate: 0.011, deposit: 8000, floatYield: 0.05, interestPaid: 0.02 };

  it("evaluates arithmetic with precedence", () => {
    expect(evalFormula("2 + 3 * 4")).toBe(14);
    expect(evalFormula("(2 + 3) * 4")).toBe(20);
    expect(evalFormula("2 ^ 10")).toBe(1024);
    expect(evalFormula("-5 + 2")).toBe(-3);
    expect(evalFormula("10 / 4")).toBe(2.5);
  });

  it("handles leading = and whitespace", () => {
    expect(evalFormula("  = 1 + 1 ")).toBe(2);
  });

  it("resolves variables (case-insensitive)", () => {
    expect(evalFormula("spend * icRate", v)).toBeCloseTo(22, 9);
    expect(evalFormula("PRICE + 5", v)).toBe(25);
    expect(evalFormula("deposit * (floatYield - interestPaid) / 12", v)).toBeCloseTo(20, 9);
  });

  it("right-associates exponent", () => {
    expect(evalFormula("2 ^ 3 ^ 2")).toBe(512);
  });

  it("returns null on invalid input via tryEval", () => {
    expect(tryEval("")).toBeNull();
    expect(tryEval("1 +")).toBeNull();
    expect(tryEval("(1 + 2")).toBeNull();
    expect(tryEval("foo + 1")).toBeNull();
    expect(tryEval("1 ; drop table")).toBeNull();
  });

  it("never executes code (no eval escape)", () => {
    expect(tryEval("process.exit(1)")).toBeNull();
    expect(tryEval("globalThis")).toBeNull();
  });
});
