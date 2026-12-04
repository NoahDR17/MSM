"""
The allauth headless API, end to end: sign up, verify, log in, log out, reset password.

These run against the real endpoints the React app calls, under /api/auth/browser/v1/.
Emails go to Django's in-memory outbox in tests (pytest-django's `mailoutbox`).
"""

import re
from urllib.parse import unquote

import pytest

from apps.core.testing.factories import PASSWORD, UserFactory

AUTH = "/api/auth/browser/v1/auth"
JSON = "application/json"


def flow_ids(body: dict, pending_only: bool = False) -> set[str]:
    flows = body.get("data", {}).get("flows", [])
    return {f["id"] for f in flows if f.get("is_pending") or not pending_only}


def key_from_email(mail, path: str) -> str:
    """Pull the key out of a link like http://localhost:5173/verify-email/<key>."""
    match = re.search(rf"/{path}/([^\s/]+)", mail.body)
    assert match, f"No /{path}/ link in the email:\n{mail.body}"
    return unquote(match.group(1))


def login(client, email: str, password: str):
    return client.post(f"{AUTH}/login", {"email": email, "password": password}, content_type=JSON)


@pytest.mark.django_db
class TestSignupAndVerification:
    def test_signup_sends_a_verification_link_to_the_react_app(self, client, mailoutbox):
        response = client.post(
            f"{AUTH}/signup",
            {"email": "new@example.com", "password": PASSWORD},
            content_type=JSON,
        )

        # Not logged in yet: the account is waiting for email verification.
        assert response.status_code == 401
        assert "verify_email" in flow_ids(response.json(), pending_only=True)
        assert len(mailoutbox) == 1
        assert mailoutbox[0].to == ["new@example.com"]
        assert "http://localhost:5173/verify-email/" in mailoutbox[0].body

    def test_verifying_the_email_logs_the_user_in(self, client, mailoutbox):
        client.post(
            f"{AUTH}/signup",
            {"email": "new@example.com", "password": PASSWORD},
            content_type=JSON,
        )
        key = key_from_email(mailoutbox[0], "verify-email")

        response = client.post(f"{AUTH}/email/verify", {"key": key}, content_type=JSON)

        assert response.status_code == 200
        assert response.json()["meta"]["is_authenticated"] is True
        assert client.get(f"{AUTH}/session").status_code == 200

    def test_bad_verification_key_is_rejected(self, client):
        response = client.post(f"{AUTH}/email/verify", {"key": "not-a-key"}, content_type=JSON)

        assert response.status_code == 400

    def test_weak_password_is_rejected(self, client):
        response = client.post(
            f"{AUTH}/signup",
            {"email": "new@example.com", "password": "password"},
            content_type=JSON,
        )

        assert response.status_code == 400
        assert any(e.get("param") == "password" for e in response.json()["errors"])

    def test_email_is_stored_lower_case(self, client, django_user_model):
        client.post(
            f"{AUTH}/signup",
            {"email": "New.Person@Example.com", "password": PASSWORD},
            content_type=JSON,
        )

        assert django_user_model.objects.filter(email="new.person@example.com").exists()


@pytest.mark.django_db
class TestLogin:
    def test_unverified_account_cannot_log_in(self, client):
        user = UserFactory(verified=False)

        response = login(client, user.email, PASSWORD)

        assert response.status_code == 401
        assert "verify_email" in flow_ids(response.json(), pending_only=True)
        assert client.get(f"{AUTH}/session").status_code == 401

    def test_verified_account_logs_in_and_out(self, client):
        user = UserFactory()

        response = login(client, user.email, PASSWORD)

        assert response.status_code == 200
        assert response.json()["data"]["user"]["email"] == user.email
        assert client.get(f"{AUTH}/session").status_code == 200

        assert client.delete(f"{AUTH}/session").status_code == 401
        assert client.get(f"{AUTH}/session").status_code == 401

    def test_wrong_password_is_rejected(self, client):
        user = UserFactory()

        response = login(client, user.email, "not-the-password")

        assert response.status_code == 400

    def test_repeated_failed_logins_are_rate_limited(self, client):
        user = UserFactory()

        for _ in range(5):
            assert login(client, user.email, "not-the-password").status_code == 400

        # allauth allows 5 failures per 5 minutes for one email. After that even the
        # right password is refused until the limit runs out.
        response = login(client, user.email, PASSWORD)
        assert response.status_code in (400, 429)
        assert client.get(f"{AUTH}/session").status_code == 401

    def test_session_endpoint_reports_logged_out(self, client):
        response = client.get(f"{AUTH}/session")

        assert response.status_code == 401
        assert response.json()["meta"]["is_authenticated"] is False


@pytest.mark.django_db
class TestPasswordReset:
    def test_reset_password_with_the_emailed_key(self, client, mailoutbox):
        user = UserFactory()

        response = client.post(f"{AUTH}/password/request", {"email": user.email}, content_type=JSON)
        assert response.status_code == 200
        key = key_from_email(mailoutbox[0], "reset-password")

        response = client.post(
            f"{AUTH}/password/reset",
            {"key": key, "password": "a-brand-new-password-42"},
            content_type=JSON,
        )
        assert response.status_code in (200, 401)  # 401 = done, now log in

        client.delete(f"{AUTH}/session")
        assert login(client, user.email, PASSWORD).status_code == 400
        assert login(client, user.email, "a-brand-new-password-42").status_code == 200

    def test_unknown_email_gets_the_same_answer(self, client, mailoutbox):
        """No account enumeration: the response doesn't reveal whether the email exists."""
        response = client.post(
            f"{AUTH}/password/request", {"email": "nobody@example.com"}, content_type=JSON
        )

        assert response.status_code == 200


def test_csrf_endpoint_sets_the_cookie(client):
    response = client.get("/api/csrf/")

    assert response.status_code == 204
    assert "csrftoken" in response.cookies
