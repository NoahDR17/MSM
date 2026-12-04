"""
BusinessScopedViewSet and BusinessScopedPrimaryKeyRelatedField.

These are the guarantees every operator endpoint relies on: one business can never
list, read, change or delete another business's rows, or point a foreign key at them.
"""

from datetime import time

import pytest
from django.core.exceptions import ImproperlyConfigured
from rest_framework import serializers
from rest_framework.test import APIRequestFactory

from apps.core.scoping import BusinessScopedPrimaryKeyRelatedField, BusinessScopedViewSet
from apps.core.testing import assert_hidden_from_other_business
from apps.scheduling.models import WorkingHours

pytestmark = [pytest.mark.django_db, pytest.mark.urls("apps.core.tests.scoped_urls")]

LIST_URL = "/api/scoped-hours/"


def detail_url(obj) -> str:
    return f"{LIST_URL}{obj.pk}/"


@pytest.fixture
def mine(business):
    return WorkingHours.objects.create(
        business=business, weekday=0, start_time=time(8), end_time=time(12)
    )


@pytest.fixture
def theirs(other_business):
    return WorkingHours.objects.create(
        business=other_business, weekday=1, start_time=time(9), end_time=time(17)
    )


class TestBusinessScopedViewSet:
    def test_list_only_shows_own_rows(self, operator_client, mine, theirs):
        response = operator_client.get(LIST_URL)

        assert response.status_code == 200
        assert response.json() == [{"weekday": 0, "start_time": "08:00", "end_time": "12:00"}]

    def test_own_row_can_be_read(self, operator_client, mine):
        assert operator_client.get(detail_url(mine)).status_code == 200

    def test_other_business_gets_404_for_everything(self, operator_client, theirs):
        payload = {"weekday": 3, "start_time": "01:00", "end_time": "02:00"}

        assert_hidden_from_other_business(operator_client, detail_url(theirs), payload)

        theirs.refresh_from_db()
        assert theirs.weekday == 1  # untouched, and still there

    def test_create_always_uses_own_business(self, operator_client, business, other_business):
        response = operator_client.post(
            LIST_URL,
            {
                "weekday": 2,
                "start_time": "08:00",
                "end_time": "09:00",
                "business": other_business.pk,  # ignored
            },
            format="json",
        )

        assert response.status_code == 201
        assert business.working_hours.count() == 1
        assert other_business.working_hours.count() == 0

    def test_user_without_a_business_is_refused(self, user_client):
        response = user_client.get(LIST_URL)

        assert response.status_code == 403
        assert response.json()["detail"] == "Set up your business first."

    def test_anonymous_user_is_refused(self, api_client):
        assert api_client.get(LIST_URL).status_code == 403

    def test_model_without_business_field_is_a_configuration_error(self, business):
        from django.contrib.auth import get_user_model

        class BadViewSet(BusinessScopedViewSet):
            queryset = get_user_model().objects.all()

        view = BadViewSet()
        view.request = APIRequestFactory().get("/")
        view.request.user = business.user

        with pytest.raises(ImproperlyConfigured):
            view.get_queryset()


class HoursPickerSerializer(serializers.Serializer):
    window = BusinessScopedPrimaryKeyRelatedField(queryset=WorkingHours.objects.all())


def picker(user, pk) -> HoursPickerSerializer:
    request = APIRequestFactory().post("/")
    request.user = user
    return HoursPickerSerializer(data={"window": pk}, context={"request": request})


class TestBusinessScopedPrimaryKeyRelatedField:
    def test_own_row_is_accepted(self, business, mine):
        serializer = picker(business.user, mine.pk)

        assert serializer.is_valid(), serializer.errors
        assert serializer.validated_data["window"] == mine

    def test_other_business_row_is_rejected(self, business, theirs):
        serializer = picker(business.user, theirs.pk)

        assert not serializer.is_valid()
        assert "window" in serializer.errors

    def test_user_without_business_matches_nothing(self, user, mine):
        assert not picker(user, mine.pk).is_valid()
