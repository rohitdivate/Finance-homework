import { z } from "zod";

export const startSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  consentData: z.literal(true),
  consentProctor: z.literal(true),
  source: z.string().max(120).optional(),
  utm: z.record(z.string(), z.string()).optional(),
});

const answerValue = z.union([z.number(), z.null()]);

export const saveSchema = z.object({
  answers: z.record(z.string(), answerValue).optional(),
  formulas: z.record(z.string(), z.string().max(200)).optional(),
  scratch: z.record(z.string(), z.string().max(4000)).optional(),
  judgmentText: z.string().max(4000).optional(),
  currentPart: z.number().int().min(1).max(5).optional(),
  telemetry: z
    .object({
      blurCount: z.number().int().min(0).max(100000).optional(),
      pasteBlocked: z.number().int().min(0).max(100000).optional(),
      copyBlocked: z.number().int().min(0).max(100000).optional(),
      fullscreenExits: z.number().int().min(0).max(100000).optional(),
      clientElapsedMs: z.number().min(0).max(1e12).optional(),
      partTimings: z.record(z.string(), z.number().min(0).max(1e12)).optional(),
    })
    .optional(),
});

export const submitSchema = saveSchema;

export const completeSchema = z.object({
  linkedinUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => /linkedin\.com\//i.test(v), "Enter a valid LinkedIn profile URL"),
});

export const adminLoginSchema = z.object({ password: z.string().min(1).max(200) });
