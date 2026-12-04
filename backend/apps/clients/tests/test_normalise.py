import pytest

from apps.clients.normalise import (
    is_valid_phone,
    normalise_phone,
    normalise_postcode,
    normalise_registration,
    phone_search_digits,
)


@pytest.mark.parametrize(
    "typed",
    [
        "07700 900123",
        "07700900123",
        "+44 7700 900123",
        "+44 (0)7700 900123",
        "0044 7700 900123",
        "7700 900123",
        "447700900123",
    ],
)
def test_uk_mobile_numbers_all_become_the_same(typed):
    assert normalise_phone(typed) == "+447700900123"


def test_landline_and_foreign_numbers():
    assert normalise_phone("0151 123 4567") == "+441511234567"
    assert normalise_phone("+1 415 555 0100") == "+14155550100"


@pytest.mark.parametrize(
    ("number", "valid"),
    [("+447700900123", True), ("+4477009001", False), ("+14155550100", True), ("+12", False)],
)
def test_phone_validity(number, valid):
    assert is_valid_phone(number) is valid


def test_phone_search_digits_match_the_stored_format():
    assert phone_search_digits("07700 900") == "447700900"
    assert phone_search_digits("900123") == "900123"


def test_registration_is_upper_case_without_spaces():
    assert normalise_registration(" ab12 cde ") == "AB12CDE"
    assert normalise_registration("ab-12-cde") == "AB12CDE"


@pytest.mark.parametrize(
    ("typed", "stored"),
    [("l18jq", "L1 8JQ"), ("sw1a 1aa", "SW1A 1AA"), ("M1  1AE", "M1 1AE"), ("", "")],
)
def test_postcode(typed, stored):
    assert normalise_postcode(typed) == stored
