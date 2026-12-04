"""
Business scoping: the one place that decides which rows a request may see.

Every operator endpoint that reads or writes business data uses these classes, so no
view ever filters by business by hand. Rows that belong to another business are simply
not in the queryset, so asking for one returns 404 (not 403): the API never confirms
that someone else's record exists.

Usage (from milestone 3 on):

    class ClientViewSet(BusinessScopedViewSet):
        queryset = Client.objects.all()
        serializer_class = ClientSerializer

and in serializers, for foreign keys the client can choose:

    client = BusinessScopedPrimaryKeyRelatedField(queryset=Client.objects.all())
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from django.core.exceptions import FieldDoesNotExist, ImproperlyConfigured
from rest_framework import serializers, viewsets
from rest_framework.permissions import BasePermission, IsAuthenticated

if TYPE_CHECKING:
    from apps.businesses.models import Business


def business_for(user) -> Business | None:
    """Return the user's business, or None if they haven't created one yet."""
    if user is None or not user.is_authenticated:
        return None
    return getattr(user, "business", None)


class HasBusiness(BasePermission):
    """The user has created their business (step 1 of the setup wizard)."""

    message = "Set up your business first."

    def has_permission(self, request, view) -> bool:
        return business_for(request.user) is not None


class BusinessScopedMixin:
    """
    Limits a DRF view to the logged-in user's business.

    The model must have a `business` foreign key. New rows are always saved with the
    user's business; a `business` value sent by the client is never trusted.
    """

    permission_classes = [IsAuthenticated, HasBusiness]

    def get_business(self) -> Business:
        business = business_for(self.request.user)
        if business is None:  # HasBusiness runs first, so this means a misconfigured view
            raise ImproperlyConfigured(f"{type(self).__name__} must use HasBusiness.")
        return business

    def get_queryset(self):
        queryset = super().get_queryset()
        model = queryset.model
        try:
            field = model._meta.get_field("business")
        except FieldDoesNotExist:
            field = None
        # Only a real foreign key on this model counts. A reverse relation (User has
        # `user.business` because Business points at User) must not pass as scoping.
        if field is None or not field.concrete or not field.is_relation:
            raise ImproperlyConfigured(
                f"{model.__name__} has no `business` foreign key, so it can't be scoped."
            )
        return queryset.filter(business=self.get_business())

    def perform_create(self, serializer) -> None:
        serializer.save(business=self.get_business())

    def perform_update(self, serializer) -> None:
        serializer.save(business=self.get_business())


class BusinessScopedViewSet(BusinessScopedMixin, viewsets.ModelViewSet):
    """A full CRUD viewset limited to the user's business."""


class BusinessScopedReadOnlyViewSet(BusinessScopedMixin, viewsets.ReadOnlyModelViewSet):
    """A list/retrieve viewset limited to the user's business."""


class BusinessScopedPrimaryKeyRelatedField(serializers.PrimaryKeyRelatedField):
    """
    A foreign key the client picks by id, limited to the user's business.

    Without this, a client could attach (say) a booking to another business's vehicle
    by sending its id. With it, that id is rejected as "does not exist".
    """

    def get_queryset(self):
        queryset = super().get_queryset()
        request = self.context.get("request")
        business = business_for(getattr(request, "user", None))
        if business is None:
            return queryset.none()
        return queryset.filter(business=business)
