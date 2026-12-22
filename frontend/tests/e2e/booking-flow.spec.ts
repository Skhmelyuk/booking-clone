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
  await page.getByRole('button', { name: 'На весь екран' }).click();
  await expect(page.locator('.gallery.expanded')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.gallery.expanded')).toHaveCount(0);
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

test('host can review a new listing and return to edit before submitting', async ({ page }) => {
  await login(page, 'owner');
  await page.goto('/owner');
  await page.getByRole('button', { name: 'Додати помешкання' }).click();
  const form = page.locator('form.listing');
  const next = form.getByRole('button', { name: 'Далі' });
  const title = 'Студія в центрі';
  await form.locator('[name=title]').fill(title);
  await next.click();
  await expect(form.locator('.pin-map')).toBeVisible();
  await form.locator('[name=address]').fill('вул. Центральна, 10');
  await next.click();
  await form.locator('[name=description]').fill('Затишне помешкання для двох');
  await next.click();
  await expect(form.locator('.review-listing')).toContainText(title);
  await form.locator('.steps button').first().click();
  await expect(form.locator('[name=title]')).toHaveValue(title);
});

test('HOMIQ home fits phone, tablet and desktop with working photos', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.stay-card').first()).toBeVisible();
  for (const width of [320, 360, 390, 768, 820, 1090, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      String(width),
    ).toBeLessThanOrEqual(width);
  }
  for (const img of await page.locator('.hero img,.cover img').all()) {
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
  }
});

test('more than one panorama in the same room stays selectable', async ({ page }) => {
  await page.goto('/');
  const listing = page.getByRole('link', { name: /Сучасна 3D/ }).first();
  const href = await listing.getAttribute('href');
  // The demo has one panorama per room. Extend only this response, never the stored listing.
  await page.route('**/api' + href + '/', async (route) => {
    const response = await route.fetch();
    const json = await response.json();
    const tour = json.images_3d.find((item: { is_360_panorama: boolean }) => item.is_360_panorama);
    json.images_3d.push({ ...tour, id: 'alternate-tour', camera_angle: 'Другий ракурс' });
    await route.fulfill({ response, json });
  });
  await listing.click();
  await page.getByRole('button', { name: '360°', exact: true }).click();
  await page.getByRole('button', { name: '360° · 2' }).click();
  await expect(page.locator('.gallery-label')).toContainText('Другий ракурс');
});

test('mobile account switcher keeps focus inside the dialog and closes on Escape', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Увійти' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Реєстрація', exact: true }).click();
  await dialog.getByRole('combobox').selectOption('OWNER');
  await dialog.getByRole('button', { name: 'Закрити' }).focus();
  await page.keyboard.press('Shift+Tab');
  await expect.poll(() => dialog.evaluate((el) => el.contains(document.activeElement))).toBeTruthy();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
});
