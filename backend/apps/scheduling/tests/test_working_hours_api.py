from datetime import time

import pytest

from apps.scheduling.models import WorkingHours

URL = "/api/business/hours/"

WEEK = [
    {"weekday": 0, "start_time": "08:00", "end_time": "12:00"},
    {"weekday": 0, "start_time": "13:00", "end_time": "17:00"},  # lunch break
    {"weekday": 2, "start_time": "09:00", "end_time": "15:00"},
]


@pytest.mark.django_db
class TestWorkingHours:
    def test_needs_a_business_first(self, user_client):
        response = user_client.get(URL)

        assert response.status_code == 403

    def test_replace_the_week(self, operator_client, business):
        response = operator_client.put(URL, WEEK, format="json")

        assert response.status_code == 200
        assert response.json() == WEEK
        assert business.working_hours.count() == 3
        assert operator_client.get(URL).json() == WEEK

    def test_putting_again_replaces_rather_than_adds(self, operator_client, business):
        operator_client.put(URL, WEEK, format="json")
        operator_client.put(URL, WEEK[:1], format="json")

        assert business.working_hours.count() == 1

    def test_empty_week_clears_hours(self, operator_client, business):
        operator_client.put(URL, WEEK, format="json")

        response = operator_client.put(URL, [], format="json")

        assert response.status_code == 200
        assert business.working_hours.count() == 0

    def test_finish_must_be_after_start(self, operator_client):
        response = operator_client.put(
            URL, [{"weekday": 1, "start_time": "17:00", "end_time": "09:00"}], format="json"
        )

        assert response.status_code == 400

    def test_overlapping_windows_are_rejected(self, operator_client, business):
        response = operator_client.put(
            URL,
            [
                {"weekday": 4, "start_time": "08:00", "end_time": "13:00"},
                {"weekday": 4, "start_time": "12:00", "end_time": "17:00"},
            ],
            format="json",
        )

        assert response.status_code == 400
        assert business.working_hours.count() == 0

    def test_bad_weekday_is_rejected(self, operator_client):
        response = operator_client.put(
            URL, [{"weekday": 7, "start_time": "08:00", "end_time": "09:00"}], format="json"
        )

        assert response.status_code == 400

    def test_must_be_a_list(self, operator_client):
        response = operator_client.put(URL, {"weekday": 0}, format="json")

        assert response.status_code == 400


@pytest.mark.django_db
def test_hours_are_scoped_to_each_business(operator_client, business, other_client, other_business):
    WorkingHours.objects.create(
        business=other_business, weekday=0, start_time=time(6), end_time=time(10)
    )

    # Each business only sees and replaces its own week.
    assert operator_client.get(URL).json() == []
    operator_client.put(URL, WEEK, format="json")

    assert other_business.working_hours.count() == 1
    assert other_client.get(URL).json() == [
        {"weekday": 0, "start_time": "06:00", "end_time": "10:00"}
    ]
