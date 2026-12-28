import { expect, type Page, test } from '@playwright/test';
import { EXERCISE_IDS } from '../src/types';
import { asFile, backupFile } from './backup';
import { play } from './play';

/** Every test also fails on any console error or crashed script. */
const problems = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const list: string[] = [];
  problems.set(page, list);
  page.on('console', (m) => m.type() === 'error' && list.push(m.text()));
  page.on('pageerror', (e) => list.push(e.message));
});
test.afterEach(({ page }) => expect(problems.get(page)).toEqual([]));

async function restore(page: Page) {
  await page.goto('/profile');
  await page.locator('input[type=file]').setInputFiles(asFile(backupFile()));
  await page.getByRole('button', { name: 'Імпортувати', exact: true }).click();
  await expect(page.getByText('Імпортовано результатів: 24')).toBeVisible();
}
const shortSettings = (page: Page, id: string, s: object) => page.addInitScript(([k, v]) => localStorage.setItem(k!, v!), [`nf:settings:${id}`, JSON.stringify(s)]);

test('first visit: name, four tabs, empty statistics', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox').fill('Олег');
  await page.getByRole('button', { name: 'Зберегти' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Привіт, Олег');
  for (const [tab, title] of [['Тренування', 'Тренування'], ['Прогрес', 'Прогрес'], ['Профіль', 'Профіль'], ['Головна', 'Привіт, Олег']]) {
    await page.getByRole('navigation', { name: 'NeuroFootball' }).getByRole('link', { name: tab }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title!);
  }
  await page.goto('/progress');
  await expect(page.getByText('Статистики ще немає')).toBeVisible();
});

for (const id of EXERCISE_IDS) {
  test(`${id}: demo runs to the end and saves nothing`, async ({ page }) => {
    await page.clock.install();
    await page.goto(`/exercise/${id}`);
    await page.getByRole('button', { name: 'Демонстрація' }).click();
    const seen = await play(page);
    expect(seen.has('countdown')).toBe(true);
    await expect(page.getByRole('button', { name: 'До вправи' })).toBeVisible();
    await page.goto('/progress');
    await expect(page.getByText('Статистики ще немає')).toBeVisible();
  });
}

test('training: result is shown, saved and counted', async ({ page }) => {
  test.slow();
  await shortSettings(page, 'multiple-object-tracking', { amount: 3 });
  await page.clock.install();
  await page.goto('/exercise/multiple-object-tracking');
  await page.getByRole('button', { name: 'Почати' }).click();
  await play(page);
  await expect(page.getByTestId('results')).toBeVisible();
  await expect(page.getByText('Перше тренування')).toBeVisible();
  await page.getByRole('button', { name: /^Готово/ }).click();
  await expect(page.getByText('Відстеження об’єктів').first()).toBeVisible();
  await page.goto('/progress');
  await expect(page.getByText('Історія')).toBeVisible();
});

test('pause, resume, instructions, restart and exit', async ({ page }) => {
  await page.clock.install();
  await page.goto('/exercise/scan-numbers');
  await page.getByRole('button', { name: 'Почати' }).click();
  await page.clock.runFor(5000);
  await page.getByRole('button', { name: 'Пауза' }).click();
  const stage = page.locator('.stage');
  await expect(stage).toHaveAttribute('data-phase', 'paused');
  const view = await stage.getAttribute('data-view');
  await page.clock.runFor(60_000);
  await expect(stage).toHaveAttribute('data-view', view!);
  await page.getByRole('button', { name: 'Інструкція' }).click();
  await expect(page.getByRole('dialog').getByText('Що підготувати')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Продовжити' }).click();
  await page.clock.runFor(2600);
  await expect(stage).not.toHaveAttribute('data-phase', 'paused');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Почати знову' }).click();
  await page.clock.runFor(300);
  await expect(stage).toHaveAttribute('data-view', 'countdown');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Вийти|Завершити/ }).click();
  await expect(page).toHaveURL('/exercise/scan-numbers');
  await page.goto('/progress');
  await expect(page.getByText('Статистики ще немає')).toBeVisible();
});

test('leaving the app pauses the exercise', async ({ page }) => {
  await page.clock.install();
  await page.goto('/exercise/reaction-touch');
  await page.getByRole('button', { name: 'Почати' }).click();
  await page.clock.runFor(4500);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('.stage')).toHaveAttribute('data-phase', 'paused');
});

test('own program: build, reorder, save, run with rest, summary', async ({ page }) => {
  test.slow();
  await page.clock.install();
  await page.goto('/builder');
  for (const name of ['Реакція на дотик', 'Відстеження об’єктів']) {
    await page.getByRole('button', { name: 'Додати вправу' }).click();
    await page.getByRole('dialog').getByRole('button', { name }).click();
  }
  await page.getByRole('button', { name: 'Перемістити вище' }).nth(1).click();
  for (const name of ['Відстеження об’єктів', 'Реакція на дотик']) {
    await page.getByRole('button', { name: new RegExp(`: ${name}`) }).click();
    const minus = page.getByRole('dialog').getByRole('button', { name: /: −$/ }).first();
    while (await minus.isEnabled()) await minus.click();
    await page.getByRole('dialog').getByRole('button', { name: 'Готово' }).click();
  }
  await page.getByRole('textbox').first().fill('Моє');
  await page.getByRole('button', { name: 'Зберегти', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Моє');
  await expect(page.locator('main ol > li').first()).toContainText('Відстеження');
  await page.getByRole('button', { name: 'Почати програму' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Відстеження об’єктів');
  await page.clock.runFor(11_000);
  await play(page, undefined, 60_000).catch(() => {});
  // Runs through the rest and the next instruction by itself
  for (let i = 0; i < 600 && !(await page.getByTestId('summary').count()); i++) {
    if (await page.locator('.stage[data-view]').count()) await play(page, undefined, 2000).catch(() => {});
    else await page.clock.runFor(1000);
  }
  await expect(page.getByTestId('summary')).toBeVisible();
  await expect(page.getByTestId('summary').getByRole('listitem')).toHaveCount(2);
});

test('settings, export, damaged import and reset', async ({ page }) => {
  await restore(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Експортувати/ }).click();
  expect((await download).suggestedFilename()).toMatch(/^neurofootball-\d{4}-\d\d-\d\d\.json$/);
  await page.locator('input[type=file]').setInputFiles(asFile('{"app":"neurofootball","version":1,"data":{}}'));
  await expect(page.getByText('Файл пошкоджено')).toBeVisible();
  await page.getByRole('radio', { name: 'Темна' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('radio', { name: 'English' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Profile');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('radio', { name: 'Українська' }).click();
  await page.getByRole('button', { name: 'Скинути статистику' }).click();
  await page.getByRole('button', { name: 'Видалити статистику' }).click();
  await expect(page.getByText('Статистику скинуто')).toBeVisible();
  await expect(page.getByLabel('Ім’я')).toHaveValue('Максим');
});

const PAGES = ['/', '/training', '/programs', '/module/scanning', '/exercise/audio-visual-reaction', '/progress', '/profile', '/actions', '/install', '/builder?from=daily-cognitive', '/program/daily-cognitive', '/nothing-here'];
for (const [w, h] of [[320, 568], [375, 667], [390, 844], [430, 932], [768, 1024], [844, 390], [1024, 768], [1440, 900]] as const) {
  test(`${w}×${h}: no sideways scroll, one h1, large tap targets`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await restore(page);
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeAttached();
      const bad = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        h1: document.querySelectorAll('h1').length,
        small: [...document.querySelectorAll<HTMLElement>('main button, main a, main select, main summary, nav a')]
          .filter((e) => e.offsetParent && !e.closest('dialog'))
          .map((e) => ({ r: e.getBoundingClientRect(), t: (e.getAttribute('aria-label') ?? e.textContent ?? '').slice(0, 30) }))
          .filter(({ r }) => r.width > 0 && (r.height < 47.5 || r.width < 44)).map(({ r, t }) => `${t} ${Math.round(r.width)}×${Math.round(r.height)}`),
      }));
      expect(bad, path).toEqual({ overflow: 0, h1: 1, small: [] });
    }
  });
}

test('the note about offline work covers no buttons on inner pages', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Готово до роботи без інтернету')).toBeVisible();
  await page.goto('/training');
  await page.getByRole('link', { name: /Сканування/ }).first().click();
  await expect(page.getByText('Готово до роботи без інтернету')).toHaveCount(0);
});

test('works offline after the first visit and is installable', async ({ page, context, request }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest).toMatchObject({ display: 'standalone', start_url: '/' });
  for (const icon of manifest.icons) expect((await request.get(`/${icon.src}`)).ok()).toBe(true);
  await context.setOffline(true);
  for (const path of ['/', '/progress', '/exercise/ball-math']) {
    await page.goto(path);
    await expect(page.locator('h1').first()).toBeVisible();
  }
  await page.goto('/run/ball-math/demo');
  await page.getByRole('button', { name: 'Почати' }).click();
  await expect(page.locator('.stage')).toHaveAttribute('data-view', 'countdown');
});
