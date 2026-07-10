import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/require-admin";
import { Container, Logo, Badge } from "@/components/site";

export const dynamic = "force-dynamic";

export default async function AdminHome() {
  if (!(await isAdmin())) redirect("/admin/login");

  const [submissions, totalCandidates, submittedCount] = await Promise.all([
    prisma.submission.findMany({
      where: { status: "SUBMITTED" },
      include: { candidate: true },
      orderBy: [{ autoScore: "desc" }],
    }),
    prisma.candidate.count(),
    prisma.submission.count({ where: { status: "SUBMITTED" } }),
  ]);

  const started = totalCandidates - submittedCount;
  const completion = totalCandidates ? Math.round((submittedCount / totalCandidates) * 100) : 0;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-line">
        <Container className="h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="text-muted">/ Recruiter</span>
          </div>
          <div className="flex items-center gap-3">
            <a href="/api/admin/export" className="text-sm underline hover:text-accent">
              Export CSV
            </a>
            <form action="/api/admin/logout" method="post">
              <button className="text-sm text-muted hover:text-ink">Sign out</button>
            </form>
          </div>
        </Container>
      </header>

      <Container className="py-10 flex-1">
        {/* funnel */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { l: "Candidates", v: totalCandidates },
            { l: "In progress", v: started },
            { l: "Completed", v: submittedCount },
            { l: "Completion", v: `${completion}%` },
          ].map((s) => (
            <div key={s.l} className="rounded-[14px] border border-line bg-surface p-4">
              <div className="font-mono text-xs uppercase tracking-wider text-muted">{s.l}</div>
              <div className="font-mono tnum text-2xl mt-1">{s.v}</div>
            </div>
          ))}
        </div>

        <h2 className="font-display text-xl mt-10 mb-3">Completed assessments</h2>
        {submissions.length === 0 ? (
          <div className="rounded-[14px] border border-dashed border-line p-10 text-center text-muted">
            No completed assessments yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[14px] border border-line">
            <table className="w-full text-sm">
              <thead className="bg-surface-2 text-muted text-xs uppercase tracking-wider">
                <tr>
                  <th className="text-left font-medium px-4 py-3">Candidate</th>
                  <th className="text-right font-medium px-3 py-3">Score</th>
                  <th className="text-right font-medium px-3 py-3">Bonus</th>
                  <th className="text-right font-medium px-3 py-3">Pct</th>
                  <th className="text-right font-medium px-3 py-3">P1</th>
                  <th className="text-right font-medium px-3 py-3">P2</th>
                  <th className="text-right font-medium px-3 py-3">P3</th>
                  <th className="text-right font-medium px-3 py-3">P4</th>
                  <th className="text-right font-medium px-3 py-3">Min</th>
                  <th className="text-left font-medium px-3 py-3">Flags</th>
                </tr>
              </thead>
              <tbody>
                {submissions.map((s) => {
                  const parts = (s.subScores as Record<string, number>) ?? {};
                  const flags = (s.flags as Record<string, number | boolean | string[]>) ?? {};
                  const noFormula = (flags.noFormulaCells as string[])?.length ?? 0;
                  const inconsistent = (flags.inconsistentCells as string[])?.length ?? 0;
                  const flagList = [
                    flags.late && "late",
                    flags.veryFast && "fast",
                    flags.highBlur && "blur",
                    flags.manyFullscreenExits && "fs",
                    noFormula > 0 && `no-work×${noFormula}`,
                    inconsistent > 0 && `mismatch×${inconsistent}`,
                  ].filter(Boolean) as string[];
                  return (
                    <tr key={s.id} className="border-t border-line hover:bg-surface-2/50">
                      <td className="px-4 py-3">
                        <Link href={`/admin/${s.id}`} className="font-medium hover:text-accent">
                          {s.candidate.name}
                        </Link>
                        <div className="text-xs text-muted">{s.candidate.email}</div>
                      </td>
                      <td className="text-right px-3 py-3 font-mono tnum font-semibold">{s.autoScore?.toFixed(0)}</td>
                      <td className="text-right px-3 py-3 font-mono tnum text-muted">+{s.bonusScore?.toFixed(0)}</td>
                      <td className="text-right px-3 py-3 font-mono tnum">{s.percentile}</td>
                      <td className="text-right px-3 py-3 font-mono tnum text-muted">{parts.p1?.toFixed(0)}</td>
                      <td className="text-right px-3 py-3 font-mono tnum text-muted">{parts.p2?.toFixed(0)}</td>
                      <td className="text-right px-3 py-3 font-mono tnum text-muted">{parts.p3?.toFixed(0)}</td>
                      <td className="text-right px-3 py-3 font-mono tnum text-muted">{parts.p4?.toFixed(0)}</td>
                      <td className="text-right px-3 py-3 font-mono tnum text-muted">{flags.serverElapsedMin}</td>
                      <td className="px-3 py-3">
                        <div className="flex flex-wrap gap-1">
                          {flagList.length === 0 ? (
                            <span className="text-muted text-xs">—</span>
                          ) : (
                            flagList.map((f) => (
                              <Badge key={f} tone="warn">
                                {f}
                              </Badge>
                            ))
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Container>
    </div>
  );
}
