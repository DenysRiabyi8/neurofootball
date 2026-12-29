import { expect, type Page, test } from '@playwright/test';

const problems = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const list: string[] = [];
  problems.set(page, list);
  page.on('console', (m) => m.type() === 'error' && list.push(m.text()));
  page.on('pageerror', (e) => list.push(e.message));
  // Monday, so the first day of a new program is today
  await page.clock.install({ time: new Date('2026-12-28T10:00:00') });
});
test.afterEach(({ page }) => expect(problems.get(page)).toEqual([]));

const btn = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const rate = (page: Page, group: string, value: string) => page.getByRole('radiogroup', { name: group, exact: true }).getByRole('radio').filter({ hasText: new RegExp(`^${value.replace('+', '\\+')}$`) }).click();
const h1 = (page: Page) => page.getByRole('heading', { level: 1 });

async function setup(page: Page, { healthy = true, equipment = 'Зал зі штангою', experience = /Є досвід/ } = {}) {
  await page.goto('/strength/setup');
  const groups = page.getByRole('radiogroup').filter({ has: page.getByRole('radio', { name: 'Ні', exact: true }) });
  await expect(groups).toHaveCount(3);
  for (let i = 0; i < 3; i++) await groups.nth(i).getByRole('radio', { name: !healthy && i === 0 ? 'Так' : 'Ні', exact: true }).click();
  await page.getByRole('radio', { name: experience }).click();
  await page.getByRole('radio', { name: equipment, exact: true }).click();
  await page.getByLabel('Вага тіла').first().fill('75');
  await btn(page, 'Зберегти').click();
  await expect(page).toHaveURL(/\/strength$/);
}
async function squatTest(page: Page, load: string) {
  await page.goto('/strength/test/squat');
  await btn(page, 'Ввести результат').click();
  await page.getByLabel('Вага, кг').fill(load);
  await btn(page, 'Зберегти').click();
  await expect(page.getByTestId('strength-test-saved')).toBeVisible();
}
async function plan(page: Page) {
  await page.goto('/strength/plan/new');
  await btn(page, 'Створити').click();
  await expect(page).toHaveURL(/\/strength\/plan$/);
}
async function ready(page: Page, mark = '4') {
  await btn(page, 'Далі').click();
  for (const g of ['Сон', 'Енергія', 'Ноги', 'Настрій і бажання']) await rate(page, g, mark);
  await btn(page, 'Перевірити').click();
}
/** Goes through the whole workout with the same reserve in every set. */
async function train(page: Page, reserve = '3') {
  const [set, log, rest, hold] = ['strength-set', 'strength-log', 'strength-rest', 'strength-hold'].map((id) => page.getByTestId(id));
  const report = page.getByRole('heading', { name: 'Як минуло?' });
  for (let i = 0; i < 120; i++) {
    await expect(set!.or(log!).or(rest!).or(hold!).or(report)).toBeVisible();
    if (await report.isVisible()) return;
    if (await rest!.isVisible()) await btn(page, 'Пропустити відпочинок').click();
    else if (await hold!.isVisible()) await page.clock.runFor(5000);
    else if (await set!.isVisible()) await set!.getByRole('button', { name: /Підхід зроблено|Почати відлік/ }).click();
    else {
      const weight = page.getByRole('textbox');
      if ((await weight.count()) && !(await weight.inputValue())) await weight.fill('20');
      if (await page.getByRole('radiogroup').count()) await rate(page, 'Скільки ще вдалося б?', reserve);
      await btn(page, 'Записати підхід').click();
    }
  }
}
async function report(page: Page, rpe = '6', symptom?: string) {
  await rate(page, 'Важкість усього тренування', rpe);
  const groups = page.getByRole('radiogroup');
  for (let i = 1; i < 4; i++) await groups.nth(i).getByRole('radio').nth(3).click();
  if (symptom) await page.getByLabel(symptom).check();
  await btn(page, 'Зберегти').click();
  await expect(page.getByTestId('strength-decision')).toBeVisible();
}

test('a test, a program and a workout: weights come from the test and the change is explained', async ({ page }) => {
  test.slow();
  await page.goto('/training');
  await expect(page.getByRole('main').locator('a[href^="/module/"]')).toHaveCount(4);
  await page.getByRole('link', { name: /^Сила/ }).click();
  await btn(page, 'Налаштувати').click();
  await setup(page);
  await squatTest(page, '90');
  await expect(h1(page)).toHaveText('104,9 кг');
  await plan(page);
  await btn(page, 'Відкрити').click();
  await expect(page.getByText('3 × 8, 77,5 кг')).toBeVisible();
  for (const q of ['Що дає', 'Чому такі числа']) await expect(page.getByText(q, { exact: true })).toBeVisible();
  await expect(page.getByText(/приблизно з 75% ваги/)).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/strength-session.png`, fullPage: true });
  await ready(page);
  await btn(page, 'Почати').click();
  await train(page);
  await report(page);
  const squat = page.getByRole('listitem').filter({ hasText: 'Присід зі штангою на спині' });
  await expect(squat).toContainText('Ще одне таке тренування');
  await btn(page, 'Готово').click();
  await page.goto('/strength/progress');
  await expect(page.getByText('1 з 1 запланованих тренувань')).toBeVisible();
  await expect(page.getByRole('img', { name: /Навантаження за тиждень/ })).toBeVisible();
  await page.goto('/strength/plan');
  await expect(page.getByRole('button', { name: /28 грудня, Силове, Виконано/ })).toBeVisible();
});

test('leaving in the middle keeps the sets, rest runs by the clock', async ({ page }) => {
  await setup(page);
  await page.goto('/strength/session/free');
  await ready(page);
  await btn(page, 'Почати').click();
  await btn(page, 'Підхід зроблено').click();
  const left = page.getByTestId('strength-left');
  await expect(left).toHaveText('2:00');
  await btn(page, '+30 с').click();
  await expect(left).toHaveText('2:30');
  for (let i = 0; i < 5; i++) await page.clock.runFor(20_000);
  await expect(left).toHaveText('0:50');
  for (let i = 0; i < 3; i++) await page.clock.runFor(20_000);
  await expect(page.getByText('Підхід 2 з 3')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Підхід 2 з 3')).toBeVisible();
  await btn(page, 'Дії').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Вийти й продовжити пізніше' }).click();
  await expect(page.getByText('Незавершене')).toBeVisible();
});

test('pain removes the exercise and it does not come back by itself', async ({ page }) => {
  test.slow();
  await setup(page);
  await squatTest(page, '90');
  await plan(page);
  await btn(page, 'Відкрити').click();
  await ready(page);
  await btn(page, 'Почати').click();
  await btn(page, 'Дії').click();
  await btn(page, 'Пропустити вправу').click();
  await expect(h1(page)).toHaveText('Присід зі штангою на спині');
  await btn(page, 'Дії').click();
  await btn(page, 'Болить, прибрати вправу').click();
  await expect(page.getByText(/програма візьме іншу/)).toBeVisible();
  await btn(page, 'Болить, прибрати вправу').click();
  await expect(h1(page)).not.toHaveText('Присід зі штангою на спині');
  await train(page);
  await report(page);
  await btn(page, 'Готово').click();
  await page.goto('/strength/session/free');
  await expect(page.getByText('Приблизно')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Присід зі штангою на спині' })).toHaveCount(0);
});

test('warning symptoms pause strength and running together', async ({ page }) => {
  test.slow();
  await setup(page, { equipment: 'Без обладнання', experience: /Новачок/ });
  await page.goto('/strength/session/free');
  await ready(page);
  await btn(page, 'Почати').click();
  await train(page);
  await report(page, '5', 'Біль або тиск у грудях');
  await btn(page, 'Готово').click();
  await expect(page.getByText('Програма на паузі')).toBeVisible();
  await page.goto('/strength-run');
  await expect(page.getByTestId('strength-set')).toHaveCount(0);
  await page.goto('/strength/session/free');
  await expect(btn(page, 'Далі')).toBeDisabled();
});

test('a match moves strength away and is seen in the running calendar', async ({ page }) => {
  await setup(page);
  await plan(page);
  const grid = page.getByRole('group').filter({ has: page.getByRole('button', { name: /28 грудня/ }) });
  await expect(grid.getByRole('button', { name: /30 грудня, Силове/ })).toBeVisible();
  await grid.getByRole('button', { name: /31 грудня/ }).click();
  await page.getByText('Матч цього дня').click();
  await expect(grid.getByRole('button', { name: /31 грудня, Матч/ })).toBeVisible();
  await expect(grid.getByRole('button', { name: /30 грудня, Силове/ })).toHaveCount(0);
  await page.goto('/aerobic/setup');
  const health = page.getByRole('radio', { name: 'Ні', exact: true });
  await expect(health).toHaveCount(3);
  for (let i = 0; i < 3; i++) await health.nth(i).click();
  await btn(page, 'Зберегти').click();
  await expect(page).toHaveURL(/\/aerobic$/);
  await page.goto('/aerobic/plan');
  await expect(page.getByRole('button', { name: /28 грудня, Силове/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /31 грудня.*Матч/ })).toBeVisible();
});

test('a warning answer closes a maximum test', async ({ page }) => {
  await page.goto('/strength/test/squat');
  await btn(page, 'Перед тестом').click();
  await expect(btn(page, 'До розминки')).toBeDisabled();
  const all = page.getByRole('radiogroup');
  for (let i = 0; i < (await all.count()); i++) await all.nth(i).getByRole('radio', { name: i === 1 ? 'Так' : 'Ні', exact: true }).click();
  await expect(page.getByText('Спершу лікар')).toBeVisible();
  await expect(btn(page, 'До розминки')).toHaveCount(0);
});

test('every screen fits 320 px, a wide screen and the dark theme, with one h1', async ({ page }) => {
  test.slow();
  await setup(page);
  await squatTest(page, '90');
  await plan(page);
  const { STRENGTH_TEST_IDS } = await import('../src/strength/core/types');
  const paths = ['', '/setup', '/tests', '/exercises', '/exercise/backsquat', '/session/free', '/plan', '/plan/new', '/progress', '/science', ...STRENGTH_TEST_IDS.map((id) => `/test/${id}`)];
  for (const [width, height, colorScheme] of [[320, 640, 'light'], [1440, 900, 'dark']] as const) {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ colorScheme });
    for (const path of paths) {
      await page.goto(`/strength${path}`);
      await expect(h1(page)).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} ${width}`).toBeLessThanOrEqual(0);
    }
  }
});

test('works in English', async ({ page }) => {
  await setup(page);
  await squatTest(page, '90');
  await page.goto('/profile');
  await page.getByText('English').click();
  await expect(h1(page)).toHaveText('Profile');
  for (const path of ['', '/setup', '/tests', '/test/rsi', '/exercises', '/exercise/nordic', '/plan', '/plan/new', '/progress', '/session/free', '/science']) {
    await page.goto(`/strength${path}`);
    await expect(h1(page)).toBeVisible();
    expect(await page.getByRole('main').innerText(), path).not.toMatch(/[а-яіїєґ]/i);
  }
});

test('a plan that is not needed is deleted', async ({ page }) => {
  await setup(page);
  await page.goto('/strength/plan/new');
  await btn(page, 'Створити').click();
  await expect(page).not.toHaveURL(/plan\/new$/);
  await page.goto('/strength/plan');
  await btn(page, 'Видалити програму').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Видалити програму', exact: true }).click();
  await expect(btn(page, 'Видалити програму')).toHaveCount(0);
  await page.reload();
  await expect(h1(page)).toBeVisible();
  await expect(btn(page, 'Видалити програму')).toHaveCount(0);
});
