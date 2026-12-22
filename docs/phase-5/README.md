# Загальний план координації: Фаза 5 (Інтерактивна карта, 360° Панорамний 3D-тур, Чат та Сповіщення)
## Навчальний клон сервісу бронювання житла Booking.com 3D

Цей каталог містить специфікацію розширеного функціоналу платформи (**Фаза 5** — Post-MVP), який перетворює навчальний сервіс на повноцінний продукт із геопошуком на карті, сферичними 360° панорамами з 3ds Max та комунікацією між гостями й власниками.

---

## 👥 Спеціалізація та індивідуальні інструкції

| Учасник | Роль у проєкті | Посилання на інструкцію | Ключові модулі | Головний артефакт Фази 5 |
| :---: | :--- | :--- | :--- | :--- |
| **Розробник №1** | **Backend & DevOps Lead** | [dev-1-backend-devops.md](dev-1-backend-devops.md) | Геопошук (`lat_min/max`, `lng_min/max`), поля 360° та `hotspots` у `Property3DImage`, чат (`Conversation`, `Message`), Celery + Redis сповіщення (Email / Telegram Webhook) | REST/WS API для карти, панорамних точок переходу, месенджера та асинхронної розсилки сповіщень |
| **Розробник №2** | **Frontend Lead** | [dev-2-frontend.md](dev-2-frontend.md) | Мапа житла (Leaflet / OpenStreetMap) на `/search`, 360° Equirectangular переглядач (Pannellum / Three.js) із хотспотами, сторінка/віджет чату `/messages`, центр сповіщень | Інтерактивна карта з ціновими пінами, 360° віртуальний тур із переходами між кімнатами, чат у реальному часі |
| **Дизайнер №1** | **3D Designer (3ds Max)** | [designers-collaboration.md](../team/designers-collaboration.md) | Рендер сферичних камер `Spherical 360°` (Corona/V-Ray, співвідношення 2:1, напр. `4096×2048` WebP) | Комплекти equirectangular 360° панорам для інтерактивного туру |

---

## 🔄 Архітектура взаємодії у Фазі 5

```mermaid
graph TD
    subgraph D1 ["1. Розробник №1 (Backend & DevOps) — ЗЛИВАЄТЬСЯ ПЕРШИМ"]
        Geo_Filter["Geo-пошук у PropertyFilter<br/>(bounding box карти + координати у Property)"]
        Tour_360["Property3DImage: is_360_panorama + hotspots JSON"]
        Chat_API["Моделі Conversation & Message<br/>(/api/conversations/, unread_count)"]
        Celery_Notify["Celery + Redis: Email / Telegram сповіщення<br/>про нові бронювання та повідомлення"]
    end

    subgraph D2 ["2. Розробник №2 (Frontend Lead) — ЗЛИВАЄТЬСЯ ДРУГИМ"]
        Map_View["Leaflet Map на /search (кластери, цінові маркери, синхронізація меж)"]
        Viewer_360["360° Панорамний плеєр (Pannellum / Three.js) із хотспотами"]
        Chat_UI["Сторінка /messages: діалоги Гість ↔ Власник"]
        Notif_Bell["Дзвіночок сповіщень у Header + налаштування"]
    end

    Geo_Filter --> Map_View
    Tour_360 --> Viewer_360
    Chat_API --> Chat_UI
    Celery_Notify --> Notif_Bell
```

---

## 🌿 Регламент роботи з Git у Фазі 5

- **Розробник №1**: `feature/phase5-backend-geo-chat-notifications`
- **Розробник №2**: `feature/phase5-frontend-map-360-chat`
- Порядок злиття залишається двокроковим: спочатку **PR №1 (Backend)** після перевірки [`docs/phase-5/api-tests.http`](api-tests.http), потім **PR №2 (Frontend)** після наскрізного **Sprint 5 Smoke Test**.

---

## 🧪 Спільний інтеграційний тест (Sprint 5 Smoke Test)

1. Відкрити `/search`, увімкнути режим **«Показати на карті»**, перемістити область карти (наприклад, на Львів) ➔ список карток оновлюється за координатами `lat_min/max`, `lng_min/max`.
2. Відкрити об'єкт із 360° панорамами ➔ покрутити огляд на 360°, натиснути хотспот переходу в іншу кімнату (наприклад, «Вітальня» ➔ «Кухня»).
3. Натиснути **«Написати власнику»** на сторінці житла ➔ надіслати повідомлення ➔ увійти під власником і відповісти в `/messages`.
4. Оформити тестове бронювання ➔ перевірити в логах Celery/воркера відправку сповіщення та появу події в центрі сповіщень.

---

## ✅ Критерій готовності (Definition of Done) Фази 5

- [ ] Пошук на `/search` підтримує режим карти (Leaflet) і фільтрацію за видимою областю.
- [ ] `Property3DGallery` вміє перемикатися в інтерактивний 360° режим для equirectangular рендерів з 3ds Max.
- [ ] Працює обмін повідомленнями між гостем і власником (`/api/conversations/` та `/messages`).
- [ ] Налаштовані асинхронні фонові задачі (Celery + Redis) для сповіщень про бронювання.
