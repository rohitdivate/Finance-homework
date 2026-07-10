"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Container, Card, Button, SiteHeader, SiteFooter, SectionLabel } from "@/components/site";
import { EXAM_DURATION_MIN } from "@/lib/exam";
import { startSession } from "@/lib/demo";

export default function ApplyPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [consentData, setConsentData] = useState(false);
  const [consentProctor, setConsentProctor] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError("Please enter your name.");
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cleanEmail)) {
      setError("Please enter a valid email.");
      return;
    }
    if (!consentData || !consentProctor) {
      setError("Please confirm both consents to continue.");
      return;
    }
    setLoading(true);
    startSession(name.trim(), cleanEmail, EXAM_DURATION_MIN);
    router.push("/exam");
  }

  return (
    <>
      <SiteHeader cta={false} />
      <Container className="py-14 sm:py-20 flex-1">
        <div className="max-w-xl mx-auto">
          <SectionLabel>Start your assessment</SectionLabel>
          <h1 className="font-display text-3xl sm:text-4xl mt-3">A few details to begin</h1>
          <p className="mt-3 text-ink-soft">
            Your dataset is generated uniquely from your email. This is the live demo — everything runs in your browser,
            and your work isn&apos;t sent to a server or stored.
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
                <strong className="text-ink">Demo notice.</strong> This public preview scores your answers locally in
                your browser (no data leaves your device, nothing is saved after you close the tab). The production
                assessment persists results server-side for a recruiter review.
              </div>

              <div className="space-y-3 pt-1">
                <label className="flex items-start gap-3 text-sm text-ink-soft cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentData}
                    onChange={(e) => setConsentData(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>I understand this is a demo and my responses are graded locally, not stored.</span>
                </label>
                <label className="flex items-start gap-3 text-sm text-ink-soft cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentProctor}
                    onChange={(e) => setConsentProctor(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>I&apos;ll take it in one focused sitting and use the built-in calculator and scratchpad.</span>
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
      <SiteFooter />
    </>
  );
}
