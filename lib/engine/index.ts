/** Public engine API. */
export * from "./types";
export { deriveSeed, normalizeEmail } from "./seed";
export { generateCase, CASE_VERSION } from "./case";
export { solve } from "./solve";
export { grade, buildCellSpecs, ENGINE_VERSION } from "./grade";
export {
  DELTAS,
  PROJECTION_MONTHS,
  scenarioValue,
  scenarioTable,
} from "./math";

import { deriveSeed } from "./seed";
import { generateCase } from "./case";
import { solve } from "./solve";

/** Convenience: email + secret → case inputs. */
export function caseForEmail(email: string, secret: string) {
  return generateCase(deriveSeed(email, secret));
}

/** Convenience: email + secret → full solution. */
export function solveForEmail(email: string, secret: string) {
  return solve(generateCase(deriveSeed(email, secret)));
}
