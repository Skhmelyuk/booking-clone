# Загальний план координації: Фаза 4 (Верифіковані відгуки, Модерація, Реальний 3D-пайплайн, QA та Захист)
## Навчальний клон сервісу бронювання житла Booking.com 3D

Цей каталог містить детальний план завершення MVP та підготовки проєкту до фінального захисту (**Фаза 4**) відповідно до [Дорожньої карти проєкту](../roadmap/phases-and-milestones.md), [Архітектури системи](../architecture/system-overview.md) та [Життєвого циклу бронювання](../architecture/booking-lifecycle.md).

---

## 👥 Спеціалізація та індивідуальні інструкції

| Учасник | Роль у проєкті | Посилання на інструкцію | Ключові модулі | Головний артефакт Фази 4 |
| :---: | :--- | :--- | :--- | :--- |
| **Розробник №1** | **Backend & DevOps Lead** | [dev-1-backend-devops.md](dev-1-backend-devops.md) | Верифіковані відгуки (`COMPLETED` + `owner_reply`), статус модерації помешкань (`moderation_status`), команда `complete_past_bookings`, валідація WebP-рендерів 3ds Max, розширена аналітика `/api/admin/stats/` | Перевірені відгуки з відповідями власників, робочий контур модерації в Django Admin, валідація реальних 3D-асетів, фінальний набір автотестів |
| **Розробник №2** | **Frontend Lead** | [dev-2-frontend.md](dev-2-frontend.md) | Інтеграція реальних 3ds Max WebP-рендерів (`lazy` + оптимізація), гістограма рейтингу та відповіді власника у відгуках, Error Boundaries, Empty States, `React.lazy` code-splitting, Design QA | Полірований UI без порожніх заглушок, Core Web Vitals (LCP < 2.5s), адаптивний інтерфейс і стабільний наскрізний сценарій захисту |
| **Дизайнери №1–3** | **3D / UX / Brand** | [designers-collaboration.md](../team/designers-collaboration.md) | Фінальні рендери 3ds Max (WebP < 300 KB), Design Review (Pixel-Perfect), **проморолик 30–60 секунд**, презентація до захисту | Повний пакет 3D WebP-асетів для 3–5 об'єктів, акт Design QA та змонтоване промо-відео |

---

## 🔄 Схема командної взаємодії у Фазі 4

```mermaid
graph TD
    subgraph D1 ["1. Розробник №1 (Backend & DevOps Lead) — ЗЛИВАЄТЬСЯ ПЕРШИМ"]
        Verified_Reviews["Верифікація відгуків (COMPLETED booking) + owner_reply"]
        Moderation["Модерація житла (DRAFT / PENDING_REVIEW / APPROVED / REJECTED)"]
        Cron_Complete["Команда manage.py complete_past_bookings"]
        WebP_Validator["Валідатор WebP-рендерів 3ds Max (формат, розмір, роздільність)"]
        Admin_Analytics["Розширена аналітика /api/admin/stats/"]
    end

    subgraph DES ["Дизайнери №1–3"]
        Real_3D["Фінальні WebP рендери (3ds Max Corona/V-Ray)"]
        Design_QA["Design QA аудит верстки та контрастності"]
        Promo_Video["Проморолик 30–60с + слайди захисту"]
    end

    subgraph D2 ["2. Розробник №2 (Frontend Lead) — ЗЛИВАЄТЬСЯ ДРУГИМ"]
        Reviews_UX["Гістограма рейтингу, відповіді власника, кнопка відгуку в /cabinet"]
        Media_Perf["Lazy-loading 3D-галереї + оптимізація LCP"]
        Error_Empty["ErrorBoundary, Empty States, Toast-сповіщення"]
        Code_Split["Code-splitting маршрутів (React.lazy + Suspense)"]
    end

    Verified_Reviews --> Reviews_UX
    Moderation --> Admin_Analytics
    Real_3D --> WebP_Validator
    WebP_Validator --> Media_Perf
    Design_QA --> Error_Empty
```

---

## 🌿 Регламент роботи з Git у Фазі 4

### 1. Назви робочих гілок:
- **Розробник №1**: `feature/phase4-backend-moderation-and-reviews`
- **Розробник №2**: `feature/phase4-frontend-qa-and-polish`

### 2. Порядок злиття (Strict Merge Order):
1. **PR №1 (Розробник №1)**: реалізація модерації, `owner_reply`, `complete_past_bookings`, WebP-валідатора та тестів у [`docs/phase-4/api-tests.http`](api-tests.http). Після перевірки Swagger UI зливається в `main`.
2. **PR №2 (Розробник №2)**: оновлення клієнтських сервісів, гістограма відгуків, `ErrorBoundary`, `React.lazy`, оптимізація зображень та фінальний Design QA. Зливається в `main` після спільного **Sprint 4 Smoke Test**.

---

## 🧪 Спільний інтеграційний тест (Sprint 4 Smoke Test)

1. **Запуск та перевірка міграцій і автотестів**:
   ```bash
   docker compose up --build -d
   docker compose exec backend python manage.py migrate
   docker compose exec backend python manage.py complete_past_bookings
   docker compose exec backend python manage.py test
   ```
2. **REST Client перевірка (`docs/phase-4/api-tests.http`)**:
   - Перевірити, що звичайний користувач не бачить об'єкти зі статусом `PENDING_REVIEW` чи `REJECTED` у публічному каталозі `GET /api/properties/`.
   - Перевірити модерацію об'єкта адміністратором (`APPROVED`).
   - Опублікувати відгук до завершеного бронювання (`COMPLETED`) і відповідь власника (`PATCH /api/reviews/{id}/reply/`).
   - Перевірити завантаження невалідного за розміром/форматом файлу до `/images-3d/` ➔ отримати `400 Bad Request`.
3. **Наскрізна перевірка демонстраційного сценарію захисту у браузері**:
   - Пошук на головній ➔ фільтрація на `/search` ➔ відкриття 3D-галереї (реальні WebP рендери 3ds Max) ➔ вибір дат і оформлення бронювання ➔ перевірка в `/cabinet` ➔ перегляд заявок в `/owner` ➔ відгук і відповідь власника.
   - Перевірити, що в консолі браузера немає жодних помилок (`0 console errors`, `0 failed network requests`), а Lighthouse Performance / Accessibility $\ge 85$.

---

## ✅ Критерій готовності (Definition of Done) Фази 4

- [ ] Реалізовано статус модерації помешкань (`moderation_status`) та панель модерації в Django Admin.
- [ ] Відгуки прив'язані до життєвого циклу бронювання (`COMPLETED` ➔ `REVIEWED`) із підтримкою відповіді власника (`owner_reply`).
- [ ] Працює валідація завантажених 3D-рендерів (WebP/JPEG/PNG, ліміт розміру та роздільності).
- [ ] Інтерфейс доповнено `ErrorBoundary`, зрозумілими `EmptyState`-екранами та `React.lazy` для сторінок.
- [ ] Усі реальні рендери від Дизайнера №1 завантажено, пройдено Design QA з Дизайнерами №2–3.
- [ ] Проморолик (30–60 с) та презентація готові до фінального захисту проєкту.
