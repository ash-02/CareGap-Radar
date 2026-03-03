export type AgentKey = "signal-analysis" | "triage-governance" | "clinical-briefing";

export type AgentDefinition = {
  key: AgentKey;
  label: string;
  description: string;
  tools: string[];
  accentClass: string;
};

export const AGENT_DEFINITIONS: AgentDefinition[] = [
  {
    key: "signal-analysis",
    label: "Signal Analysis Agent",
    description: "Computes 7-day baselines, current-day deltas, anomaly triggers, and confidence.",
    tools: ["fetch_patient_observations", "compute_baselines", "compute_anomalies"],
    accentClass: "border-l-slateblue"
  },
  {
    key: "triage-governance",
    label: "Triage & Governance Agent",
    description: "Scores risk, applies policy gates, and creates or updates the governed alert.",
    tools: ["load_policy", "score_risk", "create_or_update_alert", "apply_policy_gate"],
    accentClass: "border-l-coral"
  },
  {
    key: "clinical-briefing",
    label: "Clinical Briefing Agent",
    description: "Builds a clinician-safe narrative, applies safety filtering, and stores the briefing.",
    tools: ["build_prompt", "call_llm", "safety_filter", "store_briefing"],
    accentClass: "border-l-mint"
  }
];

export function getAgentDefinition(agentName: string): AgentDefinition {
  return AGENT_DEFINITIONS.find((agent) => agent.key === agentName) || AGENT_DEFINITIONS[0];
}

export function sortAgentRuns<T extends { agent_name: string }>(runs: T[]): T[] {
  const order = new Map(AGENT_DEFINITIONS.map((agent, index) => [agent.key, index]));
  return [...runs].sort((left, right) => (order.get(left.agent_name) ?? 99) - (order.get(right.agent_name) ?? 99));
}
