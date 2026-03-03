"use client";

import { useEffect, useState } from "react";

import { JsonViewer } from "@/components/json-viewer";
import { MiniBarChart } from "@/components/mini-bar-chart";
import { PageIntro } from "@/components/page-intro";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/use-auth";

type Metrics = {
  total_alerts: number;
  approval_rate: number;
  reject_rate: number;
  avg_risk: number;
  false_positive_feedback_count: number;
  per_day_alert_rate_14d: Array<{ date: string; count: number }>;
  counts_by_type: Record<string, number>;
  counts_by_status: Record<string, number>;
};

type AuditLog = {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  metadata_json: Record<string, unknown>;
  created_at: string;
};

type AgentRun = {
  id: string;
  agent_name: string;
  trace_json: unknown;
  created_at: string;
  related_entity_type: string;
  related_entity_id: string;
};

export default function CompliancePage() {
  const { auth, loading } = useAuth(["admin", "compliance"]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading || !auth) return;
    Promise.all([
      apiFetch<Metrics>("/metrics"),
      apiFetch<AuditLog[]>("/audit-logs"),
      apiFetch<AgentRun[]>("/agent-runs")
    ])
      .then(([metricsResult, logsResult, runsResult]) => {
        setMetrics(metricsResult);
        setLogs(logsResult);
        setRuns(runsResult.slice(0, 20));
      })
      .catch((fetchError) => setError(fetchError instanceof Error ? fetchError.message : "Failed to load compliance data"));
  }, [auth, loading]);

  if (loading || !auth || !metrics) {
    return <div className="panel p-8 text-sm text-graphite/60">Loading debug view...</div>;
  }

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Debug View"
        title="Logs, metrics, and stored agent traces"
        description="This is an optional technical page for inspecting what the backend stored while the demo runs. You do not need it for the main project walkthrough."
      />
      {error ? <div className="rounded-2xl bg-coral/10 p-4 text-sm text-coral">{error}</div> : null}
      <details className="panel p-6">
        <summary className="cursor-pointer text-sm font-semibold uppercase tracking-[0.18em] text-graphite/60">Alert volume chart</summary>
        <div className="mt-4">
          <MiniBarChart title="14-day alert rate" points={metrics.per_day_alert_rate_14d} />
        </div>
      </details>
      <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="panel p-6">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-graphite/60">Recent activity log</p>
          <div className="mt-4 space-y-3">
            {logs.map((log) => (
              <div key={log.id} className="rounded-2xl bg-white/70 p-4">
                <div className="flex items-center justify-between gap-4">
                  <p className="text-sm font-semibold text-graphite">{log.action}</p>
                  <span className="text-xs text-graphite/45">{new Date(log.created_at).toLocaleString()}</span>
                </div>
                <p className="mt-2 text-xs uppercase tracking-[0.16em] text-graphite/45">{log.entity_type} · {log.entity_id}</p>
                <div className="mt-3">
                  <JsonViewer data={log.metadata_json} heightClass="max-h-40" compact />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-6">
          <div className="panel p-6">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-graphite/60">Summary counts</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <JsonViewer data={metrics.counts_by_type} heightClass="max-h-40" compact />
              <JsonViewer data={metrics.counts_by_status} heightClass="max-h-40" compact />
            </div>
          </div>
          <div className="panel p-6">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-graphite/60">Recent agent runs</p>
            <div className="mt-4 space-y-3">
              {runs.map((run) => (
                <details key={run.id} className="rounded-2xl bg-white/70 p-4">
                  <summary className="cursor-pointer text-sm font-semibold">{run.agent_name}</summary>
                  <p className="mt-2 text-xs uppercase tracking-[0.16em] text-graphite/45">{run.related_entity_type} · {run.related_entity_id}</p>
                  <div className="mt-3">
                    <JsonViewer data={run.trace_json} heightClass="max-h-48" compact />
                  </div>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
