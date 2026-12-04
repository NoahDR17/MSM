from django.db import models
from django.db.models.functions import Lower


class Client(models.Model):
    """
    A customer of the business. Only a name is required in the database; the API also
    requires a phone number when the operator adds someone, because that's how his
    customers reach him.

    Deleting a client deletes everything about them (vehicles now, bookings and
    message logs later), so a "forget me" request is one delete.
    """

    class Source(models.TextChoices):
        MANUAL = "manual", "Added by the operator"
        IMPORT = "import", "Imported"
        ONLINE = "online", "Booked online"

    business = models.ForeignKey(
        "businesses.Business", on_delete=models.CASCADE, related_name="clients"
    )
    name = models.CharField(max_length=150)
    phone = models.CharField(max_length=20, blank=True, help_text="Stored as +447700900123.")
    email = models.EmailField(blank=True)
    address_line1 = models.CharField(max_length=150, blank=True)
    address_line2 = models.CharField(max_length=150, blank=True)
    town = models.CharField(max_length=80, blank=True)
    postcode = models.CharField(max_length=10, blank=True)
    notes = models.TextField(blank=True)
    do_not_contact = models.BooleanField(
        default=False, help_text="Never send this client automatic messages."
    )
    marketing_consent_at = models.DateTimeField(null=True, blank=True)
    source = models.CharField(max_length=10, choices=Source.choices, default=Source.MANUAL)
    archived_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = [Lower("name"), "id"]
        indexes = [
            models.Index(fields=["business", "phone"], name="client_business_phone"),
            models.Index(fields=["business", "postcode"], name="client_business_postcode"),
        ]

    def __str__(self) -> str:
        return self.name


class Asset(models.Model):
    """
    The thing the work is done on: a vehicle for valeting (a pet or a property for
    other trades). `label` is its main identifier, e.g. the registration.
    """

    business = models.ForeignKey(
        "businesses.Business", on_delete=models.CASCADE, related_name="assets"
    )
    client = models.ForeignKey(Client, on_delete=models.CASCADE, related_name="assets")
    kind = models.CharField(max_length=20, help_text="From the trade preset, e.g. 'vehicle'.")
    label = models.CharField(max_length=40, help_text="e.g. the registration, AB12CDE")
    size = models.CharField(max_length=20, blank=True, help_text="A size key from the preset.")
    details = models.JSONField(default=dict, blank=True, help_text="e.g. make, model, colour")
    notes = models.TextField(blank=True)
    archived_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["client_id", "created_at", "id"]
        indexes = [models.Index(fields=["business", "label"], name="asset_business_label")]

    def __str__(self) -> str:
        return self.label
