import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { submitSchema } from "@/lib/validation";
import { loadSubmission } from "@/lib/auth-helpers";
import { generateCase } from "@/lib/engine/case";
import { grade } from "@/lib/engine/grade";
import type { Answers } from "@/lib/engine/types";
import { computeFlags, percentileOf, type Telemetry } from "@/lib/review";

export async function POST(req: Request) {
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

  const prev = (submission.answers as Record<string, unknown>) ?? {};
  const cells = { ...((prev.cells as Record<string, number>) ?? {}), ...(data.answers ?? {}) } as Answers;
  const formulas = { ...((prev.formulas as Record<string, string>) ?? {}), ...(data.formulas ?? {}) };
  const scratch = { ...((prev.scratch as Record<string, string>) ?? {}), ...(data.scratch ?? {}) };

  const inputs = generateCase(Number(submission.seed));
  const result = grade(inputs, cells);

  const submittedAt = new Date();
  const telemetry = (data.telemetry ?? (submission.telemetry as Telemetry | null)) as Telemetry | null;
  const flags = computeFlags({
    startedAt: submission.startedAt,
    submittedAt,
    deadlineAt: submission.deadlineAt,
    telemetry,
  });

  // Percentile vs prior submitted scores.
  const others = await prisma.submission.findMany({
    where: { status: "SUBMITTED" },
    select: { autoScore: true },
  });
  const population = others.map((o) => o.autoScore ?? 0);
  const percentile = percentileOf(result.total, population);

  await prisma.submission.update({
    where: { id: submission.id },
    data: {
      status: "SUBMITTED",
      submittedAt,
      answers: { cells, formulas, scratch } as Prisma.InputJsonValue,
      judgmentText: data.judgmentText ?? submission.judgmentText,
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
