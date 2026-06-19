import { redirect } from "next/navigation";
import { loadSubmission } from "@/lib/auth-helpers";
import { generateCase } from "@/lib/engine/case";
import { buildClientCase } from "@/lib/exam";
import { msUntil } from "@/lib/utils";
import ExamRunner from "@/components/exam/runner";

export const dynamic = "force-dynamic";

export default async function ExamPage() {
  const submission = await loadSubmission();
  if (!submission) redirect("/apply");
  if (submission.status === "SUBMITTED") redirect("/done");

  const inputs = generateCase(Number(submission.seed));
  const clientCase = buildClientCase(inputs);

  const answers = (submission.answers as Record<string, unknown>) ?? {};
  const formulas = (answers.formulas as Record<string, string>) ?? {};
  const scratch = ((answers.scratch as Record<string, string>) ?? {}).notes ?? "";

  const initialRemainingMs = msUntil(submission.deadlineAt);

  return (
    <ExamRunner
      clientCase={clientCase}
      deadlineISO={submission.deadlineAt.toISOString()}
      initialRemainingMs={initialRemainingMs}
      initialPart={submission.currentPart}
      initialFormulas={formulas}
      initialScratch={scratch}
      initialJudgment={submission.judgmentText ?? ""}
    />
  );
}
