from decimal import Decimal
import uuid
from .validators import validate_render
from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models


class Location(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    city = models.CharField(max_length=100, db_index=True)
    country = models.CharField(max_length=100, default="Україна")
    address = models.CharField(max_length=255, blank=True, default="")
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)

    class Meta:
        db_table = "locations"
        unique_together = ("city", "country")
        verbose_name = "Локація"
        verbose_name_plural = "Локації"
        ordering = ["city"]

    def __str__(self) -> str:
        return f"{self.city}, {self.country}"


class Amenity(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=64, unique=True)
    icon_name = models.CharField(max_length=64, default="Check")
    category = models.CharField(max_length=64, default="General")

    class Meta:
        db_table = "amenities"
        verbose_name = "Зручність"
        verbose_name_plural = "Зручності"
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class Property(models.Model):
    class ModerationStatus(models.TextChoices):
        DRAFT = "DRAFT", "Чернетка"
        PENDING_REVIEW = "PENDING_REVIEW", "На модерації"
        APPROVED = "APPROVED", "Схвалено"
        REJECTED = "REJECTED", "Відхилено"

    moderation_status = models.CharField(
        max_length=20, choices=ModerationStatus.choices, default=ModerationStatus.APPROVED, db_index=True
    )
    moderation_note = models.TextField(blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    house_rules = models.TextField(blank=True)

    class PropertyType(models.TextChoices):
        APARTMENT = "APARTMENT", "Апартаменти"
        HOTEL = "HOTEL", "Готельний номер"
        VILLA = "VILLA", "Вілла"
        STUDIO = "STUDIO", "Студія"
        HOSTEL = "HOSTEL", "Хостел"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="properties",
    )
    location = models.ForeignKey(
        Location,
        on_delete=models.RESTRICT,
        related_name="properties",
    )
    title = models.CharField(max_length=255, db_index=True)
    description = models.TextField()
    property_type = models.CharField(
        max_length=32,
        choices=PropertyType.choices,
        default=PropertyType.APARTMENT,
    )
    address = models.CharField(max_length=255)
    price_per_night = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
        db_index=True,
    )
    cleaning_fee = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    max_guests = models.PositiveIntegerField(default=2)
    bedrooms_count = models.PositiveIntegerField(default=1)
    bathrooms_count = models.PositiveIntegerField(default=1)
    amenities = models.ManyToManyField(Amenity, related_name="properties", blank=True)
    rating_avg = models.DecimalField(max_digits=4, decimal_places=2, default=Decimal("0.00"))
    reviews_count = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "properties"
        verbose_name = "Помешкання"
        verbose_name_plural = "Помешкання"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.title} ({self.location.city})"


class PropertyImage(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to="properties/photos/")
    is_cover = models.BooleanField(default=False)
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "property_images"
        verbose_name = "Фото помешкання"
        verbose_name_plural = "Фото помешкань"
        ordering = ["display_order"]

    def __str__(self) -> str:
        return f"Фото для {self.property.title}"


class Property3DImage(models.Model):
    """Окремий модуль: 3D-візуалізації з Autodesk 3ds Max (Corona / V-Ray)."""

    class RoomType(models.TextChoices):
        LIVING_ROOM = "LIVING_ROOM", "Вітальня"
        BEDROOM = "BEDROOM", "Спальня"
        KITCHEN = "KITCHEN", "Кухня"
        BATHROOM = "BATHROOM", "Ванна кімната"
        TERRACE = "TERRACE", "Тераса"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name="images_3d")
    is_360_panorama = models.BooleanField(default=False)
    hotspots = models.JSONField(default=list, blank=True)
    image = models.ImageField(upload_to="properties/3d_renders/", validators=[validate_render])
    room_type = models.CharField(
        max_length=64,
        choices=RoomType.choices,
        default=RoomType.LIVING_ROOM,
    )
    camera_angle = models.CharField(max_length=64)
    render_engine = models.CharField(max_length=32, default="Corona")
    display_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "property_3d_images"
        verbose_name = "3D-рендер інтер'єру"
        verbose_name_plural = "3D-рендери інтер'єрів"
        ordering = ["display_order", "created_at"]

    def __str__(self) -> str:
        return f"{self.property.title} — {self.get_room_type_display()} ({self.camera_angle})"


class ClosedPeriod(models.Model):
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name="closures")
    check_in = models.DateField()
    check_out = models.DateField()

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(check_out__gt=models.F("check_in")), name="positive_closure"
            )
        ]
