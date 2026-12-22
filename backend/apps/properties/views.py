from datetime import date

from drf_spectacular.utils import OpenApiTypes, extend_schema, extend_schema_view
from rest_framework import generics, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.bookings.models import Booking
from .filters import PropertyFilter
from .cache import CatalogCache
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import ValidationError
from .models import Amenity, Location, Property
from .serializers import (
    AmenitySerializer,
    LocationSerializer,
    Property3DImageDetailSerializer,
    Property3DUploadSerializer,
    PropertyDetailSerializer,
    PropertyImageSerializer,
    PropertyImageUploadSerializer,
    PropertyListSerializer,
)


class LocationListView(CatalogCache, generics.ListAPIView):
    """Список доступних міст / локацій для пошуку та кабінету власника."""

    queryset = Location.objects.all().order_by("city")
    serializer_class = LocationSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None

    @extend_schema(summary="Список локацій", tags=["Properties"])
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)


class AmenityListView(generics.ListAPIView):
    """Список зручностей для фільтрації та форми створення житла."""

    queryset = Amenity.objects.all().order_by("name")
    serializer_class = AmenitySerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None

    @extend_schema(summary="Список зручностей", tags=["Properties"])
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)


@extend_schema_view(
    list=extend_schema(summary="Пошук та каталог житла з фільтрами", tags=["Properties"]),
    retrieve=extend_schema(summary="Детальна інформація про житло з 3D-рендерами", tags=["Properties"]),
)
class PropertyViewSet(CatalogCache, viewsets.ReadOnlyModelViewSet):
    queryset = (
        Property.objects.filter(is_active=True, moderation_status="APPROVED")
        .select_related("location", "owner")
        .prefetch_related("images", "images_3d", "amenities")
    )
    filterset_class = PropertyFilter
    search_fields = ["title", "description", "address", "location__city"]
    ordering_fields = ["price_per_night", "rating_avg", "created_at"]
    ordering = ["-rating_avg"]

    def filter_queryset(self, queryset):
        result = super().filter_queryset(queryset)
        # Stable pages when multiple properties share a rating or price.
        return result.order_by(*result.query.order_by, "id")

    def list(self, request, *args, **kwargs):
        start, end = [request.query_params.get(k) for k in ("check_in", "check_out")]
        if start or end:
            try:
                if date.fromisoformat(start) < date.today() or date.fromisoformat(end) <= date.fromisoformat(
                    start
                ):
                    raise ValueError()
            except (TypeError, ValueError):
                raise ValidationError({"detail": "Invalid dates"})
        return super().list(request, *args, **kwargs)

    def get_serializer_class(self):
        if self.action == "retrieve":
            return PropertyDetailSerializer
        return PropertyListSerializer

    @extend_schema(
        summary="Завантаження 3D-рендеру інтер'єру (Власник або Адмін)",
        request=Property3DUploadSerializer,
        responses={201: Property3DImageDetailSerializer},
        tags=["Properties 3D"],
    )
    @action(
        detail=True, methods=["post"], url_path="images-3d", permission_classes=[permissions.IsAuthenticated]
    )
    def upload_3d_render(self, request, pk=None):
        prop = get_object_or_404(Property, pk=pk)
        if prop.owner != request.user and not request.user.is_staff and request.user.role != "ADMIN":
            return Response(
                {"detail": "Ви не є власником цього помешкання."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = Property3DUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        render_3d = serializer.save(property=prop)
        return Response(
            Property3DImageDetailSerializer(render_3d, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    @extend_schema(
        summary="Завантаження звичайного фото житла (Власник або Адмін)",
        request=PropertyImageUploadSerializer,
        responses={201: PropertyImageSerializer},
        tags=["Properties"],
    )
    @action(
        detail=True, methods=["post"], url_path="images", permission_classes=[permissions.IsAuthenticated]
    )
    def upload_photo(self, request, pk=None):
        prop = get_object_or_404(Property, pk=pk)
        if prop.owner != request.user and not request.user.is_staff and request.user.role != "ADMIN":
            return Response(
                {"detail": "Ви не є власником цього помешкання."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = PropertyImageUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        photo = serializer.save(property=prop)
        return Response(
            PropertyImageSerializer(photo, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )

    @extend_schema(
        summary="Календар заброньованих дат помешкання",
        responses={200: OpenApiTypes.OBJECT},
        tags=["Properties"],
    )
    @action(detail=True, methods=["get"], url_path="calendar", permission_classes=[permissions.AllowAny])
    def calendar(self, request, pk=None):
        prop = self.get_object()
        active_bookings = (
            Booking.objects.filter(
                property=prop,
                status__in=[Booking.Status.PENDING, Booking.Status.CONFIRMED],
                check_out__gte=date.today(),
            )
            .values("check_in", "check_out")
            .order_by("check_in")
        )
        return Response(
            list(active_bookings)
            + list(prop.closures.filter(check_out__gte=date.today()).values("check_in", "check_out"))
        )
