from django.contrib import admin

from .models import Asset, Client


class AssetInline(admin.TabularInline):
    model = Asset
    extra = 0
    fields = ["label", "size", "details", "archived_at"]


@admin.register(Client)
class ClientAdmin(admin.ModelAdmin):
    list_display = ["name", "phone", "postcode", "business", "archived_at", "created_at"]
    list_filter = ["source"]
    search_fields = ["name", "phone", "email", "postcode", "business__name"]
    inlines = [AssetInline]

    def save_formset(self, request, form, formset, change):
        # Vehicles added in the admin belong to the client's business.
        for asset in formset.save(commit=False):
            asset.business = form.instance.business
            asset.kind = asset.kind or "vehicle"
            asset.save()
        formset.save_m2m()
        for obj in formset.deleted_objects:
            obj.delete()


@admin.register(Asset)
class AssetAdmin(admin.ModelAdmin):
    list_display = ["label", "client", "size", "business", "archived_at"]
    search_fields = ["label", "client__name", "business__name"]
