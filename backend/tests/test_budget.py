import pytest

from app.schemas import BudgetRequest
from app.services import BASELINES_INR, calculate_budget


def test_estimate_is_rounded_to_a_supported_unit():
    result = calculate_budget(BudgetRequest(days=3, travellers=2, budget=30000))
    assert result["total"] == 18000
    assert result["total"] % result["rounding_unit"] == 0
    assert all(item["amount"] % result["rounding_unit"] == 0 for item in result["categories"])
    assert result["estimate_quality"] == "rough"
    assert "nearest 500 INR" in result["precision_note"]


def test_estimate_lists_every_assumption():
    result = calculate_budget(BudgetRequest(days=5, travellers=3, budget=50000, style="Comfort", currency="INR"))
    keys = {item["key"] for item in result["assumptions"]}
    assert {"currency", "duration", "travellers", "style", "destination", "prices", "rounding"} <= keys
    values = " ".join(item["value"] for item in result["assumptions"])
    assert "5 days" in values
    assert "Comfort" in values
    assert "No provider price" in values
    assert result["basis"]["destination_sensitive"] is False
    assert result["basis"]["baselines_inr"] == BASELINES_INR


def test_currency_conversion_is_fixed_and_labelled():
    inr = calculate_budget(BudgetRequest(days=4, travellers=2, budget=100000, currency="INR"))
    usd = calculate_budget(BudgetRequest(days=4, travellers=2, budget=100000, currency="USD"))
    assert usd["currency"] == "USD"
    assert usd["total"] < inr["total"]
    assert usd["total"] % 5 == 0
    exchange = next(item for item in usd["assumptions"] if item["key"] == "exchange_rate")
    assert "Not a live exchange rate" in exchange["value"]


def test_over_budget_explains_the_drivers():
    result = calculate_budget(BudgetRequest(days=10, travellers=4, budget=1000, style="Comfort"))
    assert result["within_budget"] is False
    over = result["over_budget"]
    assert over is not None
    assert over["shortfall"] > 0
    assert over["drivers"]
    assert "10 days" in over["summary"]
    assert "4" in over["summary"]
    assert result["optimization"]
    reasons = " ".join(driver["reason"] for driver in over["drivers"])
    assert "unit(s)" not in reasons
    assert "traveller" in reasons
    assert "one room" in reasons
    # Quantities must agree with backend calculation: transport=travellers,
    # accommodation=days, food/activity=days*travellers.
    quantities = {item["category"]: item["quantity"] for item in result["categories"]}
    assert quantities["transport"] == 4
    assert quantities["accommodation"] == 10
    assert quantities["food"] == 40
    assert quantities["local_and_activities"] == 40
    assert quantities["emergency_reserve"] is None


def test_within_budget_has_no_overage_block():
    result = calculate_budget(BudgetRequest(days=2, travellers=1, budget=100000))
    assert result["within_budget"] is True
    assert result["over_budget"] is None


@pytest.mark.parametrize("style", ["Budget", "Backpacking", "Balanced", "Cultural", "Adventure", "Family", "Relaxation", "Comfort"])
def test_every_supported_style_is_accepted(style):
    result = calculate_budget(BudgetRequest(days=3, travellers=2, budget=50000, style=style))
    assert result["total"] > 0
    assert any(style in item["value"] for item in result["assumptions"])


def test_budget_validation_rejects_out_of_range_values():
    with pytest.raises(ValueError):
        BudgetRequest(days=0, travellers=1, budget=1000)
    with pytest.raises(ValueError):
        BudgetRequest(days=3, travellers=31, budget=1000)
    with pytest.raises(ValueError):
        BudgetRequest(days=3, travellers=1, budget=0)
    with pytest.raises(ValueError):
        BudgetRequest(days=3, travellers=1, budget=1000, currency="JPY")
