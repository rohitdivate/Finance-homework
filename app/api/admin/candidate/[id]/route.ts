import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/require-admin";
import { deleteResume } from "@/lib/storage";

/**
 * Erasure path (honors the deletion consent + GDPR/CCPA requests). Admin-gated.
 * Deletes the candidate's resume from storage, then the candidate row — the
 * submission cascades via the Prisma relation (onDelete: Cascade).
 */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;

  const candidate = await prisma.candidate.findUnique({ where: { id } });
  if (!candidate) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (candidate.resumeKey) await deleteResume(candidate.resumeKey);
  await prisma.candidate.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
