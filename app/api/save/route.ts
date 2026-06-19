import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { saveSchema } from "@/lib/validation";
import { loadSubmission } from "@/lib/auth-helpers";
import { rateLimit, clientIp } from "@/lib/ratelimit";

/** Debounced autosave of in-progress answers, formulas, scratch + telemetry. */
export async function POST(req: Request) {
  if (!rateLimit(`save:${clientIp(req)}`, 120, 60_000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }
  const submission = await loadSubmission();
  if (!submission) return NextResponse.json({ error: "No active session" }, { status: 401 });
  if (submission.status === "SUBMITTED") return NextResponse.json({ ok: true, locked: true });
  // After the deadline, answers are frozen — stop persisting new edits.
  if (Date.now() > submission.deadlineAt.getTime() + 2000) {
    return NextResponse.json({ ok: true, locked: true });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const parsed = saveSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid payload" }, { status: 400 });

  const prev = (submission.answers as Record<string, unknown>) ?? {};
  const merged = {
    ...prev,
    ...(parsed.data.answers ? { cells: parsed.data.answers } : {}),
    ...(parsed.data.formulas ? { formulas: parsed.data.formulas } : {}),
    ...(parsed.data.scratch ? { scratch: parsed.data.scratch } : {}),
  };

  await prisma.submission.update({
    where: { id: submission.id },
    data: {
      answers: merged,
      judgmentText: parsed.data.judgmentText ?? submission.judgmentText,
      currentPart: Math.max(submission.currentPart, parsed.data.currentPart ?? submission.currentPart),
      telemetry: parsed.data.telemetry ?? submission.telemetry ?? undefined,
    },
  });

  return NextResponse.json({ ok: true });
}
