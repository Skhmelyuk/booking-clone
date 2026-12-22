from django.db import models
from django.contrib.auth.models import AbstractUser, BaseUserManager

class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('Email є обов’язковим')
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('role', 'admin')
        return self.create_user(email, password, **extra_fields)

class User(AbstractUser):
    ROLE_CHOICES = (
        ('guest', 'Гість / Орендар'),
        ('host', 'Орендодавець'),
        ('admin', 'Адміністратор'),
    )
    username = None
    email = models.EmailField('Email адреса', unique=True)
    first_name = models.CharField('Ім’я', max_length=150)
    last_name = models.CharField('Прізвище', max_length=150)
    phone = models.CharField('Телефон', max_length=20, blank=True, null=True)
    avatar = models.ImageField('Аватар', upload_to='avatars/', blank=True, null=True)
    role = models.CharField('Роль', max_length=10, choices=ROLE_CHOICES, default='guest')

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['first_name', 'last_name']

    objects = UserManager()

    def __str__(self):
        return f"{self.email} ({self.get_role_display()})"

class Location(models.Model):
    city = models.CharField('Місто', max_length=100)
    country = models.CharField('Країна', max_length=100, default='Україна')
    image = models.ImageField('Фото міста', upload_to='locations/', blank=True, null=True)

    def __str__(self):
        return f"{self.city}, {self.country}"

class Amenity(models.Model):
    name = models.CharField('Назва зручності', max_length=100)
    icon = models.CharField('Іконка (Lucide/FontAwesome)', max_length=50, blank=True, null=True)

    def __str__(self):
        return self.name

class Property(models.Model):
    PROPERTY_TYPES = (
        ('apartment', 'Апартаменти'),
        ('house', 'Будинок'),
        ('hotel', 'Готель'),
        ('villa', 'Вілла'),
    )
    host = models.ForeignKey(User, on_delete=models.CASCADE, related_name='properties', verbose_name='Власник')
    title = models.CharField('Назва житла', max_length=255)
    description = models.TextField('Опис')
    property_type = models.CharField('Тип житла', max_length=20, choices=PROPERTY_TYPES, default='apartment')
    location = models.ForeignKey(Location, on_delete=models.CASCADE, related_name='properties', verbose_name='Локація')
    address = models.CharField('Адреса', max_length=255)
    price_per_night = models.DecimalField('Ціна за ніч (грн)', max_digits=10, decimal_places=2)
    max_guests = models.PositiveIntegerField('Макс. гостей', default=1)
    bedrooms = models.PositiveIntegerField('Спальні', default=1)
    bathrooms = models.PositiveIntegerField('Ванні кімнати', default=1)
    amenities = models.ManyToManyField(Amenity, blank=True, verbose_name='Зручності')
    has_3d_tour = models.BooleanField('Наявність 3D Туру', default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title

class PropertyImage(models.Model):
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name='images')
    image = models.ImageField('Фото житла', upload_to='properties/photos/')
    is_main = models.BooleanField('Основне фото', default=False)

class Property3DRender(models.Model):
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name='renders_3d')
    render_file = models.FileField('3D Файл / Панорама', upload_to='properties/3d_renders/')
    title = models.CharField('Назва ракурсу/кімнати', max_length=100)

class Booking(models.Model):
    STATUS_CHOICES = (
        ('pending', 'Очікує підтвердження'),
        ('confirmed', 'Підтверджено'),
        ('completed', 'Завершено'),
        ('cancelled', 'Скасовано'),
    )

    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name='bookings')
    guest = models.ForeignKey(User, on_delete=models.CASCADE, related_name='bookings')
    check_in = models.DateField('Дата заїзду')
    check_out = models.DateField('Дата виїзду')
    total_price = models.DecimalField('Загальна вартість', max_digits=10, decimal_places=2)
    status = models.CharField('Статус', max_length=20, choices=STATUS_CHOICES, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)

class Review(models.Model):
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name='reviews')
    author = models.ForeignKey(User, on_delete=models.CASCADE)
    booking = models.OneToOneField(Booking, on_delete=models.SET_NULL, null=True, blank=True, related_name='review')
    rating = models.PositiveSmallIntegerField('Оцінка (1-5)')
    comment = models.TextField('Коментар')
    is_verified_stay = models.BooleanField('Підтверджене проживання', default=False)
    owner_reply = models.TextField('Відповідь власника', blank=True, default='')
    owner_replied_at = models.DateTimeField('Дата відповіді', null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

class Payment(models.Model):
    booking = models.OneToOneField(Booking, on_delete=models.CASCADE, related_name='payment')
    amount = models.DecimalField('Сума', max_digits=10, decimal_places=2)
    status = models.CharField('Статус оплати', max_length=20, default='completed')
    payment_date = models.DateTimeField(auto_now_add=True)

class UserFavorite(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='favorites')
    property = models.ForeignKey(Property, on_delete=models.CASCADE)

class Property(models.Model):
    MODERATION_CHOICES = (
        ('draft', 'Чернетка'),
        ('pending_review', 'На модерації'),
        ('approved', 'Схвалено'),
        ('rejected', 'Відхилено'),
    )
    
    is_active = models.BooleanField('Активне', default=True)
    moderation_status = models.CharField(
        'Статус модерації', max_length=20, choices=MODERATION_CHOICES, default='approved', db_index=True
    )
    moderation_note = models.TextField('Примітка модератора', blank=True, default='')
class Location(models.Model):
    city = models.CharField('Місто', max_length=100)
    country = models.CharField('Країна', max_length=100, default='Україна')
    latitude = models.DecimalField('Широта (lat)', max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField('Довгота (lng)', max_digits=9, decimal_places=6, null=True, blank=True)
    image = models.ImageField('Фото міста', upload_to='locations/', blank=True, null=True)

    def __str__(self):
        return f"{self.city}, {self.country}"

latitude = models.DecimalField('Широта житла', max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField('Довгота житла', max_digits=9, decimal_places=6, null=True, blank=True)

class Property3DRender(models.Model):
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name='renders_3d')
    render_file = models.FileField('3D Файл / Панорама', upload_to='properties/3d_renders/')
    title = models.CharField('Назва ракурсу/кімнати', max_length=100)
    is_360_panorama = models.BooleanField('360° панорама', default=False)
    hotspots = models.JSONField('Хотспоти переходу', default=list, blank=True)

class Conversation(models.Model):
    property = models.ForeignKey(Property, on_delete=models.CASCADE, related_name='conversations')
    guest = models.ForeignKey(User, on_delete=models.CASCADE, related_name='guest_conversations')
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='owner_conversations')
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('property', 'guest', 'owner')
        ordering = ['-updated_at']

class Message(models.Model):
    conversation = models.ForeignKey(Conversation, on_delete=models.CASCADE, related_name='messages')
    sender = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sent_messages')
    text = models.TextField('Текст повідомлення')
    is_read = models.BooleanField('Прочитано', default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

class Notification(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    title = models.CharField('Заголовок', max_length=255)
    body = models.TextField('Текст сповіщення')
    event_type = models.CharField('Тип події', max_length=50, default='booking')
    is_read = models.BooleanField('Прочитано', default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
class Booking(models.Model):
    STATUS_CHOICES = (
        ('pending', 'Очікує підтвердження'),
        ('confirmed', 'Підтверджено'),
        ('completed', 'Завершено'),
        ('cancelled', 'Скасовано'),
    )
    
    payment_status = models.CharField('Статус оплати', max_length=30, default='UNPAID')
    payment_intent_id = models.CharField('ID платіжної сесії', max_length=255, unique=True, null=True, blank=True)