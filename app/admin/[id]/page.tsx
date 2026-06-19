import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/require-admin";
import { Container, Logo, Badge } from "@/components/site";

export const dynamic = "force-dynamic";

export default async function AdminDetail({ params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const { id } = await params;

  const s = await prisma.submission.findUnique({ where: { id }, include: { candidate: true } });
  if (!s) notFound();

  const cells = (s.cellGrades as Array<{ key: string; got: number | null; expected: number; correct: boolean; credit: number; weight: number }>) ?? [];
  const formulas = ((s.answers as Record<string, unknown>)?.formulas as Record<string, string>) ?? {};
  const scratch = ((s.answers as Record<string, unknown>)?.scratch as Record<string, string>)?.notes ?? "";
  const flags = (s.flags as Record<string, number | boolean>) ?? {};
  const parts = (s.subScores as Record<string, number>) ?? {};

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-line">
        <Container className="h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo />
            <Link href="/admin" className="text-muted hover:text-ink">
              ← All candidates
            </Link>
          </div>
        </Container>
      </header>

      <Container className="py-10 flex-1 max-w-4xl">
        <div className="flex items-start justify-between gap-6 flex-wrap">
          <div>
            <h1 className="font-display text-3xl">{s.candidate.name}</h1>
            <div className="text-muted mt-1">{s.candidate.email}</div>
            <div className="flex gap-3 mt-3 text-sm">
              {s.candidate.linkedinUrl && (
                <a href={s.candidate.linkedinUrl} target="_blank" rel="noreferrer" className="underline hover:text-accent">
                  LinkedIn ↗
                </a>
              )}
              {s.candidate.resumeKey && (
                <a href={`/api/admin/resume/${s.candidateId}`} className="underline hover:text-accent">
                  Download resume ↓
                </a>
              )}
              {s.candidate.source && <span className="text-muted">source: {s.candidate.source}</span>}
            </div>
          </div>
          <div className="text-right">
            <div className="font-mono tnum text-4xl">{s.autoScore?.toFixed(0)}<span className="text-muted text-lg">/100</span></div>
            <div className="text-sm text-muted">+{s.bonusScore?.toFixed(0)} bonus · {s.percentile} pct</div>
          </div>
        </div>

        {/* part scores */}
        <div className="grid grid-cols-4 gap-3 mt-8">
          {[["P1 Unit econ", parts.p1, 20], ["P2 LTV/CAC", parts.p2, 20], ["P3 Pricing", parts.p3, 40], ["P4 Flaw", parts.p4, 20]].map(
            ([l, v, max]) => (
              <div key={l as string} className="rounded-[14px] border border-line bg-surface p-3">
                <div className="text-xs text-muted">{l}</div>
                <div className="font-mono tnum text-xl mt-1">
                  {(v as number)?.toFixed(0)}<span className="text-muted text-sm">/{max as number}</span>
                </div>
              </div>
            ),
          )}
        </div>

        {/* flags */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">Integrity (review only):</span>
          <span className="font-mono text-sm">{flags.serverElapsedMin} min</span>
          <span className="font-mono text-sm text-muted">· {flags.blurCount} tab-switches · {flags.pasteBlocked} paste-blocks · {flags.fullscreenExits} fs-exits</span>
          {flags.late && <Badge tone="warn">late</Badge>}
          {flags.veryFast && <Badge tone="warn">very fast</Badge>}
        </div>

        {/* cell-by-cell */}
        <h2 className="font-display text-xl mt-10 mb-3">Answers & shown work</h2>
        <div className="overflow-x-auto rounded-[14px] border border-line">
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-muted text-xs uppercase tracking-wider">
              <tr>
                <th className="text-left font-medium px-4 py-3">Cell</th>
                <th className="text-left font-medium px-3 py-3">Their formula</th>
                <th className="text-right font-medium px-3 py-3">Answer</th>
                <th className="text-right font-medium px-3 py-3">Expected</th>
                <th className="text-center font-medium px-3 py-3">✓</th>
                <th className="text-right font-medium px-3 py-3">Pts</th>
              </tr>
            </thead>
            <tbody>
              {cells.map((c) => (
                <tr key={c.key} className="border-t border-line">
                  <td className="px-4 py-2.5 font-mono text-xs">{c.key}</td>
                  <td className="px-3 py-2.5 font-mono text-xs text-ink-soft max-w-[220px] truncate">
                    {formulas[c.key] || <span className="text-muted">—</span>}
                  </td>
                  <td className="text-right px-3 py-2.5 font-mono tnum">{c.got ?? "—"}</td>
                  <td className="text-right px-3 py-2.5 font-mono tnum text-muted">
                    {typeof c.expected === "number" ? c.expected.toFixed(c.expected < 1 ? 5 : 2) : c.expected}
                  </td>
                  <td className={`text-center px-3 py-2.5 ${c.correct ? "text-accent" : "text-danger"}`}>
                    {c.correct ? "✓" : "✗"}
                  </td>
                  <td className="text-right px-3 py-2.5 font-mono tnum">
                    {c.credit}/{c.weight}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* judgment */}
        <h2 className="font-display text-xl mt-10 mb-3">Part 5 · Defend the call (human-reviewed)</h2>
        <div className="rounded-[14px] border border-line bg-surface p-5 whitespace-pre-wrap text-ink-soft leading-relaxed">
          {s.judgmentText?.trim() || <span className="text-muted">No response.</span>}
        </div>

        {scratch.trim() && (
          <>
            <h2 className="font-display text-xl mt-10 mb-3">Scratchpad</h2>
            <div className="rounded-[14px] border border-line bg-surface p-5 whitespace-pre-wrap text-muted text-sm font-mono">
              {scratch}
            </div>
          </>
        )}
      </Container>
    </div>
  );
}
