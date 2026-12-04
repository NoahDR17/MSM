from django.contrib import admin
from django.urls import include, path

from apps.core.views import csrf, health

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health, name="health"),
    path("api/csrf/", csrf, name="csrf"),
    # allauth headless JSON API: /api/auth/browser/v1/auth/login, /signup, /session, ...
    path("api/auth/", include("allauth.headless.urls")),
    # In headless-only mode this only holds what allauth still needs server-side.
    path("accounts/", include("allauth.urls")),
    path("api/", include("apps.businesses.urls")),
    path("api/", include("apps.clients.urls")),
]
