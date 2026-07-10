import { NextResponse } from "next/server";
import { adminLoginSchema } from "@/lib/validation";
import { env } from "@/lib/env";
import { safeEqual } from "@/lib/crypto";
import { setAdminCookie } from "@/lib/session";
import { rateLimit, clientIp } from "@/lib/ratelimit";

export async function POST(req: Request) {
  // Tight per-IP limit on password guessing. (In-memory + per-instance; back
  // with a shared store like Upstash for multi-instance deployments. A global
  // cap was considered but rejected — a single client could trip it and lock
  // every recruiter out, a worse failure mode than the residual per-IP risk.)
  if (!rateLimit(`adminlogin:${clientIp(req)}`, 5, 5 * 60_000)) {
    return NextResponse.json({ error: "Too many attempts. Please wait a few minutes." }, { status: 429 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const parsed = adminLoginSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Password required" }, { status: 400 });

  if (!safeEqual(parsed.data.password, env.adminPassword())) {
    return NextResponse.json({ error: "Incorrect password" }, { status: 401 });
  }
  await setAdminCookie();
  return NextResponse.json({ ok: true });
}
