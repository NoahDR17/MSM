from django.contrib import admin

from .models import Business


@admin.register(Business)
class BusinessAdmin(admin.ModelAdmin):
    list_display = ["name", "slug", "user", "trade_preset", "setup_completed", "created_at"]
    list_filter = ["trade_preset", "setup_completed"]
    search_fields = ["name", "slug", "user__email"]
    readonly_fields = ["calendar_feed_token", "created_at", "updated_at"]
