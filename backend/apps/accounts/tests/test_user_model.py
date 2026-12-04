import pytest
from django.contrib.auth import get_user_model
from django.db import IntegrityError

User = get_user_model()


@pytest.mark.django_db
class TestUserModel:
    def test_create_user_uses_email_as_login(self):
        user = User.objects.create_user(email="Noah@Example.com", password="a-strong-pass-123")

        assert user.email == "noah@example.com"  # normalised to lower case
        assert user.check_password("a-strong-pass-123")
        assert not user.is_staff
        assert not user.is_superuser
        assert User.USERNAME_FIELD == "email"

    def test_email_is_required(self):
        with pytest.raises(ValueError):
            User.objects.create_user(email="", password="a-strong-pass-123")

    def test_email_must_be_unique(self):
        User.objects.create_user(email="noah@example.com", password="a-strong-pass-123")
        with pytest.raises(IntegrityError):
            User.objects.create_user(email="NOAH@example.com", password="another-pass-456")

    def test_create_superuser(self):
        admin = User.objects.create_superuser(email="admin@example.com", password="pass-789xyz")

        assert admin.is_staff
        assert admin.is_superuser

    def test_password_is_hashed(self):
        user = User.objects.create_user(email="noah@example.com", password="a-strong-pass-123")

        assert user.password != "a-strong-pass-123"
