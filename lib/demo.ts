/**
 * Client-only session state for the no-database live demo. The full product
 * persists to Postgres; this variant keeps everything in the browser
 * (sessionStorage) so the assessment can be taken on a static deploy. The seed
 * is derived from the email so a candidate's case is stable across the sitting.
 */
import { deriveSeed } from "@/lib/engine/seed";
import type { GradeResult } from "@/lib/engine/types";

const DEMO_SECRET = "meridian-live-demo-v1"; // public: seed secrecy isn't required in the demo
const K_SESSION = "meridian.session";
const K_WORK = "meridian.work";
const K_RESULT = "meridian.result";

export interface DemoSession {
  name: string;
  email: string;
  seed: number;
  startedAt: number;
  deadlineAt: number;
}

export interface DemoWork {
  formulas: Record<string, string>;
  scratch: string;
  judgment: string;
  currentPart: number;
}

export interface DemoResult {
  name: string;
  autoScore: number;
  bonus: number;
  parts: GradeResult["parts"];
  cells: GradeResult["cells"];
}

export function startSession(name: string, email: string, durationMin: number): DemoSession {
  const seed = deriveSeed(email, DEMO_SECRET);
  const now = Date.now();
  const s: DemoSession = { name, email, seed, startedAt: now, deadlineAt: now + durationMin * 60_000 };
  try {
    sessionStorage.setItem(K_SESSION, JSON.stringify(s));
    sessionStorage.removeItem(K_WORK);
    sessionStorage.removeItem(K_RESULT);
  } catch {}
  return s;
}

function read<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export const loadSession = () => read<DemoSession>(K_SESSION);
export const loadWork = () => read<DemoWork>(K_WORK);
export const loadResult = () => read<DemoResult>(K_RESULT);

export function saveWork(work: DemoWork) {
  try {
    sessionStorage.setItem(K_WORK, JSON.stringify(work));
  } catch {}
}

export function saveResult(result: DemoResult) {
  try {
    sessionStorage.setItem(K_RESULT, JSON.stringify(result));
  } catch {}
}

export function clearSession() {
  try {
    [K_SESSION, K_WORK, K_RESULT].forEach((k) => sessionStorage.removeItem(k));
  } catch {}
}
