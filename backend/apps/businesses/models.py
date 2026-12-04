import secrets
import zoneinfo

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Q
from django.utils.text import slugify

from .presets import DEFAULT_PRESET, validate_preset_key

# Slugs become the booking-page address (milestone 7), so a few words are kept back.
RESERVED_SLUGS = frozenset(
    {"admin", "api", "app", "accounts", "book", "help", "login", "signup", "static", "www"}
)


def generate_token() -> str:
    """A long, unguessable token for private links (calendar feed, booking management)."""
    return secrets.token_urlsafe(32)


def validate_timezone(value: str) -> None:
    if value not in zoneinfo.available_timezones():
        raise ValidationError(f"{value!r} is not a known timezone.")


def unique_slug(name: str, exclude_pk: int | None = None) -> str:
    """Turn a business name into a free slug: 'Shine On' -> 'shine-on', then 'shine-on-2'."""
    base = slugify(name)[:50].strip("-") or "business"
    if base in RESERVED_SLUGS:
        base = f"{base}-business"
    taken = Business.objects.exclude(pk=exclude_pk) if exclude_pk else Business.objects.all()
    slug, n = base, 2
    while slug in RESERVED_SLUGS or taken.filter(slug=slug).exists():
        slug = f"{base}-{n}"
        n += 1
    return slug


class Business(models.Model):
    """
    One operator's business. Solo-only, so it is one-to-one with the User.

    Every other table (clients, services, bookings, ...) belongs to a Business, and
    every query is scoped through it (see apps.core.scoping).
    """

    class DepositType(models.TextChoices):
        NONE = "none", "No deposit"
        FIXED = "fixed", "Fixed amount"
        PERCENT = "percent", "Percentage of the price"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="business"
    )
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=60, unique=True)
    trade_preset = models.CharField(
        max_length=40, default=DEFAULT_PRESET, validators=[validate_preset_key]
    )
    timezone = models.CharField(
        max_length=64, default="Europe/London", validators=[validate_timezone]
    )

    # Booking rules
    travel_buffer_mins = models.PositiveSmallIntegerField(
        default=15,
        validators=[MaxValueValidator(240)],
        help_text="Gap kept free before and after each job for travel.",
    )
    slot_interval_mins = models.PositiveSmallIntegerField(
        default=30,
        choices=[(15, "Every 15 minutes"), (30, "Every 30 minutes"), (60, "Every hour")],
        help_text="How far apart the start times offered to customers are.",
    )
    min_notice_hours = models.PositiveSmallIntegerField(
        default=24,
        validators=[MaxValueValidator(24 * 14)],
        help_text="How soon a customer can book online.",
    )
    max_days_ahead = models.PositiveSmallIntegerField(
        default=60,
        validators=[MinValueValidator(1), MaxValueValidator(365)],
        help_text="How far ahead a customer can book online.",
    )

    # Deposits and cancellations (used from milestone 8)
    deposit_type = models.CharField(
        max_length=10, choices=DepositType.choices, default=DepositType.NONE
    )
    deposit_value = models.PositiveIntegerField(
        default=0, help_text="Pence for a fixed deposit, or a percentage (0-100)."
    )
    cancel_notice_hours = models.PositiveSmallIntegerField(
        default=24,
        validators=[MaxValueValidator(24 * 14)],
        help_text="Cancelling with less notice than this keeps the deposit.",
    )

    calendar_feed_token = models.CharField(max_length=64, unique=True, default=generate_token)
    setup_completed = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "businesses"
        ordering = ["name"]
        constraints = [
            models.CheckConstraint(
                condition=~Q(deposit_type="percent") | Q(deposit_value__lte=100),
                name="business_deposit_percent_max_100",
            ),
        ]

    def __str__(self) -> str:
        return self.name

    def save(self, *args, **kwargs) -> None:
        if not self.slug:
            self.slug = unique_slug(self.name, exclude_pk=self.pk)
        super().save(*args, **kwargs)

    def rotate_calendar_feed_token(self) -> None:
        """Give the calendar feed a new address, so an old shared link stops working."""
        self.calendar_feed_token = generate_token()
        self.save(update_fields=["calendar_feed_token", "updated_at"])
