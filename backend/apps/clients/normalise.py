"""
Tidy up what people type, so the same phone number, postcode or registration always
looks the same in the database (and search and duplicate checks just work).

UK-first: a number starting 0 is treated as a UK number.
"""

import re

_NOT_DIGITS = re.compile(r"\D")
_NOT_ALNUM = re.compile(r"[^A-Z0-9]")


def normalise_phone(value: str) -> str:
    """
    '07700 900123', '+44 (0)7700 900123' and '0044 7700 900123' all become
    '+447700900123'. Returns '' for an empty value. Doesn't check the result is valid:
    see `is_valid_phone`.
    """
    raw = (value or "").strip()
    if not raw:
        return ""
    if raw.startswith("+44") and "(0)" in raw:
        raw = raw.replace("(0)", "")
    digits = _NOT_DIGITS.sub("", raw)
    if raw.startswith("+"):
        return f"+{digits}"
    if digits.startswith("00"):
        return f"+{digits[2:]}"
    if digits.startswith("0"):
        return f"+44{digits[1:]}"
    if len(digits) == 10 and digits.startswith("7"):  # a UK mobile typed without the 0
        return f"+44{digits}"
    return f"+{digits}"


def is_valid_phone(normalised: str) -> bool:
    """A UK number has 10 digits after +44; anything else gets the usual 8-15 digits."""
    if not normalised.startswith("+"):
        return False
    digits = normalised[1:]
    if not digits.isdigit():
        return False
    if digits.startswith("44"):
        return len(digits) == 12
    return 8 <= len(digits) <= 15


def phone_search_digits(query: str) -> str:
    """
    The digits to look for when someone searches by phone. '07700 900' -> '447700900',
    so it matches the stored '+447700900123'.
    """
    digits = _NOT_DIGITS.sub("", query or "")
    if digits.startswith("00"):
        return digits[2:]
    if digits.startswith("0"):
        return f"44{digits[1:]}"
    return digits


def normalise_registration(value: str) -> str:
    """'ab12 cde' -> 'AB12CDE'. Stored without spaces; the app adds the space when showing it."""
    return _NOT_ALNUM.sub("", (value or "").upper())


def normalise_postcode(value: str) -> str:
    """'l18jq' -> 'L1 8JQ'. UK postcodes always end in a 3-character inward code."""
    compact = _NOT_ALNUM.sub("", (value or "").upper())
    if 5 <= len(compact) <= 7:
        return f"{compact[:-3]} {compact[-3:]}"
    return compact
