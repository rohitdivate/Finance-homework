"use client";

import { useState, useMemo, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Container, Card, Button, SiteHeader, SiteFooter, SectionLabel } from "@/components/site";

function ApplyForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [consentData, setConsentData] = useState(false);
  const [consentProctor, setConsentProctor] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const utm = useMemo(() => {
    const u: Record<string, string> = {};
    for (const k of ["utm_source", "utm_medium", "utm_campaign", "ref"]) {
      const v = params.get(k);
      if (v) u[k] = v;
    }
    return u;
  }, [params]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!consentData || !consentProctor) {
      setError("Please confirm both consents to continue.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          consentData,
          consentProctor,
          source: utm.utm_source ?? utm.ref,
          utm: Object.keys(utm).length ? utm : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
        setLoading(false);
        return;
      }
      router.push("/exam");
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  return (
    <Container className="py-14 sm:py-20 flex-1">
      <div className="max-w-xl mx-auto">
        <SectionLabel>Start your assessment</SectionLabel>
        <h1 className="font-display text-3xl sm:text-4xl mt-3">A few details to begin</h1>
        <p className="mt-3 text-ink-soft">
          We only need your name and email to start — you&apos;ll add your LinkedIn and resume at the end. Your
          dataset is generated uniquely from your email.
        </p>

        <Card className="mt-8 p-6 sm:p-8">
          <form onSubmit={submit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="name">
                Full name
              </label>
              <input
                id="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-11 rounded-[var(--radius)] border border-line-strong bg-surface px-3 outline-none focus:border-accent"
                placeholder="Jane Doe"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="email">
                Work or personal email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 rounded-[var(--radius)] border border-line-strong bg-surface px-3 outline-none focus:border-accent"
                placeholder="jane@example.com"
              />
            </div>

            <div className="rounded-[var(--radius)] border border-line bg-surface-2 px-3 py-2.5 text-xs text-ink-soft leading-relaxed">
              <strong className="text-ink">Automated evaluation notice.</strong> Your responses are scored by an
              automated tool that assesses financial-modeling accuracy and reasoning. Results inform, but do not solely
              determine, hiring decisions — every submission is also reviewed by a person. We retain your data for up to
              12 months and you may request deletion at any time. Need an accommodation or the bias-audit summary?{" "}
              <a className="underline hover:text-ink" href="mailto:careers@meridian.example">
                Contact us
              </a>
              .
            </div>

            <div className="space-y-3 pt-1">
              <label className="flex items-start gap-3 text-sm text-ink-soft cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentData}
                  onChange={(e) => setConsentData(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                />
                <span>
                  I consent to Meridian storing my name, email, LinkedIn and resume for this hiring process, and I may
                  request deletion at any time.
                </span>
              </label>
              <label className="flex items-start gap-3 text-sm text-ink-soft cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentProctor}
                  onChange={(e) => setConsentProctor(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                />
                <span>
                  I understand this assessment records basic integrity signals (time on task, tab switches, paste
                  attempts) for human review only. No keystroke or biometric data is collected.
                </span>
              </label>
            </div>

            {error && (
              <div className="rounded-[var(--radius)] border border-danger/30 bg-danger/8 px-3 py-2 text-sm text-danger">
                {error}
              </div>
            )}

            <Button size="lg" className="w-full" disabled={loading}>
              {loading ? "Preparing your case…" : "Begin assessment"}
            </Button>
            <p className="text-xs text-muted text-center">
              The 2-hour clock starts on the next screen, after a short readiness check.
            </p>
          </form>
        </Card>
      </div>
    </Container>
  );
}

export default function ApplyPage() {
  return (
    <>
      <SiteHeader cta={false} />
      <Suspense fallback={<Container className="py-20 flex-1">Loading…</Container>}>
        <ApplyForm />
      </Suspense>
      <SiteFooter />
    </>
  );
}
