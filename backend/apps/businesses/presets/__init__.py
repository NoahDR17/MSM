"""
Registry of trade presets. Adding a trade = adding a module here and listing it below.

The model stores only the preset's key, validated against this registry, so adding a
preset never needs a migration.
"""

from django.core.exceptions import ValidationError

from .base import TradePreset
from .valeting import VALETING

PRESETS: dict[str, TradePreset] = {preset.key: preset for preset in (VALETING,)}

DEFAULT_PRESET = VALETING.key


def get_preset(key: str) -> TradePreset:
    """Return a preset by key; raises KeyError for an unknown key."""
    return PRESETS[key]


def validate_preset_key(value: str) -> None:
    if value not in PRESETS:
        raise ValidationError(f"Unknown trade preset {value!r}.")


__all__ = ["DEFAULT_PRESET", "PRESETS", "TradePreset", "get_preset", "validate_preset_key"]
