import uuid
from django.conf import settings
from django.db import models

from apps.properties.models import Property


class Booking(models.Model):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Очікує підтвердження"
        CONFIRMED = "CONFIRMED", "Підтверджено"
        CANCELLED = "CANCELLED", "Скасовано"
        COMPLETED = "COMPLETED", "Завершено"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.RESTRICT,
        related_name="bookings",
    )
    property = models.ForeignKey(
        Property,
        on_delete=models.RESTRICT,
        related_name="bookings",
    )
    check_in = models.DateField(db_index=True)
    check_out = models.DateField(db_index=True)
    guests_count = models.PositiveIntegerField(default=1)
    nights_count = models.PositiveIntegerField()
    total_price = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(
        max_length=32,
        choices=Status.choices,
        default=Status.CONFIRMED,
    )
    payment_intent_id = models.CharField(max_length=255, null=True, blank=True, unique=True)
    payment_status = models.CharField(max_length=32, default="PAID_MOCK")
    guest_name = models.CharField(max_length=150, blank=True, default="")
    guest_email = models.EmailField(blank=True, default="")
    guest_phone = models.CharField(max_length=30, blank=True, default="")
    special_requests = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "bookings"
        verbose_name = "Бронювання"
        verbose_name_plural = "Бронювання"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(check_out__gt=models.F("check_in")), name="positive_booking_period"
            ),
            models.CheckConstraint(condition=models.Q(guests_count__gte=1), name="positive_booking_guests"),
        ]
        indexes = [
            models.Index(fields=["property", "check_in", "check_out"]),
            models.Index(fields=["user"]),
        ]

    def __str__(self) -> str:
        return f"{self.property.title} ({self.check_in} — {self.check_out}) [{self.status}]"
