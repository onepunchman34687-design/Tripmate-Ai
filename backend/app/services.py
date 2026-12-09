from datetime import datetime, timezone

from .schemas import BudgetRequest

# Planning baselines in INR. They are editorial planning constants, not prices
# from any provider. Every amount derived from them is an estimate.
BASELINES_INR: dict[str, int] = {
    "transport": 1800,
    "accommodation": 1600,
    "food": 750,
    "local_and_activities": 550,
}

BASELINE_UNITS: dict[str, str] = {
    "transport": "per traveller (one journey allowance)",
    "accommodation": "per trip day (one room, not per person)",
    "food": "per traveller per day",
    "local_and_activities": "per traveller per day",
}

CATEGORY_LABELS: dict[str, str] = {
    "transport": "Transport allowance",
    "accommodation": "Accommodation",
    "food": "Food",
    "local_and_activities": "Local travel and activities",
    "emergency_reserve": "Emergency reserve",
}

STYLE_FACTORS: dict[str, float] = {
    "Budget": 0.72,
    "Backpacking": 0.65,
    "Balanced": 1.0,
    "Cultural": 1.0,
    "Adventure": 0.95,
    "Family": 1.15,
    "Relaxation": 1.15,
    "Comfort": 1.55,
}

# Fixed planning rates, in INR per one unit of currency. They are not live FX.
STATIC_INR_PER_UNIT: dict[str, float] = {"INR": 1.0, "USD": 87.0, "EUR": 95.0, "GBP": 110.0}

# Estimates are rounded to this unit so the display does not imply precision.
ROUNDING_UNITS: dict[str, int] = {"INR": 500, "USD": 5, "EUR": 5, "GBP": 5}

RESERVE_RATE = 0.10


def _round_to(value: float, unit: int) -> int:
    return int(round(value / unit) * unit)


def _quantity(category: str, days: int, travellers: int) -> int:
    if category == "transport":
        return travellers
    if category == "accommodation":
        return days
    return days * travellers


def calculate_budget(request: BudgetRequest) -> dict:
    """Return a deterministic planning estimate with explicit assumptions.

    The model does not use destination, season, provider, or live price data.
    Amounts are converted from INR planning baselines at a fixed rate and then
    rounded, because the underlying data cannot support exact values.
    """
    factor = STYLE_FACTORS[request.style]
    unit = ROUNDING_UNITS[request.currency]
    rate = STATIC_INR_PER_UNIT[request.currency]

    categories = []
    for key, baseline_inr in BASELINES_INR.items():
        quantity = _quantity(key, request.days, request.travellers)
        amount = baseline_inr * quantity * factor / rate
        categories.append(
            {
                "category": key,
                "label": CATEGORY_LABELS[key],
                "amount": _round_to(amount, unit),
                "provenance": "estimated",
                "basis": BASELINE_UNITS[key],
                "baseline_inr": baseline_inr,
                "quantity": quantity,
            }
        )

    subtotal = sum(item["amount"] for item in categories)
    reserve = _round_to(subtotal * RESERVE_RATE, unit)
    categories.append(
        {
            "category": "emergency_reserve",
            "label": CATEGORY_LABELS["emergency_reserve"],
            "amount": reserve,
            "provenance": "estimated",
            "basis": "10% of the estimated subtotal",
            "baseline_inr": None,
            "quantity": None,
        }
    )

    total = subtotal + reserve
    per_person = _round_to(total / request.travellers, unit)
    daily_average = _round_to(total / request.days, unit)
    utilization = int(round(total / request.budget * 100)) if request.budget else 0
    within_budget = total <= request.budget

    assumptions = [
        {"key": "currency", "label": "Currency", "value": request.currency},
        {"key": "duration", "label": "Trip length", "value": f"{request.days} days"},
        {"key": "travellers", "label": "Travellers", "value": f"{request.travellers}"},
        {"key": "style", "label": "Travel style", "value": f"{request.style} (factor {factor:.2f})"},
        {"key": "destination", "label": "Destination detail", "value": "None. The same baselines apply to every destination."},
        {"key": "prices", "label": "Price source", "value": "Planning baselines only. No provider price, availability, or booking data."},
        {"key": "rounding", "label": "Rounding", "value": f"Rounded to the nearest {unit} {request.currency}."},
    ]
    if request.currency != "INR":
        assumptions.append(
            {
                "key": "exchange_rate",
                "label": "Currency conversion",
                "value": f"Fixed planning rate of {STATIC_INR_PER_UNIT[request.currency]:g} INR per {request.currency}. Not a live exchange rate.",
            }
        )

    return {
        "currency": request.currency,
        "total": total,
        "per_person": per_person,
        "daily_average": daily_average,
        "budget": request.budget,
        "remaining": int(round(request.budget - total)),
        "utilization_percent": utilization,
        "within_budget": within_budget,
        "categories": categories,
        "assumptions": assumptions,
        "basis": {
            "model": "TripMate planning baseline v1",
            "baselines_inr": BASELINES_INR,
            "units": BASELINE_UNITS,
            "style_factors": STYLE_FACTORS,
            "reserve_rate": RESERVE_RATE,
            "rounding_unit": unit,
            "currency_rate_inr_per_unit": rate,
            "destination_sensitive": False,
        },
        "estimate_quality": "rough",
        "rounding_unit": unit,
        "precision_note": f"Rounded to the nearest {unit} {request.currency}.",
        "over_budget": _over_budget(total, request.budget, categories, request),
        "as_of": datetime.now(timezone.utc).isoformat(),
        "source": "TripMate rough planning baseline; not a live quote",
        "disclaimer": (
            "Rough planning estimate only. TripMate did not check prices, availability, "
            "or booking terms with any provider. Actual costs vary by destination, season, and provider."
        ),
        "optimization": _optimize(total, request.budget, factor),
    }


def _optimize(total: int, budget: float, factor: float) -> list[str]:
    if total <= budget:
        return []
    actions = []
    if factor > 0.72:
        actions.append("Choose a budget or backpacking travel style to reduce the planning estimate.")
    actions.append("Compare travel dates and stay options before booking; prices are not live quotes.")
    actions.append("Shorten the trip or reduce paid activities to bring the estimate closer to budget.")
    return actions


def _quantity_label(category: str, quantity: int, days: int, travellers: int) -> str:
    if category == "transport":
        return f"for {travellers} traveller(s)"
    if category == "accommodation":
        return f"for {days} day(s), one room"
    return f"for {travellers} traveller(s) over {days} day(s)"


def _over_budget(total: int, budget: float, categories: list[dict], request: BudgetRequest) -> dict | None:
    if total <= budget:
        return None
    shortfall = total - budget
    variable = [item for item in categories if item["category"] != "emergency_reserve"]
    variable.sort(key=lambda item: item["amount"], reverse=True)
    drivers = [
        {
            "label": item["label"],
            "amount": item["amount"],
            "reason": (
                f"{item['basis']}, "
                + _quantity_label(item["category"], item["quantity"] or 0, request.days, request.travellers)
                + "."
            ),
        }
        for item in variable[:3]
    ]
    return {
        "shortfall": int(round(shortfall)),
        "percent_over": int(round(shortfall / budget * 100)) if budget else 0,
        "drivers": drivers,
        "summary": (
            f"The rough estimate is {shortfall:,.0f} {request.currency} above the stated budget. "
            f"The largest drivers come from trip length ({request.days} days), "
            f"travellers ({request.travellers}), and the {request.style} style factor."
        ),
    }
