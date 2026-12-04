"""
Test helpers shared by every app.

`assert_hidden_from_other_business` is the cross-business check every scoped endpoint
gets: another business asking for the object by id sees 404 for read, edit and delete.
"""

from rest_framework.test import APIClient


def assert_hidden_from_other_business(
    other_client: APIClient, url: str, payload: dict | None = None
) -> None:
    """Assert another business can't read, change or delete the object at `url`."""
    assert other_client.get(url).status_code == 404
    assert other_client.patch(url, payload or {}, format="json").status_code == 404
    assert other_client.put(url, payload or {}, format="json").status_code == 404
    assert other_client.delete(url).status_code == 404
