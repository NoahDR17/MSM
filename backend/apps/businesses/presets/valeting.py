"""
Mobile car valeting.

The prices and times are placeholders to get a new account going. Replace them with
the tester's real numbers before milestone 4 (see "Questions for the tester").
"""

from datetime import time

from .base import (
    SampleAddOn,
    SampleService,
    SampleSiteQuestion,
    Size,
    SizePrice,
    TradePreset,
    WorkingDay,
)

SMALL, MEDIUM, LARGE, VAN = "small", "medium", "large", "van"

VALETING = TradePreset(
    key="valeting",
    name="Mobile car valeting",
    asset_kind="Vehicle",
    asset_label="Registration",
    asset_detail_fields=("make", "model", "colour"),
    sizes=(
        Size(SMALL, "Small", "City cars, e.g. Fiesta, Corsa, Polo"),
        Size(MEDIUM, "Medium", "Hatchbacks and saloons, e.g. Golf, Focus, 3 Series"),
        Size(LARGE, "Large", "Estates, SUVs and 7-seaters"),
        Size(VAN, "Van", "Small and medium vans"),
    ),
    services=(
        SampleService(
            name="Maintenance wash",
            description="Hand wash and dry, wheels, tyre dressing, windows, quick vacuum.",
            prices={
                SMALL: SizePrice(2500, 60),
                MEDIUM: SizePrice(3000, 60),
                LARGE: SizePrice(3500, 75),
                VAN: SizePrice(4000, 90),
            },
        ),
        SampleService(
            name="Mini valet",
            description="Maintenance wash plus interior wipe-down, mats and full vacuum.",
            prices={
                SMALL: SizePrice(4000, 90),
                MEDIUM: SizePrice(4500, 90),
                LARGE: SizePrice(5500, 120),
                VAN: SizePrice(6000, 120),
            },
        ),
        SampleService(
            name="Full valet",
            description="Deep clean inside and out: shampoo, leather, glass, decontamination.",
            prices={
                SMALL: SizePrice(9000, 180),
                MEDIUM: SizePrice(11000, 210),
                LARGE: SizePrice(13000, 240),
                VAN: SizePrice(15000, 240),
            },
        ),
    ),
    add_ons=(
        SampleAddOn("Pet hair removal", 1500, 30),
        SampleAddOn("Engine bay clean", 1500, 20),
        SampleAddOn("Clay bar and sealant", 3000, 45),
        SampleAddOn("Headlight restoration", 3000, 45),
    ),
    site_questions=(
        SampleSiteQuestion(
            "Can the vehicle be parked somewhere I can work all the way round it?",
            required_answer=True,
            blocks_booking=True,
        ),
        SampleSiteQuestion(
            "Is there an outside tap within 15 metres of the vehicle?",
            required_answer=True,
            blocks_booking=False,
        ),
        SampleSiteQuestion(
            "Is there an outdoor power socket I can use?",
            required_answer=True,
            blocks_booking=False,
        ),
    ),
    default_hours=(
        *(WorkingDay(day, time(8, 0), time(17, 0)) for day in range(5)),  # Mon-Fri
        WorkingDay(5, time(9, 0), time(15, 0)),  # Saturday
    ),
    default_travel_buffer_mins=20,
)
