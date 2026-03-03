"use client";

import { useMemo, useState } from "react";

import { JsonViewer } from "@/components/json-viewer";
import { apiFetch } from "@/lib/api";
import { AGENT_DEFINITIONS, AgentDefinition, AgentKey } from "@/lib/agent-workflow";

type AgentRunRecord = {
  id: string;
  agent_name: string;
  output_json: Record<string, unknown>;
  trace_json: Record<string, unknown>;
};

type SignalResponse = {
  features_json: Record<string, unknown>;
  recommended_alert_candidates: string[];
  agent_run_id: string;
};

type TriageResponse = {
  alert_id: string;
  risk_score: number;
  status: string;
  escalation_flag: boolean;
  agent_run_id: string;
};

type BriefingResponse = {
  ai_briefing_id: string;
  briefing_text: string;
  safety_flags: unknown[];
  agent_run_id: string;
};

type StepState = AgentDefinition & {
  status: "idle" | "queued" | "running" | "done" | "error";
  activeToolIndex: number;
  output: Record<string, unknown> | null;
  trace: Record<string, unknown> | null;
  agentRunId: string | null;
  error: string | null;
};

type AgentOrchestrationConsoleProps = {
  patientId: string;
  runDate: string;
  onCompleted?: (result: { alertId: string; riskScore: number; status: string }) => void | Promise<void>;
  compact?: boolean;
};

const TOOL_DELAY_MS = 350;

function wait(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function buildInitialSteps(): StepState[] {
  return AGENT_DEFINITIONS.map((agent, index) => ({
    ...agent,
    status: index === 0 ? "queued" : "idle",
    activeToolIndex: -1,
    output: null,
    trace: null,
    agentRunId: null,
    error: null
  }));
}

export function AgentOrchestrationConsole({ patientId, runDate, onCompleted, compact = false }: AgentOrchestrationConsoleProps) {
  const [steps, setSteps] = useState<StepState[]>(buildInitialSteps);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finalResult, setFinalResult] = useState<{ alertId: string; riskScore: number; status: string; briefingId: string } | null>(null);
  const [expandedStepKey, setExpandedStepKey] = useState<AgentKey | null>("signal-analysis");

  const canRun = useMemo(() => Boolean(patientId && runDate), [patientId, runDate]);

  const updateStep = (agentKey: AgentKey, patch: Partial<StepState>) => {
    setSteps((current) =>
      current.map((step) => {
        if (step.key !== agentKey) {
          return step;
        }
        return { ...step, ...patch };
      })
    );
  };

  const markNextQueued = (agentKey: AgentKey) => {
    setSteps((current) => {
      const index = current.findIndex((step) => step.key === agentKey);
      return current.map((step, stepIndex) => {
        if (stepIndex === index + 1 && step.status === "idle") {
          return { ...step, status: "queued" };
        }
        return step;
      });
    });
  };

  const runSingleAgent = async <T extends { agent_run_id: string }>(
    agent: AgentDefinition,
    request: () => Promise<T>
  ): Promise<{ result: T; run: AgentRunRecord }> => {
    updateStep(agent.key, { status: "running", error: null, activeToolIndex: 0 });
    const promise = request();
    for (let toolIndex = 0; toolIndex < agent.tools.length; toolIndex += 1) {
      updateStep(agent.key, { activeToolIndex: toolIndex });
      await wait(TOOL_DELAY_MS);
    }
    const result = await promise;
    const run = await apiFetch<AgentRunRecord>(`/agent-runs/${result.agent_run_id}`);
    updateStep(agent.key, {
      status: "done",
      activeToolIndex: agent.tools.length - 1,
      output: run.output_json,
      trace: run.trace_json,
      agentRunId: run.id
    });
    markNextQueued(agent.key);
    return { result, run };
  };

  const runWorkflow = async () => {
    if (!canRun || running) {
      return;
    }

    setRunning(true);
    setError(null);
    setFinalResult(null);
    setExpandedStepKey("signal-analysis");
    setSteps(buildInitialSteps());

    try {
      const signal = await runSingleAgent(AGENT_DEFINITIONS[0], () =>
        apiFetch<SignalResponse>("/agents/signal-analysis", {
          method: "POST",
          body: JSON.stringify({ patient_id: patientId, index_date: runDate })
        })
      );

      const triage = await runSingleAgent(AGENT_DEFINITIONS[1], () =>
        apiFetch<TriageResponse>("/agents/triage-governance", {
          method: "POST",
          body: JSON.stringify({ patient_id: patientId, index_date: runDate, features_json: signal.result.features_json })
        })
      );

      const briefing = await runSingleAgent(AGENT_DEFINITIONS[2], () =>
        apiFetch<BriefingResponse>("/agents/clinical-briefing", {
          method: "POST",
          body: JSON.stringify({ alert_id: triage.result.alert_id })
        })
      );

      const completed = {
        alertId: triage.result.alert_id,
        riskScore: triage.result.risk_score,
        status: triage.result.status,
        briefingId: briefing.result.ai_briefing_id
      };
      setFinalResult(completed);
      if (onCompleted) {
        await onCompleted({
          alertId: completed.alertId,
          riskScore: completed.riskScore,
          status: completed.status
        });
      }
    } catch (runError) {
      const message = runError instanceof Error ? runError.message : "Agent workflow failed";
      setError(message);
      setSteps((current) => {
        const index = current.findIndex((step) => step.status === "running" || step.status === "queued");
        if (index === -1) {
          return current;
        }
        return current.map((step, stepIndex) => (stepIndex === index ? { ...step, status: "error", error: message } : step));
      });
    } finally {
      setRunning(false);
    }
  };

  return (
    <section className="panel p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-graphite/60">Agent Orchestration</p>
          <p className="mt-2 max-w-2xl text-sm text-graphite/70">
            Live mode calls each agent endpoint in sequence and deliberately stages tool activity so the orchestration is visible in the UI.
          </p>
        </div>
        <div className="flex flex-col gap-3 md:items-end">
          <button
            onClick={runWorkflow}
            disabled={!canRun || running}
            className="rounded-2xl bg-coral px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {running ? "Running agents..." : "Imitate live agent workflow"}
          </button>
          <p className="text-xs uppercase tracking-[0.16em] text-graphite/45">Date {runDate || "not selected"}</p>
        </div>
      </div>

      {error ? <div className="mt-4 rounded-2xl bg-coral/10 p-4 text-sm text-coral">{error}</div> : null}
      {finalResult ? (
        <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-graphite p-4 text-sand md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-sand/55">Completed</p>
            <p className="mt-1 text-sm">Alert {finalResult.alertId} finished with status {finalResult.status} and risk {finalResult.riskScore}.</p>
          </div>
          <a href={`/alerts/${finalResult.alertId}`} className="rounded-2xl bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/20">
            Open resulting alert
          </a>
        </div>
      ) : null}

      <div className={`mt-6 grid gap-4 ${compact ? "xl:grid-cols-3" : "xl:grid-cols-3"}`}>
        {steps.map((step) => {
          const statusStyles = {
            idle: "border-white/30 bg-white/55",
            queued: "border-slateblue/25 bg-slateblue/5",
            running: "border-coral/30 bg-coral/5",
            done: "border-mint/30 bg-mint/10",
            error: "border-coral/30 bg-coral/10"
          }[step.status];
          const isExpanded = expandedStepKey === step.key;

          return (
            <div key={step.key} className={`min-w-0 rounded-3xl border-l-4 border p-5 ${statusStyles} ${step.accentClass}`}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-graphite/45">{step.status}</p>
                  <h4 className="mt-2 text-lg font-semibold text-graphite">{step.label}</h4>
                </div>
                {step.agentRunId ? <span className="rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-graphite/65">stored</span> : null}
              </div>
              <p className="mt-3 text-sm leading-6 text-graphite/70">{step.description}</p>

              <div className="mt-4 flex flex-wrap gap-2">
                {step.tools.map((tool, index) => {
                  const active = step.activeToolIndex === index && step.status === "running";
                  const completed = step.status === "done" || step.activeToolIndex > index;
                  return (
                    <div
                      key={tool}
                      className={`rounded-full px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] ${
                        active ? "bg-coral text-white" : completed ? "bg-graphite text-sand" : "bg-white/80 text-graphite/65"
                      }`}
                    >
                      {tool}
                    </div>
                  );
                })}
              </div>

              {step.output ? (
                <div className="mt-4 rounded-2xl bg-white/70 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-graphite/55">Output + Trace</p>
                    <button
                      onClick={() => setExpandedStepKey((current) => (current === step.key ? null : step.key))}
                      className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-graphite/65"
                    >
                      {isExpanded ? "Collapse" : "Expand"}
                    </button>
                  </div>
                  {isExpanded ? (
                    <div className="mt-3 space-y-3">
                      <JsonViewer data={step.output} heightClass="max-h-44" compact />
                      <JsonViewer data={step.trace} heightClass="max-h-48" compact />
                    </div>
                  ) : (
                    <p className="mt-3 text-sm text-graphite/55">Stored run internals are available when expanded.</p>
                  )}
                </div>
              ) : null}

              {step.error ? <p className="mt-4 text-sm text-coral">{step.error}</p> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
