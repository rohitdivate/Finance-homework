/**
 * Tiny, safe arithmetic evaluator for the in-browser model builder. Supports
 * numbers, + - * / ^, unary minus, parentheses, and named variables (the
 * candidate's seeded inputs). No eval / Function — pure tokenizer + shunting
 * yard. Runs identically on client and server.
 */
export type Vars = Record<string, number>;

type Tok =
  | { t: "num"; v: number }
  | { t: "id"; v: string }
  | { t: "op"; v: string }
  | { t: "lp" }
  | { t: "rp" };

function tokenize(src: string): Tok[] {
  const toks: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === " " || ch === "\t" || ch === ",") {
      i++;
      continue;
    }
    if (ch >= "0" && ch <= "9") {
      let j = i + 1;
      while (j < src.length && /[0-9._eE+\-]/.test(src[j])) {
        // allow exponent sign only right after e/E
        if ((src[j] === "+" || src[j] === "-") && !/[eE]/.test(src[j - 1])) break;
        j++;
      }
      const num = Number(src.slice(i, j).replace(/_/g, ""));
      if (!Number.isFinite(num)) throw new Error("bad number");
      toks.push({ t: "num", v: num });
      i = j;
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let j = i + 1;
      while (j < src.length && /[a-zA-Z0-9]/.test(src[j])) j++;
      toks.push({ t: "id", v: src.slice(i, j) });
      i = j;
      continue;
    }
    if ("+-*/^".includes(ch)) {
      toks.push({ t: "op", v: ch });
      i++;
      continue;
    }
    if (ch === "(") {
      toks.push({ t: "lp" });
      i++;
      continue;
    }
    if (ch === ")") {
      toks.push({ t: "rp" });
      i++;
      continue;
    }
    throw new Error(`unexpected char '${ch}'`);
  }
  return toks;
}

const PREC: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2, "^": 3 };
const RIGHT: Record<string, boolean> = { "^": true };

/** Evaluate an expression (optionally prefixed with `=`). Throws on invalid input. */
export function evalFormula(input: string, vars: Vars = {}): number {
  const src = input.trim().replace(/^=/, "");
  if (!src) throw new Error("empty");
  const toks = tokenize(src);

  // mark unary minus/plus
  const out: Tok[] = [];
  const ops: Tok[] = [];
  let prevValue = false; // was the previous token a value/rp?
  for (let k = 0; k < toks.length; k++) {
    const tk = toks[k];
    if (tk.t === "num") {
      out.push(tk);
      prevValue = true;
    } else if (tk.t === "id") {
      out.push(tk);
      prevValue = true;
    } else if (tk.t === "op") {
      let op = tk.v;
      if ((op === "-" || op === "+") && !prevValue) {
        op = op === "-" ? "u-" : "u+"; // unary
      }
      while (ops.length) {
        const top = ops[ops.length - 1];
        if (top.t !== "op") break;
        const topName = top.v;
        const isUnaryTop = topName === "u-" || topName === "u+";
        const curIsUnary = op === "u-" || op === "u+";
        if (curIsUnary) break;
        const pa = isUnaryTop ? 4 : PREC[topName];
        const pb = PREC[op];
        if (pa > pb || (pa === pb && !RIGHT[op])) out.push(ops.pop()!);
        else break;
      }
      ops.push({ t: "op", v: op });
      prevValue = false;
    } else if (tk.t === "lp") {
      ops.push(tk);
      prevValue = false;
    } else if (tk.t === "rp") {
      while (ops.length && ops[ops.length - 1].t !== "lp") out.push(ops.pop()!);
      if (!ops.length) throw new Error("mismatched )");
      ops.pop();
      prevValue = true;
    }
  }
  while (ops.length) {
    const o = ops.pop()!;
    if (o.t === "lp") throw new Error("mismatched (");
    out.push(o);
  }

  const st: number[] = [];
  for (const tk of out) {
    if (tk.t === "num") st.push(tk.v);
    else if (tk.t === "id") {
      const key = Object.keys(vars).find((k) => k.toLowerCase() === tk.v.toLowerCase());
      if (key === undefined) throw new Error(`unknown variable '${tk.v}'`);
      st.push(vars[key]);
    } else if (tk.t === "op") {
      if (tk.v === "u-") {
        const a = st.pop();
        if (a === undefined) throw new Error("bad expr");
        st.push(-a);
      } else if (tk.v === "u+") {
        // no-op
      } else {
        const b = st.pop();
        const a = st.pop();
        if (a === undefined || b === undefined) throw new Error("bad expr");
        switch (tk.v) {
          case "+": st.push(a + b); break;
          case "-": st.push(a - b); break;
          case "*": st.push(a * b); break;
          case "/": st.push(a / b); break;
          case "^": st.push(Math.pow(a, b)); break;
          default: throw new Error("bad op");
        }
      }
    }
  }
  if (st.length !== 1 || !Number.isFinite(st[0])) throw new Error("bad expr");
  return st[0];
}

/** Safe wrapper: returns the value or null on any parse/eval error. */
export function tryEval(input: string, vars: Vars = {}): number | null {
  try {
    return evalFormula(input, vars);
  } catch {
    return null;
  }
}
