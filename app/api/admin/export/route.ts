import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/require-admin";

function csvCell(v: unknown): string {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const subs = await prisma.submission.findMany({
    where: { status: "SUBMITTED" },
    include: { candidate: true },
    orderBy: { autoScore: "desc" },
  });

  const header = [
    "name", "email", "linkedin", "source", "score", "bonus", "percentile",
    "p1", "p2", "p3", "p4", "minutes", "blurCount", "pasteBlocked", "submittedAt", "judgment",
  ];
  const rows = subs.map((s) => {
    const parts = (s.subScores as Record<string, number>) ?? {};
    const flags = (s.flags as Record<string, number>) ?? {};
    return [
      s.candidate.name, s.candidate.email, s.candidate.linkedinUrl, s.candidate.source,
      s.autoScore, s.bonusScore, s.percentile,
      parts.p1, parts.p2, parts.p3, parts.p4,
      flags.serverElapsedMin, flags.blurCount, flags.pasteBlocked,
      s.submittedAt?.toISOString(), s.judgmentText,
    ].map(csvCell).join(",");
  });

  const csv = [header.join(","), ...rows].join("\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="meridian_candidates.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
