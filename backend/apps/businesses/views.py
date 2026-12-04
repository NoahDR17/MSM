from django.db import transaction
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.scoping import business_for

from .presets import PRESETS
from .serializers import BusinessCreateSerializer, BusinessSerializer


class BusinessView(APIView):
    """
    GET    /api/business/  the user's business, or 404 before setup step 1
    POST   /api/business/  create it (setup step 1); 409 if it already exists
    PATCH  /api/business/  update settings
    """

    permission_classes = [IsAuthenticated]

    def get(self, request: Request) -> Response:
        business = business_for(request.user)
        if business is None:
            return Response({"detail": "No business set up yet."}, status=status.HTTP_404_NOT_FOUND)
        return Response(BusinessSerializer(business).data)

    @transaction.atomic
    def post(self, request: Request) -> Response:
        if business_for(request.user) is not None:
            return Response(
                {"detail": "This account already has a business."},
                status=status.HTTP_409_CONFLICT,
            )
        serializer = BusinessCreateSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        business = serializer.save()
        return Response(BusinessSerializer(business).data, status=status.HTTP_201_CREATED)

    def patch(self, request: Request) -> Response:
        business = business_for(request.user)
        if business is None:
            return Response({"detail": "No business set up yet."}, status=status.HTTP_404_NOT_FOUND)
        serializer = BusinessSerializer(business, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class PresetListView(APIView):
    """GET /api/presets/: the trades a new business can choose from."""

    permission_classes = [IsAuthenticated]

    def get(self, request: Request) -> Response:
        return Response([preset.summary() for preset in PRESETS.values()])
