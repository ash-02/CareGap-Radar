"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

import { apiFetch } from "@/lib/api";
import { setStoredAuth } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@caregap.local");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await apiFetch<{ access_token: string; user: { id: string; email: string; full_name: string; role: string } }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
      });
      setStoredAuth({ token: result.access_token, user: result.user });
      router.replace("/alerts");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="grid w-full max-w-6xl gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="panel overflow-hidden p-8 lg:p-12">
          <p className="text-xs uppercase tracking-[0.24em] text-graphite/50">Student Project Version</p>
          <h1 className="mt-4 font-[var(--font-display)] text-5xl font-bold leading-tight text-graphite">
            Wearable signals into simple AI-generated care alerts.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-graphite/70">
            This demo reads synthetic Apple Watch-style metrics, detects unusual patterns, scores risk, and uses an LLM to generate a clinician-style briefing.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              ["Signal analysis", "Compare today with the recent baseline"],
              ["Risk scoring", "Turn triggered rules into a simple alert score"],
              ["LLM briefing", "Generate a short review note for the alert"]
            ].map(([label, copy], index) => (
              <div key={label} className={`rounded-[1.75rem] p-5 ${index === 1 ? "bg-coral text-white" : "bg-graphite text-sand"}`}>
                <p className="text-sm font-medium">{label}</p>
                <p className={`mt-3 text-sm leading-6 ${index === 1 ? "text-white/80" : "text-sand/70"}`}>{copy}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 rounded-[2rem] border border-white/60 bg-white/45 p-5">
            <p className="text-xs uppercase tracking-[0.18em] text-graphite/45">Simple demo flow</p>
            <p className="mt-3 text-sm leading-7 text-graphite/70">
              Sign in, open the Data page once to seed synthetic records, then inspect patients, alerts, and the LLM-generated summaries.
            </p>
          </div>
        </section>
        <section className="panel p-8 lg:p-10">
          <p className="text-xs uppercase tracking-[0.24em] text-graphite/50">Demo Login</p>
          <div className="mt-4 rounded-3xl bg-white/70 p-5 text-sm leading-7 text-graphite/75">
            Demo account: `admin@caregap.local` / `admin123`
          </div>
          <form onSubmit={onSubmit} className="mt-8 space-y-4">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-graphite/70">Email</span>
              <input value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-2xl border border-white/70 bg-white px-4 py-3 outline-none ring-0" />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-graphite/70">Password</span>
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-2xl border border-white/70 bg-white px-4 py-3 outline-none ring-0" />
            </label>
            {error ? <p className="rounded-2xl bg-coral/10 px-4 py-3 text-sm text-coral">{error}</p> : null}
            <button disabled={loading} className="w-full rounded-2xl bg-coral px-4 py-3 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60">
              {loading ? "Signing in..." : "Open Demo"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
