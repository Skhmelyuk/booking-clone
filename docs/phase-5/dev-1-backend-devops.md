# Інструкція для Розробника №1: Backend & DevOps Lead
## Фаза 5: Геопошук, 360° Хотспоти, Чат «Гість ↔ Власник» та Фонова черга Celery + Redis

---

> **Паспорт ролі:**
> - **Спеціалізація:** Backend Developer & DevOps Lead
> - **Стек:** Django 5, DRF, PostgreSQL 16, Redis, Celery, drf-spectacular
> - **Термін виконання:** Після захисту MVP (Фаза 5)
> - **Головний результат:** Геопошук за координатами для карти, підтримка 360° сферичних панорам із JSON-хотспотами, REST API месенджера та сервіс асинхронних сповіщень у Docker Compose.

---

## 1. Мета та очікувані артефакти Фази 5

1. **Геолокація та фільтр карти (`apps/properties/`)**:
   - Додати точні поля `latitude` і `longitude` безпосередньо до моделі `Property` (fallback до `location.latitude/longitude`).
   - У `PropertyFilter` реалізувати фільтри `lat_min`, `lat_max`, `lng_min`, `lng_max` для синхронізації з межами карти на фронтенді.
2. **Підтримка 360° Equirectangular панорам у `Property3DImage`**:
   - Поля `is_360_panorama = BooleanField(default=False)` та `hotspots = JSONField(default=list, blank=True)` для збереження точок переходу між кімнатами (`pitch`, `yaw`, `target_room_type`, `label`).
3. **Модуль чату (`apps/messaging/`)**:
   - Моделі `Conversation` (`property`, `guest`, `owner`, `updated_at`) та `Message` (`conversation`, `sender`, `text`, `is_read`, `created_at`).
   - Ендпоінти: `GET /api/conversations/`, `POST /api/conversations/` (почати діалог по житлу), `GET /api/conversations/{id}/messages/`, `POST /api/conversations/{id}/messages/`, `PATCH /api/conversations/{id}/read/`.
4. **Асинхронні сповіщення (`Celery + Redis`)**:
   - Додати сервіси `redis` та `celery_worker` до `docker-compose.yml`.
   - Задача `send_booking_notification(booking_id, event_type)` + модель `Notification` для відображення історії сповіщень у API `GET /api/notifications/`.

---

## 2. Покроковий план реалізації

```mermaid
graph TD
    A[Крок 1: Гілка feature/phase5-backend-geo-chat-notifications] --> B[Крок 2: Координати в Property + bounding-box фільтри]
    B --> C[Крок 3: Поля 360° панорам та hotspots у Property3DImage]
    C --> D[Крок 4: Новий додаток apps/messaging для чату]
    D --> E[Крок 5: Redis + Celery та модель Notification]
    E --> F[Крок 6: Автотести та перевірка api-tests.http]
```

---

### Крок 1. Підготовка гілки та Docker-сервісів
- Додайте у `requirements.txt`: `celery>=5.4.0`, `redis>=5.0.0`.
- Оновіть `docker-compose.yml` контейнерами `redis:7-alpine` та `celery_worker`.

### Крок 2. Bounding-box фільтрація для карти
У `PropertyFilter` додайте:
- `lat_min` (`latitude__gte`), `lat_max` (`latitude__lte`)
- `lng_min` (`longitude__gte`), `lng_max` (`longitude__lte`)
- Повертайте `latitude` та `longitude` у `PropertyListSerializer`, щоб карта могла одразу будувати піни з ціною.

### Крок 3. Формат `hotspots` для 360° туру
Приклад структури `hotspots` для збереження та віддачі у `Property3DImageDetailSerializer`:
```json
[
  {
    "pitch": -4.5,
    "yaw": 112.0,
    "label": "Перейти до спальні",
    "target_render_id": "uuid-іншого-рендеру"
  }
]
```

### Крок 4. Безпека та ізоляція чату
- Доступ до `Conversation` і `Message` мають лише `conversation.guest` або `conversation.owner`.
- При створенні нового повідомлення оновлюйте `conversation.updated_at` та ставте завдання Celery на сповіщення співрозмовника.
