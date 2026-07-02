import { tryEval } from "./formula";
import type { Answers } from "./engine/types";

/**
 * Computes human-review flags from (untrusted) telemetry + (trusted) server
 * timing. Flags never affect the score — they only surface signal to the
 * recruiter for a human read.
 */
export interface Telemetry {
  blurCount?: number;
  pasteBlocked?: number;
  copyBlocked?: number;
  fullscreenExits?: number;
  clientElapsedMs?: number;
  partTimings?: Record<string, number>;
}

export interface ReviewFlags {
  late: boolean;
  veryFast: boolean;
  highBlur: boolean;
  pasteAttempts: boolean;
  manyFullscreenExits: boolean;
  serverElapsedMin: number;
  blurCount: number;
  pasteBlocked: number;
  fullscreenExits: number;
}

export function computeFlags(opts: {
  startedAt: Date;
  submittedAt: Date;
  deadlineAt: Date;
  telemetry?: Telemetry | null;
}): ReviewFlags {
  const t = opts.telemetry ?? {};
  const serverElapsedMin = (opts.submittedAt.getTime() - opts.startedAt.getTime()) / 60000;
  return {
    late: opts.submittedAt.getTime() > opts.deadlineAt.getTime() + 1000,
    veryFast: serverElapsedMin < 18,
    highBlur: (t.blurCount ?? 0) > 25,
    pasteAttempts: (t.pasteBlocked ?? 0) > 3,
    manyFullscreenExits: (t.fullscreenExits ?? 0) > 6,
    serverElapsedMin: Math.round(serverElapsedMin * 10) / 10,
    blurCount: t.blurCount ?? 0,
    pasteBlocked: t.pasteBlocked ?? 0,
    fullscreenExits: t.fullscreenExits ?? 0,
  };
}

/**
 * Cells where a single formula over the seeded inputs is the natural way to
 * show work — Parts 1 & 2. We audit ONLY these. Part-3 values come out of the
 * roll-forward worksheet (a 24-month projection, not one expression), Part-3
 * helper cells (scenarioDelta/Churn/Contrib) are picker/scratch state, the
 * selects are pickers, and the Part-4 "quantify the error" cell is a multi-step
 * difference candidates often compute in the calculator — so a bare number in
 * any of those is expected and must not read as "no work".
 */
const AUDIT_KEYS = new Set([
  "netFloat",
  "interchange",
  "grossRev",
  "contribution",
  "breakEven",
  "lifetime",
  "ltvUndisc",
  "ltvDisc",
  "ltvCac",
  "payback",
]);

export interface FormulaAudit {
  /** Correct-shaped numeric cells submitted as a bare literal (no shown work). */
  noFormulaCells: string[];
  /** Cells whose stored formula does NOT reproduce the submitted number
   *  (tampering or an out-of-band API submission that skipped the UI). */
  inconsistentCells: string[];
}

/**
 * Server-side "show your work" check: re-evaluate each numeric cell's stored
 * formula against the candidate's own seeded inputs and confirm it reproduces
 * the submitted number. Makes formulas load-bearing — a bare number pasted
 * from an LLM (or POSTed straight to the API) leaves a visible trace. Review
 * signal only; never changes the score.
 */
export function auditFormulas(
  vars: Record<string, number>,
  cells: Answers,
  formulas: Record<string, string>,
): FormulaAudit {
  const noFormulaCells: string[] = [];
  const inconsistentCells: string[] = [];
  for (const key of AUDIT_KEYS) {
    const val = cells[key as keyof typeof cells];
    if (typeof val !== "number" || !Number.isFinite(val)) continue;
    const f = (formulas[key] ?? "").trim();
    const isExpression = /[a-zA-Z]/.test(f); // references a seeded input by name
    if (!isExpression) {
      noFormulaCells.push(key);
      continue;
    }
    const got = tryEval(f, vars);
    const tol = Math.max(0.01, Math.abs(val) * 0.001);
    if (got === null || Math.abs(got - val) > tol) inconsistentCells.push(key);
  }
  return { noFormulaCells, inconsistentCells };
}

/** Percentile of `score` within the population of submitted scores (0..100). */
export function percentileOf(score: number, population: number[]): number {
  if (population.length === 0) return 100;
  const below = population.filter((s) => s < score).length;
  return Math.round((below / population.length) * 100);
}
