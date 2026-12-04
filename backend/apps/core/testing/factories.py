"""factory_boy factories shared by every app's tests."""

import factory
from allauth.account.models import EmailAddress
from django.contrib.auth import get_user_model

from apps.businesses.models import Business
from apps.clients.models import Asset, Client

PASSWORD = "correct-horse-battery-9"


class UserFactory(factory.django.DjangoModelFactory):
    """A user whose email is already verified, so they can log in."""

    class Meta:
        model = get_user_model()
        skip_postgeneration_save = True

    email = factory.Sequence(lambda n: f"operator{n}@example.com")
    name = "Test Operator"
    password = factory.django.Password(PASSWORD)

    @factory.post_generation
    def verified(self, create, extracted, **kwargs):
        """UserFactory(verified=False) makes an account still waiting for verification."""
        if create:
            EmailAddress.objects.create(
                user=self, email=self.email, primary=True, verified=extracted is not False
            )


class BusinessFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Business

    user = factory.SubFactory(UserFactory)
    name = factory.Sequence(lambda n: f"Shine {n} Valeting")
    trade_preset = "valeting"
    setup_completed = True


class ClientFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Client

    business = factory.SubFactory(BusinessFactory)
    name = factory.Sequence(lambda n: f"Customer {n}")
    phone = factory.Sequence(lambda n: f"+447800{n:06d}")


class AssetFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Asset

    client = factory.SubFactory(ClientFactory)
    business = factory.SelfAttribute("client.business")
    kind = "vehicle"
    label = factory.Sequence(lambda n: f"AB{n % 100:02d}CDE")
    size = "medium"
