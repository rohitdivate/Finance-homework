import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/require-admin";
import { readResume } from "@/lib/storage";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const candidate = await prisma.candidate.findUnique({ where: { id } });
  if (!candidate?.resumeKey) return NextResponse.json({ error: "No resume" }, { status: 404 });

  const file = await readResume(candidate.resumeKey);
  if (!file) return NextResponse.json({ error: "Resume unavailable" }, { status: 404 });

  const safeName = candidate.name.replace(/[^a-z0-9]+/gi, "_").toLowerCase();
  return new NextResponse(new Uint8Array(file.buf), {
    headers: {
      "Content-Type": file.contentType,
      // attachment so a disguised file can never render inline in the recruiter's browser
      "Content-Disposition": `attachment; filename="${safeName}_${file.filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
