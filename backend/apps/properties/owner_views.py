from drf_spectacular.utils import extend_schema, extend_schema_view
from datetime import date
from django.db import transaction
from django.db.models.deletion import RestrictedError
from django.shortcuts import get_object_or_404
from rest_framework import viewsets, serializers
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import ClosedPeriod

from apps.bookings.models import Booking
from apps.bookings.serializers import MyBookingSerializer
from apps.users.permissions import IsOwnerOrAdminPermission
from .models import Property
from .serializers import OwnerPropertyWriteSerializer, OwnerDetailSerializer


@extend_schema_view(
    list=extend_schema(summary="Список власних помешкань орендодавця", tags=["Owner Cabinet"]),
    retrieve=extend_schema(summary="Деталі власного помешкання", tags=["Owner Cabinet"]),
    create=extend_schema(summary="Створити нове помешкання", tags=["Owner Cabinet"]),
    update=extend_schema(summary="Оновити помешкання", tags=["Owner Cabinet"]),
    partial_update=extend_schema(summary="Частково оновити помешкання", tags=["Owner Cabinet"]),
    destroy=extend_schema(summary="Видалити помешкання", tags=["Owner Cabinet"]),
)
class OwnerPropertyViewSet(viewsets.ModelViewSet):
    permission_classes = [IsOwnerOrAdminPermission]
    pagination_class = None

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Property.objects.none()
        return (
            Property.objects.filter(owner=self.request.user)
            .select_related("location", "owner")
            .prefetch_related("images", "images_3d", "amenities")
            .order_by("-created_at")
        )

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return OwnerPropertyWriteSerializer
        return OwnerDetailSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        prop = serializer.save(owner=request.user, moderation_status="PENDING_REVIEW")
        read_serializer = OwnerDetailSerializer(prop, context={"request": request})
        return self._respond_created(read_serializer.data)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        prop = serializer.save(moderation_status="PENDING_REVIEW", moderation_note="")
        read_serializer = OwnerDetailSerializer(prop, context={"request": request})
        return self._respond_ok(read_serializer.data)

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except RestrictedError:
            return Response({"detail": "Є бронювання. Деактивуйте житло."}, status=409)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def closures(self, request, pk=None):
        prop = get_object_or_404(Property.objects.select_for_update(), pk=pk, owner=request.user)
        data = PeriodSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        dates = data.validated_data
        overlap = dict(check_in__lt=dates["check_out"], check_out__gt=dates["check_in"])
        if (
            prop.bookings.filter(status__in=["CONFIRMED", "PENDING"], **overlap).exists()
            or prop.closures.filter(**overlap).exists()
        ):
            return Response({"detail": "Період вже зайнятий"}, status=409)
        data.save(property=prop)
        return Response(data.data, status=201)

    @action(detail=True, methods=["delete"], url_path=r"closures/(?P<period_id>[0-9]+)")
    def reopen(self, request, pk=None, period_id=None):
        get_object_or_404(self.get_object().closures, pk=period_id).delete()
        return Response(status=204)

    @staticmethod
    def _respond_created(data):
        from rest_framework.response import Response
        from rest_framework import status

        return Response(data, status=status.HTTP_201_CREATED)

    @staticmethod
    def _respond_ok(data):
        from rest_framework.response import Response

        return Response(data)


@extend_schema_view(
    list=extend_schema(summary="Бронювання гостей по об'єктах власника", tags=["Owner Cabinet"]),
    retrieve=extend_schema(summary="Деталі бронювання гостя", tags=["Owner Cabinet"]),
)
class OwnerBookingsViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = MyBookingSerializer
    permission_classes = [IsOwnerOrAdminPermission]
    pagination_class = None

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Booking.objects.none()
        return (
            Booking.objects.filter(property__owner=self.request.user)
            .select_related("user", "property", "property__location")
            .prefetch_related("property__images", "property__images_3d", "property__amenities")
            .order_by("-created_at")
        )


class PeriodSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClosedPeriod
        fields = ["id", "check_in", "check_out"]

    def validate(self, data):
        if data["check_in"] < date.today() or data["check_out"] <= data["check_in"]:
            raise serializers.ValidationError("Invalid date range")
        return data
