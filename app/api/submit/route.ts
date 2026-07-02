import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { submitSchema } from "@/lib/validation";
import { loadSubmission } from "@/lib/auth-helpers";
import { generateCase } from "@/lib/engine/case";
import { grade } from "@/lib/engine/grade";
import { buildClientCase } from "@/lib/exam";
import type { Answers } from "@/lib/engine/types";
import { computeFlags, auditFormulas, percentileOf, type Telemetry } from "@/lib/review";
import { rateLimit, clientIp } from "@/lib/ratelimit";

const MIN_PERCENTILE_POP = 20; // don't show a relative percentile on a thin population

export async function POST(req: Request) {
  if (!rateLimit(`submit:${clientIp(req)}`, 20, 60_000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  const submission = await loadSubmission();
  if (!submission) return NextResponse.json({ error: "No active session" }, { status: 401 });

  // Idempotent: a second submit returns the first result, never re-grades.
  if (submission.status === "SUBMITTED") {
    return NextResponse.json({
      ok: true,
      autoScore: submission.autoScore,
      bonus: submission.bonusScore,
      percentile: submission.percentile,
    });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const parsed = submitSchema.safeParse(body ?? {});
  const data = parsed.success ? parsed.data : {};

  // Server-authoritative deadline: once past it, grade ONLY the last autosaved
  // state — a late payload cannot smuggle in work done after time expired.
  const past = Date.now() > submission.deadlineAt.getTime() + 2000;

  const prev = (submission.answers as Record<string, unknown>) ?? {};
  const cells = past
    ? ((prev.cells as Record<string, number>) ?? {}) as Answers
    : ({ ...((prev.cells as Record<string, number>) ?? {}), ...(data.answers ?? {}) } as Answers);
  const formulas = past
    ? ((prev.formulas as Record<string, string>) ?? {})
    : { ...((prev.formulas as Record<string, string>) ?? {}), ...(data.formulas ?? {}) };
  const scratch = past
    ? ((prev.scratch as Record<string, string>) ?? {})
    : { ...((prev.scratch as Record<string, string>) ?? {}), ...(data.scratch ?? {}) };

  let inputs;
  try {
    inputs = generateCase(Number(submission.seed));
  } catch {
    return NextResponse.json({ error: "Could not score your submission. Please contact us." }, { status: 500 });
  }
  const result = grade(inputs, cells);

  const submittedAt = new Date();
  const telemetry = (data.telemetry ?? (submission.telemetry as Telemetry | null)) as Telemetry | null;
  // "Show your work" integrity check: re-derive each numeric cell from the
  // candidate's own formulas against their seeded inputs (review-only signal).
  const audit = auditFormulas(buildClientCase(inputs).vars, cells, formulas);
  const flags = {
    ...computeFlags({
      startedAt: submission.startedAt,
      submittedAt,
      deadlineAt: submission.deadlineAt,
      telemetry,
    }),
    ...audit,
  };

  // Percentile vs prior submitted scores.
  const others = await prisma.submission.findMany({
    where: { status: "SUBMITTED" },
    select: { autoScore: true },
  });
  const population = others.map((o) => o.autoScore ?? 0);
  const percentile = population.length >= MIN_PERCENTILE_POP ? percentileOf(result.total, population) : null;

  await prisma.submission.update({
    where: { id: submission.id },
    data: {
      status: "SUBMITTED",
      submittedAt,
      answers: { cells, formulas, scratch } as Prisma.InputJsonValue,
      judgmentText: past ? submission.judgmentText : (data.judgmentText ?? submission.judgmentText),
      autoScore: result.total,
      bonusScore: result.bonus,
      subScores: result.parts as unknown as Prisma.InputJsonValue,
      cellGrades: result.cells as unknown as Prisma.InputJsonValue,
      telemetry: (telemetry ?? undefined) as Prisma.InputJsonValue | undefined,
      flags: flags as unknown as Prisma.InputJsonValue,
      percentile,
      currentPart: 5,
    },
  });

  return NextResponse.json({ ok: true, autoScore: result.total, bonus: result.bonus, percentile });
}
