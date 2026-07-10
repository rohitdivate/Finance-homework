import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { startSchema } from "@/lib/validation";
import { env } from "@/lib/env";
import { deriveSeed, normalizeEmail } from "@/lib/engine/seed";
import { CASE_VERSION } from "@/lib/engine/case";
import { ENGINE_VERSION } from "@/lib/engine/grade";
import { randomToken } from "@/lib/crypto";
import { setCandidateCookie, tokenHash, readCandidateSession } from "@/lib/session";
import { rateLimit, clientIp } from "@/lib/ratelimit";
import { EXAM_DURATION_MIN } from "@/lib/exam";

export async function POST(req: Request) {
  if (!rateLimit(`start:${clientIp(req)}`, 10, 60_000)) {
    return NextResponse.json({ error: "Too many requests. Please wait a moment." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const parsed = startSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please complete all required fields and consents." }, { status: 400 });
  }
  const { name, email, source, utm } = parsed.data;
  const normEmail = normalizeEmail(email);

  // Block re-takes; resume in-progress sessions.
  const existing = await prisma.candidate.findUnique({ where: { email: normEmail }, include: { submission: true } });
  if (existing?.submission?.status === "SUBMITTED") {
    return NextResponse.json(
      { error: "This email has already completed the assessment." },
      { status: 409 },
    );
  }

  // Anti-hijack: if an in-progress exam already has saved work, only let the
  // holder of the matching session cookie rotate its token. Otherwise anyone
  // who knows the email could POST /start and overwrite/sabotage the work.
  if (existing?.submission?.status === "STARTED") {
    const sub = existing.submission;
    const answers = (sub.answers as Record<string, unknown> | null) ?? {};
    const cells = (answers.cells as Record<string, unknown>) ?? {};
    const formulas = (answers.formulas as Record<string, unknown>) ?? {};
    const hasWork =
      sub.currentPart > 1 || Object.keys(cells).length > 0 || Object.keys(formulas).length > 0;
    if (hasWork) {
      const sess = await readCandidateSession();
      const owns = sess?.submissionId === sub.id && sub.sessionTokenHash === tokenHash(sess.token);
      if (!owns) {
        return NextResponse.json(
          {
            error:
              "An assessment is already in progress for this email. Resume it on the device you started on, or contact us for help.",
          },
          { status: 409 },
        );
      }
    }
  }

  const seed = deriveSeed(normEmail, env.serverSecret());
  const token = randomToken();
  const deadlineAt = new Date(Date.now() + EXAM_DURATION_MIN * 60_000);

  const candidate = await prisma.candidate.upsert({
    where: { email: normEmail },
    create: { name, email: normEmail, source, utm: utm ?? undefined, consentAt: new Date() },
    update: { name, source, utm: utm ?? undefined, consentAt: new Date() },
  });

  let submission = existing?.submission ?? null;
  if (submission) {
    submission = await prisma.submission.update({
      where: { id: submission.id },
      data: { sessionTokenHash: tokenHash(token) },
    });
  } else {
    submission = await prisma.submission.create({
      data: {
        candidateId: candidate.id,
        seed: BigInt(seed),
        caseVersion: CASE_VERSION,
        engineVersion: ENGINE_VERSION,
        sessionTokenHash: tokenHash(token),
        deadlineAt,
      },
    });
  }

  await setCandidateCookie(submission.id, token);
  return NextResponse.json({ ok: true, deadlineAt: submission.deadlineAt.toISOString() });
}
