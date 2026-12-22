import uuid
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """Кастомна модель користувача платформи Booking 3D (логін через email)."""

    class Role(models.TextChoices):
        GUEST = "GUEST", "Гість"
        USER = "USER", "Зареєстрований користувач"
        OWNER = "OWNER", "Власник житла"
        ADMIN = "ADMIN", "Адміністратор платформи"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True, verbose_name="Email адреса")
    google_sub = models.CharField(max_length=128, unique=True, blank=True, null=True)
    phone = models.CharField(max_length=30, blank=True, null=True, verbose_name="Номер телефону")
    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.USER,
        verbose_name="Роль у системі",
    )
    avatar = models.ImageField(upload_to="avatars/", blank=True, null=True, verbose_name="Аватар")
    created_at = models.DateTimeField(auto_now_add=True, verbose_name="Дата реєстрації")

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username", "first_name", "last_name"]

    class Meta:
        db_table = "users"
        verbose_name = "Користувач"
        verbose_name_plural = "Користувачі"

    def __str__(self) -> str:
        return f"{self.email} ({self.get_role_display()})"
