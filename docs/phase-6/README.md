# Загальний план координації: Фаза 6 (Production Deploy, CI/CD, Redis Cache, Платіжний Sandbox та i18n)
## Навчальний клон сервісу бронювання житла Booking.com 3D

Цей каталог описує переведення платформи у production-ready стан (**Фаза 6** — масштабування, реальний платіжний шлюз у sandbox-режимі, автоматизація CI/CD, кешування та мультимовність).

---

## 👥 Спеціалізація та індивідуальні інструкції

| Учасник | Роль у проєкті | Посилання на інструкцію | Ключові модулі | Головний артефакт Фази 6 |
| :---: | :--- | :--- | :--- | :--- |
| **Розробник №1** | **Backend & DevOps Lead** | [dev-1-backend-devops.md](dev-1-backend-devops.md) | `docker-compose.prod.yml` (Nginx + Gunicorn + Postgres + Redis + MinIO/S3), Redis кешування каталогу, Rate Limiting, інтеграція Stripe / LiqPay Sandbox + Webhooks, GitHub Actions CI, Sentry | Автоматизований CI/CD пайплайн, кешований та захищений від DDoS/перевантажень backend, реальні webhook-платежі |
| **Розробник №2** | **Frontend Lead** | [dev-2-frontend.md](dev-2-frontend.md) | Production Nginx SPA-конфіг, оплата через Stripe Elements / LiqPay Checkout, мультимовність (`uk` / `en`) та мультивалютність (`UAH` / `EUR` / `USD`), Playwright E2E автотести, SEO/OpenGraph | Продакшн-білд із платіжною формою Sandbox, перемикачем мови/валюти та зеленим E2E-пайплайном у CI |

---

## 🔄 Production-архітектура системи (Фаза 6)

```mermaid
graph LR
    Client["Браузер (React SPA + i18n)"] -->|HTTPS| Nginx["Nginx Reverse Proxy<br/>(SSL, Gzip, SPA, /media/)"]
    Nginx -->|/| Static["Frontend Dist Bundle"]
    Nginx -->|/api/| Gunicorn["Django 5 + Gunicorn (WSGI)"]
    Gunicorn --> PG[("PostgreSQL 16")]
    Gunicorn --> Redis[("Redis 7<br/>(Cache + Throttle + Celery)")]
    Gunicorn --> S3["MinIO / AWS S3<br/>(3D WebP Assets)"]
    Stripe["Stripe / LiqPay Sandbox"] -->|Signed Webhook| Gunicorn
```

---

## 🌿 Регламент роботи з Git у Фазі 6

- **Розробник №1**: `feature/phase6-devops-ci-prod-payments`
- **Розробник №2**: `feature/phase6-frontend-prod-payments-i18n`
- Після злиття обох PR у `main` автоматично спрацьовує GitHub Actions Workflow (тести бекенду, лінтери, збірка фронтенду, E2E Playwright та Docker image check).

---

## 🧪 Спільний інтеграційний тест (Release Smoke Test)

1. Підняти production-стек: `docker compose -f docker-compose.prod.yml up --build -d`.
2. Перевірити швидкість повторних запитів `GET /api/properties/` (повинен спрацьовувати Redis-кеш) та перевищення rate limit (`429 Too Many Requests` при спамі на `/api/auth/token/`).
3. Провести тестову оплату через **Stripe / LiqPay Sandbox**: бронювання створюється зі статусом `PENDING` і переходить у `CONFIRMED` виключно після валідації підпису webhook.
4. Перемкнути мову сайту `UA ↔ EN` та валюту `UAH ↔ EUR`, переконатися в коректному перерахунку цін.
5. Прогнати повний набір Playwright E2E тестів.

---

## ✅ Критерій готовності (Definition of Done) Фази 6

- [ ] Налаштовано `docker-compose.prod.yml` (Nginx, Gunicorn, S3/MinIO, Redis, PostgreSQL).
- [ ] Реалізовано оплату через Sandbox-шлюз (Stripe або LiqPay) з криптографічною перевіркою webhook.
- [ ] Працює Redis-кеш каталогу та DRF Throttling.
- [ ] На фронтенді працюють `uk/en` локалізація та конвертація валют.
- [ ] Налаштовано CI/CD у `.github/workflows/ci.yml` із проходженням тестів бекенду, збірки фронтенду та Playwright E2E.
