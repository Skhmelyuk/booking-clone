import uuid
from decimal import Decimal

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Avg, Count

from apps.bookings.models import Booking
from apps.properties.models import Property


def recalculate_property_rating(prop: Property) -> None:
    """Перераховує середній рейтинг та кількість відгуків помешкання."""
    stats = prop.reviews.aggregate(avg=Avg("rating"), cnt=Count("id"))
    avg_val = stats["avg"]
    prop.rating_avg = Decimal(str(round(avg_val, 2))) if avg_val is not None else Decimal("0.00")
    prop.reviews_count = stats["cnt"] or 0
    prop.save(update_fields=["rating_avg", "reviews_count"])


class Review(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="reviews",
    )
    property = models.ForeignKey(
        Property,
        on_delete=models.CASCADE,
        related_name="reviews",
    )
    booking = models.OneToOneField(
        Booking,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="review",
    )
    is_verified_stay = models.BooleanField(default=False)
    owner_reply = models.TextField(blank=True)
    owner_replied_at = models.DateTimeField(null=True, blank=True)
    rating = models.IntegerField(validators=[MinValueValidator(1), MaxValueValidator(10)])
    comment = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "reviews"
        unique_together = ("user", "property")
        verbose_name = "Відгук"
        verbose_name_plural = "Відгуки"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.property.title}: {self.rating}/10 ({self.user.email})"

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        recalculate_property_rating(self.property)

    def delete(self, *args, **kwargs):
        prop = self.property
        super().delete(*args, **kwargs)
        recalculate_property_rating(prop)


class Favorite(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="favorites",
    )
    property = models.ForeignKey(
        Property,
        on_delete=models.CASCADE,
        related_name="favorited_by",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "favorites"
        unique_together = ("user", "property")
        verbose_name = "Обране"
        verbose_name_plural = "Обрані помешкання"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.user.email} ❤ {self.property.title}"
