from django.contrib.auth import get_user_model
from django.db import connection
from django.db.models import Avg, Count, Sum
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.bookings.models import Booking
from apps.properties.models import Property
from apps.reviews.models import Review
from apps.users.permissions import IsAdminRole

User = get_user_model()


class HealthResponseSerializer(serializers.Serializer):
    status = serializers.CharField()
    backend = serializers.CharField()
    database = serializers.CharField()
    version = serializers.CharField(required=False)


class AdminStatsSerializer(serializers.Serializer):
    by_status = serializers.DictField()
    top_cities = serializers.ListField()
    pending_properties = serializers.IntegerField()
    users_count = serializers.IntegerField()
    properties_count = serializers.IntegerField()
    active_properties_count = serializers.IntegerField()
    bookings_count = serializers.IntegerField()
    confirmed_bookings_count = serializers.IntegerField()
    reviews_count = serializers.IntegerField()
    total_confirmed_revenue = serializers.DecimalField(max_digits=12, decimal_places=2)


class HealthCheckView(APIView):
    """Перевірка працездатності бекенду та підключення до БД."""

    authentication_classes = []
    permission_classes = []

    @extend_schema(
        summary="API Health Check",
        description="Повертає статус бекенду та перевіряє життєздатність бази даних",
        responses={
            200: HealthResponseSerializer,
            503: OpenApiResponse(description="Помилка з'єднання з базою даних"),
        },
        tags=["System"],
    )
    def get(self, request):
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1;")
            db_status = "connected"
        except Exception:
            return Response(
                {
                    "status": "error",
                    "backend": "online",
                    "database": "unhealthy",
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            {
                "status": "ok",
                "backend": "online",
                "database": db_status,
                "version": "1.0.0",
            },
            status=status.HTTP_200_OK,
        )


class AdminStatsView(APIView):
    """Зведена статистика платформи для адміністратора."""

    permission_classes = [IsAdminRole]

    @extend_schema(
        summary="Статистика платформи (Admin)",
        responses={200: AdminStatsSerializer},
        tags=["Admin"],
    )
    def get(self, request):
        confirmed_bookings = Booking.objects.filter(
            status__in=[Booking.Status.CONFIRMED, Booking.Status.COMPLETED]
        )
        revenue = confirmed_bookings.aggregate(total=Sum("total_price"))["total"] or 0

        return Response(
            {
                "by_status": dict(Booking.objects.values_list("status").annotate(n=Count("pk")).order_by()),
                "top_cities": list(
                    confirmed_bookings.values("property__location__city")
                    .annotate(count=Count("id"), average=Avg("total_price"))
                    .order_by("-count")[:5]
                ),
                "pending_properties": Property.objects.filter(moderation_status="PENDING_REVIEW").count(),
                "users_count": User.objects.count(),
                "properties_count": Property.objects.count(),
                "active_properties_count": Property.objects.filter(is_active=True).count(),
                "bookings_count": Booking.objects.count(),
                "confirmed_bookings_count": confirmed_bookings.count(),
                "reviews_count": Review.objects.count(),
                "total_confirmed_revenue": str(revenue),
            },
            status=status.HTTP_200_OK,
        )
