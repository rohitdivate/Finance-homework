import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { loadSubmission } from "@/lib/auth-helpers";
import { completeSchema } from "@/lib/validation";
import { sniffResume, storeResume, MAX_RESUME_BYTES } from "@/lib/storage";
import { rateLimit, clientIp } from "@/lib/ratelimit";

/** Captures LinkedIn + resume after submission (gates the result/badge). */
export async function POST(req: Request) {
  if (!rateLimit(`complete:${clientIp(req)}`, 12, 60_000)) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }
  const submission = await loadSubmission();
  if (!submission) return NextResponse.json({ error: "No active session" }, { status: 401 });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload" }, { status: 400 });
  }

  const parsed = completeSchema.safeParse({ linkedinUrl: form.get("linkedinUrl") });
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid LinkedIn URL" }, { status: 400 });
  }

  const file = form.get("resume");
  let resumeKey = submission.candidate.resumeKey ?? undefined;
  if (file && file instanceof File && file.size > 0) {
    if (file.size > MAX_RESUME_BYTES) {
      return NextResponse.json({ error: "Resume must be under 5 MB." }, { status: 400 });
    }
    const buf = Buffer.from(await file.arrayBuffer());
    const ext = sniffResume(buf);
    if (!ext) {
      return NextResponse.json({ error: "Please upload a PDF or DOCX file." }, { status: 400 });
    }
    resumeKey = await storeResume(buf, ext);
  }

  if (!resumeKey) {
    return NextResponse.json({ error: "Please attach your resume (PDF or DOCX)." }, { status: 400 });
  }

  await prisma.candidate.update({
    where: { id: submission.candidateId },
    data: { linkedinUrl: parsed.data.linkedinUrl, resumeKey },
  });

  return NextResponse.json({ ok: true });
}
