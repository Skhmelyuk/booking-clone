from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import viewsets

from apps.bookings.models import Booking
from apps.bookings.serializers import MyBookingSerializer
from apps.users.permissions import IsOwnerOrAdminPermission
from .models import Property
from .serializers import OwnerPropertyWriteSerializer, PropertyDetailSerializer


@extend_schema_view(
    list=extend_schema(summary='Список власних помешкань орендодавця', tags=['Owner Cabinet']),
    retrieve=extend_schema(summary='Деталі власного помешкання', tags=['Owner Cabinet']),
    create=extend_schema(summary='Створити нове помешкання', tags=['Owner Cabinet']),
    update=extend_schema(summary='Оновити помешкання', tags=['Owner Cabinet']),
    partial_update=extend_schema(summary='Частково оновити помешкання', tags=['Owner Cabinet']),
    destroy=extend_schema(summary='Видалити помешкання', tags=['Owner Cabinet']),
)
class OwnerPropertyViewSet(viewsets.ModelViewSet):
    permission_classes = [IsOwnerOrAdminPermission]
    pagination_class = None

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return Property.objects.none()
        return (
            Property.objects.filter(owner=self.request.user)
            .select_related('location', 'owner')
            .prefetch_related('images', 'images_3d', 'amenities')
            .order_by('-created_at')
        )

    def get_serializer_class(self):
        if self.action in ('create', 'update', 'partial_update'):
            return OwnerPropertyWriteSerializer
        return PropertyDetailSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        prop = serializer.save(owner=request.user)
        read_serializer = PropertyDetailSerializer(prop, context={'request': request})
        return self._respond_created(read_serializer.data)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        prop = serializer.save()
        read_serializer = PropertyDetailSerializer(prop, context={'request': request})
        return self._respond_ok(read_serializer.data)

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
    list=extend_schema(summary='Бронювання гостей по об\'єктах власника', tags=['Owner Cabinet']),
    retrieve=extend_schema(summary='Деталі бронювання гостя', tags=['Owner Cabinet']),
)
class OwnerBookingsViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = MyBookingSerializer
    permission_classes = [IsOwnerOrAdminPermission]
    pagination_class = None

    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return Booking.objects.none()
        return (
            Booking.objects.filter(property__owner=self.request.user)
            .select_related('user', 'property', 'property__location')
            .prefetch_related('property__images', 'property__images_3d', 'property__amenities')
            .order_by('-created_at')
        )
