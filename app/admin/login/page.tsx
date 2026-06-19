"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Container, Card, Button, Logo } from "@/components/site";

export default function AdminLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      router.push("/admin");
      router.refresh();
    } else {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? "Incorrect password");
      setLoading(false);
    }
  }

  return (
    <Container className="py-24 flex-1">
      <div className="max-w-sm mx-auto">
        <Logo />
        <h1 className="font-display text-2xl mt-6">Recruiter sign-in</h1>
        <Card className="mt-5 p-6">
          <form onSubmit={submit} className="space-y-4">
            <input
              type="password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Admin password"
              className="w-full h-11 rounded-[var(--radius)] border border-line-strong bg-surface px-3 outline-none focus:border-accent"
            />
            {error && <div className="text-sm text-danger">{error}</div>}
            <Button className="w-full" disabled={loading}>
              {loading ? "Signing in…" : "Sign in"}
            </Button>
          </form>
        </Card>
      </div>
    </Container>
  );
}
