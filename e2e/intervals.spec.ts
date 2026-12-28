import { expect, type Page, test } from '@playwright/test';

const problems = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const list: string[] = [];
  problems.set(page, list);
  page.on('console', (m) => m.type() === 'error' && list.push(m.text()));
  page.on('pageerror', (e) => list.push(e.message));
  await page.clock.install({ time: new Date('2026-12-28T10:00:00') });
});
test.afterEach(({ page }) => expect(problems.get(page)).toEqual([]));

const btn = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const stage = (page: Page) => page.getByTestId('interval-stage');
const time = (page: Page) => page.getByTestId('interval-time');

test('type seconds, start, finish, find it in the list and history', async ({ page }) => {
  await page.goto('/training');
  await page.getByRole('link', { name: /Мої інтервали/ }).click();
  await btn(page, 'Новий інтервал').click();
  await page.getByLabel('Робота, секунди').fill('7');
  await page.getByLabel('Відпочинок, секунди').fill('4');
  await page.getByLabel('Повтори', { exact: true }).fill('2');
  await expect(page.getByTestId('total')).toHaveText('0:28');
  await btn(page, 'Почати').click();
  await expect(stage(page)).toHaveAttribute('data-kind', 'ready');
  await page.clock.runFor(10_200);
  await expect(stage(page)).toHaveAttribute('data-kind', 'work');
  await expect(time(page)).toHaveText('7');
  await page.clock.runFor(7000);
  await expect(stage(page)).toHaveAttribute('data-kind', 'rest');
  await btn(page, 'Пауза').click();
  await page.clock.runFor(60_000);
  await expect(stage(page)).toHaveAttribute('data-kind', 'rest');
  await btn(page, 'Продовжити').click();
  await page.clock.runFor(11_500);
  await expect(page.getByTestId('interval-finished')).toContainText('2 / 2');
  await expect(page.getByTestId('interval-finished')).toContainText('0:28');
  await btn(page, 'До списку').click();
  await expect(btn(page, 'Почати: 7 / 4')).toBeVisible();
  await expect(page.getByText('2 з 2')).toBeVisible();
});

test('buttons, holding, the ruler and wrong input', async ({ page }) => {
  await page.goto('/intervals/new');
  const work = page.getByLabel('Робота, секунди');
  await work.fill('47');
  await btn(page, 'Робота: більше').click();
  await expect(work).toHaveValue('50');
  const more = (await btn(page, 'Робота: більше').boundingBox())!;
  await page.mouse.move(more.x + 20, more.y + 20);
  await page.mouse.down();
  await page.clock.runFor(1500);
  await page.mouse.up();
  expect(Number(await work.inputValue())).toBeGreaterThan(65);
  await work.fill('0');
  await expect(page.getByText('Введи від 1 до 3600')).toBeVisible();
  await work.blur();
  expect(Number(await work.inputValue())).toBeGreaterThan(65);
  await work.fill('30');
  const dial = (await page.getByTestId('dial').first().boundingBox())!;
  await page.mouse.move(dial.x + 200, dial.y + 20);
  await page.mouse.down();
  await page.mouse.move(dial.x + 130, dial.y + 20, { steps: 7 });
  await page.mouse.up();
  await expect(work).toHaveValue('37');
});

test('mixed parts with an open one: reorder, name, button, skip and early finish', async ({ page }) => {
  await page.goto('/intervals/new');
  await page.getByRole('radio', { name: 'Різні' }).click();
  await btn(page, /Відрізок без часу/).click();
  const parts = page.getByTestId('part');
  await expect(parts).toHaveCount(3);
  await btn(page, 'До кнопки: налаштувати').click();
  await page.getByLabel('Назва відрізка').fill('400 м');
  await btn(page, 'Вище').click();
  await btn(page, 'Вище').click();
  await expect(parts.first()).toContainText('400 м');
  await btn(page, 'Почати').click();
  await expect(stage(page)).toBeVisible();
  await page.clock.runFor(10_200);
  await expect(stage(page)).toHaveAttribute('data-kind', 'open');
  await page.clock.runFor(75_000);
  await expect(time(page)).toHaveText('1:15');
  await btn(page, 'Готово, далі').click();
  await expect(stage(page)).toHaveAttribute('data-kind', 'work');
  await btn(page, 'Наступний відрізок').click();
  await expect(stage(page)).toHaveAttribute('data-kind', 'rest');
  await btn(page, 'Завершити').click();
  await expect(page.getByText('Виконано 1 з 2.')).toBeVisible();
  await btn(page, 'Завершити й зберегти').click();
  await expect(page.getByTestId('interval-finished')).toContainText('1 / 2');
});

test('a sample stays unchanged, unsaved changes are asked about, copy and delete work', async ({ page }) => {
  await page.goto('/intervals');
  await page.getByRole('link', { name: 'Змінити: Табата' }).click();
  await btn(page, 'Повтори: більше').click();
  await btn(page, 'Назад').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Зберегти', exact: true }).click();
  await expect(page.getByText('повторів: 9')).toBeVisible();
  await expect(page.getByText('повторів: 8')).toBeVisible();
  await page.getByRole('link', { name: 'Змінити: 0:20' }).or(page.getByRole('link', { name: 'Змінити: 20 / 10' })).click();
  await btn(page, 'Створити копію').click();
  await expect(page.getByText('повторів: 9')).toHaveCount(2);
  await page.getByRole('link', { name: /копія/ }).click();
  await btn(page, 'Видалити').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Видалити', exact: true }).click();
  await expect(page.getByText('повторів: 9')).toHaveCount(1);
});

test('a reloaded timer waits for a tap', async ({ page }) => {
  await page.goto('/intervals-run/sample-tabata');
  await page.clock.runFor(3000);
  await expect(time(page)).toHaveText('10');
  await btn(page, 'Почати').click();
  await page.clock.runFor(3000);
  await expect(time(page)).toHaveText('7');
});

test('fits every width', async ({ page }) => {
  for (const [width, height] of [[320, 568], [375, 812], [768, 1024], [1024, 768], [1440, 900], [740, 340]] as const) {
    await page.setViewportSize({ width, height });
    for (const path of ['/intervals', '/intervals/edit/sample-pyramid', '/intervals/new', '/intervals-run/sample-4x4']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} ${width}`).toBeLessThanOrEqual(0);
    }
  }
});
