"use client";

import { useEffect, useMemo, useState } from "react";

import { JsonViewer } from "@/components/json-viewer";
import { getAgentDefinition, sortAgentRuns } from "@/lib/agent-workflow";

type AgentRun = {
  id: string;
  agent_name: string;
  input_json: Record<string, unknown>;
  output_json: Record<string, unknown>;
  tools_used: string[];
  trace_json: Record<string, unknown>;
  created_at?: string;
};

type AgentTracePlayerProps = {
  runs: AgentRun[];
};

function summarizeRun(run: AgentRun): { headline: string; bullets: string[] } {
  if (run.agent_name === "signal-analysis") {
    const features = (run.output_json.features_json as Record<string, unknown>) || {};
    const signals = Array.isArray(features.triggered_signals) ? (features.triggered_signals as string[]) : [];
    return {
      headline: `${signals.length || 0} signal rule${signals.length === 1 ? "" : "s"} triggered`,
      bullets: [
        `Confidence ${String(features.confidence_score ?? "n/a")}`,
        signals.length ? `Signals: ${signals.map((signal) => signal.replaceAll("_", " ")).join(", ")}` : "No anomaly rule fired"
      ]
    };
  }

  if (run.agent_name === "triage-governance") {
    return {
      headline: `Risk ${String(run.output_json.risk_score ?? "n/a")} and status ${String(run.output_json.status ?? "n/a").replaceAll("_", " ")}`,
      bullets: [
        `Escalation ${run.output_json.escalation_flag ? "enabled" : "not required"}`,
        `Alert ${String(run.output_json.alert_id ?? "not created")}`
      ]
    };
  }

  if (run.agent_name === "clinical-briefing") {
    const safetyFlags = Array.isArray(run.output_json.safety_flags) ? run.output_json.safety_flags : [];
    return {
      headline: `Briefing stored with ${safetyFlags.length} safety flag${safetyFlags.length === 1 ? "" : "s"}`,
      bullets: [
        `Briefing ${String(run.output_json.ai_briefing_id ?? "n/a")}`,
        safetyFlags.length ? "Safety filter modified the text" : "No blocked phrase hit"
      ]
    };
  }

  return {
    headline: "Stored run available",
    bullets: []
  };
}

export function AgentTracePlayer({ runs }: AgentTracePlayerProps) {
  const sortedRuns = useMemo(() => sortAgentRuns(runs), [runs]);
  const [playing, setPlaying] = useState(false);
  const [playhead, setPlayhead] = useState(0);

  useEffect(() => {
    if (!playing || sortedRuns.length <= 1) {
      return;
    }
    if (playhead >= sortedRuns.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setPlayhead((current) => current + 1);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [playhead, playing, sortedRuns.length]);

  useEffect(() => {
    if (playhead > sortedRuns.length - 1) {
      setPlayhead(0);
    }
  }, [playhead, sortedRuns.length]);

  const replay = () => {
    setPlayhead(0);
    setPlaying(true);
  };

  const selectedRun = sortedRuns[playhead];
  const selectedDefinition = selectedRun ? getAgentDefinition(selectedRun.agent_name) : null;
  const selectedSummary = selectedRun ? summarizeRun(selectedRun) : null;

  return (
    <div className="panel p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-graphite/60">Pipeline Walkthrough</p>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-graphite/70">
            Follow the three governed agent stages in order. Select any stage to inspect what it decided, which tools it used, and what it stored.
          </p>
        </div>
        <div className="flex gap-3">
          <button onClick={replay} disabled={!sortedRuns.length} className="rounded-2xl bg-graphite px-4 py-3 text-sm font-semibold text-sand disabled:opacity-50">
            Replay steps
          </button>
          <button onClick={() => setPlaying((current) => !current)} disabled={sortedRuns.length <= 1} className="rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-graphite disabled:opacity-50">
            {playing ? "Pause" : "Auto-play"}
          </button>
        </div>
      </div>

      {!sortedRuns.length ? (
        <div className="mt-6 rounded-2xl bg-white/65 p-5 text-sm text-graphite/60">No agent runs are stored for this alert yet.</div>
      ) : (
        <div className="mt-6 space-y-5">
          <div className="grid gap-3 lg:grid-cols-3">
            {sortedRuns.map((run, index) => {
              const definition = getAgentDefinition(run.agent_name);
              const summary = summarizeRun(run);
              const active = index === playhead;
              return (
                <button
                  key={run.id}
                  onClick={() => {
                    setPlayhead(index);
                    setPlaying(false);
                  }}
                  className={`w-full rounded-3xl border-l-4 p-5 text-left transition ${definition.accentClass} ${
                    active ? "bg-graphite text-sand shadow-panel" : "bg-white/80 text-graphite hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] ${active ? "bg-white/10 text-white" : "bg-graphite/5 text-graphite/60"}`}>
                      Step {index + 1}
                    </span>
                    {run.created_at ? (
                      <span className={`text-[11px] uppercase tracking-[0.16em] ${active ? "text-sand/55" : "text-graphite/45"}`}>
                        {new Date(run.created_at).toLocaleTimeString()}
                      </span>
                    ) : null}
                  </div>
                  <h4 className="mt-3 text-xl font-semibold">{definition.label}</h4>
                  <p className={`mt-2 text-sm ${active ? "text-sand/78" : "text-graphite/68"}`}>{summary.headline}</p>
                </button>
              );
            })}
          </div>

          {selectedRun && selectedDefinition && selectedSummary ? (
            <div className="min-w-0 rounded-3xl border border-white/60 bg-white/82 p-5 lg:p-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-graphite/45">{selectedDefinition.label}</p>
                  <h4 className="mt-2 text-2xl font-semibold leading-tight text-graphite lg:text-3xl">{selectedSummary.headline}</h4>
                  {selectedRun.created_at ? <p className="mt-3 text-sm text-graphite/55">{new Date(selectedRun.created_at).toLocaleString()}</p> : null}
                </div>
                <span className="w-fit rounded-full bg-coral/12 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-coral">
                  Step {playhead + 1} of {sortedRuns.length}
                </span>
              </div>

              <div className="mt-6 grid gap-4 2xl:grid-cols-2">
                <div className="rounded-2xl bg-white/70 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-graphite/45">What this step did</p>
                  <ul className="mt-3 space-y-2 text-sm leading-6 text-graphite/72">
                    {selectedSummary.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                    {!selectedSummary.bullets.length ? <li>Stored trace available below.</li> : null}
                  </ul>
                </div>
                <div className="rounded-2xl bg-white/70 p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-graphite/45">Tools used</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selectedRun.tools_used.map((tool) => (
                      <span key={tool} className="rounded-full bg-graphite px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-sand sm:text-[11px]">
                        {tool}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-6 grid gap-4 2xl:grid-cols-2">
                <div className="min-w-0 rounded-2xl bg-white/70 p-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-graphite/45">Trace</p>
                  <JsonViewer data={selectedRun.trace_json} heightClass="max-h-[24rem]" compact />
                </div>
                <div className="min-w-0 rounded-2xl bg-white/70 p-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-graphite/45">Output</p>
                  <JsonViewer data={selectedRun.output_json} heightClass="max-h-[24rem]" compact />
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
