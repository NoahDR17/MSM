from django.contrib import admin

from .models import WorkingHours


@admin.register(WorkingHours)
class WorkingHoursAdmin(admin.ModelAdmin):
    list_display = ["business", "weekday", "start_time", "end_time"]
    list_filter = ["weekday"]
    search_fields = ["business__name"]
