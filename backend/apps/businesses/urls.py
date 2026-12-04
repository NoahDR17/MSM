from django.urls import path

from apps.scheduling.views import WorkingHoursView

from .views import BusinessView, PresetListView

urlpatterns = [
    path("business/", BusinessView.as_view(), name="business"),
    path("business/hours/", WorkingHoursView.as_view(), name="business-hours"),
    path("presets/", PresetListView.as_view(), name="presets"),
]
