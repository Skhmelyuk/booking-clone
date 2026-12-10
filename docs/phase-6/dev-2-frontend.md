# Інструкція для Розробника №2: Frontend Lead
## Фаза 6: Sandbox-оплата (Stripe/LiqPay), Мультимовність (i18n), Мультивалютність та Playwright E2E

---

> **Паспорт ролі:**
> - **Спеціалізація:** Frontend Lead / Client Application Developer
> - **Стек:** React 18, TypeScript, `@stripe/react-stripe-js` / `react-i18next`, Playwright, Tailwind CSS
> - **Термін виконання:** Масштабування та реліз (Фаза 6)
> - **Головний результат:** Інтеграція реальної Sandbox-форми оплати, перемикач мов `UA / EN` та валют `UAH / EUR / USD`, динамічні SEO-теги та автоматизовані браузерні E2E-тести на Playwright.

---

## 1. Мета та очікувані артефакти Фази 6

1. **Інтеграція Sandbox-оплати (`Booking.tsx`)**:
   - Виклик `POST /api/payments/create-intent/` для отримання `client_secret` (Stripe) або форми переадресації (LiqPay), з автоматичним поверненням на `/booking/status/:id`.
   - Підтримка режиму `VITE_PAYMENT_PROVIDER=mock|stripe` для зручної локальної розробки без ключів.
2. **Мультимовність (`react-i18next`) та мультивалютність**:
   - Словники перекладів `src/locales/uk.json` та `src/locales/en.json` з перемикачем у `Header.tsx`.
   - Контекст валюти (`UAH`, `EUR`, `USD`) із перерахунком усіх цін на картках, у фільтрах і калькуляторі бронювання.
3. **E2E тестування у браузері (`frontend/tests/e2e/`)**:
   - Автоматичні тести Playwright (`booking-flow.spec.ts`), які проганяють:
     1. Завантаження головної та статус `API: Online`.
     2. Авторизацію користувача.
     3. Пошук і відкриття 3D-галереї.
     4. Бронювання, перевірку відмови тестової картки та скасування бронювання в `/cabinet`.
4. **SEO та OpenGraph метадані**:
   - Динамічний `document.title` та мета-теги на сторінках каталогу і конкретного помешкання.

---

## 2. Покроковий план реалізації

```mermaid
graph TD
    A[Крок 1: Гілка feature/phase6-frontend-prod-payments-i18n] --> B[Крок 2: Налаштування react-i18next uk/en + перемикач валюти]
    B --> C[Крок 3: Stripe Elements / Sandbox Checkout у Booking.tsx]
    C --> D[Крок 4: Налаштування Playwright та написання E2E тестів]
    D --> E[Крок 5: Підключення до CI/CD та фінальний реліз]
```

---

### Крок 1. Встановлення залежностей
```bash
cd frontend
npm install i18next react-i18next @stripe/stripe-js @stripe/react-stripe-js
npm install -D @playwright/test
```

### Крок 2. Запуск E2E тестів локально та в CI
```bash
npx playwright install chromium
npx playwright test
```
Переконайтеся, що перед запуском E2E піднято тестовий бекенд із виконаним `seed_data`, а всі локатори використовують доступні ролі та семантичні елементи (`getByRole`, `getByPlaceholder`).
