from rest_framework import serializers

from .models import Business
from .presets import PRESETS


class BusinessSerializer(serializers.ModelSerializer):
    """The logged-in operator's business. The calendar feed token stays private."""

    trade_preset_name = serializers.SerializerMethodField()

    class Meta:
        model = Business
        fields = [
            "name",
            "slug",
            "trade_preset",
            "trade_preset_name",
            "timezone",
            "travel_buffer_mins",
            "slot_interval_mins",
            "min_notice_hours",
            "max_days_ahead",
            "deposit_type",
            "deposit_value",
            "cancel_notice_hours",
            "setup_completed",
        ]
        read_only_fields = ["slug", "trade_preset"]  # the preset is chosen once, at setup

    def get_trade_preset_name(self, business: Business) -> str:
        preset = PRESETS.get(business.trade_preset)
        return preset.name if preset else business.trade_preset

    def validate(self, attrs):
        deposit_type = attrs.get("deposit_type", getattr(self.instance, "deposit_type", "none"))
        deposit_value = attrs.get("deposit_value", getattr(self.instance, "deposit_value", 0))
        if deposit_type == Business.DepositType.PERCENT and deposit_value > 100:
            raise serializers.ValidationError(
                {"deposit_value": "A percentage deposit can't be more than 100."}
            )
        return attrs


class BusinessCreateSerializer(serializers.ModelSerializer):
    """Step 1 of the setup wizard: business name, trade and the operator's own name."""

    owner_name = serializers.CharField(max_length=150, write_only=True)
    trade_preset = serializers.ChoiceField(choices=[(k, p.name) for k, p in PRESETS.items()])

    class Meta:
        model = Business
        fields = ["name", "trade_preset", "owner_name"]

    def create(self, validated_data):
        user = self.context["request"].user
        user.name = validated_data.pop("owner_name").strip()
        user.save(update_fields=["name"])
        preset = PRESETS[validated_data["trade_preset"]]
        return Business.objects.create(
            user=user,
            travel_buffer_mins=preset.default_travel_buffer_mins,
            **validated_data,
        )
