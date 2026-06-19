import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function fmtUSD(n: number, dp = 2): string {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: dp, maximumFractionDigits: dp });
}

export function fmtNum(n: number, dp = 0): string {
  return n.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
}

export function fmtPct(n: number, dp = 2): string {
  return `${(n * 100).toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp })}%`;
}

/** Milliseconds until a future date, floored at 0. */
export function msUntil(d: Date): number {
  return Math.max(0, d.getTime() - Date.now());
}
