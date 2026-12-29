import { expect, type Page, test } from '@playwright/test';
import { REACTIVE_IDS } from '../src/reactive/core/types';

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

/** Fills in the short form after a round with the ball. */
async function rate(page: Page, full = false) {
  const form = page.getByTestId('self');
  await form.getByRole('radio', { name: 'Більшість' }).click();
  await form.getByRole('radiogroup', { name: /Якість техніки/ }).getByRole('radio').nth(3).click();
  if (full) for (const name of [/важко було думати/, /важко було фізично/]) await form.getByRole('radiogroup', { name }).getByRole('radio').nth(4).click();
  await form.getByRole('button', { name: 'Записати раунд' }).click();
}

/** Goes through everything on the stage with real presses. Whether they are right is covered by unit tests. */
async function train(page: Page, { full = false, answers = true, limit = 2500 } = {}) {
  const seen = new Set<string>();
  await expect(stage(page)).toBeVisible();
  for (let i = 0; i < limit; i++) {
    const view = await attr(page, 'data-view');
    if (!view) return seen;
    seen.add(view);
    if (view === 'intro') await btn(page, 'Почати').click();
    else if (view === 'visible') await btn(page, 'Видно, почати').click();
    else if (view === 'familiar') await btn(page, 'До пробних').click();
    else if (view === 'self') await rate(page, full);
    else if (view === 'rest') await btn(page, 'Почати зараз').click({ timeout: 1000 }).catch(() => {});
    else {
      if (view === 'scene' && answers) await page.locator('.stage-foot [data-answer], .stage-main button[data-dir]').first().dispatchEvent('pointerdown', undefined, { timeout: 300 }).catch(() => {});
      await page.clock.runFor(view === 'scene' ? 400 : 700);
    }
  }
  throw new Error(`Not finished. Seen: ${[...seen].join(', ')}`);
}
async function finish(page: Page, ball = false) {
  await expect(page.getByTestId('finish')).toBeVisible();
  await page.getByRole('radiogroup', { name: /важко було думати/ }).getByRole('radio').nth(4).click();
  if (ball) await page.getByRole('radiogroup', { name: /важко було фізично/ }).getByRole('radio').nth(4).click();
  await btn(page, 'Зберегти тренування').click();
  await expect(page.getByTestId('reactive-results')).toBeVisible();
}
const toScene = async (page: Page) => {
  for (let i = 0; i < 60 && (await attr(page, 'data-view')) !== 'scene'; i++) {
    if ((await attr(page, 'data-view')) === 'intro') await btn(page, 'Почати').click();
    await page.clock.runFor(300);
  }
  await expect(stage(page)).toHaveAttribute('data-view', 'scene');
};

for (const id of REACTIVE_IDS) {
  test(`${id}: from the page of the exercise to a saved result`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.goto(`/reactive/exercise/${id}`);
    await expect(h1(page)).toBeVisible();
    await btn(page, 'Почати тренування').click();
    const seen = await train(page);
    expect([...seen]).toEqual(expect.arrayContaining(['intro', 'count', 'scene', 'rest']));
    await finish(page);
    const results = page.getByTestId('reactive-results');
    await expect(results.getByText('Виміряно застосунком').first()).toBeVisible();
    await expect(results.getByTestId('decision')).toHaveCount(1);
    await btn(page, 'Готово').click();
    await page.goto('/reactive/progress');
    await expect(page.locator('a[href^="/reactive/session/"]')).toHaveCount(1);
    await page.locator('a[href^="/reactive/session/"]').click();
    await expect(page.getByText('Виміряно застосунком').first()).toBeVisible();
  });
}

test('with the ball nothing is presented as measured', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/reactive/exercise/decision-override?mode=ball');
  await btn(page, 'Почати тренування').click();
  const seen = await train(page);
  expect(seen.has('visible')).toBe(true);
  expect(seen.has('self')).toBe(true);
  await finish(page, true);
  const results = page.getByTestId('reactive-results');
  await expect(results.getByText('Твоя оцінка').first()).toBeVisible();
  await expect(results.getByText('Не вимірювалося').first()).toBeVisible();
  await expect(results.getByText('Виміряно застосунком')).toHaveCount(0);
  await expect(results.getByText('Час відповіді, медіана')).toHaveCount(0);
});

test('demo and practice leave no trace in the history', async ({ page }) => {
  await page.goto('/reactive/exercise/dynamic-space');
  await page.getByRole('link', { name: /Спробувати/ }).or(btn(page, /Спробувати/)).click();
  await train(page);
  await expect(page).toHaveURL(/exercise\/dynamic-space/);
  await page.getByRole('link', { name: /Пробний раунд/ }).or(btn(page, /Пробний раунд/)).click();
  await train(page);
  await expect(page.getByTestId('practice-end')).toBeVisible();
  await page.goto('/reactive/progress');
  await expect(page.getByText('Історії ще немає')).toBeVisible();
});

test('pause, resume, background, restart, skip and exit', async ({ page }) => {
  await page.goto('/reactive-run/exercise/dynamic-space');
  await toScene(page);
  await btn(page, 'Пауза').click();
  await expect(stage(page)).toHaveAttribute('data-phase', 'paused');
  await page.clock.runFor(20_000);
  await expect(stage(page)).toHaveAttribute('data-phase', 'paused');
  await btn(page, 'Продовжити').click();
  for (let i = 0; i < 4; i++) await page.clock.runFor(900);
  await expect(stage(page)).not.toHaveAttribute('data-phase', 'paused');
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  });
  await expect(stage(page)).toHaveAttribute('data-phase', 'paused');
  await btn(page, 'Пропустити раунд').click();
  await expect(stage(page)).not.toHaveAttribute('data-phase', 'paused');
  await expect(stage(page)).toHaveAttribute('data-view', /rest|count/);
  await page.keyboard.press('Escape');
  await btn(page, 'Почати знову').click();
  await expect(stage(page)).toHaveAttribute('data-view', 'intro');
  await toScene(page);
  await btn(page, 'Пауза').click();
  await btn(page, 'Вийти').click();
  await expect(page).toHaveURL(/exercise\/dynamic-space/);
});

test('turning the phone keeps the training going', async ({ page }) => {
  await page.goto('/reactive-run/exercise/priority-reaction');
  await toScene(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(stage(page)).not.toHaveAttribute('data-phase', 'paused');
  await expect(stage(page)).toHaveAttribute('data-exercise', 'priority-reaction');
  const buttons = await page.locator('.stage-foot [data-answer]').evaluateAll((all) => all.map((e) => { const b = e.getBoundingClientRect(); return b.height >= 48 && b.bottom <= innerHeight && b.right <= innerWidth; }));
  expect(buttons.length).toBeGreaterThan(1);
  expect(buttons.every(Boolean)).toBe(true);
});

test('builder: create, save, edit, duplicate, run and delete', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/reactive/builder');
  await page.getByLabel('Назва').fill('Вечірнє');
  for (const name of [/Динамічний простір/, /Обманний сигнал/]) {
    await btn(page, 'Додати вправу').click();
    await page.getByRole('dialog').getByRole('button', { name }).click();
  }
  await expect(page.getByTestId('builder-item')).toHaveCount(2);
  await btn(page, 'Зберегти').click();
  await expect(page).toHaveURL(/\/reactive\/programs$/);
  await page.getByRole('button', { name: /^Вечірнє/ }).click();
  await btn(page, 'Змінити').or(btn(page, 'Редагування')).click();
  await expect(page.getByTestId('builder-item')).toHaveCount(2);
  await page.getByTestId('builder-item').first().getByRole('button').first().click();
  await page.getByRole('radiogroup', { name: /Динамічний простір/ }).getByRole('radio', { name: '3' }).click();
  await btn(page, 'Зберегти').click();
  await page.getByRole('button', { name: /^Вечірнє/ }).click();
  await expect(page.getByRole('dialog').getByText('Динамічний простір, рівень 3')).toBeVisible();
  await btn(page, 'Дублювати').click();
  await expect(page.getByRole('button', { name: /^Вечірнє \(копія\)/ })).toBeVisible();
  await page.getByRole('button', { name: /^Вечірнє \(копія\)/ }).click();
  await btn(page, 'Видалити').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Видалити', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Вечірнє \(копія\)/ })).toHaveCount(0);
  await btn(page, 'Почати тренування: Вечірнє').click();
  await train(page);
  await finish(page);
  await expect(page.getByTestId('decision')).toHaveCount(2);
});

test('assessment on screen: practice, result, levels and a comparison with the retest', async ({ page }) => {
  test.setTimeout(240_000);
  const take = async () => {
    await page.goto('/reactive-run/test/screen');
    const seen = await train(page);
    expect(seen.has('familiar')).toBe(true);
    await expect(page.getByTestId('test-result')).toBeVisible();
  };
  await take();
  await expect(page.getByText('Виміряно застосунком')).toBeVisible();
  await expect(page.getByText('Твоя оцінка', { exact: true })).toHaveCount(0);
  const apply = btn(page, 'Застосувати рівні');
  if (await apply.count()) await apply.click();
  await page.clock.runFor(86_400_000);
  await take();
  await expect(page.getByText('від минулого разу').first()).toBeVisible();
  await page.goto('/reactive/test');
  await expect(page.locator('main li a')).toHaveCount(2);
});

test('assessment with the ball keeps only own marks', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/reactive-run/test/ball');
  await train(page, { full: true });
  await expect(page.getByTestId('test-result')).toBeVisible();
  await expect(page.getByText('Виміряно застосунком')).toHaveCount(0);
  await expect(page.getByText('Твоя оцінка', { exact: true })).toBeVisible();
});

test('cycle: calendar, match, training from the plan', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/reactive/plan/new');
  await btn(page, 'Скласти цикл').click();
  await expect(page).toHaveURL(/\/reactive\/plan$/);
  await expect(btn(page, /Реактивне|Тест/).first()).toBeVisible();
  const day = page.getByRole('group', { name: /алендар/ }).getByRole('button', { name: /Реактивне/ }).first();
  await day.click();
  await page.locator('section[aria-live] button').first().click();
  await expect(page).toHaveURL(/reactive-run\/cycle|reactive\/test/);
  if (page.url().includes('cycle')) {
    await train(page);
    await finish(page, (await page.getByRole('radiogroup').count()) > 1);
    await page.goto('/reactive/plan');
    await expect(page.getByRole('button', { name: /Виконано/ })).toHaveCount(1);
  }
  await page.goto('/reactive/plan');
  await page.getByRole('switch').click();
  await expect(page.getByRole('switch')).toBeChecked();
  await expect(page.getByRole('group', { name: /алендар/ }).getByRole('button', { name: /Матч/ })).toHaveCount(1);
});

test('calibration and own action are saved', async ({ page }) => {
  await page.goto('/reactive/actions');
  await btn(page, 'Додати дію').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Назва').fill('Рулетка');
  await dialog.getByRole('button', { name: 'Зберегти' }).click();
  await expect(page.getByText('Рулетка').first()).toBeVisible();
  await page.goto('/reactive/calibration');
  await btn(page, 'Зберегти').click();
  await page.goto('/reactive/actions');
  await expect(page.getByText('Рулетка').first()).toBeVisible();
});

test('a backup brings the module back after a reset', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/reactive-run/exercise/late-decision');
  await train(page);
  await finish(page);
  await page.goto('/profile');
  const download = page.waitForEvent('download');
  await btn(page, /Експортувати/).click();
  const path = await (await download).path();
  await btn(page, 'Скинути статистику').click();
  await btn(page, 'Видалити статистику').click();
  await expect(page.getByText('Статистику скинуто')).toBeVisible();
  await page.goto('/reactive/progress');
  await expect(page.getByText('Історії ще немає')).toBeVisible();
  await page.goto('/profile');
  await page.locator('input[type=file]').setInputFiles(path);
  await btn(page, 'Імпортувати').click();
  await expect(page.getByText(/Імпортовано/)).toBeVisible();
  await page.goto('/reactive/progress');
  await expect(page.locator('a[href^="/reactive/session/"]')).toHaveCount(1);
});

test('works offline after the first visit', async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.goto('/reactive');
  await expect(h1(page)).toBeVisible();
  await page.goto('/reactive-run/exercise/dynamic-space');
  await train(page);
  await finish(page);
});

// Seven weekdays in a row on a 320 px screen leave 35 px each, so only the width there is smaller than 48 px
const PAGES = ['/reactive', '/reactive/exercise/chaos-football', '/reactive/exercise/rule-shift?mode=ball', '/reactive/programs', '/reactive/builder', '/reactive/calibration', '/reactive/actions', '/reactive/action/v-pull', '/reactive/plan', '/reactive/plan/new', '/reactive/test', '/reactive/progress', '/reactive/science'];
for (const [w, h] of [[320, 568], [375, 667], [390, 844], [430, 932], [768, 1024], [844, 390], [1024, 768], [1440, 900]] as const) {
  test(`${w}×${h}: no sideways scroll, one h1, large tap targets`, async ({ page }) => {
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
  await page.goto('/reactive/plan/new');
  await btn(page, 'Скласти цикл').click();
  await expect(page).not.toHaveURL(/plan\/new$/);
  await page.goto('/reactive/plan');
  await btn(page, 'Видалити цикл').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Видалити цикл', exact: true }).click();
  await expect(btn(page, 'Видалити цикл')).toHaveCount(0);
  await page.reload();
  await expect(h1(page)).toBeVisible();
  await expect(btn(page, 'Видалити цикл')).toHaveCount(0);
});
