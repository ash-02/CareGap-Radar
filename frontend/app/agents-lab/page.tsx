"use client";

import { useEffect, useMemo, useState } from "react";

import { AgentOrchestrationConsole } from "@/components/agent-orchestration-console";
import { PageIntro } from "@/components/page-intro";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/use-auth";

type Patient = {
  id: string;
  full_name: string;
  external_id: string;
};

export default function AgentsLabPage() {
  const { auth, loading } = useAuth(["admin", "clinician", "reviewer"]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [runDate, setRunDate] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const defaultDate = useMemo(() => new Date().toISOString().slice(0, 10), []);

  useEffect(() => {
    if (loading || !auth) {
      return;
    }
    apiFetch<Patient[]>("/patients")
      .then((result) => {
        setPatients(result);
        if (result[0] && !selectedPatientId) {
          setSelectedPatientId(result[0].id);
        }
        if (!runDate) {
          setRunDate(defaultDate);
        }
      })
      .catch((error) => setMessage(error instanceof Error ? error.message : "Failed to load patients"));
  }, [auth, defaultDate, loading, runDate, selectedPatientId]);

  if (loading || !auth) {
    return <div className="panel p-8 text-sm text-graphite/60">Loading agent lab...</div>;
  }

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Agent Demonstration"
        title="Agent Lab"
        description="Run the real backend agent endpoints in a staged presentation layer so the workflow feels observable. This is the best place to demo the orchestration step-by-step."
        actions={
          <>
            <select value={selectedPatientId} onChange={(event) => setSelectedPatientId(event.target.value)} className="rounded-2xl border border-white/70 bg-white px-4 py-3 text-sm">
              <option value="">Select patient</option>
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>
                  {patient.full_name} ({patient.external_id})
                </option>
              ))}
            </select>
            <input type="date" value={runDate} onChange={(event) => setRunDate(event.target.value)} className="rounded-2xl border border-white/70 bg-white px-4 py-3 text-sm" />
          </>
        }
      />
      {message ? <div className="rounded-2xl bg-white/80 p-4 text-sm text-graphite/75">{message}</div> : null}

      <AgentOrchestrationConsole
        patientId={selectedPatientId}
        runDate={runDate}
        onCompleted={(result) => setMessage(`Live run created alert ${result.alertId} with status ${result.status} and risk ${result.riskScore}.`)}
      />
    </div>
  );
}
