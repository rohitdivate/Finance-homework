import { Container, Button, Card, Badge, SectionLabel, SiteHeader, SiteFooter } from "@/components/site";
import { PARTS, EXAM_DURATION_MIN } from "@/lib/exam";

export default function Home() {
  const accommodationEmail = process.env.NEXT_PUBLIC_ACCOMMODATION_EMAIL ?? "careers@meridian.example";
  return (
    <>
      <SiteHeader />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-line">
        <div className="absolute inset-0 dot-grid opacity-50" aria-hidden />
        <Container className="relative py-20 sm:py-28">
          <div className="max-w-3xl rise">
            <Badge tone="accent">Director, Strategic Finance</Badge>
            <h1 className="font-display text-step-5 leading-[1.05] tracking-tight mt-5">
              A finance assessment built like a&nbsp;product.
            </h1>
            <p className="mt-6 text-lg text-ink-soft max-w-2xl leading-relaxed">
              Real modeling. No trivia. You&apos;ll build a driver-based model for an SMB neobank, make a
              pricing call under second-order effects, and defend it — in about {Math.round(EXAM_DURATION_MIN * 0.8)}{" "}
              focused minutes. We read <em>how</em> you think, not just your final number.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Button href="/apply" size="lg">
                Begin assessment
              </Button>
              <Button href="/sample" size="lg" variant="outline">
                Try a sample question
              </Button>
            </div>
            <p className="mt-5 text-sm text-muted">
              ~90 minutes of work · 2-hour cap · one sitting · desktop recommended
            </p>
          </div>
        </Container>
      </section>

      {/* Why different */}
      <section className="py-18 sm:py-24">
        <Container>
          <SectionLabel>Why this is different</SectionLabel>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {[
              {
                t: "Your numbers are yours",
                d: "Every candidate gets a uniquely seeded dataset, so there's no shared answer key to pass around. You show your working and defend your call — the arithmetic is the easy part, so pasting an answer from a chatbot won't carry you.",
              },
              {
                t: "You build it here",
                d: "Model in-browser with a spreadsheet-style worksheet and live formulas. We capture your working, not just the result — the way a real review works.",
              },
              {
                t: "Judgment counts",
                d: "The hard part isn't arithmetic. It's the pricing decision with convex churn and the call you'd defend to a CEO. That's what separates a Director.",
              },
            ].map((c) => (
              <Card key={c.t} className="p-6">
                <h3 className="font-display text-xl">{c.t}</h3>
                <p className="mt-3 text-[0.95rem] text-ink-soft leading-relaxed">{c.d}</p>
              </Card>
            ))}
          </div>
        </Container>
      </section>

      {/* What to expect */}
      <section className="border-t border-line bg-surface-2/60">
        <Container className="py-14">
          <div className="flex items-end justify-between gap-4 flex-wrap">
            <div>
              <SectionLabel>What to expect</SectionLabel>
              <h2 className="font-display text-step-3 mt-3">Five parts, one connected model</h2>
            </div>
            <div className="font-mono text-sm text-muted tnum">
              ≈ {PARTS.reduce((a, p) => a + p.estMinutes, 0)} min total
            </div>
          </div>
          <div className="mt-8 divide-y divide-line border-y border-line">
            {PARTS.map((p) => (
              <div key={p.id} className="flex items-baseline gap-5 py-5">
                <div className="font-mono text-sm text-accent tnum w-8 shrink-0">{String(p.id).padStart(2, "0")}</div>
                <div className="flex-1 flex items-baseline justify-between gap-4 flex-wrap">
                  <h3 className="font-display text-xl">{p.title}</h3>
                  <span className="font-mono text-xs text-muted tnum">~{p.estMinutes} min</span>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* CTA */}
      <section className="py-20">
        <Container>
          <Card className="p-10 sm:p-14 text-center border-line-strong">
            <h2 className="font-display text-step-4">Ready when you are.</h2>
            <p className="mt-4 text-ink-soft max-w-xl mx-auto">
              We respect your time and judgment. Take it in one focused sitting; your progress saves as you go.
            </p>
            <div className="mt-8 flex justify-center gap-3 flex-wrap">
              <Button href="/apply" size="lg">
                Begin assessment
              </Button>
              <Button href="/sample" size="lg" variant="outline">
                Try the sample first
              </Button>
            </div>
            <p className="mt-6 text-xs text-muted">
              Need an accommodation? We provide accessible alternatives —{" "}
              <a className="underline hover:text-ink" href={`mailto:${accommodationEmail}`}>
                email us
              </a>{" "}
              and we&apos;ll arrange it.
            </p>
          </Card>
        </Container>
      </section>

      <SiteFooter />
    </>
  );
}
