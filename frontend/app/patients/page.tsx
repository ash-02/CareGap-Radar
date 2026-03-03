"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { PageIntro } from "@/components/page-intro";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/use-auth";

type Patient = {
  id: string;
  external_id: string;
  full_name: string;
  metadata_json: Record<string, unknown>;
};

export default function PatientsPage() {
  const { auth, loading } = useAuth(["admin", "clinician", "reviewer", "compliance"]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading || !auth) return;
    apiFetch<Patient[]>("/patients")
      .then(setPatients)
      .catch((fetchError) => setError(fetchError instanceof Error ? fetchError.message : "Failed to load patients"));
  }, [auth, loading]);

  const filteredPatients = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return patients;
    }
    return patients.filter((patient) =>
      [patient.full_name, patient.external_id, String(patient.metadata_json?.pattern || "")]
        .some((value) => value.toLowerCase().includes(normalized))
    );
  }, [patients, query]);

  if (loading || !auth) {
    return <div className="panel p-8 text-sm text-graphite/60">Loading patient roster...</div>;
  }

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Patient Roster"
        title="Synthetic cohort for governed care-gap review"
        description="Browse the synthetic patient dataset, inspect longitudinal wearable metrics, and launch the governed multi-agent workflow from any patient detail view."
        actions={
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by patient or pattern"
            className="rounded-2xl border border-white/70 bg-white px-4 py-3 text-sm text-graphite outline-none"
          />
        }
      />
      {error ? <div className="rounded-2xl bg-coral/10 p-4 text-sm text-coral">{error}</div> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        {filteredPatients.map((patient) => (
          <Link key={patient.id} href={`/patients/${patient.id}`} className="panel block p-6 transition hover:-translate-y-0.5 hover:bg-white/90">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-graphite/45">{patient.external_id}</p>
                <h3 className="mt-3 text-2xl font-semibold text-graphite">{patient.full_name}</h3>
                <p className="mt-3 text-sm leading-6 text-graphite/68">
                  Synthetic wearable profile ready for signal analysis, governance scoring, and clinician-safe briefing generation.
                </p>
              </div>
              <span className="rounded-full bg-mint/70 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-graphite">
                {String(patient.metadata_json?.pattern || "synthetic").replaceAll("_", " ")}
              </span>
            </div>
          </Link>
        ))}
      </div>
      {!filteredPatients.length && !error ? <div className="panel p-8 text-sm text-graphite/60">No patients match the current search.</div> : null}
    </div>
  );
}
