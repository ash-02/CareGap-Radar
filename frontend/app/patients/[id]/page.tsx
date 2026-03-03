"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";

import { AgentOrchestrationConsole } from "@/components/agent-orchestration-console";
import { PageIntro } from "@/components/page-intro";
import { StatCard } from "@/components/stat-card";
import { TrendChart } from "@/components/trend-chart";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/use-auth";

type TimelineResponse = {
  patient: {
    id: string;
    full_name: string;
    external_id: string;
  };
  series: Array<{
    metric: string;
    points: Array<{ date: string; value: number }>;
  }>;
  alerts: Array<{
    id: string;
    status: string;
    risk_score: number;
    alert_type: string;
    index_date: string;
  }>;
};

export default function PatientDetailPage() {
  const params = useParams<{ id: string }>();
  const { auth, loading } = useAuth(["admin", "clinician", "reviewer", "compliance"]);
  const [timeline, setTimeline] = useState<TimelineResponse | null>(null);
  const [runDate, setRunDate] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const range = useMemo(() => {
    const to = new Date();
    const from = new Date();
    from.setDate(to.getDate() - 29);
    return {
      from: from.toISOString().slice(0, 10),
      to: to.toISOString().slice(0, 10)
    };
  }, []);

  const load = async () => {
    const response = await apiFetch<TimelineResponse>(`/patients/${params.id}/timeline?from=${range.from}&to=${range.to}`);
    setTimeline(response);
    const lastPoint = response.series[0]?.points.at(-1)?.date;
    if (lastPoint) {
      setRunDate(lastPoint);
    }
  };

  useEffect(() => {
    if (loading || !auth) return;
    load().catch((error) => setMessage(error instanceof Error ? error.message : "Failed to load patient"));
  }, [auth, loading, params.id, range.from, range.to]);

  const runCaregap = async () => {
    const result = await apiFetch<{ alert_id: string; status: string; risk_score: number }>(`/patients/${params.id}/run-caregap?date=${runDate}`, {
      method: "POST"
    });
    setMessage(`Pipeline completed: alert ${result.alert_id} is ${result.status} with risk ${result.risk_score}.`);
    await load();
  };

  if (loading || !auth || !timeline) {
    return <div className="panel p-8 text-sm text-graphite/60">Loading patient timeline...</div>;
  }

  const canRun = auth && ["admin", "clinician", "reviewer"].includes(auth.user.role);
  const totalAlerts = timeline.alerts.length;
  const averageRisk = totalAlerts ? Math.round(timeline.alerts.reduce((total, alert) => total + alert.risk_score, 0) / totalAlerts) : 0;
  const latestAlert = timeline.alerts[0];

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow={timeline.patient.external_id}
        title={timeline.patient.full_name}
        description="Inspect longitudinal wearable trends, recent alert history, and optionally run the governed multi-agent care-gap workflow for a selected day."
        actions={
          canRun ? (
            <>
              <input type="date" value={runDate} onChange={(event) => setRunDate(event.target.value)} className="rounded-2xl border border-white/70 bg-white px-4 py-3 text-sm" />
              <button onClick={runCaregap} className="rounded-2xl bg-coral px-4 py-3 text-sm font-semibold text-white">
                Run care-gap pipeline
              </button>
            </>
          ) : undefined
        }
      />
      <section className="grid gap-4 md:grid-cols-3">
        <StatCard label="Recent alerts" value={totalAlerts} helper="Latest 10 alerts in this timeline view" />
        <StatCard label="Average risk" value={averageRisk} helper="Across displayed alerts" />
        <StatCard label="Latest alert" value={latestAlert ? latestAlert.status.replaceAll("_", " ") : "None"} helper={latestAlert ? `${latestAlert.alert_type} on ${latestAlert.index_date}` : "No alert yet"} tone="quiet" />
      </section>
      {message ? <div className="rounded-2xl bg-white/70 p-4 text-sm text-graphite/70">{message}</div> : null}
      <section className="grid gap-4 md:grid-cols-2">
        {timeline.series.map((metric) => (
          <TrendChart key={metric.metric} title={metric.metric.replace("_", " ")} points={metric.points} />
        ))}
      </section>
      {canRun ? (
        <AgentOrchestrationConsole
          patientId={params.id}
          runDate={runDate}
          compact
          onCompleted={async (result) => {
            setMessage(`Agent workflow completed: alert ${result.alertId} is ${result.status} with risk ${result.riskScore}.`);
            await load();
          }}
        />
      ) : null}
      <section className="panel p-6">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-graphite/60">Recent alerts</p>
        <div className="mt-4 grid gap-3">
          {timeline.alerts.map((alert) => (
            <a key={alert.id} href={`/alerts/${alert.id}`} className="rounded-2xl bg-white/70 p-4 text-sm text-graphite/75 transition hover:bg-white">
              <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.16em] text-graphite/45">{alert.index_date}</p>
                  <p className="mt-1 text-base font-semibold text-graphite">{alert.alert_type.replaceAll("_", " ")}</p>
                </div>
                <div className="text-sm font-medium text-graphite/70">Risk {alert.risk_score} · {alert.status.replaceAll("_", " ")}</div>
              </div>
            </a>
          ))}
          {!timeline.alerts.length ? <p className="text-sm text-graphite/60">No alerts recorded for this patient.</p> : null}
        </div>
      </section>
    </div>
  );
}
