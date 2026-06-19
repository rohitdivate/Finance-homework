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

/** Percentile of `score` within the population of submitted scores (0..100). */
export function percentileOf(score: number, population: number[]): number {
  if (population.length === 0) return 100;
  const below = population.filter((s) => s < score).length;
  return Math.round((below / population.length) * 100);
}
