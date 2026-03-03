from __future__ import annotations


def score_risk(triggered_signals: list[str]) -> tuple[int, dict]:
    signal_points = len(triggered_signals) * 20
    multi_signal_bonus = 15 if len(triggered_signals) >= 2 else 0
    score = min(100, signal_points + multi_signal_bonus)
    return score, {
        "signal_points": signal_points,
        "multi_signal_bonus": multi_signal_bonus,
        "trigger_count": len(triggered_signals),
        "capped_score": score,
    }


def apply_policy_gate(risk_score: int, policy_threshold: int) -> tuple[str, str]:
    if risk_score >= policy_threshold:
        return "needs_review", f"Risk score {risk_score} meets or exceeds review threshold {policy_threshold}."
    return "open", f"Risk score {risk_score} is below review threshold {policy_threshold}."
