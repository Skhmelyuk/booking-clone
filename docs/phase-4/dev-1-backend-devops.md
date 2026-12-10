# Інструкція для Розробника №1: Backend & DevOps Lead
## Фаза 4: Верифіковані відгуки, Модерація помешкань, Валідація 3D WebP та Розширена аналітика

---

> **Паспорт ролі:**
> - **Спеціалізація:** Backend Developer & DevOps Lead
> - **Стек:** Python 3.11+, Django 5+, DRF, Pillow, PostgreSQL 16, Django Admin, drf-spectacular
> - **Термін виконання:** Тиждень 4 (Фаза 4)
> - **Головний результат:** Контур модерації помешкань, життєвий цикл завершених бронювань (`complete_past_bookings`), верифіковані відгуки з відповіддю власника (`owner_reply`), сувора валідація реальних 3ds Max WebP-рендерів та розширена статистика адміністратора.

---

## 1. Мета та очікувані артефакти Фази 4

1. **Статус модерації житла (`apps/properties/models.py`)**:
   - Поле `moderation_status` (`DRAFT`, `PENDING_REVIEW`, `APPROVED`, `REJECTED`) + `moderation_note`.
   - У публічному каталозі `PropertyViewSet` відображаються лише об'єкти з `is_active=True` та `moderation_status='APPROVED'`.
   - У Django Admin та через `POST /api/admin/properties/{id}/moderate/` адміністратор може підтверджувати або відхиляти оголошення.
2. **Автоматичне завершення минулих проживань (`apps/bookings/management/commands/complete_past_bookings.py`)**:
   - Переводить бронювання зі статусу `CONFIRMED` у `COMPLETED`, якщо `check_out < date.today()`.
   - Викликається щоденним cron-завданням або вручну при демонстрації.
3. **Верифіковані відгуки та відповіді власника (`apps/reviews/`)**:
   - Поля у моделі `Review`: `is_verified_stay` (автоматично `True`, якщо у користувача є `COMPLETED` бронювання цього житла), `owner_reply` (`TextField`), `owner_replied_at` (`DateTimeField`).
   - Ендпоінт `PATCH /api/reviews/{id}/reply/` (лише власник відповідного житла або адміністратор).
4. **Валідатор реальних 3D-рендерів з Autodesk 3ds Max (`apps/properties/validators.py`)**:
   - Перевірка формату (`WEBP`, `JPEG`, `PNG`), максимального розміру файлу (до 2 MB) та мінімальної роздільності (наприклад, ширина $\ge 800\text{ px}$).
   - Повернення зрозумілих повідомлень валідації при завантаженні пошкоджених або надто важких файлів.
5. **Розширена аналітика адміна (`GET /api/admin/stats/`)**:
   - Розбивка бронювань за статусами (`CONFIRMED`, `CANCELLED`, `COMPLETED`), кількість об'єктів на модерації, ТОП-5 міст за кількістю бронювань та середнім чеком.

---

## 2. Покроковий план реалізації

```mermaid
graph TD
    A[Крок 1: Гілка feature/phase4-backend-moderation-and-reviews] --> B[Крок 2: Поля moderation_status у Property та міграція]
    B --> C[Крок 3: Команда complete_past_bookings]
    C --> D[Крок 4: Розширення Review полями owner_reply та is_verified_stay]
    D --> E[Крок 5: Валідатор WebP-зображень у Property3DUploadSerializer]
    E --> F[Крок 6: Розширений /api/admin/stats/ та тести]
    F --> G[Крок 7: Перевірка api-tests.http та PR #1]
```

---

### Крок 1. Підготовка робочої гілки
```bash
cd /home/skmelyuk/Documents/projects/Booking/booking-clone
git checkout main && git pull origin main
git checkout -b feature/phase4-backend-moderation-and-reviews
```

### Крок 2. Модерація об'єктів житла
Додайте до `Property` у `backend/apps/properties/models.py`:
```python
class ModerationStatus(models.TextChoices):
    DRAFT = 'DRAFT', 'Чернетка'
    PENDING_REVIEW = 'PENDING_REVIEW', 'На модерації'
    APPROVED = 'APPROVED', 'Схвалено'
    REJECTED = 'REJECTED', 'Відхилено'

moderation_status = models.CharField(
    max_length=20,
    choices=ModerationStatus.choices,
    default=ModerationStatus.APPROVED,  # Для нових від OWNER можна ставити PENDING_REVIEW
    db_index=True,
)
moderation_note = models.TextField(blank=True, default='')
```
- Оновіть `PropertyViewSet.queryset` фільтром `moderation_status=Property.ModerationStatus.APPROVED`.
- У `OwnerPropertyViewSet.create` встановлюйте `PENDING_REVIEW` (або параметр конфігурації для автосхвалення), а в `PropertyAdmin` додайте bulk-дії `approve_selected` та `reject_selected`.

### Крок 3. Переведення завершених бронювань у `COMPLETED`
Створіть `backend/apps/bookings/management/commands/complete_past_bookings.py`:
```python
from datetime import date
from django.core.management.base import BaseCommand
from apps.bookings.models import Booking

class Command(BaseCommand):
    help = 'Переводить підтверджені бронювання з минулою датою check_out у статус COMPLETED'

    def handle(self, *args, **options):
        updated = Booking.objects.filter(
            status=Booking.Status.CONFIRMED,
            check_out__lt=date.today(),
        ).update(status=Booking.Status.COMPLETED)
        self.stdout.write(self.style.SUCCESS(f'Оновлено бронювань у COMPLETED: {updated}'))
```

### Крок 4. Відповіді власників на відгуки (`owner_reply`)
- Додайте в `Review` поля `is_verified_stay`, `owner_reply`, `owner_replied_at`.
- При створенні відгуку в `PropertyReviewListCreateView.perform_create` перевіряйте наявність завершеного бронювання (`Booking.Status.COMPLETED`) та прив'язуйте `booking`.
- Реалізуйте `ReviewOwnerReplyView` (`PATCH /api/reviews/<uuid:pk>/reply/`), де `request.user == review.property.owner` або `ADMIN`.

### Крок 5. Валідація 3D-рендерів (`apps/properties/validators.py`)
- Перевіряйте `file.size <= 2 * 1024 * 1024` (2 MB).
- Відкривайте зображення через `PIL.Image.open(file)` + `verify()`, перевіряйте формат (`WEBP`, `JPEG`, `PNG`) та мінімальну ширину (`width >= 800`).
- Підключіть валідатор до `Property3DUploadSerializer` та `PropertyImageUploadSerializer`.

### Крок 6. Тестування та перевірка OpenAPI
- Додайте unit/API тести для:
  1. Приховування `PENDING_REVIEW` / `REJECTED` об'єктів з публічного пошуку.
  2. Команди `complete_past_bookings`.
  3. Відповіді власника на відгук (`403` для стороннього користувача, `200` для власника).
  4. Відхилення невалідного або занадто великого файлу в `/images-3d/`.
- Запустіть:
  ```bash
  docker compose exec backend python manage.py test
  docker compose exec backend python manage.py spectacular --validate --file /tmp/schema.yaml
  ```
