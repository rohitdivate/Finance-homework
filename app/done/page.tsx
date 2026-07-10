"use client";

import { useEffect, useState } from "react";
import { Container, Card, Button, SectionLabel, SiteHeader, SiteFooter } from "@/components/site";
import { loadResult, clearSession, type DemoResult } from "@/lib/demo";

const PART_META: { key: "p1" | "p2" | "p3" | "p4"; label: string; max: number }[] = [
  { key: "p1", label: "Unit economics", max: 20 },
  { key: "p2", label: "LTV / CAC / payback", max: 20 },
  { key: "p3", label: "Pricing decision", max: 40 },
  { key: "p4", label: "Spot the flaw", max: 20 },
];

function fmt(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return "—";
  return Math.abs(n) >= 1000 ? Math.round(n).toLocaleString("en-US") : (Math.round(n * 100) / 100).toString();
}

export default function DonePage() {
  const [result, setResult] = useState<DemoResult | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const r = loadResult();
    if (!r) setMissing(true);
    else setResult(r);
  }, []);

  return (
    <>
      <SiteHeader cta={false} />
      <Container className="py-14 sm:py-20 flex-1">
        <div className="max-w-2xl mx-auto">
          {missing && (
            <Card className="p-8 text-center">
              <h1 className="font-display text-2xl">No result to show</h1>
              <p className="mt-2 text-ink-soft">Start the assessment to see your score here.</p>
              <div className="mt-5">
                <Button href="/apply">Begin assessment</Button>
              </div>
            </Card>
          )}

          {result && (
            <>
              <div className="text-center">
                <div className="inline-flex items-center justify-center h-14 w-14 rounded-full bg-accent/12 text-accent text-2xl">
                  ✓
                </div>
                <h1 className="font-display text-3xl sm:text-4xl mt-5">
                  {result.name ? `Nice work, ${result.name.split(" ")[0]}.` : "Nice work."}
                </h1>
                <p className="mt-3 text-ink-soft">
                  Graded in your browser. In the real assessment this goes to the hiring team with your shown working.
                </p>
              </div>

              <Card className="mt-8 p-6 sm:p-8 text-center">
                <SectionLabel>Auto-graded score</SectionLabel>
                <div className="font-display text-6xl mt-2 num">
                  {Math.round(result.autoScore)}
                  <span className="text-muted text-2xl">/100</span>
                </div>
                {result.bonus > 0 && <div className="text-sm text-muted mt-1">+{Math.round(result.bonus)} stretch bonus</div>}
                <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {PART_META.map((p) => (
                    <div key={p.key} className="rounded-[var(--radius)] border border-line bg-surface-2 p-3">
                      <div className="text-xs text-muted">{p.label}</div>
                      <div className="font-mono tnum text-xl mt-1">
                        {Math.round(result.parts[p.key] ?? 0)}
                        <span className="text-muted text-sm">/{p.max}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <h2 className="font-display text-xl mt-10 mb-3">Cell-by-cell</h2>
              <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-line">
                <table className="w-full text-sm">
                  <thead className="bg-surface-2 text-muted text-xs uppercase tracking-wider">
                    <tr>
                      <th className="text-left font-medium px-4 py-3">Cell</th>
                      <th className="text-right font-medium px-3 py-3">Your answer</th>
                      <th className="text-right font-medium px-3 py-3">Expected</th>
                      <th className="text-center font-medium px-3 py-3">✓</th>
                      <th className="text-right font-medium px-3 py-3">Pts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.cells.map((c) => (
                      <tr key={c.key} className="border-t border-line">
                        <td className="px-4 py-2.5 font-mono text-xs">{c.key}</td>
                        <td className="text-right px-3 py-2.5 font-mono tnum">{fmt(c.got)}</td>
                        <td className="text-right px-3 py-2.5 font-mono tnum text-muted">{fmt(c.expected)}</td>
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

              <p className="mt-4 text-xs text-muted">
                Part 5 (defend your call) is human-reviewed in the real assessment, so it isn&apos;t auto-scored here.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Button
                  onClick={() => {
                    clearSession();
                    window.location.href = "/apply";
                  }}
                >
                  Take it again
                </Button>
                <Button href="/" variant="outline">
                  Back to overview
                </Button>
              </div>
            </>
          )}
        </div>
      </Container>
      <SiteFooter />
    </>
  );
}
