from django.db import transaction
from rest_framework import serializers

from apps.businesses.presets import get_preset
from apps.core.scoping import BusinessScopedPrimaryKeyRelatedField, business_for

from .models import Asset, Client
from .normalise import (
    is_valid_phone,
    normalise_phone,
    normalise_postcode,
    normalise_registration,
)

MAX_DETAIL_LENGTH = 60


def _preset_for(serializer: serializers.Serializer):
    request = serializer.context["request"]
    return get_preset(business_for(request.user).trade_preset)


class AssetFieldsMixin:
    """Validation shared by the asset endpoint and the 'first vehicle' on a new client."""

    def validate_label(self, value: str) -> str:
        label = normalise_registration(value)
        if not label:
            raise serializers.ValidationError("Enter the registration.")
        return label

    def validate_size(self, value: str) -> str:
        if value and value not in _preset_for(self).size_keys:
            raise serializers.ValidationError(f"{value!r} isn't one of your sizes.")
        return value

    def validate_details(self, value) -> dict:
        if not isinstance(value, dict):
            raise serializers.ValidationError("Details must be an object.")
        allowed = set(_preset_for(self).asset_detail_fields)
        unknown = set(value) - allowed
        if unknown:
            raise serializers.ValidationError(f"Unknown details: {', '.join(sorted(unknown))}.")
        cleaned = {}
        for key, item in value.items():
            if not isinstance(item, str) or len(item) > MAX_DETAIL_LENGTH:
                raise serializers.ValidationError(
                    f"{key} must be text of up to {MAX_DETAIL_LENGTH} characters."
                )
            if item.strip():
                cleaned[key] = item.strip()
        return cleaned


class AssetSerializer(AssetFieldsMixin, serializers.ModelSerializer):
    client = BusinessScopedPrimaryKeyRelatedField(queryset=Client.objects.all())
    archived = serializers.SerializerMethodField()

    class Meta:
        model = Asset
        fields = [
            "id",
            "client",
            "kind",
            "label",
            "size",
            "details",
            "notes",
            "archived",
            "archived_at",
            "created_at",
        ]
        read_only_fields = ["kind", "archived_at", "created_at"]

    def get_archived(self, asset: Asset) -> bool:
        return asset.archived_at is not None

    def create(self, validated_data):
        validated_data["kind"] = _preset_for(self).asset_kind.lower()
        return super().create(validated_data)

    def update(self, instance, validated_data):
        validated_data.pop("client", None)  # a vehicle stays with its client
        return super().update(instance, validated_data)


class FirstAssetSerializer(AssetFieldsMixin, serializers.ModelSerializer):
    """The car typed in alongside a new client, so it's one form and one request."""

    class Meta:
        model = Asset
        fields = ["label", "size", "details"]


class ClientAssetSerializer(serializers.ModelSerializer):
    """How a client's vehicles appear inside the client."""

    class Meta:
        model = Asset
        fields = ["id", "kind", "label", "size", "details", "notes"]


class ClientSerializer(serializers.ModelSerializer):
    archived = serializers.SerializerMethodField()
    assets = serializers.SerializerMethodField()
    first_asset = FirstAssetSerializer(write_only=True, required=False, allow_null=True)

    class Meta:
        model = Client
        fields = [
            "id",
            "name",
            "phone",
            "email",
            "address_line1",
            "address_line2",
            "town",
            "postcode",
            "notes",
            "do_not_contact",
            "source",
            "archived",
            "archived_at",
            "assets",
            "first_asset",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["source", "archived_at", "created_at", "updated_at"]
        extra_kwargs = {"phone": {"required": True, "allow_blank": False}}

    def get_archived(self, client: Client) -> bool:
        return client.archived_at is not None

    def get_assets(self, client: Client) -> list[dict]:
        # Uses the prefetch from the view (active vehicles only) when there is one.
        active = [asset for asset in client.assets.all() if asset.archived_at is None]
        return ClientAssetSerializer(active, many=True).data

    def validate_name(self, value: str) -> str:
        value = " ".join(value.split())
        if not value:
            raise serializers.ValidationError("Enter the client's name.")
        return value

    def validate_phone(self, value: str) -> str:
        phone = normalise_phone(value)
        if not is_valid_phone(phone):
            raise serializers.ValidationError("Enter a valid phone number, e.g. 07700 900123.")
        return phone

    def validate_email(self, value: str) -> str:
        return value.strip().lower()

    def validate_postcode(self, value: str) -> str:
        return normalise_postcode(value)

    @transaction.atomic
    def create(self, validated_data):
        first_asset = validated_data.pop("first_asset", None)
        client = super().create(validated_data)
        if first_asset:
            Asset.objects.create(
                business=client.business,
                client=client,
                kind=_preset_for(self).asset_kind.lower(),
                **first_asset,
            )
        return client

    def update(self, instance, validated_data):
        validated_data.pop("first_asset", None)  # only used when adding a client
        return super().update(instance, validated_data)
