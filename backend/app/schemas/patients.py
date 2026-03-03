from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel


class PatientResponse(BaseModel):
    id: str
    external_id: str
    full_name: str
    date_of_birth: date | None
    metadata_json: dict
    created_at: datetime

    class Config:
        from_attributes = True


class ObservationPoint(BaseModel):
    date: date
    value: float


class MetricSeries(BaseModel):
    metric: str
    points: list[ObservationPoint]


class PatientTimelineResponse(BaseModel):
    patient: PatientResponse
    series: list[MetricSeries]
    alerts: list[dict]
