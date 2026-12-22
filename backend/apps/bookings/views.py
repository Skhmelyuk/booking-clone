from datetime import date

from django.db import transaction
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import permissions, status, views, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Booking
from .serializers import Receipt
from .services import busy, quote, reserve, notify
from django.conf import settings
from .serializers import (
    AvailabilityCheckSerializer,
    BookingCreateSerializer,
    MyBookingSerializer,
)


class CheckAvailabilityView(views.APIView):
    permission_classes = [permissions.AllowAny]

    @extend_schema(
        summary="Перевірка доступності дат та попередній розрахунок ціни",
        request=AvailabilityCheckSerializer,
        responses={200: dict},
        tags=["Bookings"],
    )
    def post(self, request):
        serializer = AvailabilityCheckSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        prop = serializer.validated_data["property_obj"]
        check_in = serializer.validated_data["check_in"]
        check_out = serializer.validated_data["check_out"]

        is_busy = busy(prop, check_in, check_out)
        nights, total_price = quote(prop, check_in, check_out)

        return Response(
            {
                "available": not is_busy,
                "property_id": str(prop.id),
                "check_in": check_in,
                "check_out": check_out,
                "nights_count": nights,
                "price_per_night": str(prop.price_per_night),
                "cleaning_fee": str(prop.cleaning_fee),
                "total_price": str(total_price),
                "message": "Дати вільні для бронювання" if not is_busy else "Обрані дати вже зайняті",
            }
        )


class CreateBookingView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    @extend_schema(
        summary="Створення бронювання з транзакційним захистом від Overbooking та Mock оплатою",
        request=BookingCreateSerializer,
        responses={201: Receipt},
        tags=["Bookings"],
    )
    def post(self, request):
        serializer = BookingCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        if settings.PAYMENT_PROVIDER != "mock":
            return Response({"detail": "Use the configured payment provider"}, status=403)
        booking = reserve(request.user, serializer.validated_data)
        return Response(Receipt(booking).data, status=201)


@extend_schema_view(
    list=extend_schema(summary="Список бронювань поточного гостя", tags=["Bookings Cabinet"]),
    retrieve=extend_schema(summary="Деталі бронювання гостя", tags=["Bookings Cabinet"]),
)
class GuestBookingViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = MyBookingSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Booking.objects.none()
        qs = (
            Booking.objects.filter(user=self.request.user)
            .select_related("user", "property", "property__location")
            .prefetch_related("property__images", "property__images_3d", "property__amenities")
        )
        status_filter = self.request.query_params.get("filter")
        today = date.today()

        if status_filter == "upcoming":
            return qs.filter(status="CONFIRMED", check_in__gt=today).order_by("check_in")
        if status_filter == "current":
            return qs.filter(status="CONFIRMED", check_in__lte=today, check_out__gte=today)
        if status_filter == "active":
            return qs.filter(status=Booking.Status.CONFIRMED, check_out__gte=today).order_by("check_in")
        if status_filter == "past":
            return qs.filter(
                status__in=[Booking.Status.CONFIRMED, Booking.Status.COMPLETED],
                check_out__lt=today,
            ).order_by("-check_out")
        if status_filter == "cancelled":
            return qs.filter(status=Booking.Status.CANCELLED).order_by("-created_at")

        return qs.order_by("-created_at")

    @extend_schema(summary="Скасування бронювання гостем", tags=["Bookings Cabinet"])
    @action(detail=True, methods=["patch"], url_path="cancel")
    @transaction.atomic
    def cancel_booking(self, request, pk=None):
        booking = Booking.objects.select_for_update().get(pk=self.get_object().pk)

        if booking.status not in ("CONFIRMED", "PENDING"):
            return Response(
                {"detail": "Це бронювання вже було скасовано раніше."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if booking.check_in < date.today():
            return Response(
                {"detail": "Неможливо скасувати бронювання після настання дати заїзду."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        booking.status = Booking.Status.CANCELLED
        booking.save(update_fields=["status"])
        notify(booking)

        return Response(
            MyBookingSerializer(booking, context={"request": request}).data,
            status=status.HTTP_200_OK,
        )
