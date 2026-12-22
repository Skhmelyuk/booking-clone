# Booking 3D · Бронювання житла

Дипломний проєкт з пошуком житла, переглядом 3D-інтер’єрів і бронюванням.

## Запуск демоверсії HOMIQ

Запустіть Docker і виконайте в корені проєкту цю команду. Потрібні Docker Compose v2 та OpenSSL.

```sh
./scripts/release-local.sh up -d --build --wait
```

Відкрийте [HOMIQ](http://127.0.0.1:8188/) і перевірте [стан API](http://127.0.0.1:8188/api/health/). Під час першого запуску скрипт створить локальний файл `.env.release`, а сервер наповнить порожню базу прикладами житла. Збережіть цей файл для повторних запусків. Оплата працює у тестовому режимі.

[Демоакаунти, сценарії показу й тести](docs/local-qa.md) · [Екрани та перевірка адаптивності](design-qa.md)

## Робота з репозиторієм

**Починайте з `main`.** Тут зібрано код, який команда вже об’єднала. [Відкриті зміни](https://github.com/Skhmelyuk/booking-clone/pulls?q=is%3Apr+is%3Aopen) ще потребують перевірки. [Дорожня карта](docs/roadmap/phases-and-milestones.md) описує план робіт для фаз 0–6. Наявність опису фази не означає, що всі її функції готові.

## Де що знайти

| Що потрібно | Куди перейти |
| --- | --- |
| Переглянути інтерфейс | [Сторінки React](frontend/src/pages) · [Компоненти](frontend/src/components) · [Запити до API](frontend/src/services) |
| Перевірити сервер | [Модулі Django](backend/apps) · [Маршрути API](backend/core/urls.py) · [Docker Compose](docker-compose.yml) |
| Знайти свої завдання | [Бекенд і DevOps](docs/team/dev1-backend-devops.md) · [Фронтенд](docs/team/dev2-frontend-client.md) · [Дизайн та 3D](docs/team/designers-collaboration.md) |
| Розібратися в архітектурі | [Огляд системи](docs/architecture/system-overview.pdf) · [Схема БД](docs/architecture/database-schema.pdf) · [Життєвий цикл бронювання](docs/architecture/booking-lifecycle.pdf) |
| Перевірити внесок учасників | [Коміти в main](https://github.com/Skhmelyuk/booking-clone/commits/main/) · [Об’єднані PR](https://github.com/Skhmelyuk/booking-clone/pulls?q=is%3Apr+is%3Amerged) |

## Як перевіряти зміни

1. Для нової задачі створіть гілку від актуальної `main`, наприклад `feature/search-filters`.
2. Відкривайте Pull Request **зі своєї гілки в `main`**. У GitHub виберіть **base** `main` і **compare** `feature/search-filters`.
3. У назві вкажіть, що змінилося. В описі додайте кроки перевірки. У вкладці **Files changed** звірте фактичні зміни.
4. Після злиття видаліть завершену гілку. Зміни й обговорення залишаться доступними в історії PR.

Наприклад, [PR №2](https://github.com/Skhmelyuk/booking-clone/pull/2/files) містить зміни фронтенда. [PR №10](https://github.com/Skhmelyuk/booking-clone/pull/10/files) повернув у `main` уже наявні зміни та не змінив жодного файлу. Під час оцінювання дивіться на авторство комітів і зміст змін.

## Плани за фазами

[Фаза 0](docs/phase-0/README.md) · [Фаза 1](docs/phase-1/README.md) · [Фаза 2](docs/phase-2/README.md) · [Фаза 3](docs/phase-3/README.md) · [Фаза 4](docs/phase-4/README.md) · [Фаза 5](docs/phase-5/README.md) · [Фаза 6](docs/phase-6/README.md)

<details>
<summary>Усі завдання за фазами, матеріали команди й презентації</summary>

| Розділ | Посилання на Markdown | Презентаційний PDF | Опис |
| :--- | :--- | :--- | :--- |
| **Архітектура системи** | — | [system-overview.pdf](docs/architecture/system-overview.pdf) | Модульна структура, Django 5 + DRF, пайплайн передачі 3D |
| **База даних (PostgreSQL)** | — | [database-schema.pdf](docs/architecture/database-schema.pdf) | Схема 11 моделей Django ORM, ER-діаграма, захист від overbooking |
| **Життєвий цикл бронювання** | — | [booking-lifecycle.pdf](docs/architecture/booking-lifecycle.pdf) | State Machine бронювань, математика цін, Mock Payment |
| **Дорожня карта (Roadmap)** | [phases-and-milestones.md](docs/roadmap/phases-and-milestones.md) | [phases-and-milestones.pdf](docs/roadmap/phases-and-milestones.pdf) | 5 фаз розробки (Фази 0–4), щотижневі спринти та критерії DoD |
| **Розробник №1** | [dev1-backend-devops.md](docs/team/dev1-backend-devops.md) | — | Роль Backend & DevOps Lead: Docker, PostgreSQL 16, Django 5, DRF, JWT |
| **Розробник №2** | [dev2-frontend-client.md](docs/team/dev2-frontend-client.md) | — | Роль Frontend Lead: React 18, 3D-галерея, календар, кабінети |
| **Співпраця з дизайнерами**| [designers-collaboration.md](docs/team/designers-collaboration.md) | [designers-collaboration.pdf](docs/team/designers-collaboration.pdf) | Протокол "Cold Start", передача 3D WebP асетів, Design QA |
| **Перша консультація (Kickoff)** | [kickoff-meeting-agenda.md](docs/team/kickoff-meeting-agenda.md) | [kickoff-meeting-agenda.pdf](docs/team/kickoff-meeting-agenda.pdf) | Сценарій 45-хвилинної установчої зустрічі для команди |
| **Фаза 0: Розробник №1** | [dev-1-backend-devops.md](docs/phase-0/dev-1-backend-devops.md) | — | Docker Compose, PostgreSQL 16, Django 5, DRF, Swagger UI, Health Check |
| **Фаза 0: Розробник №2** | [dev-2-frontend.md](docs/phase-0/dev-2-frontend.md) | — | React 18 + Vite, токени Tailwind, палітра Booking, роутинг, Axios |
| **Фаза 0: Загальний план** | [README.md](docs/phase-0/README.md) | — | Координація взаємодії, Git Flow, схема та спільний Smoke Test |
| **Фаза 1: Розробник №1** | [dev-1-backend-devops.md](docs/phase-1/dev-1-backend-devops.md) | — | 11 моделей ORM, міграції, seed_data, SimpleJWT, Google Auth |
| **Фаза 1: Розробник №2** | [dev-2-frontend.md](docs/phase-1/dev-2-frontend.md) | — | AuthContext, модалки входу/реєстрації, Wireframes SearchBar/Cards |
| **Фаза 1: Загальний план** | [README.md](docs/phase-1/README.md) | — | Координація Фази 1, суворий порядок злиття, Sprint 1 Smoke Test |
| **Фаза 2: Розробник №1** | [dev-1-backend-devops.md](docs/phase-2/dev-1-backend-devops.md) | — | Пошуковий рушій (django-filter), перевірка доступності, overbooking protection, 3D |
| **Фаза 2: Розробник №2** | [dev-2-frontend.md](docs/phase-2/dev-2-frontend.md) | — | Figma UI Kit, сторінка /search, фільтри, DateRangePicker, бронювання /booking/:id |
| **Фаза 2: Загальний план** | [README.md](docs/phase-2/README.md) | — | Координація Фази 2, схема взаємодії, Sprint 2 Smoke Test |
| **Фаза 3: Розробник №1** | [dev-1-backend-devops.md](docs/phase-3/dev-1-backend-devops.md) | — | Деталі житла з 3D, кабінет гостя, скасування броні, календар, обране, кабінет власника |
| **Фаза 3: Розробник №2** | [dev-2-frontend.md](docs/phase-3/dev-2-frontend.md) | — | Інтерактивна 3D-галерея (3ds Max), особистий кабінет /cabinet, /owner, адаптивність |
| **Фаза 3: Загальний план** | [README.md](docs/phase-3/README.md) | — | Координація Фази 3, 3D-пайплайн, Sprint 3 Smoke Test |
| **Фаза 4: Розробник №1** | [dev-1-backend-devops.md](docs/phase-4/dev-1-backend-devops.md) | — | Модерація, `complete_past_bookings`, верифіковані відгуки, WebP-валідатор |
| **Фаза 4: Розробник №2** | [dev-2-frontend.md](docs/phase-4/dev-2-frontend.md) | — | Гістограма відгуків, `ErrorBoundary`, `React.lazy`, Design QA |
| **Фаза 4: Загальний план** | [README.md](docs/phase-4/README.md) | — | Координація Фази 4, реальні 3D-асети, Sprint 4 Smoke Test |
| **Фаза 5: Розробник №1** | [dev-1-backend-devops.md](docs/phase-5/dev-1-backend-devops.md) | — | Геопошук, 360° хотспоти, Чат (`apps/messaging`), Celery + Redis сповіщення |
| **Фаза 5: Розробник №2** | [dev-2-frontend.md](docs/phase-5/dev-2-frontend.md) | — | Карта Leaflet на `/search`, 360° панорамний плеєр, чат `/messages` |
| **Фаза 5: Загальний план** | [README.md](docs/phase-5/README.md) | — | Координація Фази 5 (Post-MVP), мапа, 360° тур, Sprint 5 Smoke Test |
| **Фаза 6: Розробник №1** | [dev-1-backend-devops.md](docs/phase-6/dev-1-backend-devops.md) | — | Production Nginx + Gunicorn + S3, Redis Cache, Stripe/LiqPay Sandbox, CI/CD |
| **Фаза 6: Розробник №2** | [dev-2-frontend.md](docs/phase-6/dev-2-frontend.md) | — | Sandbox Checkout, i18n (`uk/en`), мультивалютність, Playwright E2E |
| **Фаза 6: Загальний план** | [README.md](docs/phase-6/README.md) | — | Координація Фази 6, Production-архітектура, Release Smoke Test |

</details>

<details>
<summary>Ролі в команді та технології</summary>

## 👥 Склад команди проєкту (5 спеціалістів)

- **Команда розробників (2 спеціалісти)**:
  - **Розробник №1**: Backend & DevOps Lead ([Детальний план завдань](docs/team/dev1-backend-devops.md))
  - **Розробник №2**: Frontend Lead ([Детальний план завдань](docs/team/dev2-frontend-client.md))
- **Команда дизайнерів (3 спеціалісти)**:
  - **Дизайнер №1**: 3D Designer / 3ds Max (моделювання, освітлення, WebP-рендери інтер'єрів)
  - **Дизайнер №2**: UX/UI Lead Designer (User Flow, Wireframes, Figma UI Kit, клієнтські екрани)
  - **Дизайнер №3**: UX/UI + Graphic/Brand Designer (кабінет власника, адмінка, брендбук, проморолик 30–60с)
  - ([Регламент співпраці з дизайнерами](docs/team/designers-collaboration.md))

### Технології за планом проєкту

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Axios / TanStack Query.
- **Backend**: Python 3.11+, Django 5+, Django REST Framework (DRF), SimpleJWT, Swagger (drf-spectacular), Django Admin (`/admin/`).
- **База даних**: PostgreSQL 16 (11 моделей), Django ORM, міграції.
- **3D-візуалізація**: Autodesk 3ds Max + Corona Renderer / V-Ray (WebP/JPG оптимізація).
- **Авторизація**: SimpleJWT (Access/Refresh tokens) + безпечне хешування паролів + Google OAuth.
- **Інфраструктура**: Docker, Docker Compose, Git + GitHub.

</details>
