"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PARTS, EXAM_DURATION_MIN, type ClientCase, type CellDef } from "@/lib/exam";
import { useProctor } from "@/lib/use-proctor";
import { FormulaCell, InputsPanel, Calculator, ScenarioModeler } from "@/components/exam/widgets";
import { Button, Logo } from "@/components/site";
import { cn } from "@/lib/utils";
import { tryEval } from "@/lib/formula";
import { generateCase } from "@/lib/engine/case";
import { grade } from "@/lib/engine/grade";
import type { Answers } from "@/lib/engine/types";
import { saveWork, saveResult, loadSession } from "@/lib/demo";

type Maps = Record<string, string>;

function flawKind(unit: string): CellDef["kind"] {
  if (unit.includes("$")) return "currency";
  if (/month/i.test(unit)) return "months";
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
  clientMode = false,
  seed,
}: {
  clientCase: ClientCase;
  deadlineISO: string;
  initialRemainingMs: number;
  initialPart: number;
  initialFormulas: Maps;
  initialScratch: string;
  initialJudgment: string;
  /** No-database demo: persist to sessionStorage and grade in the browser. */
  clientMode?: boolean;
  seed?: number;
}) {
  // Resume: if the candidate already has progress, skip the preflight gate (and
  // don't re-trigger fullscreen) so a refresh/crash doesn't dump them out.
  const resuming = initialPart > 1 || Object.keys(initialFormulas ?? {}).length > 0;

  const [phase, setPhase] = useState<"preflight" | "exam">(resuming ? "exam" : "preflight");
  const [maxPart, setMaxPart] = useState(Math.max(1, initialPart));
  const [activePart, setActivePart] = useState(Math.max(1, initialPart));
  const [formulas, setFormulas] = useState<Maps>(initialFormulas ?? {});
  const [scratch, setScratch] = useState(initialScratch ?? "");
  const [judgment, setJudgment] = useState(initialJudgment ?? "");
  const [remaining, setRemaining] = useState(initialRemainingMs);
  const [submitting, setSubmitting] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const startedClient = useRef(0);
  const submittedRef = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [announce, setAnnounce] = useState("");
  const { state: proctor, enterFullscreen } = useProctor(phase === "exam");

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
      if (clientMode) {
        saveWork({ formulas, scratch, judgment, currentPart });
        setSaveState("saved");
        return;
      }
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
    [buildPayload, clientMode, formulas, scratch, judgment],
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
      submittedRef.current = true; // suppress the beforeunload guard on intentional submit
      void auto;
      if (clientMode && seed != null) {
        // No-database demo: grade in the browser and stash the result.
        try {
          const inputs = generateCase(seed);
          const result = grade(inputs, valuesOf() as Answers);
          saveResult({
            name: loadSession()?.name ?? "",
            autoScore: result.total,
            bonus: result.bonus,
            parts: result.parts,
            cells: result.cells,
          });
        } catch {
          /* fall through to the results screen even if grading hiccups */
        }
        window.location.href = "/done";
        return;
      }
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
    },
    [buildPayload, submitting, clientMode, seed, valuesOf],
  );

  const announcedRef = useRef<Set<number>>(new Set());
  useEffect(() => {
    if (phase !== "exam") return;
    const id = setInterval(() => {
      const rem = Math.max(0, new Date(deadlineISO).getTime() - Date.now());
      setRemaining(rem);
      // Announce only at thresholds, not every tick.
      const mLeft = Math.ceil(rem / 60000);
      for (const t of [30, 10, 5, 1]) {
        if (mLeft === t && !announcedRef.current.has(t)) {
          announcedRef.current.add(t);
          setAnnounce(`${t} minute${t > 1 ? "s" : ""} remaining.`);
        }
      }
      if (rem <= 0) submit(true);
    }, 1000);
    return () => clearInterval(id);
  }, [phase, deadlineISO, submit]);

  // beforeunload guard — but never on an intentional submit navigation
  useEffect(() => {
    if (phase !== "exam") return;
    const h = (e: BeforeUnloadEvent) => {
      if (submittedRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [phase]);

  // On resume we skip the preflight, so stamp the client-elapsed baseline here.
  useEffect(() => {
    if (phase === "exam" && startedClient.current === 0) startedClient.current = Date.now();
  }, [phase]);

  // Move focus to the part heading on change (perceivable without sight) and
  // announce the transition politely.
  useEffect(() => {
    if (phase !== "exam") return;
    headingRef.current?.focus();
  }, [activePart, phase]);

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

  const totalSecs = Math.floor(remaining / 1000);
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;
  const low = remaining < 10 * 60000;
  const timeLabel = `${hrs > 0 ? `${hrs}:` : ""}${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  const elapsedFrac = Math.min(1, Math.max(0, 1 - remaining / (EXAM_DURATION_MIN * 60000)));

  if (phase === "preflight") {
    return (
      <Preflight
        onStart={(fullscreen) => {
          startedClient.current = Date.now();
          if (fullscreen) enterFullscreen();
          setPhase("exam");
        }}
      />
    );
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
              className={cn("text-xs font-mono", saveState === "error" ? "text-warn" : "text-muted")}
              aria-live="off"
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
              aria-live="off"
              className={cn(
                "font-mono tnum text-sm px-3 py-1 rounded-md border tabular-nums",
                low ? "border-warn/50 text-warn" : "border-line text-ink-soft",
              )}
              aria-label={`Time remaining: ${hrs > 0 ? `${hrs} hours ` : ""}${mins} minutes`}
            >
              {timeLabel}
            </div>
          </div>
        </div>
        {/* thin elapsed-time progress bar under the header */}
        <div className="h-0.5 w-full bg-line" aria-hidden>
          <div
            className={cn("h-full transition-[width] duration-1000 ease-linear", low ? "bg-warn" : "bg-accent/70")}
            style={{ width: `${elapsedFrac * 100}%` }}
          />
        </div>
        {/* polite, threshold-only time announcements for screen readers */}
        <div className="sr-only" role="status" aria-live="polite">
          {announce}
        </div>
        {/* the ticking save status is aria-live=off (too chatty), but the error
            state IS announced so a screen-reader user knows saving failed */}
        <div className="sr-only" role="status" aria-live="polite">
          {saveState === "error" ? "Couldn’t save your progress — retrying." : ""}
        </div>
        {/* stepper — larger hit target with a thin visual bar inside */}
        <nav aria-label="Assessment parts" className="mx-auto max-w-6xl px-4 sm:px-6 pb-2 flex gap-1.5">
          {PARTS.map((p) => {
            const done = p.id < maxPart;
            const locked = p.id > maxPart;
            const isActive = p.id === activePart;
            return (
              <button
                key={p.id}
                onClick={() => goPart(p.id)}
                disabled={locked}
                aria-current={isActive ? "step" : undefined}
                aria-disabled={locked || undefined}
                aria-label={`Part ${p.id}: ${p.title}${isActive ? " (current)" : done ? " (completed)" : locked ? " (locked)" : ""}`}
                className="group flex-1 py-2 -my-1 focus-visible:outline-none"
                title={`Part ${p.id}: ${p.title}`}
              >
                <span
                  className={cn(
                    "block h-1.5 rounded-full transition-colors group-focus-visible:ring-2 group-focus-visible:ring-ring",
                    isActive ? "bg-accent" : p.id <= maxPart ? "bg-accent/40" : "bg-line",
                  )}
                />
              </button>
            );
          })}
        </nav>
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

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-8 grid lg:grid-cols-[1fr_320px] gap-8">
        <div className="min-w-0">
          <div className="font-mono text-xs uppercase tracking-[0.18em] text-muted">
            Part {part.id} of 5 · ~{part.estMinutes} min
          </div>
          <h1 ref={headingRef} tabIndex={-1} className="font-display text-step-3 mt-2 outline-none">
            {part.title}
          </h1>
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

function Preflight({ onStart }: { onStart: (fullscreen: boolean) => void }) {
  const [isDesktop, setIsDesktop] = useState(() => (typeof window === "undefined" ? true : window.innerWidth >= 900));
  const [wantFullscreen, setWantFullscreen] = useState(true);
  const accommodationEmail = process.env.NEXT_PUBLIC_ACCOMMODATION_EMAIL ?? "careers@meridian.example";

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 900);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return (
    <div className="theme-dark min-h-screen bg-paper text-ink flex items-center justify-center px-5 py-12">
      <div className="max-w-lg w-full rise">
        <Logo />
        <h1 className="font-display text-step-3 mt-6">Readiness check</h1>
        <p className="mt-3 text-ink-soft">
          A few things before the clock continues. Plan for one focused, uninterrupted sitting.
        </p>
        <ul className="mt-6 space-y-3 text-sm">
          {[
            "You have ~90 minutes of work and a 2-hour cap.",
            "Your progress saves automatically as you go.",
            "Use the built-in calculator and scratchpad — you won't need to leave the page.",
            "We record basic integrity signals (time on task, focus changes) for human review only. AI can do this arithmetic; we assess the reasoning you show and defend.",
          ].map((t) => (
            <li key={t} className="flex gap-2.5">
              <span className="text-accent mt-0.5">›</span>
              <span className="text-ink-soft">{t}</span>
            </li>
          ))}
        </ul>
        {!isDesktop && (
          <div className="mt-5 rounded-[var(--radius)] border border-warn/40 bg-warn/10 px-3 py-2 text-sm text-warn">
            This assessment is best on a desktop or laptop. You can continue, but a larger screen is strongly
            recommended.
          </div>
        )}
        <label className="mt-6 flex items-center gap-2.5 text-sm text-ink-soft cursor-pointer">
          <input
            type="checkbox"
            checked={wantFullscreen}
            onChange={(e) => setWantFullscreen(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          Enter fullscreen to reduce distractions (optional)
        </label>
        <div className="mt-6">
          <Button size="lg" className="w-full" onClick={() => onStart(wantFullscreen)}>
            Begin assessment
          </Button>
        </div>
        <p className="mt-5 text-xs text-muted">
          Need an accommodation?{" "}
          <a className="underline hover:text-ink" href={`mailto:${accommodationEmail}`}>
            Email us
          </a>{" "}
          and we&apos;ll arrange an accessible alternative.
        </p>
      </div>
    </div>
  );
}
