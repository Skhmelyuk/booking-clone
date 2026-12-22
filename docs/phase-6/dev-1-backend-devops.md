# Інструкція для Розробника №1: Backend & DevOps Lead
## Фаза 6: Production Docker (Nginx + Gunicorn + S3), Redis Cache, Stripe/LiqPay Sandbox та CI/CD

---

> **Паспорт ролі:**
> - **Спеціалізація:** Backend Developer & DevOps Lead
> - **Стек:** Docker, Nginx, Gunicorn, PostgreSQL 16, Redis 7, MinIO/S3 (`django-storages`), Stripe / LiqPay SDK, GitHub Actions, Sentry
> - **Термін виконання:** Масштабування та реліз (Фаза 6)
> - **Головний результат:** Конфігурація production-інфраструктури, кешування каталогу та rate limiting у Redis, реальна платіжна інтеграція в Sandbox-режимі з webhook-підтвердженням, та автоматичний CI/CD пайплайн.

---

## 1. Мета та очікувані артефакти Фази 6

1. **Production Docker Compose (`docker-compose.prod.yml` + `nginx/default.conf`)**:
   - Заміна `runserver` на `gunicorn core.wsgi:application --workers 3`.
   - `Nginx` як єдина точка входу: роздача зібраного `frontend/dist`, `/static/`, `/media/` (або проксіювання до S3/MinIO) і `/api/` до Gunicorn.
   - Безпечні налаштування Django при `DEBUG=False` (`SECURE_PROXY_SSL_HEADER`, `CSRF_TRUSTED_ORIGINS`).
2. **Об'єктне сховище 3D-рендерів (`MinIO` / AWS S3)**:
   - Підключення `django-storages` + `boto3` для зберігання важких 3D WebP-рендерів і фотографій поза контейнером.
3. **Redis-кешування та Rate Limiting**:
   - Кешування популярних запитів `GET /api/properties/` та `/api/locations/` через `django-redis` (інвалідація при створенні/оновленні житла чи бронювання).
   - `DEFAULT_THROTTLE_RATES` у DRF (`anon: 100/min`, `user: 300/min`, окремий throttle для `/api/auth/token/`).
4. **Платіжний Sandbox (Stripe PaymentIntents / LiqPay)**:
   - `POST /api/payments/create-intent/` — створює бронювання в статусі `PENDING` і повертає `client_secret` / `payment_url`.
   - `POST /api/payments/webhook/` — перевіряє HMAC/Stripe-Signature і в транзакції переводить бронювання в `CONFIRMED` та `payment_status='PAID_SANDBOX'`.
   - Залишається fallback на Mock Payment, якщо `PAYMENT_PROVIDER=mock`.
5. **CI/CD та Моніторинг (`.github/workflows/ci.yml`)**:
   - Автоматичний запуск `ruff`/`flake8`, `python manage.py check`, `spectacular --validate`, `manage.py test` (з сервісом `postgres:16`), а також інтеграція Sentry (`sentry-sdk`).

---

## 2. Покроковий план реалізації

```mermaid
graph TD
    A[Крок 1: Гілка feature/phase6-devops-ci-prod-payments] --> B[Крок 2: Nginx + Gunicorn + docker-compose.prod.yml]
    B --> C[Крок 3: Redis Cache та DRF Throttling]
    C --> D[Крок 4: Модуль payments з Stripe/LiqPay Sandbox + Webhook]
    D --> E[Крок 5: MinIO/S3 сховище та Sentry]
    E --> F[Крок 6: GitHub Actions ci.yml та тестування]
```

---

### Крок 1. Перевірка готовності Webhook та ідемпотентності платежів
- Обов'язково зберігайте `payment_intent_id` у моделі `Booking` (унікальне поле) для запобігання повторному обробленню того самого webhook-запиту.
- Якщо webhook повідомляє про `payment_failed` або спливає 15-хвилинний таймаут `PENDING`-броні — переводьте бронювання у `CANCELLED`, миттєво звільняючи дати.

### Крок 2. Структура `.github/workflows/ci.yml`
Пайплайн повинен перевіряти на кожному Pull Request у `main`:
1. Backend: `pip install -r backend/requirements.txt` ➔ `manage.py check` ➔ `makemigrations --check --dry-run` ➔ `manage.py test` (проти PostgreSQL 16).
2. Frontend: `npm ci` ➔ `npm run build` ➔ Playwright E2E.
3. Docker: `docker compose config -q`.
