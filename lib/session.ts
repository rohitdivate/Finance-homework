import { cookies, headers } from "next/headers";
import { sign, unsign, sha256 } from "./crypto";

export const CANDIDATE_COOKIE = "m_sess";
export const ADMIN_COOKIE = "m_admin";

/**
 * Should the cookie carry the Secure flag? Prefer the proxy-set
 * x-forwarded-proto (Vercel/most hosts set it to "https"), so HTTPS
 * previews/staging get Secure cookies regardless of NODE_ENV. When the header
 * is absent we can't reliably infer the scheme from the Host, so fall back to
 * NODE_ENV — this keeps plain-HTTP localhost/LAN dev working (cookies aren't
 * silently dropped) while production defaults to Secure.
 */
async function isSecureRequest(): Promise<boolean> {
  try {
    const proto = (await headers()).get("x-forwarded-proto")?.split(",")[0]?.trim();
    if (proto) return proto === "https";
  } catch {
    // headers() unavailable outside a request scope — fall through
  }
  return process.env.NODE_ENV === "production";
}

export interface CandidateSession {
  submissionId: string;
  token: string;
}

/** Build the signed cookie value binding a browser to one submission. */
export function buildSessionCookie(submissionId: string, token: string): string {
  return sign(`${submissionId}:${token}`);
}

export function tokenHash(token: string): string {
  return sha256(token);
}

export async function setCandidateCookie(submissionId: string, token: string) {
  const jar = await cookies();
  jar.set(CANDIDATE_COOKIE, buildSessionCookie(submissionId, token), {
    httpOnly: true,
    secure: await isSecureRequest(),
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 4, // 4h — comfortably longer than the 2h exam
  });
}

export async function readCandidateSession(): Promise<CandidateSession | null> {
  const jar = await cookies();
  const raw = jar.get(CANDIDATE_COOKIE)?.value;
  if (!raw) return null;
  const val = unsign(raw);
  if (!val) return null;
  const idx = val.indexOf(":");
  if (idx < 0) return null;
  return { submissionId: val.slice(0, idx), token: val.slice(idx + 1) };
}

const ADMIN_TTL_MS = 60 * 60 * 12 * 1000;

export async function setAdminCookie() {
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, sign(`admin:${Date.now() + ADMIN_TTL_MS}`), {
    httpOnly: true,
    secure: await isSecureRequest(),
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function clearAdminCookie() {
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);
}

export function isAdminCookieValid(raw: string | undefined): boolean {
  if (!raw) return false;
  const val = unsign(raw);
  if (!val || !val.startsWith("admin:")) return false;
  const expiry = Number(val.slice("admin:".length));
  return Number.isFinite(expiry) && Date.now() < expiry;
}
