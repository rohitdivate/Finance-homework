/** Centralized, validated access to server environment.
 *
 * Secrets fail CLOSED: they are required unconditionally in production. In
 * non-production, a *random per-process* secret is generated when one is
 * missing — so local dev works without a .env, but we NEVER fall back to a
 * publicly-known constant (which would let anyone forge admin cookies with the
 * shared "dev" secret or precompute a candidate's seeded case).
 */
import crypto from "node:crypto";

const ephemeral = new Map<string, string>();

function required(name: string): string {
  const v = process.env[name];
  if (v) return v;
  if (process.env.NODE_ENV === "production") {
    throw new Error(`Missing required env var: ${name}`);
  }
  // Dev/test: mint a stable-per-process random secret instead of a known constant.
  let e = ephemeral.get(name);
  if (!e) {
    e = crypto.randomBytes(24).toString("hex");
    ephemeral.set(name, e);
    if (process.env.NODE_ENV !== "test") {
      console.warn(`[env] ${name} not set — using an ephemeral random value for this process only.`);
    }
  }
  return e;
}

export const env = {
  serverSecret: () => required("SERVER_SECRET"),
  sessionSecret: () => required("SESSION_SECRET"),
  adminPassword: () => required("ADMIN_PASSWORD"),
  blobToken: () => process.env.BLOB_READ_WRITE_TOKEN,
  resendKey: () => process.env.RESEND_API_KEY,
  recruiterEmail: () => process.env.RECRUITER_EMAIL,
  isProd: process.env.NODE_ENV === "production",
};
