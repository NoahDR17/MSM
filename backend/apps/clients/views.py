from django.db.models import Prefetch, Q
from django.utils import timezone
from rest_framework.decorators import action
from rest_framework.request import Request
from rest_framework.response import Response

from apps.core.scoping import BusinessScopedViewSet

from .models import Asset, Client
from .normalise import normalise_phone, normalise_registration, phone_search_digits
from .serializers import AssetSerializer, ClientSerializer


def archived_filter(queryset, request: Request):
    """?archived=true -> archived only; ?archived=all -> everything; default -> active only."""
    archived = request.query_params.get("archived", "false").lower()
    if archived == "all":
        return queryset
    if archived == "true":
        return queryset.filter(archived_at__isnull=False)
    return queryset.filter(archived_at__isnull=True)


def search_filter(search: str) -> Q:
    """Match a client by name, email, postcode, phone or one of their vehicles' registrations."""
    match = Q(name__icontains=search) | Q(email__icontains=search) | Q(postcode__icontains=search)

    compact = search.replace(" ", "")
    if len(compact) >= 5:  # a full postcode typed without its space: 'l18jq' -> 'L1 8JQ'
        match |= Q(postcode__iexact=f"{compact[:-3]} {compact[-3:]}")

    registration = normalise_registration(search)
    if registration:
        vehicles = Asset.objects.filter(label__contains=registration, archived_at__isnull=True)
        match |= Q(id__in=vehicles.values("client_id"))

    digits = phone_search_digits(search)
    if len(digits) >= 4:
        match |= Q(phone__contains=digits)
    return match


class ArchiveActionsMixin:
    @action(detail=True, methods=["post"])
    def archive(self, request: Request, pk=None) -> Response:
        obj = self.get_object()
        if obj.archived_at is None:
            obj.archived_at = timezone.now()
            obj.save(update_fields=["archived_at", "updated_at"])
        return Response(self.get_serializer(obj).data)

    @action(detail=True, methods=["post"])
    def unarchive(self, request: Request, pk=None) -> Response:
        obj = self.get_object()
        if obj.archived_at is not None:
            obj.archived_at = None
            obj.save(update_fields=["archived_at", "updated_at"])
        return Response(self.get_serializer(obj).data)


class ClientViewSet(ArchiveActionsMixin, BusinessScopedViewSet):
    """
    /api/clients/
      ?search=   name, email, phone, postcode or vehicle registration
      ?phone=    exact phone match (used to warn about a number already on file)
      ?archived= true | all (default: active clients only)

    POST can include `first_asset` ({label, size, details}) to add the client's
    vehicle in the same request. DELETE removes the client and everything about them.
    """

    queryset = Client.objects.prefetch_related(
        Prefetch("assets", queryset=Asset.objects.filter(archived_at__isnull=True))
    )
    serializer_class = ClientSerializer

    def get_queryset(self):
        queryset = super().get_queryset()
        if self.action != "list":
            return queryset  # archived clients can still be opened, edited and restored

        queryset = archived_filter(queryset, self.request)
        params = self.request.query_params

        phone = params.get("phone", "").strip()
        if phone:
            queryset = queryset.filter(phone=normalise_phone(phone))

        search = params.get("search", "").strip()
        if search:
            queryset = queryset.filter(search_filter(search))
        return queryset


class AssetViewSet(ArchiveActionsMixin, BusinessScopedViewSet):
    """
    /api/assets/
      ?client=   only this client's vehicles
      ?archived= true | all (default: active only)
    """

    queryset = Asset.objects.select_related("client")
    serializer_class = AssetSerializer

    def get_queryset(self):
        queryset = super().get_queryset()
        if self.action != "list":
            return queryset
        queryset = archived_filter(queryset, self.request)
        client = self.request.query_params.get("client")
        if client:
            if not client.isdigit():
                return queryset.none()
            queryset = queryset.filter(client_id=int(client))
        return queryset
