"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { PageIntro } from "@/components/page-intro";
import { StatusPill } from "@/components/status-pill";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/use-auth";

type Alert = {
  id: string;
  alert_type: string;
  status: string;
  risk_score: number;
  patient_id: string;
  index_date: string;
  escalation_flag: boolean;
};

export default function AlertsPage() {
  const { auth, loading } = useAuth(["admin", "clinician", "reviewer", "compliance"]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [patients, setPatients] = useState<Array<{ id: string; full_name: string; external_id: string }>>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading || !auth) return;
    const search = statusFilter ? `?status=${statusFilter}` : "";
    Promise.all([apiFetch<Alert[]>(`/alerts${search}`), apiFetch<Array<{ id: string; full_name: string; external_id: string }>>("/patients")])
      .then(([alertsResult, patientsResult]) => {
        setAlerts(alertsResult);
        setPatients(patientsResult);
      })
      .catch((fetchError) => setError(fetchError instanceof Error ? fetchError.message : "Failed to load alerts"));
  }, [auth, loading, statusFilter]);

  const patientMap = useMemo(() => new Map(patients.map((patient) => [patient.id, patient])), [patients]);
  const filteredAlerts = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return alerts;
    }
    return alerts.filter((alert) => {
      const patient = patientMap.get(alert.patient_id);
      return [alert.alert_type, alert.patient_id, patient?.full_name, patient?.external_id, alert.index_date]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalized));
    });
  }, [alerts, patientMap, query]);

  if (loading || !auth) {
    return <div className="panel p-8 text-sm text-graphite/60">Loading alert queue...</div>;
  }

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Alert Operations"
        title="Governed alert queue"
        description="Review the active care-gap surface with explicit status filters, escalations, and risk context. This is the operator-facing queue for clinician and reviewer workflows."
        actions={
          <>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search patient, alert type, or date"
              className="rounded-2xl border border-white/70 bg-white px-4 py-3 text-sm text-graphite outline-none"
            />
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-2xl border border-white/70 bg-white px-4 py-3 text-sm">
              <option value="">All statuses</option>
              <option value="open">Open</option>
              <option value="needs_review">Needs review</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </>
        }
      />
      {error ? <div className="rounded-2xl bg-coral/10 p-4 text-sm text-coral">{error}</div> : null}
      <div className="grid gap-4">
        {filteredAlerts.map((alert) => {
          const patient = patientMap.get(alert.patient_id);
          return (
            <Link key={alert.id} href={`/alerts/${alert.id}`} className="panel block overflow-hidden p-0 transition hover:-translate-y-0.5 hover:bg-white/90">
              <div className="grid gap-0 md:grid-cols-[170px_1fr]">
                <div className="flex flex-col justify-between bg-graphite p-5 text-sand">
                  <div>
                    <p className="text-xs uppercase tracking-[0.22em] text-sand/55">{alert.alert_type.replaceAll("_", " ")}</p>
                    <p className="mt-4 text-4xl font-bold">{alert.risk_score}</p>
                    <p className="mt-1 text-xs uppercase tracking-[0.18em] text-sand/55">risk score</p>
                  </div>
                  {alert.escalation_flag ? <span className="mt-4 rounded-full bg-coral px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-white">Escalated</span> : null}
                </div>
                <div className="p-6">
                  <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                    <div>
                      <p className="text-xs uppercase tracking-[0.2em] text-graphite/45">{patient?.external_id || alert.patient_id}</p>
                      <h4 className="mt-2 text-2xl font-semibold text-graphite">{patient?.full_name || "Unknown patient"}</h4>
                      <p className="mt-3 text-sm leading-6 text-graphite/68">
                        Index date {alert.index_date}. This alert was generated by governed wearable anomaly analysis and is available for trace review.
                      </p>
                    </div>
                    <StatusPill label={alert.status} />
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
        {!filteredAlerts.length && !error ? <div className="panel p-8 text-sm text-graphite/60">No alerts match the current search or status filter.</div> : null}
      </div>
    </div>
  );
}
