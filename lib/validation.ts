import { z } from "zod";

// caps on Json record sizes to prevent unbounded writes
const boundedRecord = <V extends z.ZodTypeAny>(v: V, max = 64) =>
  z.record(z.string().max(40), v).refine((o) => Object.keys(o).length <= max, `too many keys`);

export const startSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  consentData: z.literal(true),
  consentProctor: z.literal(true),
  source: z.string().max(120).optional(),
  utm: boundedRecord(z.string().max(200), 12).optional(),
});

const answerValue = z.union([z.number(), z.null()]);

export const saveSchema = z.object({
  answers: boundedRecord(answerValue, 40).optional(),
  formulas: boundedRecord(z.string().max(200), 40).optional(),
  scratch: boundedRecord(z.string().max(8000), 8).optional(),
  judgmentText: z.string().max(8000).optional(),
  currentPart: z.number().int().min(1).max(5).optional(),
  telemetry: z
    .object({
      blurCount: z.number().int().min(0).max(100000).optional(),
      pasteBlocked: z.number().int().min(0).max(100000).optional(),
      copyBlocked: z.number().int().min(0).max(100000).optional(),
      fullscreenExits: z.number().int().min(0).max(100000).optional(),
      clientElapsedMs: z.number().min(0).max(1e12).optional(),
      partTimings: boundedRecord(z.number().min(0).max(1e12), 16).optional(),
    })
    .optional(),
});

export const submitSchema = saveSchema;

export const completeSchema = z.object({
  linkedinUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => {
      try {
        const u = new URL(v);
        return u.protocol === "https:" && /(^|\.)linkedin\.com$/i.test(u.hostname);
      } catch {
        return false;
      }
    }, "Enter a valid https://linkedin.com profile URL"),
});

export const adminLoginSchema = z.object({ password: z.string().min(1).max(200) });
