"use client";

import { ChangeEvent, useEffect, useState } from "react";

import { JsonViewer } from "@/components/json-viewer";
import { PageIntro } from "@/components/page-intro";
import { apiFetch, apiFormFetch } from "@/lib/api";
import { useAuth } from "@/lib/use-auth";

type Policy = {
  id: string;
  name: string;
  policy_json: Record<string, unknown>;
};

export default function AdminPage() {
  const { auth, loading } = useAuth(["admin"]);
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [policyText, setPolicyText] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [lastSeedSummary, setLastSeedSummary] = useState<{ patients: number; observations: number; autoRuns: number } | null>(null);

  useEffect(() => {
    if (loading || !auth) return;
    apiFetch<Policy[]>("/policies")
      .then((policies) => {
        const active = policies[0];
        setPolicy(active);
        setPolicyText(JSON.stringify(active.policy_json, null, 2));
      })
      .catch((error) => setMessage(error instanceof Error ? error.message : "Failed to load policy"));
  }, [auth, loading]);

  const runSeed = async () => {
    const result = await apiFetch<{ patients_created: number; observations_created: number; pipeline_runs_triggered: number }>("/seed", { method: "POST" });
    setLastSeedSummary({ patients: result.patients_created, observations: result.observations_created, autoRuns: result.pipeline_runs_triggered });
    setMessage(
      `Seeded ${result.patients_created} patients and ${result.observations_created} observations. Auto-ran ${result.pipeline_runs_triggered} patient workflow${result.pipeline_runs_triggered === 1 ? "" : "s"}.`
    );
  };

  const uploadCsv = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    const result = await apiFormFetch<{ message: string }>("/ingest/csv", formData);
    setMessage(result.message);
  };

  const savePolicy = async () => {
    if (!policy) return;
    const parsed = JSON.parse(policyText);
    const result = await apiFetch<Policy>(`/policies/${policy.id}`, {
      method: "PUT",
      body: JSON.stringify({ name: policy.name, policy_json: parsed })
    });
    setPolicy(result);
    setPolicyText(JSON.stringify(result.policy_json, null, 2));
    setMessage(`Policy updated to versioned config for ${result.name}.`);
  };

  if (loading || !auth) {
    return <div className="panel p-8 text-sm text-graphite/60">Loading admin controls...</div>;
  }

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Data Setup"
        title="Seed or upload wearable data"
        description="Use this page once to load synthetic records or upload a CSV. After import, the app automatically evaluates the latest day for each affected patient and creates alerts when needed."
      />
      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <section className="space-y-6">
          <div className="panel p-6">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-graphite/60">Synthetic seed</p>
            <p className="mt-3 text-sm text-graphite/70">Create ten synthetic patients with thirty days of Apple Health-style wearable metrics. After seeding, the latest day for each patient is automatically evaluated by the pipeline.</p>
            <button onClick={runSeed} className="mt-4 rounded-2xl bg-coral px-4 py-3 text-sm font-semibold text-white">Seed dataset</button>
            {lastSeedSummary ? (
              <div className="mt-4 rounded-2xl bg-mint/45 p-4 text-sm text-graphite/75">
                Last seed run created {lastSeedSummary.patients} patients, wrote {lastSeedSummary.observations} observations, and auto-ran {lastSeedSummary.autoRuns} patient workflows.
              </div>
            ) : null}
          </div>
          <div className="panel p-6">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-graphite/60">CSV ingest</p>
            <p className="mt-3 text-sm text-graphite/70">Upload normalized wearable data for admin-only bulk ingest. The app automatically evaluates the latest uploaded day for each affected patient.</p>
            <input type="file" accept=".csv" onChange={uploadCsv} className="mt-4 block w-full text-sm text-graphite/70" />
            <div className="mt-4 rounded-2xl bg-white/65 p-4 text-xs leading-6 text-graphite/65">
              Columns: `patient_external_id,date,sleep_hours,resting_hr,hrv,steps`
            </div>
          </div>
          {message ? <div className="rounded-2xl bg-white/80 p-4 text-sm text-graphite/75">{message}</div> : null}
        </section>
        <section className="panel p-6">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-graphite/60">Optional settings</p>
          <textarea value={policyText} onChange={(event) => setPolicyText(event.target.value)} className="mt-4 min-h-[420px] w-full rounded-3xl border border-white/70 bg-white p-5 font-mono text-sm outline-none" />
          <div className="mt-4 flex items-center justify-between">
            <button onClick={savePolicy} className="rounded-2xl bg-graphite px-4 py-3 text-sm font-semibold text-sand">Save policy</button>
            {policy ? <span className="text-xs uppercase tracking-[0.18em] text-graphite/45">{policy.name}</span> : null}
          </div>
          {policy ? (
            <div className="mt-6">
              <p className="mb-2 text-xs uppercase tracking-[0.18em] text-graphite/45">Current settings snapshot</p>
              <JsonViewer data={policy.policy_json} />
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
