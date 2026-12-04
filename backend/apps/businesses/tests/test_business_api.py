import pytest

from apps.businesses.models import Business, unique_slug
from apps.businesses.presets import PRESETS, get_preset
from apps.core.testing.factories import BusinessFactory

URL = "/api/business/"


def create_payload(**overrides) -> dict:
    payload = {"name": "Shine On Valeting", "trade_preset": "valeting", "owner_name": "Dan"}
    return payload | overrides


@pytest.mark.django_db
class TestAccess:
    def test_anonymous_users_are_refused(self, api_client):
        assert api_client.get(URL).status_code == 403
        assert api_client.post(URL, create_payload(), format="json").status_code == 403
        assert api_client.get("/api/presets/").status_code == 403

    def test_no_business_yet_is_404(self, user_client):
        assert user_client.get(URL).status_code == 404
        assert user_client.patch(URL, {"name": "x"}, format="json").status_code == 404


@pytest.mark.django_db
class TestSetupStepOne:
    def test_create_business_from_the_valeting_preset(self, user_client, user):
        response = user_client.post(URL, create_payload(), format="json")

        assert response.status_code == 201
        body = response.json()
        assert body["name"] == "Shine On Valeting"
        assert body["slug"] == "shine-on-valeting"
        assert body["trade_preset"] == "valeting"
        assert body["trade_preset_name"] == "Mobile car valeting"
        assert body["timezone"] == "Europe/London"
        assert body["travel_buffer_mins"] == get_preset("valeting").default_travel_buffer_mins
        assert body["setup_completed"] is False
        user.refresh_from_db()
        assert user.name == "Dan"
        assert user.business.name == "Shine On Valeting"

    def test_calendar_feed_token_is_never_in_the_api(self, user_client, operator_client):
        created = user_client.post(URL, create_payload(), format="json").json()
        assert "calendar_feed_token" not in created
        assert "calendar_feed_token" not in operator_client.get(URL).json()

    def test_only_one_business_per_account(self, operator_client):
        response = operator_client.post(URL, create_payload(), format="json")

        assert response.status_code == 409

    def test_unknown_preset_is_rejected(self, user_client):
        response = user_client.post(URL, create_payload(trade_preset="plumbing"), format="json")

        assert response.status_code == 400
        assert "trade_preset" in response.json()

    def test_name_is_required(self, user_client):
        response = user_client.post(URL, create_payload(name=""), format="json")

        assert response.status_code == 400
        assert "name" in response.json()


@pytest.mark.django_db
class TestUpdate:
    def test_finish_setup_with_travel_buffer(self, operator_client, business):
        business.setup_completed = False
        business.save()

        response = operator_client.patch(
            URL, {"travel_buffer_mins": 30, "setup_completed": True}, format="json"
        )

        assert response.status_code == 200
        business.refresh_from_db()
        assert business.travel_buffer_mins == 30
        assert business.setup_completed is True

    def test_slug_and_preset_cannot_be_changed(self, operator_client, business):
        old_slug = business.slug

        operator_client.patch(URL, {"slug": "hijack", "trade_preset": "other"}, format="json")

        business.refresh_from_db()
        assert business.slug == old_slug
        assert business.trade_preset == "valeting"

    def test_percentage_deposit_over_100_is_rejected(self, operator_client):
        response = operator_client.patch(
            URL, {"deposit_type": "percent", "deposit_value": 150}, format="json"
        )

        assert response.status_code == 400
        assert "deposit_value" in response.json()

    def test_travel_buffer_has_an_upper_limit(self, operator_client):
        response = operator_client.patch(URL, {"travel_buffer_mins": 600}, format="json")

        assert response.status_code == 400

    def test_unknown_timezone_is_rejected(self, operator_client):
        response = operator_client.patch(URL, {"timezone": "Mars/Olympus"}, format="json")

        assert response.status_code == 400

    def test_each_user_only_sees_their_own_business(
        self, operator_client, business, other_business
    ):
        assert operator_client.get(URL).json()["slug"] == business.slug

        operator_client.patch(URL, {"name": "Renamed"}, format="json")

        other_business.refresh_from_db()
        assert other_business.name != "Renamed"


@pytest.mark.django_db
class TestSlugsAndTokens:
    def test_slugs_are_unique(self):
        first = BusinessFactory(name="Shine On")
        second = BusinessFactory(name="Shine On")

        assert first.slug == "shine-on"
        assert second.slug == "shine-on-2"

    def test_reserved_words_are_not_used_as_slugs(self):
        assert unique_slug("Admin") == "admin-business"
        assert unique_slug("!!!") == "business"

    def test_calendar_feed_token_is_long_and_rotates(self):
        business = BusinessFactory()
        old = business.calendar_feed_token

        business.rotate_calendar_feed_token()

        assert len(old) >= 40
        assert business.calendar_feed_token != old
        saved = Business.objects.get(pk=business.pk)
        assert saved.calendar_feed_token == business.calendar_feed_token

    def test_deleting_the_user_deletes_the_business(self):
        business = BusinessFactory()

        business.user.delete()

        assert not Business.objects.filter(pk=business.pk).exists()


@pytest.mark.django_db
def test_presets_endpoint_lists_valeting(user_client):
    response = user_client.get("/api/presets/")

    assert response.status_code == 200
    valeting = next(p for p in response.json() if p["key"] == "valeting")
    assert valeting["asset_kind"] == "Vehicle"
    assert valeting["asset_label"] == "Registration"
    assert [s["key"] for s in valeting["sizes"]] == ["small", "medium", "large", "van"]
    assert len(valeting["default_hours"]) == 6


def test_every_preset_prices_only_its_own_sizes():
    for preset in PRESETS.values():
        for service in preset.services:
            assert set(service.prices) <= preset.size_keys
            assert all(p.price_pence > 0 and p.duration_mins > 0 for p in service.prices.values())
