import { expect, type Page, test } from '@playwright/test';
import { SCENARIO_IDS } from '../src/solo/core/types';

const problems = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const list: string[] = [];
  problems.set(page, list);
  page.on('console', (m) => m.type() === 'error' && list.push(m.text()));
  page.on('pageerror', (e) => list.push(e.message));
  // Monday, so the first day of a new cycle is today
  await page.clock.install({ time: new Date('2026-12-28T10:00:00') });
});
test.afterEach(({ page }) => expect(problems.get(page)).toEqual([]));

const btn = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const stage = (page: Page) => page.locator('[data-phase]');
const attr = async (page: Page, name: string) => (await stage(page).count()) ? stage(page).getAttribute(name, { timeout: 500 }).catch(() => null) : null;

async function rate(page: Page, problem = 'Нічого') {
  const form = page.getByTestId('self');
  await form.getByRole('radio', { name: 'Більшість' }).click();
  await form.getByRole('radiogroup', { name: 'Контроль мʼяча' }).getByRole('radio').nth(3).click();
  await form.getByRole('radio', { name: problem, exact: true }).click();
  await form.getByRole('button', { name: 'Записати раунд' }).click();
}
/** Goes through the whole stage. Returns the views and the situations that were on the screen. */
async function train(page: Page, { problem, until }: { problem?: string; until?: string } = {}) {
  const seen = new Set<string>();
  await expect(stage(page)).toBeVisible();
  for (let i = 0; i < 2500; i++) {
    const view = await attr(page, 'data-view');
    if (!view) return seen;
    seen.add(view);
    if (view === until) return seen;
    if (view === 'intro') await btn(page, 'Почати').click();
    else if (view === 'visible') await btn(page, 'Видно, почати').click();
    else if (view === 'familiar') await btn(page, 'До знайомства').click();
    else if (view === 'self') await rate(page, problem);
    else if (view === 'rest') await btn(page, 'Почати зараз').click({ timeout: 1000 }).catch(() => {});
    else {
      if (view === 'game') seen.add((await page.getByTestId('scene').getAttribute('data-state', { timeout: 300 }).catch(() => null)) ?? 'game');
      await page.clock.runFor(1200);
    }
  }
  throw new Error(`Not finished. Seen: ${[...seen].join(', ')}`);
}
const results = (page: Page) => expect(page.getByTestId('solo-results')).toBeVisible();
/** Two rounds instead of four keep the tests short. */
async function short(page: Page, id: string) {
  await page.goto(`/solo/scenario/${id}`);
  await page.getByText('Налаштування', { exact: true }).click();
  const row = page.getByText('Раундів', { exact: true }).locator('xpath=..');
  await row.getByRole('button').first().click();
  await row.getByRole('button').first().click();
}

for (const id of SCENARIO_IDS) {
  test(`${id}: from its page to a saved result`, async ({ page }) => {
    test.setTimeout(120_000);
    await short(page, id);
    await btn(page, 'Почати тренування').click();
    const seen = await train(page);
    expect(seen).toContain('visible');
    expect(seen).toContain('rest');
    await results(page);
    await expect(page.getByTestId('decision')).toHaveCount(1);
    await expect(page.getByText(/не вимірює реакцію/)).toBeVisible();
    await btn(page, 'Готово').click();
    await expect(page).toHaveURL(new RegExp(`/solo/scenario/${id}$`));
    await expect(page.locator('a[href^="/solo/session/"]')).toHaveCount(1);
  });
}

test('a loss changes the whole screen and the ball comes back', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/solo-run/demo/transition-play');
  const seen = await train(page);
  for (const x of ['turnover', 'recovery']) expect(seen).toContain(x);
  await expect(page).toHaveURL(/scenario\/transition-play/);
});

test('demo and practice leave no trace in the history', async ({ page }) => {
  await page.goto('/solo-run/demo/pressure-escape');
  await expect(page.getByRole('status')).toContainText('Спокійне володіння', { timeout: 15_000 }).catch(async () => { await page.clock.runFor(10_000); await expect(page.locator('.stage-foot [role=status]')).toBeVisible(); });
  await train(page);
  await page.goto('/solo-run/practice/pressure-escape');
  await train(page);
  await expect(page.getByTestId('practice-end')).toBeVisible();
  await btn(page, 'Готово').click();
  await page.goto('/solo/progress');
  await expect(page.getByText('Історії ще немає')).toBeVisible();
});

test('pause, background, skip, restart, turning the phone and exit', async ({ page }) => {
  await page.goto('/solo-run/scenario/game-flow');
  await train(page, { until: 'game' });
  await btn(page, 'Пауза').click();
  await expect(stage(page)).toHaveAttribute('data-phase', 'paused');
  await page.clock.runFor(20_000);
  await expect(stage(page)).toHaveAttribute('data-phase', 'paused');
  await btn(page, 'Продовжити').click();
  for (let i = 0; i < 4; i++) await page.clock.runFor(900);
  await expect(stage(page)).toHaveAttribute('data-view', 'game');
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByTestId('scene')).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  });
  await expect(stage(page)).toHaveAttribute('data-phase', 'paused');
  await btn(page, 'Пропустити раунд').click();
  await expect(stage(page)).toHaveAttribute('data-view', 'self');
  await btn(page, 'Без оцінки').click();
  await expect(stage(page)).toHaveAttribute('data-view', 'rest');
  await page.keyboard.press('Escape');
  await btn(page, 'Почати знову').click();
  await expect(stage(page)).toHaveAttribute('data-view', 'intro');
  await btn(page, 'Вийти').click();
  await expect(page).toHaveURL(/scenario\/game-flow/);
});

test('a named problem makes the next round easier and says so', async ({ page }) => {
  await page.goto('/solo-run/scenario/pressure-escape');
  await train(page, { until: 'self' });
  await rate(page, 'Зміни занадто часті');
  await expect(page.getByTestId('eased')).toContainText('частота змін');
});

test('two good trainings in a row make it harder, with a reason', async ({ page }) => {
  test.setTimeout(150_000);
  await short(page, 'tempo-control');
  for (const text of ['Ще одне таке тренування', 'Складніше']) {
    await page.goto('/solo-run/scenario/tempo-control');
    await train(page);
    await results(page);
    await expect(page.getByTestId('decision')).toContainText(text);
    await btn(page, 'Готово').click();
  }
  await expect(page.getByText(/Крок 2 з 3/)).toBeVisible();
  await page.goto('/solo/progress');
  await expect(page.getByText(/Складніше: рівень 1/)).toBeVisible();
});

test('custom simulation: create, save, edit, duplicate, run and delete', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/solo/builder');
  await expect(btn(page, 'Зберегти й почати')).toBeDisabled();
  await page.getByLabel('Назва').fill('Перед грою');
  for (const name of ['Вихід з-під тиску', 'Перехідні фази']) {
    await btn(page, 'Додати сценарій').click();
    await page.getByRole('dialog').getByRole('button', { name: new RegExp(name) }).click();
    const row = page.getByTestId('builder-item').last().getByText('Раундів', { exact: true }).locator('xpath=..').getByRole('button').first();
    for (let i = 0; i < 3; i++) await row.click();
  }
  await page.getByTestId('builder-item').last().getByLabel('Технічна умова').selectOption('weak-foot');
  await btn(page, 'Зберегти').click();
  await btn(page, /^Перед грою/).click();
  await btn(page, 'Редагування').click();
  await expect(page.getByLabel('Назва')).toHaveValue('Перед грою');
  await page.getByLabel('Назва').fill('Моя');
  await btn(page, 'Зберегти').click();
  await btn(page, /^Моя/).click();
  await btn(page, 'Дублювати').click();
  await expect(btn(page, /^Моя \(копія\)/)).toBeVisible();
  await btn(page, /^Моя \(копія\)/).click();
  await btn(page, 'Видалити').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Видалити' }).click();
  await expect(btn(page, /^Моя \(копія\)/)).toHaveCount(0);
  await btn(page, 'Почати тренування: Моя').click();
  await train(page);
  await results(page);
  await expect(page.getByTestId('decision')).toHaveCount(2);
});

test('assessment: familiarisation, seven ratings, levels and a comparison with the retest', async ({ page }) => {
  test.setTimeout(240_000);
  for (const again of [false, true]) {
    await page.goto('/solo/test');
    await btn(page, again ? 'Повторити' : 'Почати тестування').click();
    expect(await train(page)).toContain('familiar');
    await expect(page.getByTestId('solo-test-result')).toBeVisible();
    await expect(page.getByText(/Він не є перевіреним тестом/)).toBeVisible();
    if (again) await expect(page.getByText(/Порівняно з/)).toBeVisible();
    else {
      await btn(page, 'Застосувати рівні').click();
      await expect(page.getByText('Рівні застосовано')).toBeVisible();
    }
  }
});

test('modes and ready programs start with the chosen settings', async ({ page }) => {
  await page.goto('/solo');
  await page.getByText('Ще можливості').click();
  await page.getByRole('link', { name: /За позицією/ }).click();
  await page.getByLabel('Позиція').selectOption('winger');
  await btn(page, 'Почати тренування').click();
  await expect(stage(page)).toHaveAttribute('data-view', 'intro');
  await expect(page).toHaveURL(/pos=winger/);
  await page.goto('/solo/mode/technical');
  await btn(page, 'Почати тренування').click();
  await train(page, { until: 'count' });
  await expect(page.getByText('Умова: Слабша нога')).toBeVisible();
  for (const id of ['complete', 'low-load']) {
    await page.goto(`/solo-run/ready/${id}`);
    await expect(btn(page, 'Почати')).toBeVisible();
  }
});

test('cycle: calendar, match, training from the plan', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/solo/plan/new');
  await btn(page, 'Скласти цикл').click();
  await expect(page).toHaveURL(/\/solo\/plan$/);
  const calendar = page.getByRole('group', { name: /алендар/ });
  await calendar.getByRole('button', { name: /Симулятор/ }).first().click();
  await btn(page, 'Почати тренування').or(page.locator('section[aria-live] button').first()).first().click();
  await expect(page).toHaveURL(/solo-run\/cycle/);
  await train(page);
  await results(page);
  await page.goto('/solo/plan');
  await expect(page.getByRole('button', { name: /Виконано/ })).toHaveCount(1);
  await page.getByRole('switch').click();
  await expect(calendar.getByRole('button', { name: /Матч/ })).toHaveCount(1);
});

test('the space is saved and closed sides never open', async ({ page }) => {
  await page.goto('/solo/calibration');
  await page.getByRole('radio', { name: /На місці/ }).click();
  await expect(page.getByText(/Мало місця/)).toBeVisible();
  const scheme = page.getByRole('group', { name: /Схема майданчика/ });
  for (const d of ['Назад', 'Ліворуч']) await scheme.getByRole('button', { name: d }).click();
  await expect(scheme.getByRole('button', { name: 'Праворуч' })).toBeDisabled();
  await btn(page, 'Зберегти').click();
  await expect(page).not.toHaveURL(/calibration/);
  await page.goto('/solo-run/demo/game-flow');
  await train(page, { until: 'game' });
  await expect(page.locator('[data-zone=off]')).toHaveCount(2);
  await page.goto('/solo');
  await expect(page.getByText(/Спершу вкажи свій майданчик/)).toHaveCount(0);
});

test('a backup brings the module back after a reset', async ({ page }) => {
  test.setTimeout(150_000);
  await short(page, 'risk-reward');
  await btn(page, 'Почати тренування').click();
  await train(page);
  await results(page);
  await page.goto('/profile');
  const download = page.waitForEvent('download');
  await btn(page, /Експортувати/).click();
  const path = await (await download).path();
  await btn(page, 'Скинути статистику').click();
  await btn(page, 'Видалити статистику').click();
  await expect(page.getByText('Статистику скинуто')).toBeVisible();
  await page.goto('/solo/progress');
  await expect(page.getByText('Історії ще немає')).toBeVisible();
  await page.goto('/profile');
  await page.locator('input[type=file]').setInputFiles(path);
  await btn(page, 'Імпортувати').click();
  await expect(page.getByText(/Імпортовано/)).toBeVisible();
  await page.goto('/solo/progress');
  await expect(page.locator('a[href^="/solo/session/"]')).toHaveCount(1);
});

test('works offline after the first visit', async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await short(page, 'pressure-escape');
  await btn(page, 'Почати тренування').click();
  await train(page);
  await results(page);
});

const PAGES = ['/solo', ...SCENARIO_IDS.map((id) => `/solo/scenario/${id}`), '/solo/calibration', '/solo/programs', '/solo/mode/match', '/solo/mode/technical', '/solo/builder', '/solo/plan', '/solo/plan/new', '/solo/test', '/solo/progress', '/solo/science'];
for (const [w, h] of [[320, 568], [375, 667], [390, 844], [430, 932], [768, 1024], [844, 390], [1024, 768], [1440, 900]] as const) {
  test(`${w}×${h}: no sideways scroll, one h1, large tap targets, the whole scene fits`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    for (const path of PAGES) {
      await page.goto(path);
      await expect(h1(page), path).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
      const small = await page.evaluate(() => [...document.querySelectorAll('main button, main a, main select')].flatMap((e) => {
        const b = e.getBoundingClientRect();
        return b.width && (b.height < 47.5 || b.width < 34) ? [`${e.textContent!.slice(0, 30)} ${Math.round(b.width)}×${Math.round(b.height)}`] : [];
      }));
      expect(small, path).toEqual([]);
    }
    await page.goto('/solo-run/demo/risk-reward');
    await train(page, { until: 'game' });
    await expect(page.getByTestId('scene')).toBeInViewport({ ratio: 1 });
    // Nothing in the card is cut off or lies over its edge
    const card = await page.getByTestId('card').evaluate((e) => {
      const b = e.getBoundingClientRect();
      return [...e.children].every((c) => { const r = c.getBoundingClientRect(); return r.top >= b.top && r.bottom <= b.bottom && r.left >= b.left && r.right <= b.right; });
    });
    expect(card).toBe(true);
  });
}

test('English has every page in English', async ({ page }) => {
  await page.goto('/profile');
  await page.getByRole('radio', { name: 'English' }).click();
  await expect(h1(page)).toHaveText('Profile');
  for (const path of PAGES) {
    await page.goto(path);
    await expect(h1(page), path).toHaveCount(1);
    expect(await page.locator('main').innerText(), path).not.toMatch(/[а-яіїєґ]/i);
  }
});

test('a plan that is not needed is deleted', async ({ page }) => {
  await page.goto('/solo/plan/new');
  await btn(page, 'Скласти цикл').click();
  await expect(page).not.toHaveURL(/plan\/new$/);
  await page.goto('/solo/plan');
  await btn(page, 'Видалити цикл').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Видалити цикл', exact: true }).click();
  await expect(btn(page, 'Видалити цикл')).toHaveCount(0);
  await page.reload();
  await expect(h1(page)).toBeVisible();
  await expect(btn(page, 'Видалити цикл')).toHaveCount(0);
});
