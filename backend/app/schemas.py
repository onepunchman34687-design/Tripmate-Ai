from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

TravelStyle = Literal[
    "Budget", "Balanced", "Comfort", "Adventure", "Relaxation", "Family", "Backpacking", "Cultural"
]
Currency = Literal["INR", "USD", "EUR", "GBP"]


class TripRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    origin: str = Field(min_length=2, max_length=100)
    destination: str = Field(min_length=2, max_length=100)
    start_date: date | None = None
    end_date: date | None = None
    travellers: int = Field(default=1, ge=1, le=30)
    budget: float = Field(gt=0, le=100_000_000)
    currency: Currency = "INR"
    style: TravelStyle = "Balanced"
    interests: list[str] = Field(default_factory=list, max_length=20)
    # Optional per-day regeneration hint. The response always contains every day.
    focus_day: int | None = Field(default=None, ge=1, le=30)
    ai_provider: Literal["auto", "gemini", "groq"] = "auto"

    @field_validator("interests")
    @classmethod
    def validate_interests(cls, values: list[str]) -> list[str]:
        if any(not value.strip() or len(value.strip()) > 80 for value in values):
            raise ValueError("each interest must contain 1 to 80 characters")
        return [value.strip() for value in values]

    @model_validator(mode="after")
    def validate_dates(self):
        if (self.start_date is None) != (self.end_date is None):
            raise ValueError("start_date and end_date must be provided together")
        if self.start_date and self.end_date:
            if self.end_date <= self.start_date:
                raise ValueError("end_date must be after start_date")
            if (self.end_date - self.start_date).days > 30:
                raise ValueError("trip duration cannot exceed 30 days")
            if self.focus_day and self.focus_day > (self.end_date - self.start_date).days:
                raise ValueError("focus_day must be inside the trip duration")
        return self


class BudgetRequest(BaseModel):
    days: int = Field(ge=1, le=90)
    travellers: int = Field(ge=1, le=30)
    budget: float = Field(gt=0, le=100_000_000)
    style: TravelStyle = "Balanced"
    currency: Currency = "INR"


class ItineraryActivity(BaseModel):
    model_config = ConfigDict(extra="forbid")
    time_of_day: Literal["morning", "afternoon", "evening"]
    title: str = Field(min_length=2, max_length=120)
    description: str = Field(min_length=5, max_length=500)
    duration_minutes: int = Field(ge=15, le=720)


class FoodRecommendation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    dish: str = Field(min_length=2, max_length=100)
    description: str = Field(min_length=5, max_length=300)


class ItineraryDay(BaseModel):
    model_config = ConfigDict(extra="forbid")
    day_number: int = Field(ge=1, le=30)
    title: str = Field(min_length=2, max_length=120)
    activities: list[ItineraryActivity] = Field(min_length=1, max_length=8)
    food_recommendations: list[FoodRecommendation] = Field(min_length=1, max_length=5)
    travel_suggestion: str = Field(min_length=5, max_length=500)


class ItineraryProposal(BaseModel):
    model_config = ConfigDict(extra="forbid")
    destination: str = Field(min_length=2, max_length=100)
    overview: str = Field(min_length=10, max_length=1200)
    duration_days: int = Field(ge=1, le=30)
    days: list[ItineraryDay] = Field(min_length=1, max_length=30)
    travel_suggestions: list[str] = Field(min_length=1, max_length=12)

    @model_validator(mode="after")
    def validate_day_sequence(self):
        if len(self.days) != self.duration_days:
            raise ValueError("days must contain one entry for each trip day")
        if [day.day_number for day in self.days] != list(range(1, self.duration_days + 1)):
            raise ValueError("day_number values must be sequential, starting at 1")
        return self


class Coordinates(BaseModel):
    model_config = ConfigDict(extra="ignore")
    name: str = Field(min_length=1, max_length=120)
    label: str = Field(default="", max_length=300)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class SavedTripDraft(BaseModel):
    """Contract for the browser ``trips.trip_data`` payload.

    Unknown keys are kept so that saved trips written by older versions still load.
    """

    model_config = ConfigDict(extra="allow", populate_by_name=True, str_strip_whitespace=True)

    id: str | None = None
    from_: str = Field(alias="from", min_length=2, max_length=100)
    destination: str = Field(min_length=2, max_length=100)
    start: str = ""
    end: str = ""
    travellers: int = Field(default=1, ge=1, le=30)
    budget: float = Field(gt=0, le=100_000_000)
    currency: Currency = "INR"
    style: TravelStyle = "Balanced"
    interests: list[str] = Field(default_factory=list, max_length=20)
    itinerary: ItineraryProposal | None = None
    origin_coords: Coordinates | None = None
    destination_coords: Coordinates | None = None

    @field_validator("start", "end")
    @classmethod
    def validate_iso_date(cls, value: str) -> str:
        if not value:
            return ""
        try:
            date.fromisoformat(value)
        except ValueError as exc:
            raise ValueError("dates must use ISO YYYY-MM-DD format") from exc
        return value

    @model_validator(mode="after")
    def validate_dates(self):
        if bool(self.start) != bool(self.end):
            raise ValueError("start and end must be provided together")
        if self.start and self.end:
            start = date.fromisoformat(self.start)
            end = date.fromisoformat(self.end)
            if end <= start:
                raise ValueError("end must be after start")
            if (end - start).days > 30:
                raise ValueError("trip duration cannot exceed 30 days")
        return self


def itinerary_json_schema() -> dict:
    """Provider-neutral strict JSON Schema supported by Gemini and Groq."""
    activity = {
        "type": "object", "additionalProperties": False,
        "properties": {
            "time_of_day": {"type": "string", "enum": ["morning", "afternoon", "evening"]},
            "title": {"type": "string"}, "description": {"type": "string"},
            "duration_minutes": {"type": "integer"},
        },
        "required": ["time_of_day", "title", "description", "duration_minutes"],
    }
    food = {"type": "object", "additionalProperties": False,
            "properties": {"dish": {"type": "string"}, "description": {"type": "string"}},
            "required": ["dish", "description"]}
    day = {"type": "object", "additionalProperties": False,
           "properties": {
               "day_number": {"type": "integer"}, "title": {"type": "string"},
               "activities": {"type": "array", "items": activity},
               "food_recommendations": {"type": "array", "items": food},
               "travel_suggestion": {"type": "string"},
           },
           "required": ["day_number", "title", "activities", "food_recommendations", "travel_suggestion"]}
    return {
        "type": "object", "additionalProperties": False,
        "properties": {
            "destination": {"type": "string"}, "overview": {"type": "string"},
            "duration_days": {"type": "integer"}, "days": {"type": "array", "items": day},
            "travel_suggestions": {"type": "array", "items": {"type": "string"}},
        },
        "required": ["destination", "overview", "duration_days", "days", "travel_suggestions"],
    }
