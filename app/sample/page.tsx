"use client";

import { useState } from "react";
import { Container, Card, Button, Badge, SectionLabel, SiteHeader, SiteFooter } from "@/components/site";
import { fmtUSD } from "@/lib/utils";

// Fixed (non-seeded) sample — shareable, no answer to leak from the real exam.
const DEPOSIT = 9200;
const FLOAT_YIELD = 0.048;
const INTEREST_PAID = 0.026;
const GROSS = (DEPOSIT * FLOAT_YIELD) / 12;
const NET = (DEPOSIT * (FLOAT_YIELD - INTEREST_PAID)) / 12;

const OPTIONS = [
  "Interchange revenue is double-counted",
  "Float income ignores interest paid to customers",
  "The subscription fee is missing",
  "Deposits are understated",
];

export default function SamplePage() {
  const [choice, setChoice] = useState<number | null>(null);
  const [value, setValue] = useState("");
  const [checked, setChecked] = useState(false);

  const numeric = Number(value);
  const valueOk = Number.isFinite(numeric) && Math.abs(numeric - NET) <= 0.15;
  const choiceOk = choice === 1;
  const allOk = valueOk && choiceOk;

  return (
    <>
      <SiteHeader />
      <Container className="py-14 sm:py-20 flex-1">
        <div className="max-w-2xl mx-auto">
          <Badge tone="accent">Sample · ungraded</Badge>
          <h1 className="font-display text-3xl sm:text-4xl mt-4">Can you spot the flaw most people miss?</h1>
          <p className="mt-3 text-ink-soft">
            A neobank&apos;s board deck reports monthly float income per account. One line is wrong. This is a taste —
            the real assessment uses numbers generated uniquely for you.
          </p>

          <Card className="mt-8 p-6">
            <SectionLabel>Board deck · float income per account</SectionLabel>
            <dl className="mt-4 divide-y divide-line text-sm">
              {[
                ["Avg deposit balance / account", fmtUSD(DEPOSIT, 0)],
                ["Float yield earned (APY)", "4.80%"],
                ["Interest paid to customers (APY)", "2.60%"],
                ["Reported monthly float income / account", fmtUSD(GROSS, 2)],
              ].map(([l, v]) => (
                <div key={l} className="flex justify-between py-2">
                  <dt className="text-ink-soft">{l}</dt>
                  <dd className="font-mono tnum">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <div className="mt-8 space-y-2">
            <div className="text-sm font-medium">1. Which line is wrong?</div>
            {OPTIONS.map((o, i) => (
              <label
                key={i}
                className={`flex items-center gap-3 rounded-[var(--radius)] border px-3 py-2.5 text-sm cursor-pointer ${
                  choice === i ? "border-accent bg-accent/8" : "border-line-strong hover:bg-surface-2"
                }`}
              >
                <input type="radio" name="flaw" checked={choice === i} onChange={() => setChoice(i)} className="h-4 w-4 accent-[var(--accent)]" />
                {o}
              </label>
            ))}
          </div>

          <div className="mt-6">
            <label className="text-sm font-medium block mb-1.5">2. What is the corrected monthly net float income per account?</label>
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="$ per account"
              className="w-40 h-11 rounded-[var(--radius)] border border-line-strong bg-surface px-3 font-mono tnum outline-none focus:border-accent"
            />
          </div>

          <div className="mt-7 flex items-center gap-3">
            <Button onClick={() => setChecked(true)} disabled={choice === null || !value}>
              Check my answer
            </Button>
            {checked && (
              <span className={allOk ? "text-accent text-sm" : "text-warn text-sm"}>
                {allOk ? "Exactly right." : "Not quite — see below."}
              </span>
            )}
          </div>

          {checked && (
            <Card className="mt-6 p-6">
              <div className="font-display text-lg">The flaw: float wasn&apos;t netted.</div>
              <p className="mt-2 text-sm text-ink-soft leading-relaxed">
                Meridian earns the float yield on deposits but <em>pays</em> customers interest on the same balance. Net
                float = balance × (yield − interest paid) ÷ 12 = {fmtUSD(DEPOSIT, 0)} × (4.80% − 2.60%) ÷ 12 ={" "}
                <strong className="text-ink">{fmtUSD(NET, 2)}</strong> — not {fmtUSD(GROSS, 2)}. The deck overstates float
                income by {fmtUSD(GROSS - NET, 2)} per account, every month.
              </p>
              <div className="mt-5 flex gap-3">
                <Button href="/apply">Take the real assessment →</Button>
              </div>
            </Card>
          )}
        </div>
      </Container>
      <SiteFooter />
    </>
  );
}
