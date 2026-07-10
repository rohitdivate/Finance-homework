"use client";

import { useMemo, useState } from "react";
import { tryEval, type Vars } from "@/lib/formula";
import { fmtUSD, fmtNum, fmtPct, cn } from "@/lib/utils";
import type { CellDef, DisplayInput } from "@/lib/exam";

export function formatValue(kind: CellDef["kind"], n: number): string {
  switch (kind) {
    case "currency": return fmtUSD(n, 2);
    case "currency0": return fmtUSD(n, 0);
    case "percent": return fmtPct(n, 2);
    case "ratio": return `${n.toFixed(2)}×`;
    case "months": return `${n.toFixed(1)} mo`;
    default:
      return Math.abs(n) < 1 && n !== 0 ? n.toPrecision(3) : fmtNum(n, 2);
  }
}

/** A spreadsheet-style cell: accepts a number or an =formula referencing inputs. */
export function FormulaCell({
  def,
  vars,
  formula,
  onChange,
  flawOptions,
}: {
  def: CellDef;
  vars: Vars;
  formula: string;
  onChange: (formula: string, value: number | null) => void;
  flawOptions?: string[];
}) {
  const computed = useMemo(() => (formula.trim() ? tryEval(formula, vars) : null), [formula, vars]);
  const isFormula = /[a-zA-Z()+\-*/^=]/.test(formula) && formula.trim().length > 0;
  const invalid = formula.trim().length > 0 && computed === null;

  if (def.kind === "select" && def.options && !flawOptions) {
    return (
      <div>
        <label htmlFor={`cell-${def.key}`} className="block text-sm font-medium text-ink mb-1.5">
          {def.label}
        </label>
        <select
          id={`cell-${def.key}`}
          value={formula}
          onChange={(e) => onChange(e.target.value, Number(e.target.value))}
          className="w-full h-11 rounded-[var(--radius)] border border-line-strong bg-surface px-3 font-mono tnum outline-none focus:border-accent"
        >
          <option value="">Select…</option>
          {def.options.map((o) => (
            <option key={o.value} value={String(o.value)}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  if (flawOptions) {
    return (
      <fieldset>
        <legend className="block text-sm font-medium text-ink mb-2">{def.label}</legend>
        <div className="space-y-2">
          {flawOptions.map((opt, i) => (
            <label
              key={i}
              className={cn(
                "flex items-start gap-3 rounded-[var(--radius)] border px-3 py-2.5 text-sm cursor-pointer transition-colors",
                formula === String(i) ? "border-accent bg-accent/8" : "border-line-strong hover:bg-surface-2",
              )}
            >
              <input
                type="radio"
                name={def.key}
                checked={formula === String(i)}
                onChange={() => onChange(String(i), i)}
                className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
              />
              <span>{opt}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  const fbId = `cell-${def.key}-fb`;
  return (
    <div>
      <label htmlFor={`cell-${def.key}`} className="flex items-baseline justify-between text-sm font-medium text-ink mb-1.5">
        <span>{def.label}</span>
        {def.unit && <span className="text-xs text-muted font-normal">{def.unit}</span>}
      </label>
      <div className="relative">
        <input
          id={`cell-${def.key}`}
          value={formula}
          onChange={(e) => {
            const v = e.target.value;
            onChange(v, v.trim() ? tryEval(v, vars) : null);
          }}
          inputMode="text"
          aria-describedby={fbId}
          aria-invalid={invalid || undefined}
          placeholder="value or =formula"
          className={cn(
            // editable answer cells carry a faint accent tint so they read as fillable
            "w-full h-11 rounded-[var(--radius)] border bg-accent/[0.03] px-3 font-mono tnum outline-none transition-colors focus:border-accent focus:bg-surface",
            invalid ? "border-danger/50" : "border-line-strong",
          )}
        />
      </div>
      <div id={fbId} role="status" aria-live="polite" className="mt-1 h-4 text-xs font-mono tnum">
        {invalid ? (
          <span className="text-danger">Invalid formula</span>
        ) : isFormula && computed !== null ? (
          <span className="pop text-compute">= {formatValue(def.kind, computed)}</span>
        ) : null}
      </div>
    </div>
  );
}

/** Persistent reference of the candidate's seeded inputs + formula variable names. */
export function InputsPanel({ inputs }: { inputs: DisplayInput[] }) {
  return (
    <div className="rounded-[14px] border border-line bg-surface">
      <div className="border-b border-line px-4 py-3">
        <div className="font-display text-base">Your case</div>
        <p className="text-xs text-muted mt-0.5">Unique to you. Use the variable names in formulas.</p>
      </div>
      <dl className="divide-y divide-line">
        {inputs.map((i) => (
          <div key={i.key} className="flex items-center justify-between gap-3 px-4 py-2">
            <dt className="text-sm text-ink-soft">
              {i.label}
              <code className="ml-2 rounded bg-surface-2 px-1 py-0.5 text-[11px] font-mono text-accent">{i.key}</code>
              {i.note && <span className="block text-[11px] text-muted">{i.note}</span>}
            </dt>
            <dd className="font-mono tnum text-sm text-ink shrink-0">{i.display}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** In-app calculator so paste-blocking never traps an honest user. */
export function Calculator({ vars }: { vars: Vars }) {
  const [expr, setExpr] = useState("");
  const [hist, setHist] = useState<{ e: string; v: number }[]>([]);
  const live = expr.trim() ? tryEval(expr, vars) : null;

  return (
    <div className="rounded-[14px] border border-line bg-surface p-4">
      <div className="font-display text-base mb-2">Calculator</div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (live !== null) {
            setHist((h) => [{ e: expr, v: live }, ...h].slice(0, 6));
            setExpr("");
          }
        }}
      >
        <input
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          aria-label="Calculator expression"
          placeholder="e.g. spend * icRate"
          className="w-full h-10 rounded-[var(--radius)] border border-line-strong bg-surface px-3 font-mono tnum text-sm outline-none focus:border-accent"
        />
        <div className="mt-1 h-4 text-xs font-mono tnum text-compute" role="status" aria-live="polite">
          {expr.trim() && live !== null ? `= ${fmtNum(live, 4)}` : expr.trim() ? "…" : ""}
        </div>
      </form>
      {hist.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs font-mono tnum text-muted">
          {hist.map((h, i) => (
            <li key={i} className="flex justify-between gap-2">
              <span className="truncate">{h.e}</span>
              <span className="text-ink shrink-0">{fmtNum(h.v, 2)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Part-3 roll-forward worksheet. Uses the candidate's scenario churn and
 * contribution (which they must derive) and propagates the standard
 * recurrence over 24 months, surfacing the discounted total. */
export function ScenarioModeler({
  vars,
  contribAnswer,
  delta,
  churnF,
  contribF,
  onChange,
}: {
  vars: Vars;
  contribAnswer: number | null;
  delta: number;
  churnF: string;
  contribF: string;
  onChange: (patch: { delta?: number; churnF?: string; contribF?: string }) => void;
}) {
  const setDelta = (d: number) => onChange({ delta: d });
  const setChurnF = (v: string) => onChange({ churnF: v });
  const setContribF = (v: string) => onChange({ contribF: v });

  const evVars = { ...vars, delta, contrib: contribAnswer ?? NaN };
  const churn = churnF.trim() ? tryEval(churnF, evVars) : null;
  const contrib = contribF.trim() ? tryEval(contribF, evVars) : null;

  const rows = useMemo(() => {
    if (churn === null || contrib === null) return null;
    const out: { t: number; accounts: number; disc: number }[] = [];
    let accounts = vars.accounts;
    let total = 0;
    for (let t = 1; t <= 24; t++) {
      accounts = accounts * (1 - churn) + vars.adds;
      const disc = (accounts * contrib) / Math.pow(1 + vars.discount, t);
      total += disc;
      out.push({ t, accounts, disc });
    }
    return { out, total };
  }, [churn, contrib, vars]);

  return (
    <div className="rounded-[14px] border border-line bg-surface-2/50 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="font-display text-base">Roll-forward worksheet</div>
        <div className="flex items-center gap-1.5">
          {[0, 2, 4, 6, 8, 10].map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={delta === d}
              aria-label={`Set price increase to $${d}`}
              onClick={() => setDelta(d)}
              className={cn(
                "h-8 w-10 rounded-md border text-sm font-mono tnum transition-colors",
                delta === d ? "border-accent bg-accent text-accent-fg" : "border-line-strong hover:bg-surface",
              )}
            >
              ${d}
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted mt-2">
        Enter the scenario&apos;s monthly churn and per-account contribution for the selected Δ. Two extra variables are
        available here: <code className="font-mono text-accent">delta</code> (= the Δ you select above) and{" "}
        <code className="font-mono text-accent">contrib</code> (= your Part&nbsp;1 contribution / account). The worksheet
        projects 24 months and discounts the stream — test each Δ to find the optimum, then read off the totals you need
        (incl. Δ=$0 for the net-uplift question).
      </p>

      <div className="grid sm:grid-cols-2 gap-3 mt-3">
        <div>
          <label htmlFor="scn-churn" className="block text-xs font-medium mb-1">Scenario monthly churn</label>
          <input
            id="scn-churn"
            value={churnF}
            onChange={(e) => setChurnF(e.target.value)}
            aria-describedby="scn-churn-fb"
            placeholder="value or =formula"
            className="w-full h-10 rounded-[var(--radius)] border border-line-strong bg-accent/[0.03] px-3 font-mono tnum text-sm outline-none transition-colors focus:border-accent focus:bg-surface"
          />
          <div id="scn-churn-fb" role="status" aria-live="polite" className="h-4 text-xs font-mono tnum text-compute mt-0.5">
            {churn !== null ? fmtPct(churn, 2) : churnF.trim() ? "Invalid formula" : ""}
          </div>
        </div>
        <div>
          <label htmlFor="scn-contrib" className="block text-xs font-medium mb-1">Scenario contribution / account</label>
          <input
            id="scn-contrib"
            value={contribF}
            onChange={(e) => setContribF(e.target.value)}
            aria-describedby="scn-contrib-fb"
            placeholder="value or =formula"
            className="w-full h-10 rounded-[var(--radius)] border border-line-strong bg-accent/[0.03] px-3 font-mono tnum text-sm outline-none transition-colors focus:border-accent focus:bg-surface"
          />
          <div id="scn-contrib-fb" role="status" aria-live="polite" className="h-4 text-xs font-mono tnum text-compute mt-0.5">
            {contrib !== null ? fmtUSD(contrib, 2) : contribF.trim() ? "Invalid formula" : ""}
          </div>
        </div>
      </div>

      {rows && (
        <div className="mt-3">
          <div className="flex items-baseline justify-between border-t border-line pt-3">
            <span className="text-sm text-ink-soft">
              Discounted 24-mo contribution at Δ=${delta}
            </span>
            <span key={delta} className="pop num text-xl text-ink">{fmtUSD(rows.total, 0)}</span>
          </div>
          <details className="mt-2">
            <summary className="text-xs text-muted cursor-pointer">Show monthly projection</summary>
            <div className="mt-2 max-h-48 overflow-auto rounded-md border border-line">
              <table className="w-full text-xs font-mono tnum">
                <thead className="sticky top-0 bg-surface-2 text-muted">
                  <tr>
                    <th className="text-left px-2 py-1">t</th>
                    <th className="text-right px-2 py-1">accounts</th>
                    <th className="text-right px-2 py-1">disc. contrib</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.out.map((r) => (
                    <tr key={r.t} className="border-t border-line">
                      <td className="px-2 py-0.5">{r.t}</td>
                      <td className="text-right px-2 py-0.5">{fmtNum(r.accounts, 0)}</td>
                      <td className="text-right px-2 py-0.5">{fmtUSD(r.disc, 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
