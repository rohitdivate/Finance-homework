"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { generateCase } from "@/lib/engine/case";
import { buildClientCase, type ClientCase } from "@/lib/exam";
import ExamRunner from "@/components/exam/runner";
import { loadSession, loadWork } from "@/lib/demo";

interface Ready {
  clientCase: ClientCase;
  deadlineISO: string;
  seed: number;
  remainingMs: number;
  work: ReturnType<typeof loadWork>;
}

export default function ExamPage() {
  const router = useRouter();
  const [ready, setReady] = useState<Ready | null>(null);

  useEffect(() => {
    const s = loadSession();
    if (!s) {
      router.replace("/apply");
      return;
    }
    const inputs = generateCase(s.seed);
    setReady({
      clientCase: buildClientCase(inputs),
      deadlineISO: new Date(s.deadlineAt).toISOString(),
      seed: s.seed,
      remainingMs: Math.max(0, s.deadlineAt - Date.now()),
      work: loadWork(),
    });
  }, [router]);

  if (!ready) return <div className="min-h-screen bg-paper" aria-busy />;

  const w = ready.work ?? { formulas: {}, scratch: "", judgment: "", currentPart: 1 };
  return (
    <ExamRunner
      clientMode
      seed={ready.seed}
      clientCase={ready.clientCase}
      deadlineISO={ready.deadlineISO}
      initialRemainingMs={ready.remainingMs}
      initialPart={w.currentPart ?? 1}
      initialFormulas={w.formulas ?? {}}
      initialScratch={w.scratch ?? ""}
      initialJudgment={w.judgment ?? ""}
    />
  );
}
