from app.services.risk import apply_policy_gate


def test_policy_gate_needs_review():
    status, rationale = apply_policy_gate(70, 70)
    assert status == "needs_review"
    assert "meets or exceeds" in rationale


def test_policy_gate_open():
    status, rationale = apply_policy_gate(45, 70)
    assert status == "open"
    assert "below review threshold" in rationale
