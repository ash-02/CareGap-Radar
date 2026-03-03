from app.services.risk import score_risk


def test_score_risk_single_signal():
    score, breakdown = score_risk(["sleep_drop"])
    assert score == 20
    assert breakdown["multi_signal_bonus"] == 0


def test_score_risk_multi_signal_bonus_and_cap():
    score, breakdown = score_risk(["sleep_drop", "resting_hr_spike", "steps_drop", "hrv_drop", "extra"])
    assert score == 100
    assert breakdown["multi_signal_bonus"] == 15
