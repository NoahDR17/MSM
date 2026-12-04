from django.db import transaction
from rest_framework.generics import GenericAPIView
from rest_framework.request import Request
from rest_framework.response import Response

from apps.core.scoping import BusinessScopedMixin

from .models import WorkingHours
from .serializers import WorkingHoursSerializer, WorkingWeekSerializer


class WorkingHoursView(BusinessScopedMixin, GenericAPIView):
    """
    GET  /api/business/hours/  the working week, as a list of windows
    PUT  /api/business/hours/  replace the whole week (an empty list = no working hours)
    """

    queryset = WorkingHours.objects.all()
    serializer_class = WorkingHoursSerializer

    def get(self, request: Request) -> Response:
        return Response(self.get_serializer(self.get_queryset(), many=True).data)

    @transaction.atomic
    def put(self, request: Request) -> Response:
        serializer = WorkingWeekSerializer(data=request.data, context=self.get_serializer_context())
        serializer.is_valid(raise_exception=True)
        business = self.get_business()
        self.get_queryset().delete()
        WorkingHours.objects.bulk_create(
            WorkingHours(business=business, **window) for window in serializer.validated_data
        )
        return Response(self.get_serializer(self.get_queryset(), many=True).data)
