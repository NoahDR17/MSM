from django.db import connection
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response


@api_view(["GET"])
@permission_classes([AllowAny])  # deliberately public: used by uptime checks and the frontend
def health(request: Request) -> Response:
    """Report whether the API and its database are reachable."""
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except Exception:
        return Response({"status": "error", "database": "unreachable"}, status=503)
    return Response({"status": "ok", "database": "ok"})


@ensure_csrf_cookie
@api_view(["GET"])
@permission_classes([AllowAny])  # deliberately public: the login page needs a CSRF cookie
def csrf(request: Request) -> Response:
    """Set the csrftoken cookie so the React app can make its first POST (sign-up, login)."""
    return Response(status=204)
