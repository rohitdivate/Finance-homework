"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** Admin-only erasure control. Deletes the candidate, submission, and resume. */
export function DeleteCandidate({ candidateId, name }: { candidateId: string; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onDelete() {
    if (!confirm(`Permanently delete ${name}'s application, answers, and resume? This cannot be undone.`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/candidate/${candidateId}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error ?? "Could not delete.");
        setBusy(false);
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setError("Network error.");
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      <button
        onClick={onDelete}
        disabled={busy}
        className="text-sm text-danger hover:underline disabled:opacity-50"
      >
        {busy ? "Deleting…" : "Delete candidate data"}
      </button>
      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  );
}
