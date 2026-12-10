# Інструкція для Розробника №2: Frontend Lead
## Фаза 4: Полірування UI, Гістограма відгуків, Lazy-loading 3D, Error Boundaries та Design QA

---

> **Паспорт ролі:**
> - **Спеціалізація:** Frontend Lead / Client Application Developer
> - **Стек:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, React Router v6
> - **Термін виконання:** Тиждень 4 (Фаза 4)
> - **Головний результат:** Фінальне шліфування інтерфейсу перед захистом: гістограма оцінок і відповіді власника у відгуках, відображення статусу модерації у кабінеті власника, глобальний `ErrorBoundary`, оптимізація Core Web Vitals (`React.lazy`, `loading="lazy"`), Design QA.

---

## 1. Мета та очікувані артефакти Фази 4

1. **Гістограма рейтингу та відповіді власника (`PropertyDetail.tsx`)**:
   - Бейдж *«Підтверджене проживання»* (`is_verified_stay`) біля відгуків гостей, які реально завершили поїздку.
   - Блок відповіді орендодавця під відгуком та форма швидкої відповіді у `/owner` або прямо на сторінці об'єкта.
   - Кнопка *«Залишити відгук»* у кабінеті гостя (`/cabinet`) біля минулих бронювань (`COMPLETED`).
2. **Статус модерації в кабінеті власника (`OwnerCabinet.tsx`)**:
   - Кольорові бейджі `На модерації`, `Схвалено`, `Відхилено` (з відображенням коментаря модератора `moderation_note`).
3. **Надійність та Empty States (`src/components/common/`)**:
   - `ErrorBoundary.tsx` навколо `<Routes>` у `App.tsx` із кнопкою перезавантаження та повернення на головну.
   - Уніфікований `EmptyState.tsx` для порожніх результатів пошуку, бронювань, обраного та відгуків.
   - Валідація розміру файлу ($\le 2\text{ MB}$) і прев'ю перед завантаженням 3D-рендеру в `/owner`.
4. **Оптимізація продуктивності (Performance & LCP)**:
   - Перевести сторінки (`Search`, `PropertyDetail`, `Booking`, `GuestCabinet`, `OwnerCabinet`) на `React.lazy` + `<Suspense>` у `App.tsx`.
   - Додати `loading="lazy"` та `decoding="async"` на картки каталогу й мініатюри в 3D-галереї.
5. **Фінальний Design QA із Дизайнерами №1–3**:
   - Завантажити фінальні WebP-рендери з Autodesk 3ds Max та векторний логотип у `Header`.
   - Перевірити контрастність текстів (WCAG AA), відступи та відображення на `375px` (Mobile), `768px` (Tablet) і `1440px` (Desktop).

---

## 2. Покроковий план реалізації

```mermaid
graph TD
    A[Крок 1: Гілка feature/phase4-frontend-qa-and-polish] --> B[Крок 2: ErrorBoundary та EmptyState компоненти]
    B --> C[Крок 3: Верифіковані відгуки та owner_reply]
    C --> D[Крок 4: Статус модерації + прев'ю завантаження 3D у /owner]
    D --> E[Крок 5: React.lazy code-splitting та lazy-loading зображень]
    E --> F[Крок 6: Design QA, Lighthouse аудит та PR #2]
```

---

### Крок 1. Підготовка робочої гілки
```bash
cd /home/skmelyuk/Documents/projects/Booking/booking-clone
git checkout main && git pull origin main
git checkout -b feature/phase4-frontend-qa-and-polish
```

### Крок 2. Надійність UI (`ErrorBoundary.tsx` та `EmptyState.tsx`)
- Створіть класовий компонент `frontend/src/components/common/ErrorBoundary.tsx`, який перехоплює непередбачені помилки рендерингу React і показує дружній екран відновлення.
- Винесіть повторювані порожні стани у `frontend/src/components/common/EmptyState.tsx` з іконкою, заголовком, описом та опціональною кнопкою дії.

### Крок 3. Оновлення типів і UX відгуків
- Оновіть `ReviewDTO` у `propertiesApi.ts`: додайте `is_verified_stay`, `owner_reply`, `owner_replied_at`.
- Додайте метод `replyToReview(reviewId, replyText)` (`PATCH /api/reviews/${reviewId}/reply/`).
- У `PropertyDetail.tsx` відображайте бейдж *«Перевірене бронювання»* та візуальний розподіл оцінок.

### Крок 4. Code-splitting та фінальний чек-лист перед захистом
- Замініть статичні імпорти другорядних сторінок у `App.tsx` на `lazy(() => import('./pages/...'))` із `<Suspense fallback={...}>`.
- Перевірте `npm run build` (зменшення розміру початкового JS-бандлу) і проведіть репетицію 5-хвилинного демо-сценарію для захисту.
