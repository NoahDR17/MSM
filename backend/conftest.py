"""Fixtures available to every test in the backend."""

import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from apps.core.testing.factories import BusinessFactory, UserFactory


@pytest.fixture(autouse=True)
def _clear_cache():
    """allauth counts rate limits in the cache; start every test with a clean count."""
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def api_client() -> APIClient:
    """A client that isn't logged in."""
    return APIClient()


@pytest.fixture
def user(db):
    """A verified user who hasn't set up a business yet."""
    return UserFactory()


@pytest.fixture
def business(db):
    return BusinessFactory()


@pytest.fixture
def other_business(db):
    """A second, unrelated business: used to prove data never leaks between them."""
    return BusinessFactory()


def _client_for(user) -> APIClient:
    client = APIClient()
    client.force_login(user)
    return client


@pytest.fixture
def user_client(user) -> APIClient:
    """Logged in, no business yet."""
    return _client_for(user)


@pytest.fixture
def operator_client(business) -> APIClient:
    """Logged in as the owner of `business`."""
    return _client_for(business.user)


@pytest.fixture
def other_client(other_business) -> APIClient:
    """Logged in as the owner of `other_business`."""
    return _client_for(other_business.user)
