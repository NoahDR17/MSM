"""
A URL conf used only by test_scoping.py.

It mounts a BusinessScopedViewSet over WorkingHours (a real model with a `business`
field), so the base class is tested through real requests, the same way every
endpoint from milestone 3 on will use it.
"""

from django.urls import include, path
from rest_framework.routers import SimpleRouter

from apps.core.scoping import BusinessScopedViewSet
from apps.scheduling.models import WorkingHours
from apps.scheduling.serializers import WorkingHoursSerializer


class ScopedHoursViewSet(BusinessScopedViewSet):
    queryset = WorkingHours.objects.all()
    serializer_class = WorkingHoursSerializer


router = SimpleRouter()
router.register("scoped-hours", ScopedHoursViewSet, basename="scoped-hours")

urlpatterns = [path("api/", include(router.urls))]
