/**
 * Resume storage abstraction. Uses Vercel Blob when BLOB_READ_WRITE_TOKEN is
 * present (prod), otherwise the local filesystem (dev). Files are validated by
 * magic bytes and stored under randomized keys; downloads are gated by admin.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomToken } from "./crypto";
import { env } from "./env";

const LOCAL_DIR = path.join(process.cwd(), ".uploads");

export const ALLOWED = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
} as const;

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;

/** Sniff magic bytes; returns a normalized extension or null if unsupported. */
export function sniffResume(buf: Buffer): "pdf" | "docx" | null {
  if (buf.length >= 4 && buf.toString("ascii", 0, 4) === "%PDF") return "pdf";
  // DOCX is a ZIP container: PK\x03\x04
  if (buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) return "docx";
  return null;
}

export async function storeResume(buf: Buffer, ext: "pdf" | "docx"): Promise<string> {
  const key = `resumes/${randomToken(16)}.${ext}`;
  const token = env.blobToken();
  if (token) {
    const { put } = await import("@vercel/blob");
    const res = await put(key, buf, { access: "public", token, addRandomSuffix: false, contentType: ext === "pdf" ? "application/pdf" : "application/octet-stream" });
    return `blob:${res.url}`;
  }
  await fs.mkdir(path.join(LOCAL_DIR, "resumes"), { recursive: true });
  await fs.writeFile(path.join(LOCAL_DIR, key), buf);
  return `local:${key}`;
}

/** Delete a stored resume (blob or local). Best-effort; never throws. */
export async function deleteResume(resumeKey: string): Promise<void> {
  try {
    if (resumeKey.startsWith("blob:")) {
      const url = resumeKey.slice("blob:".length);
      const token = env.blobToken();
      if (token) {
        const { del } = await import("@vercel/blob");
        await del(url, { token });
      }
      return;
    }
    if (resumeKey.startsWith("local:")) {
      const key = resumeKey.slice("local:".length);
      await fs.rm(path.join(LOCAL_DIR, key), { force: true });
    }
  } catch {
    // erasure is best-effort; a missing object is already "deleted"
  }
}

export interface ResumeFile {
  buf: Buffer;
  contentType: string;
  filename: string;
}

export async function readResume(resumeKey: string): Promise<ResumeFile | null> {
  const ext = resumeKey.endsWith(".pdf") ? "pdf" : "docx";
  const contentType = ext === "pdf" ? "application/pdf" : ALLOWED["application/vnd.openxmlformats-officedocument.wordprocessingml.document"] && "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (resumeKey.startsWith("blob:")) {
    const url = resumeKey.slice("blob:".length);
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return { buf, contentType: contentType || "application/octet-stream", filename: `resume.${ext}` };
  }
  if (resumeKey.startsWith("local:")) {
    const key = resumeKey.slice("local:".length);
    try {
      const buf = await fs.readFile(path.join(LOCAL_DIR, key));
      return { buf, contentType: contentType || "application/octet-stream", filename: `resume.${ext}` };
    } catch {
      return null;
    }
  }
  return null;
}
