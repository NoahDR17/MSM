"""
The shape of a trade preset.

A preset is plain Python data, not database rows: it describes what a trade calls the
thing it works on, its sizes, and sensible starting services, add-ons and site
questions. When a business picks a preset, those defaults are copied into its own
rows (services from milestone 4), which the operator then edits freely.

Prices are whole pence. Times are minutes.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import time


@dataclass(frozen=True)
class Size:
    key: str  # stored on assets and bookings, so never rename one once in use
    label: str
    hint: str = ""


@dataclass(frozen=True)
class SizePrice:
    price_pence: int
    duration_mins: int


@dataclass(frozen=True)
class SampleService:
    name: str
    description: str
    prices: dict[str, SizePrice]  # size key -> price and time for that size


@dataclass(frozen=True)
class SampleAddOn:
    name: str
    price_pence: int
    duration_mins: int


@dataclass(frozen=True)
class SampleSiteQuestion:
    text: str
    required_answer: bool  # the answer the operator needs (True = "yes")
    blocks_booking: bool  # a wrong answer stops an online booking


@dataclass(frozen=True)
class WorkingDay:
    weekday: int  # 0 = Monday ... 6 = Sunday (Python's date.weekday())
    start: time
    end: time


@dataclass(frozen=True)
class TradePreset:
    key: str
    name: str
    asset_kind: str  # "Vehicle", "Pet", "Property"
    asset_label: str  # the main identifier, e.g. "Registration"
    asset_detail_fields: tuple[str, ...]  # extra details kept on each asset
    sizes: tuple[Size, ...]
    services: tuple[SampleService, ...]
    add_ons: tuple[SampleAddOn, ...] = ()
    site_questions: tuple[SampleSiteQuestion, ...] = ()
    default_hours: tuple[WorkingDay, ...] = ()
    default_travel_buffer_mins: int = 15
    size_keys: frozenset[str] = field(init=False)

    def __post_init__(self) -> None:
        keys = frozenset(size.key for size in self.sizes)
        object.__setattr__(self, "size_keys", keys)
        for service in self.services:
            unknown = set(service.prices) - keys
            if unknown:
                raise ValueError(f"{self.key}: {service.name} prices unknown sizes {unknown}")

    def summary(self) -> dict:
        """What the setup wizard and the API show about a preset."""
        return {
            "key": self.key,
            "name": self.name,
            "asset_kind": self.asset_kind,
            "asset_label": self.asset_label,
            "asset_detail_fields": list(self.asset_detail_fields),
            "sizes": [{"key": s.key, "label": s.label, "hint": s.hint} for s in self.sizes],
            "default_hours": [
                {
                    "weekday": d.weekday,
                    "start_time": d.start.strftime("%H:%M"),
                    "end_time": d.end.strftime("%H:%M"),
                }
                for d in self.default_hours
            ],
            "default_travel_buffer_mins": self.default_travel_buffer_mins,
        }
