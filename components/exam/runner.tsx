"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PARTS, type ClientCase, type CellDef } from "@/lib/exam";
import { useProctor } from "@/lib/use-proctor";
import { FormulaCell, InputsPanel, Calculator, ScenarioModeler } from "@/components/exam/widgets";
import { Button, Logo } from "@/components/site";
import { cn } from "@/lib/utils";
import { tryEval } from "@/lib/formula";

type Maps = Record<string, string>;

function flawKind(unit: string): CellDef["kind"] {
  if (/month/i.test(unit)) return "months";
  if (unit.includes("$")) return "currency";
  return "number";
}

export default function ExamRunner({
  clientCase,
  deadlineISO,
  initialRemainingMs,
  initialPart,
  initialFormulas,
  initialScratch,
  initialJudgment,
}: {
  clientCase: ClientCase;
  deadlineISO: string;
  initialRemainingMs: number;
  initialPart: number;
  initialFormulas: Maps;
  initialScratch: string;
  initialJudgment: string;
}) {
  const [phase, setPhase] = useState<"preflight" | "exam">("preflight");
  const [maxPart, setMaxPart] = useState(Math.max(1, initialPart));
  const [activePart, setActivePart] = useState(Math.max(1, initialPart));
  const [formulas, setFormulas] = useState<Maps>(initialFormulas ?? {});
  const [scratch, setScratch] = useState(initialScratch ?? "");
  const [judgment, setJudgment] = useState(initialJudgment ?? "");
  const [remaining, setRemaining] = useState(initialRemainingMs);
  const [submitting, setSubmitting] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const startedClient = useRef(0);
  const { state: proctor, pasteNotice, enterFullscreen } = useProctor(phase === "exam");

  const vars = clientCase.vars;

  // ---- derive numeric values from formulas ----
  const valuesOf = useCallback((): Record<string, number | null> => {
    const out: Record<string, number | null> = {};
    for (const [k, f] of Object.entries(formulas)) {
      if (!f?.trim()) {
        out[k] = null;
        continue;
      }
      out[k] = /^-?\d*\.?\d+$/.test(f.trim()) ? Number(f) : tryEval(f, vars);
    }
    return out;
  }, [formulas, vars]);

  // ---- autosave (debounced) ----
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const buildPayload = useCallback(
    (currentPart: number) => ({
      answers: valuesOf(),
      formulas,
      scratch: { notes: scratch },
      judgmentText: judgment,
      currentPart,
      telemetry: {
        blurCount: proctor.blurCount,
        pasteBlocked: proctor.pasteBlocked,
        copyBlocked: proctor.copyBlocked,
        fullscreenExits: proctor.fullscreenExits,
        clientElapsedMs: Date.now() - startedClient.current,
      },
    }),
    [valuesOf, formulas, scratch, judgment, proctor],
  );

  const doSave = useCallback(
    async (currentPart: number) => {
      setSaveState("saving");
      try {
        await fetch("/api/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildPayload(currentPart)),
        });
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    },
    [buildPayload],
  );

  useEffect(() => {
    if (phase !== "exam") return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => doSave(maxPart), 1400);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [formulas, scratch, judgment, phase, maxPart, doSave]);

  // ---- timer ----
  const submit = useCallback(
    async (auto = false) => {
      if (submitting) return;
      setSubmitting(true);
      try {
        await fetch("/api/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildPayload(5)),
        });
      } catch {
        /* submit is idempotent; the server also enforces the deadline */
      }
      window.location.href = "/done";
      void auto;
    },
    [buildPayload, submitting],
  );

  useEffect(() => {
    if (phase !== "exam") return;
    const id = setInterval(() => {
      const rem = Math.max(0, new Date(deadlineISO).getTime() - Date.now());
      setRemaining(rem);
      if (rem <= 0) submit(true);
    }, 1000);
    return () => clearInterval(id);
  }, [phase, deadlineISO, submit]);

  // beforeunload guard
  useEffect(() => {
    if (phase !== "exam") return;
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [phase]);

  function setFormula(key: string, f: string) {
    setFormulas((m) => ({ ...m, [key]: f }));
  }

  function goNext() {
    if (activePart < 5) {
      const next = activePart + 1;
      setMaxPart((m) => Math.max(m, next));
      setActivePart(next);
      doSave(Math.max(maxPart, next));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }
  function goPart(p: number) {
    if (p <= maxPart) {
      setActivePart(p);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  const mins = Math.floor(remaining / 60000);
  const secs = Math.floor((remaining % 60000) / 1000);
  const low = remaining < 10 * 60000;

  if (phase === "preflight") {
    return <Preflight onStart={() => { startedClient.current = Date.now(); enterFullscreen(); setPhase("exam"); }} />;
  }

  const part = PARTS.find((p) => p.id === activePart)!;

  return (
    <div className="theme-dark min-h-screen bg-paper text-ink">
      {/* top bar */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <Logo />
          <div className="flex items-center gap-4">
            <span
              className={cn(
                "text-xs font-mono",
                saveState === "error" ? "text-warn" : "text-muted",
              )}
              aria-live="polite"
            >
              {saveState === "saving"
                ? "Saving…"
                : saveState === "saved"
                  ? "All changes saved"
                  : saveState === "error"
                    ? "Couldn’t save — retrying"
                    : ""}
            </span>
            <div
              role="timer"
              aria-live="polite"
              className={cn(
                "font-mono tnum text-sm px-3 py-1 rounded-md border",
                low ? "border-warn/40 text-warn" : "border-line text-ink-soft",
              )}
              aria-label={`Time remaining: ${mins} minutes`}
            >
              {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
            </div>
          </div>
        </div>
        {/* stepper */}
        <div className="mx-auto max-w-6xl px-4 sm:px-6 pb-2 flex gap-1.5">
          {PARTS.map((p) => (
            <button
              key={p.id}
              onClick={() => goPart(p.id)}
              disabled={p.id > maxPart}
              className={cn(
                "flex-1 h-1.5 rounded-full transition-colors",
                p.id === activePart ? "bg-accent" : p.id <= maxPart ? "bg-accent/40" : "bg-line",
              )}
              aria-label={`Part ${p.id}: ${p.title}`}
            />
          ))}
        </div>
      </header>

      {!proctor.isFullscreen && (
        <div className="bg-surface-2 border-b border-line text-sm">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-2 flex items-center justify-between gap-3">
            <span className="text-ink-soft">Fullscreen helps you focus — optional, and your progress is safe either way.</span>
            <button onClick={enterFullscreen} className="text-accent underline shrink-0">
              Enter fullscreen
            </button>
          </div>
        </div>
      )}

      {pasteNotice && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 rounded-lg bg-surface border border-line px-4 py-2 text-sm shadow-lg">
          Pasting is disabled for this assessment — please type your work.
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-8 grid lg:grid-cols-[1fr_320px] gap-8">
        <div className="min-w-0">
          <div className="font-mono text-xs uppercase tracking-[0.18em] text-muted">
            Part {part.id} of 5 · ~{part.estMinutes} min
          </div>
          <h1 className="font-display text-3xl mt-2">{part.title}</h1>
          <p className="mt-3 text-ink-soft leading-relaxed max-w-2xl">{renderIntro(part.intro)}</p>

          <div className="mt-7 space-y-5">
            {part.judgment ? (
              <textarea
                value={judgment}
                onChange={(e) => setJudgment(e.target.value)}
                rows={9}
                aria-label="Your written argument defending the pricing recommendation"
                placeholder="Make your case in a few sentences, citing your own numbers…"
                className="w-full rounded-[14px] border border-line-strong bg-surface p-4 text-sm leading-relaxed outline-none focus:border-accent"
              />
            ) : part.flaw ? (
              <div className="space-y-5">
                <div className="rounded-[14px] border border-line bg-surface p-4 text-sm text-ink-soft">
                  {clientCase.flaw.prompt}
                </div>
                <FormulaCell
                  def={part.cells[0]}
                  vars={vars}
                  formula={formulas[part.cells[0].key] ?? ""}
                  onChange={(f) => setFormula(part.cells[0].key, f)}
                  flawOptions={clientCase.flaw.options}
                />
                <FormulaCell
                  def={{ ...part.cells[1], unit: clientCase.flaw.unit, kind: flawKind(clientCase.flaw.unit) }}
                  vars={vars}
                  formula={formulas[part.cells[1].key] ?? ""}
                  onChange={(f) => setFormula(part.cells[1].key, f)}
                />
              </div>
            ) : (
              <>
                {part.id === 3 && (
                  <ScenarioModeler
                    vars={vars}
                    contribAnswer={valuesOf().contribution ?? null}
                    delta={Number(formulas.scenarioDelta ?? "0") || 0}
                    churnF={formulas.scenarioChurn ?? ""}
                    contribF={formulas.scenarioContrib ?? ""}
                    onChange={(patch) =>
                      setFormulas((m) => ({
                        ...m,
                        ...(patch.delta !== undefined ? { scenarioDelta: String(patch.delta) } : {}),
                        ...(patch.churnF !== undefined ? { scenarioChurn: patch.churnF } : {}),
                        ...(patch.contribF !== undefined ? { scenarioContrib: patch.contribF } : {}),
                      }))
                    }
                  />
                )}
                <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5">
                  {part.cells.map((def) => (
                    <div key={def.key} className={def.bonus ? "sm:col-span-2" : ""}>
                      {def.bonus && (
                        <div className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/8 px-2 py-0.5 text-[11px] text-accent">
                          Stretch · bonus
                        </div>
                      )}
                      <FormulaCell
                        def={def}
                        vars={vars}
                        formula={formulas[def.key] ?? ""}
                        onChange={(f) => setFormula(def.key, f)}
                      />
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* nav */}
          <div className="mt-9 flex items-center justify-between border-t border-line pt-5">
            <button
              onClick={() => goPart(activePart - 1)}
              disabled={activePart === 1}
              className="text-sm text-muted hover:text-ink disabled:opacity-40"
            >
              ← Previous
            </button>
            {activePart < 5 ? (
              <Button onClick={goNext}>Continue →</Button>
            ) : (
              <Button
                onClick={() => {
                  const vals = valuesOf();
                  const required = PARTS.flatMap((p) => p.cells)
                    .filter((cd) => !cd.bonus)
                    .map((cd) => cd.key);
                  const missing = required.filter((k) => vals[k] == null).length;
                  const msg = missing
                    ? `You have ${missing} unanswered cell${missing > 1 ? "s" : ""}. Submit anyway? You won't be able to edit afterward.`
                    : "Submit your assessment? You won't be able to edit afterward.";
                  if (confirm(msg)) submit();
                }}
                disabled={submitting}
              >
                {submitting ? "Submitting…" : "Submit assessment"}
              </Button>
            )}
          </div>
        </div>

        {/* sidebar */}
        <aside className="space-y-5 lg:sticky lg:top-28 self-start">
          <InputsPanel inputs={clientCase.inputs} />
          <Calculator vars={vars} />
          <div className="rounded-[14px] border border-line bg-surface p-4">
            <div className="font-display text-base mb-2">Scratchpad</div>
            <textarea
              value={scratch}
              onChange={(e) => setScratch(e.target.value)}
              rows={5}
              aria-label="Scratchpad for notes and working"
              placeholder="Notes & working…"
              className="w-full rounded-[var(--radius)] border border-line-strong bg-surface p-2 text-sm outline-none focus:border-accent"
            />
          </div>
        </aside>
      </main>
    </div>
  );
}

function renderIntro(text: string) {
  // render **bold** segments
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? (
      <strong key={i} className="text-ink font-semibold">
        {p.slice(2, -2)}
      </strong>
    ) : (
      <span key={i}>{p}</span>
    ),
  );
}

function Preflight({ onStart }: { onStart: () => void }) {
  const [isDesktop] = useState(() => (typeof window === "undefined" ? true : window.innerWidth >= 900));
  return (
    <div className="theme-dark min-h-screen bg-paper text-ink flex items-center justify-center px-5 py-12">
      <div className="max-w-lg w-full rise">
        <Logo />
        <h1 className="font-display text-3xl mt-6">Readiness check</h1>
        <p className="mt-3 text-ink-soft">
          A few things before the clock continues. Plan for one focused, uninterrupted sitting.
        </p>
        <ul className="mt-6 space-y-3 text-sm">
          {[
            "You have ~90 minutes of work and a 2-hour cap.",
            "Your progress saves automatically as you go.",
            "Copy/paste is disabled — use the built-in calculator and scratchpad.",
            "We record basic integrity signals (time, tab switches) for human review only.",
          ].map((t) => (
            <li key={t} className="flex gap-2.5">
              <span className="text-accent mt-0.5">›</span>
              <span className="text-ink-soft">{t}</span>
            </li>
          ))}
        </ul>
        {!isDesktop && (
          <div className="mt-5 rounded-[var(--radius)] border border-warn/30 bg-warn/8 px-3 py-2 text-sm text-warn">
            This assessment is best on a desktop or laptop. You can continue, but a larger screen is strongly
            recommended.
          </div>
        )}
        <div className="mt-7">
          <Button size="lg" className="w-full" onClick={onStart}>
            Enter fullscreen & begin
          </Button>
        </div>
      </div>
    </div>
  );
}
