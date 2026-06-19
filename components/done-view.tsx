"use client";

import { useState } from "react";
import { Card, Button, SectionLabel } from "@/components/site";

function band(pct: number): string {
  if (pct >= 90) return "top 10%";
  if (pct >= 75) return "top 25%";
  if (pct >= 50) return "top half";
  return "completed";
}

export default function DoneView({
  initialCompleted,
  name,
  percentile,
}: {
  initialCompleted: boolean;
  name: string;
  percentile: number | null;
}) {
  const [completed, setCompleted] = useState(initialCompleted);
  const [linkedin, setLinkedin] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  function linkedinOk(v: string): boolean {
    try {
      const u = new URL(v);
      return u.protocol === "https:" && /(^|\.)linkedin\.com$/i.test(u.hostname);
    } catch {
      return false;
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!linkedinOk(linkedin)) {
      setError("Please enter a valid https://linkedin.com/in/… profile URL.");
      return;
    }
    if (!file) {
      setError("Please attach your resume (PDF or DOCX).");
      return;
    }
    setLoading(true);
    const fd = new FormData();
    fd.append("linkedinUrl", linkedin);
    fd.append("resume", file);
    try {
      const res = await fetch("/api/complete", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
        setLoading(false);
        return;
      }
      setCompleted(true);
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  if (!completed) {
    return (
      <div className="max-w-xl mx-auto">
        <SectionLabel>One last step</SectionLabel>
        <h1 className="font-display text-3xl sm:text-4xl mt-3">Complete your application</h1>
        <p className="mt-3 text-ink-soft">
          Your responses are submitted and locked. Add your LinkedIn and resume to finish applying and see how you did.
        </p>
        <Card className="mt-7 p-6 sm:p-8">
          <form onSubmit={submit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="li">
                LinkedIn profile URL
              </label>
              <input
                id="li"
                type="url"
                required
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                placeholder="https://linkedin.com/in/you"
                className="w-full h-11 rounded-[var(--radius)] border border-line-strong bg-surface px-3 outline-none focus:border-accent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1.5" htmlFor="resume">
                Resume (PDF or DOCX, max 5 MB)
              </label>
              <input
                id="resume"
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-accent file:px-3 file:py-2 file:text-accent-fg"
              />
            </div>
            {error && (
              <div className="rounded-[var(--radius)] border border-danger/30 bg-danger/8 px-3 py-2 text-sm text-danger">
                {error}
              </div>
            )}
            <Button size="lg" className="w-full" disabled={loading}>
              {loading ? "Finishing…" : "Finish application"}
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  const badgeText = "I completed the Meridian Strategic Finance case — a per-candidate, build-it-in-browser finance assessment.";

  return (
    <div className="max-w-xl mx-auto text-center">
      <div className="inline-flex items-center justify-center h-14 w-14 rounded-full bg-accent/12 text-accent text-2xl">✓</div>
      <h1 className="font-display text-3xl sm:text-4xl mt-5">Thank you, {name.split(" ")[0]}.</h1>
      <p className="mt-3 text-ink-soft">
        Your application is in. We review every submission by hand — including your reasoning — and you&apos;ll hear from
        us within <strong className="text-ink">5 business days</strong>.
      </p>

      {percentile !== null && (
        <Card className="mt-7 p-6">
          <SectionLabel>Your result (private to you)</SectionLabel>
          <div className="font-display text-2xl mt-2">
            You placed in the <span className="text-accent">{band(percentile)}</span> of candidates so far.
          </div>
          <p className="text-sm text-muted mt-2">
            Percentile: {percentile}. Your exact score and reasoning go to the hiring team only.
          </p>
        </Card>
      )}

      <Card className="mt-5 p-6 text-left">
        <div className="font-display text-lg">Share that you completed it</div>
        <p className="text-sm text-ink-soft mt-1">Your numbers were unique to you, so there&apos;s nothing to leak.</p>
        <div className="mt-3 flex gap-2">
          <Button
            variant="outline"
            onClick={() => {
              navigator.clipboard?.writeText(`${badgeText} ${window.location.origin}`);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? "Copied!" : "Copy share text"}
          </Button>
          <Button variant="ghost" href="/">
            Back to overview
          </Button>
        </div>
      </Card>

      <p className="mt-6 text-xs text-muted">Know someone great for this role? Send them the link.</p>
    </div>
  );
}
