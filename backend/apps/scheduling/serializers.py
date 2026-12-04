from rest_framework import serializers

from .models import WorkingHours


class WorkingHoursSerializer(serializers.ModelSerializer):
    start_time = serializers.TimeField(format="%H:%M")
    end_time = serializers.TimeField(format="%H:%M")

    class Meta:
        model = WorkingHours
        fields = ["weekday", "start_time", "end_time"]

    def validate(self, attrs):
        if attrs["end_time"] <= attrs["start_time"]:
            raise serializers.ValidationError({"end_time": "Finish time must be after start time."})
        return attrs


class WorkingWeekSerializer(serializers.ListSerializer):
    """The whole week at once. Windows on the same day must not overlap."""

    child = WorkingHoursSerializer()

    def validate(self, attrs):
        by_day: dict[int, list] = {}
        for window in attrs:
            by_day.setdefault(window["weekday"], []).append(window)
        for windows in by_day.values():
            windows.sort(key=lambda w: w["start_time"])
            for earlier, later in zip(windows, windows[1:], strict=False):
                if later["start_time"] < earlier["end_time"]:
                    day = WorkingHours.Weekday(later["weekday"]).label
                    raise serializers.ValidationError(f"Two {day} time ranges overlap.")
        return attrs
