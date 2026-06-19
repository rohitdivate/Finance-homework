/** Centralized, validated access to server environment. */
function required(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export const env = {
  serverSecret: () => required("SERVER_SECRET", process.env.NODE_ENV !== "production" ? "dev-pepper" : undefined),
  sessionSecret: () => required("SESSION_SECRET", process.env.NODE_ENV !== "production" ? "dev-session" : undefined),
  adminPassword: () => required("ADMIN_PASSWORD", process.env.NODE_ENV !== "production" ? "meridian-admin" : undefined),
  blobToken: () => process.env.BLOB_READ_WRITE_TOKEN,
  resendKey: () => process.env.RESEND_API_KEY,
  recruiterEmail: () => process.env.RECRUITER_EMAIL,
  isProd: process.env.NODE_ENV === "production",
};
