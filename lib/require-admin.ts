import { cookies } from "next/headers";
import { ADMIN_COOKIE, isAdminCookieValid } from "./session";

export async function isAdmin(): Promise<boolean> {
  const jar = await cookies();
  return isAdminCookieValid(jar.get(ADMIN_COOKIE)?.value);
}
