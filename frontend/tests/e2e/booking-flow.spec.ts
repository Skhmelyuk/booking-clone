import { test, expect, type Page } from '@playwright/test';
const date = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
async function login(page: Page, role = 'user') {
  await page.goto('/');
  await expect(page.getByText('API: Online')).toBeVisible();
  await page.getByRole('button', { name: 'Увійти' }).click();
  await page.getByPlaceholder('Email').fill(role + '@booking3d.com');
  await page.getByPlaceholder('Пароль').fill(role + '12345');
  await page.locator('form button[type=submit]').click();
  await expect(page.getByRole('button', { name: 'Вийти' })).toBeVisible();
}
test('search → room → declined card → booking → cancellation', async ({ page }) => {
  await login(page, 'guest');
  await page.getByPlaceholder('Місто або країна').fill('Київ');
  await page.locator('[name=check_in]').fill(date(40));
  await page.locator('[name=check_out]').fill(date(45));
  await page.locator('[name=guests]').fill('3');
  await page.getByRole('button', { name: 'Знайти' }).click();
  await page
    .getByRole('link', { name: /Панорамний люкс/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Спальня' }).click();
  await expect(page.locator('input[type=date]').first()).toHaveValue(date(40));
  await expect(page.getByRole('spinbutton').first()).toHaveValue('3');
  await page.getByRole('button', { name: 'Забронювати' }).click();
  await page.locator('select[name=result]').selectOption('fail');
  await page.getByRole('button', { name: 'Підтвердити бронювання' }).click();
  await expect(page.getByRole('alert')).toContainText('відхилено');
  await page.locator('select[name=result]').selectOption('ok');
  await page.getByRole('button', { name: 'Підтвердити бронювання' }).click();
  await expect(page.getByRole('heading', { name: 'Бронювання підтверджено' })).toBeVisible();
  await page.locator('main').getByText('Мої бронювання').click();
  const booking = page.locator('main .panel').filter({ hasText: date(40) });
  await booking.getByText('Скасувати бронювання').click();
  await booking.getByText('Підтвердити скасування').click();
  await expect(page.getByText('Бронювання скасовано', { exact: false }).first()).toBeVisible();
});
test('map, panorama, language and retained session', async ({ page }) => {
  await login(page);
  await page.reload();
  await expect(page.getByText('Вийти')).toBeVisible();
  await page.getByRole('link', { name: 'Львів', exact: true }).click();
  await page.getByRole('button', { name: 'Карта' }).click();
  await expect(page.locator('.leaflet-marker-icon').first()).toBeVisible();
  await page
    .getByRole('link', { name: /Сучасна 3D/ })
    .first()
    .click();
  await page.getByRole('button', { name: '360°' }).click();
  await expect(page.locator('.pnlm-hotspot').first()).toBeVisible({ timeout: 15000 });
  await page.locator('.pnlm-hotspot').first().click();
  await expect(page.getByText(/Спальня · 360/)).toBeVisible();
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await page.getByLabel('Currency').selectOption('EUR');
  await expect(page.getByText(/€.*night/)).toBeVisible();
  for (const width of [375, 390, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
test('host opens editing, image upload and availability', async ({ page }) => {
  await login(page, 'owner');
  await page.locator('nav').getByText('Власник').click();
  await page.getByRole('button', { name: 'Редагувати' }).first().click();
  await expect(page.getByText('Фото й 3D')).toBeVisible();
  await expect(page.getByText('Закрити дати')).toBeVisible();
  await expect(page.getByText('Надіслати на модерацію')).toBeVisible();
});
test('all results on map and new destination', async ({ page }) => {
  await page.goto('/search');
  await page.getByRole('button', { name: 'Карта' }).click();
  await expect(page.locator('.leaflet-marker-icon')).toHaveCount(12);
  await page.getByPlaceholder('Місто або країна').fill('Lviv');
  await page.getByRole('button', { name: 'Знайти' }).click();
  await expect(page.locator('.leaflet-marker-icon')).toHaveCount(2);
  await expect(page.getByRole('link', { name: /Сучасна 3D/ }).first()).toBeVisible();
});
test('guest and owner exchange messages and receive a notice', async ({ page, browser, baseURL }) => {
  await login(page);
  await page
    .getByRole('link', { name: /Сучасна 3D/ })
    .first()
    .click();
  await page.getByRole('button', { name: /Зв’язатися з власником/ }).click();
  const message = 'Чи можливий ранковий заїзд?';
  const send = async (p: Page, s: string) => {
    await p.locator('[name=message]').fill(s);
    await p.getByRole('button', { name: 'Надіслати' }).click();
    await expect(p.getByRole('log')).toContainText(s);
  };
  await send(page, message);
  const owner = await browser.newPage({ baseURL, viewport: { width: 1440, height: 960 } });
  try {
    await login(owner, 'owner');
    await owner.getByRole('button', { name: 'Сповіщення' }).click();
    await expect(owner.getByRole('link', { name: /Нове повідомлення.*Сучасна/ }).first()).toBeVisible({
      timeout: 15000,
    });
    await owner
      .getByRole('link', { name: /Нове повідомлення.*Сучасна/ })
      .first()
      .click();
    await expect(owner.getByRole('log')).toContainText(message);
    const reply = 'Так, будемо чекати на вас з 10:00.';
    await send(owner, reply);
    await expect(page.getByRole('log')).toContainText(reply, { timeout: 12000 });
  } finally {
    await owner.close();
  }
});

test('administrator can access moderation and local Swagger', async ({ page }) => {
  await page.goto('/admin/');
  await page.locator('#id_username').fill('admin@booking3d.com');
  await page.locator('#id_password').fill('admin12345');
  await page.locator('[type=submit]').click();
  await expect(page.locator('a[href="/admin/properties/property/"]').first()).toBeVisible();
  await page.goto('/admin/properties/property/');
  await expect(page.locator('#result_list')).toBeVisible();
  await page.goto('/api/docs/');
  await expect(page.locator('.swagger-ui .info')).toContainText('Booking 3D Clone REST API', {
    timeout: 15000,
  });
});
