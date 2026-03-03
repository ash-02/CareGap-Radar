"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";

import { AgentTracePlayer } from "@/components/agent-trace-player";
import { JsonViewer } from "@/components/json-viewer";
import { PageIntro } from "@/components/page-intro";
import { StatusPill } from "@/components/status-pill";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/use-auth";

type AlertDetail = {
  alert: {
    id: string;
    status: string;
    risk_score: number;
    alert_type: string;
    features_json: Record<string, unknown>;
  };
  patient: {
    id: string;
    full_name: string;
    external_id: string;
  };
  briefing: {
    id: string;
    briefing_text: string;
    safety_flags: unknown[];
    fallback_used: boolean;
    model_name: string;
  } | null;
  decisions: Array<{
    id: string;
    decision: string;
    reason: string;
    created_at: string;
  }>;
};

type AgentRun = {
  id: string;
  agent_name: string;
  input_json: unknown;
  output_json: unknown;
  tools_used: string[];
  trace_json: unknown;
  created_at?: string;
};

type SignalRow = {
  label: string;
  current: string;
  baseline: string;
  delta: string;
  triggered: boolean;
};

export default function AlertDetailPage() {
  const params = useParams<{ id: string }>();
  const { auth, loading } = useAuth(["admin", "clinician", "reviewer", "compliance"]);
  const [detail, setDetail] = useState<AlertDetail | null>(null);
  const [agentRuns, setAgentRuns] = useState<AgentRun[]>([]);
  const [decision, setDecision] = useState<"approve" | "reject">("approve");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const canDecide = auth && ["admin", "clinician", "reviewer"].includes(auth.user.role);
  const latestRuns = useMemo(() => {
    const byAgent = new Map<string, AgentRun>();
    [...agentRuns]
      .sort((left, right) => new Date(right.created_at || "").getTime() - new Date(left.created_at || "").getTime())
      .forEach((run) => {
        if (!byAgent.has(run.agent_name)) {
          byAgent.set(run.agent_name, run);
        }
      });
    return Array.from(byAgent.values());
  }, [agentRuns]);
  const featureSummary = useMemo(() => {
    if (!detail) {
      return { signals: 0, confidence: "0", confidenceLabel: "No signals", triggers: [] as string[] };
    }
    const triggers = Array.isArray(detail.alert.features_json.triggered_signals) ? (detail.alert.features_json.triggered_signals as string[]) : [];
    return {
      signals: triggers.length,
      confidence: String(detail.alert.features_json.confidence_score ?? "n/a"),
      confidenceLabel: triggers.length ? "Triggered signals" : "No active anomaly rule",
      triggers
    };
  }, [detail]);
  const signalRows = useMemo<SignalRow[]>(() => {
    if (!detail) {
      return [];
    }
    const features = detail.alert.features_json;
    const baselines = (features.baselines as Record<string, number | string>) || {};
    const current = (features.current_values as Record<string, number | string>) || {};
    const deltas = (features.deltas as Record<string, number | string>) || {};
    const triggers = new Set(featureSummary.triggers);
    const rows: Array<[string, string, string]> = [
      ["sleep_hours", "Sleep hours", "sleep_drop"],
      ["resting_hr", "Resting heart rate", "resting_hr_spike"],
      ["hrv", "HRV", "hrv_drop"],
      ["steps", "Steps", "steps_drop"]
    ];
    return rows.map(([metric, label, trigger]) => ({
      label,
      current: String(current[metric] ?? "n/a"),
      baseline: String(baselines[metric] ?? "n/a"),
      delta: String(deltas[metric] ?? "n/a"),
      triggered: triggers.has(trigger)
    }));
  }, [detail, featureSummary.triggers]);
  const briefingPreview = useMemo(() => {
    if (!detail?.briefing?.briefing_text) {
      return "No briefing stored yet.";
    }
    return detail.briefing.briefing_text;
  }, [detail]);
  const overviewNarrative = useMemo(() => {
    if (!detail) {
      return "";
    }
    if (!featureSummary.triggers.length) {
      return "No anomaly rule was triggered for this run. The alert remains informational and available for review.";
    }
    return `This alert was created after ${featureSummary.triggers.length} signal rule${featureSummary.triggers.length === 1 ? "" : "s"} fired: ${featureSummary.triggers
      .map((trigger) => trigger.replaceAll("_", " "))
      .join(", ")}. The governance layer assigned risk ${detail.alert.risk_score} and set status to ${detail.alert.status.replaceAll("_", " ")}.`;
  }, [detail, featureSummary.triggers]);

  const load = async () => {
    const [detailResult, runsResult] = await Promise.all([
      apiFetch<AlertDetail>(`/alerts/${params.id}`),
      apiFetch<AgentRun[]>(`/agent-runs?related_entity_type=alert&related_entity_id=${params.id}`)
    ]);
    setDetail(detailResult);
    setAgentRuns(runsResult);
  };

  useEffect(() => {
    if (loading || !auth) return;
    load().catch((fetchError) => setError(fetchError instanceof Error ? fetchError.message : "Failed to load alert"));
  }, [auth, loading, params.id]);

  const submitDecision = async () => {
    await apiFetch(`/alerts/${params.id}/decision`, {
      method: "POST",
      body: JSON.stringify({ decision, reason })
    });
    setReason("");
    await load();
  };

  if (loading || !auth || !detail) {
    return <div className="panel p-8 text-sm text-graphite/60">Loading alert record...</div>;
  }

  return (
    <div className="space-y-6">
      {error ? <div className="rounded-2xl bg-coral/10 p-4 text-sm text-coral">{error}</div> : null}
      <PageIntro
        eyebrow={detail.patient.full_name}
        title={detail.alert.alert_type.replaceAll("_", " ")}
        description={`External ID ${detail.patient.external_id}. Review the current care-gap signal interpretation, the agent decisions that produced it, and the required human action.`}
        actions={
          <div className="flex items-center gap-3">
            <StatusPill label={detail.alert.status} />
            <div className="rounded-2xl bg-graphite px-4 py-3 text-sm font-semibold text-sand">Risk {detail.alert.risk_score}</div>
          </div>
        }
      />
      <div className="grid min-w-0 gap-6 2xl:grid-cols-[minmax(0,1.08fr)_380px]">
        <section className="min-w-0 space-y-6">
          <div className="panel p-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-graphite/60">Overview</p>
                <p className="mt-2 text-sm leading-7 text-graphite/68">{overviewNarrative}</p>
              </div>
              <Link href={`/patients/${detail.patient.id}`} className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-graphite">
                Open patient timeline
              </Link>
            </div>
            

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl bg-white/70 p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-graphite/45">Patient-safe interpretation</p>
                <p className="mt-3 text-sm leading-7 text-graphite/72">{briefingPreview}</p>
              </div>
              <div className="rounded-2xl bg-white/70 p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-graphite/45">Review checkpoint</p>
                <div className="mt-3 space-y-3 text-sm text-graphite/72">
                  <p>Status: {detail.alert.status.replaceAll("_", " ")}</p>
                  <p>Risk score: {detail.alert.risk_score}</p>
                  <p>Persisted agent runs: {latestRuns.length}</p>
                  <p>Decisions recorded: {detail.decisions.length}</p>
                </div>
              </div>
            </div>
          </div>

          {canDecide ? (
              <div className="panel p-6">
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-graphite/60">Human decision</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button onClick={() => setDecision("approve")} className={`rounded-2xl px-4 py-3 text-sm font-semibold ${decision === "approve" ? "bg-slateblue text-white" : "bg-white"}`}>Approve</button>
                  <button onClick={() => setDecision("reject")} className={`rounded-2xl px-4 py-3 text-sm font-semibold ${decision === "reject" ? "bg-coral text-white" : "bg-white"}`}>Reject</button>
                </div>
              <textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Document the rationale." className="mt-4 min-h-28 w-full rounded-2xl border border-white/70 bg-white p-4 text-sm outline-none" />
              <button onClick={submitDecision} disabled={!reason.trim()} className="mt-4 rounded-2xl bg-graphite px-4 py-3 text-sm font-semibold text-sand disabled:opacity-50">
                Submit decision
              </button>
            </div>
          ) : null}

          <div className="panel p-6">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-graphite/60">Signals</p>
            <p className="mt-2 text-sm text-graphite/65">Compare today’s values with the 7-day baseline and see which anomaly rules actually fired.</p>

            <div className="mt-5 overflow-hidden rounded-3xl border border-white/60 bg-white/65">
              <div className="grid grid-cols-[1.3fr_repeat(4,minmax(0,1fr))] gap-3 border-b border-graphite/8 px-5 py-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-graphite/45">
                <span>Metric</span>
                <span>Current</span>
                <span>Baseline</span>
                <span>Delta</span>
                <span>Rule</span>
              </div>
              <div className="divide-y divide-graphite/8">
                {signalRows.map((row) => (
                  <div key={row.label} className="grid grid-cols-[1.3fr_repeat(4,minmax(0,1fr))] gap-3 px-5 py-4 text-sm text-graphite/72">
                    <span className="font-semibold text-graphite">{row.label}</span>
                    <span>{row.current}</span>
                    <span>{row.baseline}</span>
                    <span>{row.delta}</span>
                    <span>
                      <span className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] ${row.triggered ? "bg-coral/12 text-coral" : "bg-graphite/6 text-graphite/55"}`}>
                        {row.triggered ? "Triggered" : "Normal"}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <details className="mt-5 rounded-2xl bg-white/70 p-4">
              <summary className="cursor-pointer text-xs font-semibold uppercase tracking-[0.16em] text-graphite/55">Raw features JSON</summary>
              <div className="mt-3">
                <JsonViewer data={detail.alert.features_json} heightClass="max-h-[24rem]" compact />
              </div>
            </details>
          </div>

          <AgentTracePlayer runs={latestRuns} />

          <details className="panel p-6">
            <summary className="cursor-pointer text-sm font-semibold uppercase tracking-[0.18em] text-graphite/60">Technical details</summary>
            <p className="mt-3 text-sm text-graphite/65">Raw stored runs, including repeated replays or regenerated briefings tied to this alert.</p>
            <div className="mt-4 space-y-3">
              {agentRuns.map((run) => (
                <details key={run.id} className="rounded-2xl bg-white/70 p-4">
                  <summary className="cursor-pointer text-sm font-semibold text-graphite">
                    {run.agent_name}
                    {run.created_at ? <span className="ml-2 text-xs font-normal uppercase tracking-[0.16em] text-graphite/45">{new Date(run.created_at).toLocaleString()}</span> : null}
                  </summary>
                  <div className="mt-4 grid gap-4">
                    <div>
                      <p className="mb-2 text-xs uppercase tracking-[0.18em] text-graphite/45">Tools Used</p>
                      <JsonViewer data={run.tools_used} heightClass="max-h-32" compact />
                    </div>
                    <div>
                      <p className="mb-2 text-xs uppercase tracking-[0.18em] text-graphite/45">Trace</p>
                      <JsonViewer data={run.trace_json} heightClass="max-h-64" compact />
                    </div>
                    <div>
                      <p className="mb-2 text-xs uppercase tracking-[0.18em] text-graphite/45">Output</p>
                      <JsonViewer data={run.output_json} heightClass="max-h-56" compact />
                    </div>
                  </div>
                </details>
              ))}
            </div>
          </details>
        </section>
        

        <section className="min-w-0 space-y-6">
          <div className="panel p-6">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-graphite/60">Clinical briefing</p>
            {detail.briefing ? (
              <>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-graphite/75">{detail.briefing.briefing_text}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="rounded-full bg-graphite/10 px-3 py-1 text-xs text-graphite/65">{detail.briefing.model_name}</span>
                  {detail.briefing.fallback_used ? <span className="rounded-full bg-slateblue/10 px-3 py-1 text-xs text-slateblue">Fallback</span> : null}
                </div>
              </>
            ) : (
              <p className="mt-4 text-sm text-graphite/60">No briefing stored yet.</p>
            )}
          </div>


          <div className="panel p-6">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-graphite/60">Decision history</p>
            <div className="mt-4 space-y-3">
              {detail.decisions.map((entry) => (
                <div key={entry.id} className="rounded-2xl bg-white/70 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold capitalize">{entry.decision}</span>
                    <span className="text-xs text-graphite/45">{new Date(entry.created_at).toLocaleString()}</span>
                  </div>
                  <p className="mt-2 text-sm text-graphite/70">{entry.reason}</p>
                </div>
              ))}
              {!detail.decisions.length ? <p className="text-sm text-graphite/60">No human decision recorded.</p> : null}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
