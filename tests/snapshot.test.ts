import { describe, it, expect } from "vitest";
import snapshot from "./fixtures/seed-snapshot.json";
import { generateCase } from "@/lib/engine/case";
import { solve } from "@/lib/engine/solve";

/**
 * Locks the engine output for a set of fixed seeds. If any change shifts a
 * candidate's inputs or answers, this fails loudly — protecting candidates who
 * already started under a previous engine version. Regenerate intentionally
 * only when bumping CASE_VERSION/ENGINE_VERSION.
 */
describe("engine snapshot", () => {
  for (const entry of snapshot as Array<{ seed: number; inputs: unknown; solution: unknown }>) {
    it(`seed ${entry.seed} is stable`, () => {
      const inputs = generateCase(entry.seed);
      expect(inputs).toEqual(entry.inputs);
      expect(solve(inputs)).toEqual(entry.solution);
    });
  }
});
