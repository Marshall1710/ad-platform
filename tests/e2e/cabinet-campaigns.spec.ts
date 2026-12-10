import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { localConfig } from '../../scripts/local-config.mjs';

const base = process.env.CABINET_TEST_URL?.replace(/\/$/, '') ?? new URL(localConfig.urls.cabinet).origin;
const banner = join(mkdtempSync(join(tmpdir(), 'cabinet-banner-')), 'banner.png');

test.beforeAll(async () => {
  writeFileSync(banner, await sharp({
    create: { width: 300, height: 250, channels: 3, background: { r: 30, g: 90, b: 180 } },
  }).png().toBuffer());
});

function createOperatorAdmin(email: string, password: string) {
  execFileSync(process.execPath, [
    '--import', 'tsx',
    '--input-type=module',
    '-e',
    'import { createAdmin } from "./apps/cabinet/src/lib/create-admin.ts"; await createAdmin(process.argv[1], process.argv[2], process.argv[3], process.argv[4]);',
    email,
    password,
    'Ольга',
    'Орлова',
  ], {
    env: {
      ...process.env,
      DATABASE_URL: `postgresql://cabinet:cabinet_local@${localConfig.host}:${localConfig.ports.cabinetDb}/cabinet`,
      BETTER_AUTH_URL: base,
      BETTER_AUTH_SECRET: process.env.AUTH_SECRET,
    },
  });
}

async function submitCredentials(page: import('@playwright/test').Page, button: string) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await page.getByRole('button', { name: button }).click();
    const outcome = await Promise.race([
      page.waitForURL(/\/cabinet$/, { timeout: 8_000 }).then(() => 'ok' as const),
      page.getByText('Слишком много попыток').waitFor({ timeout: 8_000 }).then(() => 'limited' as const),
    ]).catch(() => 'other' as const);
    if (outcome !== 'limited') return;
    await page.waitForTimeout(11_000);
  }
}

async function register(page: import('@playwright/test').Page, email: string) {
  await page.goto(`${base}/register`);
  await page.getByLabel('Имя').fill('Анна');
  await page.getByLabel('Фамилия').fill('Смирнова');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Пароль').fill('password-123');
  await submitCredentials(page, 'Зарегистрироваться');
  await expect(page).toHaveURL(`${base}/cabinet`);
}

async function login(page: import('@playwright/test').Page, email: string) {
  await page.goto(`${base}/login`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Пароль').fill('password-123');
  await submitCredentials(page, 'Войти');
  await expect(page).toHaveURL(`${base}/cabinet`);
}

async function prepareActiveCampaign(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Создать кампанию' }).click();
  await page.getByLabel('Название').fill('Тестовая кампания');
  await page.getByRole('button', { name: 'Создать', exact: true }).click();
  await expect(page).toHaveURL(/\/cabinet\/campaigns\//);
  await expect(page.getByText('На паузе', { exact: true })).toBeVisible();
  const campaignUrl = page.url();
  await page.reload();
  await expect(page.getByText('На паузе', { exact: true })).toBeVisible();
  await page.getByLabel('Ставка, USD').fill('1.500');
  await page.getByRole('button', { name: 'Обновить' }).click();
  await expect(page.getByRole('status')).toHaveText('Настройки сохранены.');
  await page.getByLabel('Изображение').setInputFiles(banner);
  await expect(page.getByRole('img', { name: 'Предпросмотр баннера 300×250' })).toBeVisible();
  await page.getByLabel('Ссылка перехода').fill('https://example.com/landing');
  await page.getByRole('button', { name: 'Сохранить креатив' }).click();
  await expect(page.getByRole('img', { name: 'Текущий креатив' })).toBeVisible();
  await page.getByRole('button', { name: 'Включить' }).click();
  await expect(page.getByText('Активна', { exact: true })).toBeVisible();
  return campaignUrl;
}

test('advertiser creates, activates and edits a campaign on a narrow screen', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const email = `campaign-${Date.now()}@example.com`;
  await register(page, email);
  await expect(page.getByRole('heading', { name: 'Пользователи' })).toHaveCount(0);
  const campaignUrl = await prepareActiveCampaign(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  expect(overflow).toBe(false);
  await page.getByLabel('Ставка, USD').fill('2.000');
  await page.getByRole('button', { name: 'Обновить' }).click();
  await expect(page.getByRole('status')).toHaveText('Настройки сохранены.');
  await expect(page.getByText('Активна', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Категория трафика')).toBeDisabled();
  await page.reload();
  await expect(page.getByLabel('Ставка, USD')).toHaveValue('2.000');
  await expect(page).toHaveURL(campaignUrl);
});

test('saving either campaign form preserves and can later save the other draft', async ({ page }) => {
  test.setTimeout(90_000);
  await register(page, `drafts-${Date.now()}@example.com`);
  await page.getByRole('button', { name: 'Создать кампанию' }).click();
  await page.getByLabel('Название').fill('Кампания с двумя черновиками');
  await page.getByRole('button', { name: 'Создать', exact: true }).click();
  await expect(page).toHaveURL(/\/cabinet\/campaigns\//);
  await page.reload();
  const bid = page.getByLabel('Ставка, USD');
  const creativeName = page.getByLabel('Название креатива');
  const clickUrl = page.getByLabel('Ссылка перехода');
  const update = page.getByRole('button', { name: 'Обновить' });
  const saveCreative = page.getByRole('button', { name: 'Сохранить креатив' });
  const settingsForm = page.locator('form').filter({ has: update });
  const creativeForm = page.locator('form').filter({ has: saveCreative });
  const draft = 'Есть несохранённые изменения';

  await page.getByLabel('Изображение').setInputFiles(banner);
  await creativeName.fill('  Первый баннер  ');
  await clickUrl.fill('https://example.com/draft');
  await bid.fill('1,250');
  await update.click();
  await expect(bid).toHaveValue('1.250');
  await expect(page.getByRole('img', { name: 'Предпросмотр баннера 300×250' })).toBeVisible();
  await expect(creativeName).toHaveValue('  Первый баннер  ');
  await expect(clickUrl).toHaveValue('https://example.com/draft');
  await expect(creativeForm.getByText(draft)).toBeVisible();
  await expect(settingsForm.getByText(draft)).toHaveCount(0);

  await bid.fill('2,000');
  await saveCreative.click();
  await expect(creativeName).toHaveValue('Первый баннер');
  await expect(page.getByRole('img', { name: 'Текущий креатив' })).toBeVisible();
  await expect(bid).toHaveValue('2,000');
  await expect(settingsForm.getByText(draft)).toBeVisible();
  await expect(creativeForm.getByText(draft)).toHaveCount(0);

  await update.click();
  await expect(bid).toHaveValue('2.000');
  await page.reload();
  await expect(bid).toHaveValue('2.000');
  await expect(creativeName).toHaveValue('Первый баннер');
  await expect(clickUrl).toHaveValue('https://example.com/draft');
  await expect(page.getByRole('img', { name: 'Текущий креатив' })).toBeVisible();
});

test('administrator pauses a campaign and the owner resumes it before deletion', async ({ page }) => {
  test.setTimeout(120_000);
  const email = `managed-${Date.now()}@example.com`;
  const adminEmail = `admin-${Date.now()}@example.com`;
  await register(page, email);
  const campaignUrl = await prepareActiveCampaign(page);
  await page.getByRole('button', { name: 'Выйти' }).click();
  createOperatorAdmin(adminEmail, 'password-123');
  await login(page, adminEmail);
  await expect(page.getByRole('heading', { name: 'Пользователи' })).toBeVisible();
  await page.getByRole('link', { name: new RegExp(email) }).click();
  await expect(page.getByText(email)).toBeVisible();
  await page.getByRole('link', { name: 'Тестовая кампания' }).click();
  await expect(page).toHaveURL(campaignUrl);
  await page.getByRole('button', { name: 'Поставить кампанию на паузу' }).click();
  await expect(page.getByText('На паузе', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Выйти' }).click();
  await login(page, email);
  await page.goto(campaignUrl);
  await expect(page.getByText('На паузе', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Включить' }).click();
  await expect(page.getByText('Активна', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Выйти' }).click();
  await login(page, adminEmail);
  await page.goto(campaignUrl);
  await page.getByRole('button', { name: 'Поставить кампанию на паузу' }).click();
  await expect(page.getByText('На паузе', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Удалить', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Кампаний пока нет' })).toBeVisible();
  await page.goto(campaignUrl);
  await expect(page.getByRole('heading', { name: 'Кампания не найдена' })).toBeVisible();
});

test('editor header, targeting summary and creative controls follow the agreed layout', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await register(page, `layout-${Date.now()}@example.com`);
  await page.getByRole('button', { name: 'Создать кампанию' }).click();
  const category = page.getByRole('dialog').getByLabel('Категория трафика');
  await category.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.getByRole('dialog').getByLabel('Модель оплаты').selectOption('CPM');
  await page.getByLabel('Название').fill('Кампания оформления');
  await page.getByRole('button', { name: 'Создать', exact: true }).click();
  await expect(page).toHaveURL(/\/cabinet\/campaigns\//);

  const back = page.getByRole('link', { name: 'К списку кампаний' });
  await expect.soft(back.locator('svg')).toBeVisible();
  const header = page.locator('.detail-head');
  await expect.soft(header.getByRole('heading', { name: 'Кампания оформления' })).toBeVisible();
  await expect.soft(header.getByText('На паузе', { exact: true })).toBeVisible();
  await expect.soft(header.getByRole('button', { name: 'Включить кампанию' })).toBeVisible();
  await expect.soft(header.getByRole('button', { name: 'Удалить' })).toBeVisible();

  const countriesSummary = page.locator('summary', { hasText: 'Страны · Все' });
  const devicesSummary = page.locator('summary', { hasText: 'Устройства · Все' });
  await expect(countriesSummary).toBeVisible();
  await expect(devicesSummary).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'США (US)' })).toBeHidden();
  await countriesSummary.click();
  await page.getByRole('checkbox', { name: 'США (US)' }).check();
  await page.getByRole('checkbox', { name: 'Канада (CA)' }).check();
  await expect(page.locator('summary', { hasText: 'Страны · US, CA' })).toBeVisible();

  const styledSelect = await page.evaluate(() => [...document.styleSheets].some((sheet) => {
    try {
      return [...sheet.cssRules].some((rule) => rule.cssText.includes('::picker(select)') && rule.cssText.includes('base-select'));
    } catch {
      return false;
    }
  }));
  expect.soft(styledSelect, 'styled open select rules').toBe(true);
  const fileButton = await page.locator('input[type="file"]').evaluate((element) => {
    const style = getComputedStyle(element, '::file-selector-button');
    return { radius: style.borderRadius, weight: style.fontWeight };
  });
  expect.soft(fileButton).toEqual({ radius: '7px', weight: '600' });

  const creativeOrder = await page.locator('form').nth(1).evaluate((form) => {
    const nodes = [...form.querySelectorAll('.creative-preview, #creative-image, #creative-name, #click-url, button')]
      .map((node) => node.id || node.className);
    return nodes;
  });
  expect.soft(creativeOrder.indexOf('creative-preview')).toBeLessThan(creativeOrder.indexOf('creative-image'));
  expect.soft(creativeOrder.indexOf('creative-image')).toBeLessThan(creativeOrder.indexOf('creative-name'));
  expect.soft(creativeOrder.indexOf('creative-name')).toBeLessThan(creativeOrder.indexOf('click-url'));
  await expect.soft(page.getByRole('button', { name: 'Сохранить креатив' })).toBeVisible();
});

test('another advertiser cannot open a campaign by its address', async ({ page }) => {
  test.setTimeout(90_000);
  const owner = `hidden-${Date.now()}@example.com`;
  const other = `outsider-${Date.now()}@example.com`;
  await register(page, owner);
  await page.getByRole('button', { name: 'Создать кампанию' }).click();
  await page.getByLabel('Название').fill('Скрытая кампания');
  await page.getByRole('button', { name: 'Создать', exact: true }).click();
  await expect(page).toHaveURL(/\/cabinet\/campaigns\//);
  const campaignUrl = page.url();
  await page.getByRole('button', { name: 'Выйти' }).click();
  await register(page, other);
  await page.goto(campaignUrl);
  await expect(page.getByRole('heading', { name: 'Кампания не найдена' })).toBeVisible();
  await page.goto(`${base}/cabinet`);
  await expect(page.getByRole('heading', { name: 'Пользователи' })).toHaveCount(0);
});
