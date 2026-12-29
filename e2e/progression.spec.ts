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
const h1 = (page: Page) => page.getByRole('heading', { level: 1 });
const SHOTS = process.env.SHOTS;
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}_${page.viewportSize()!.width}.png`, fullPage: true });
};
const healthy = async (page: Page) => {
  for (const no of await page.getByRole('radio', { name: 'Ні', exact: true }).all()) await no.click();
};
const next = (page: Page) => btn(page, 'Далі').click();
/** From the result through the goal and the days to the last step. */
const toEnd = async (page: Page) => {
  for (let i = 0; i < 3; i++) await next(page);
  await healthy(page);
};
/** The answers of the short form, all of them good. */
const fine = async (page: Page, effort = 'Помірно') => {
  for (const x of await page.getByRole('radio', { name: '3', exact: true }).all()) await x.click();
  await page.getByRole('radio', { name: effort, exact: true }).click();
  await page.getByRole('radio', { name: 'Ні', exact: true }).click();
};
async function addSquat(page: Page) {
  await page.goto('/progression/new/strength');
  await page.getByLabel('Вага, кг', { exact: true }).fill('80');
  await toEnd(page);
}
async function addRun(page: Page, time = '25:00') {
  await page.goto('/progression/new/aerobic');
  await page.getByLabel('Дистанція, м', { exact: true }).first().fill('5000');
  await page.getByLabel(/^Час/).first().fill(time);
  await toEnd(page);
}
const create = async (page: Page) => {
  await btn(page, 'Створити план').click();
  await expect(page).toHaveURL(/\/progression\/plan$/);
  await expect(page.getByRole('heading', { name: 'Чому план саме такий' })).toBeVisible();
  await btn(page, 'Назад').click();
  await expect(page).toHaveURL(/\/progression$/);
};

test('from a result to the next weight, day by day', async ({ page }) => {
  await page.goto('/');
  const skip = btn(page, 'Пропустити');
  await skip.click();
  await page.getByRole('navigation').getByRole('link', { name: 'Мій план' }).click();
  await btn(page, 'Додати силову вправу').click();
  await next(page);
  await expect(page.getByRole('alert')).toHaveText('Заповни результат');
  await page.getByLabel('Вага, кг', { exact: true }).fill('80');
  await next(page);
  await expect(page.getByRole('heading', { name: 'Мета й досвід' })).toBeVisible();
  // Back goes one step and keeps the answers
  await btn(page, 'Назад').click();
  await expect(page.getByLabel('Вага, кг', { exact: true })).toHaveValue('80');
  await next(page);
  await next(page);
  await next(page);
  await expect(page.getByText('Перше тренування')).toBeVisible();
  await btn(page, 'Створити план').click();
  await expect(page.getByRole('alert')).toContainText('здоров’я');
  await healthy(page);
  await shot(page, 'form-strength');
  await create(page);
  await expect(page.getByText('77,5 кг').or(page.getByText('75 кг')).first()).toBeVisible();
  await shot(page, 'dash-one');

  // Every session explains itself
  await btn(page, 'Почати').click();
  for (const q of ['Що дає', 'Чому сьогодні', 'Чому такі числа']) await expect(page.getByText(q, { exact: true })).toBeVisible();
  await expect(page.getByText(/Твій максимум на один раз близько/)).toBeVisible();

  // More in reserve than planned gives a heavier or longer next session
  await btn(page, 'Записати результат').click();
  await btn(page, 'Зберегти').click();
  await expect(page.getByRole('alert')).toHaveText('Познач, скільки ще повторів вийшло б');
  await page.getByRole('radio', { name: '3', exact: true }).click();
  await btn(page, 'Зберегти').click();
  await expect(page.getByRole('alert')).toHaveText('Познач, наскільки було важко');
  await page.getByRole('radio', { name: 'Важко', exact: true }).click();
  await btn(page, 'Зберегти').click();
  await expect(page.getByRole('alert')).toHaveText('Дай відповідь, чи щось боліло');
  await page.getByRole('radio', { name: 'Ні', exact: true }).click();
  await shot(page, 'log-strength');
  await btn(page, 'Зберегти').click();
  await expect(h1(page)).toHaveText('План перераховано');
  await expect(page.getByText('Минулого разу сил лишилося більше, ніж планувалося.')).toBeVisible();
  await shot(page, 'saved');
  await btn(page, 'До плану').click();
  await expect(page.getByText(/Важке тренування краще після/)).toBeVisible();
  // The record survives a reload and stands in the history of the exercise
  await page.reload();
  await page.getByRole('link', { name: /максимум на один раз/ }).click();
  await expect(page.getByText('Минулого разу сил лишилося більше, ніж планувалося.')).toBeVisible();
  await page.clock.runFor(500);
  await expect(page.getByRole('img', { name: /Прогноз/ })).toBeVisible();
  await shot(page, 'track-strength');
  await page.getByRole('button', { name: /Видалити запис/ }).click();
  await btn(page, 'Видалити запис').click();
  await expect(page.getByText('Тут з’являться записи')).toBeVisible();
});

test('running and strength share one calendar', async ({ page }) => {
  await addSquat(page);
  await create(page);
  await addRun(page);
  await shot(page, 'form-run');
  await create(page);
  await shot(page, 'dash-both');
  await btn(page, 'Почати').click();
  await page.getByText('Докладніше', { exact: true }).click();
  await expect(page.getByText('Після цього тренування')).toBeVisible();
  await shot(page, 'session-run');
  await btn(page, 'Перенести').click();
  // The strength day is not offered
  await expect(page.getByRole('dialog').getByRole('button', { name: /30 грудня/i })).toHaveCount(0);
  await page.getByRole('dialog').getByRole('button', { name: /, 1 січня/i }).click();
  await expect(page).toHaveURL(/plan\?day=2027-01-01/);
  await shot(page, 'plan');
  await page.getByRole('link', { name: /Темпові відрізки/ }).click();
  await expect(page.getByText('День змінено вручну.')).toBeVisible();
});

test('a manual weight counts for one session', async ({ page }) => {
  await addSquat(page);
  await create(page);
  await btn(page, 'Почати').click();
  await page.getByText('Докладніше', { exact: true }).click();
  await shot(page, 'session-strength');
  await btn(page, 'Змінити числа').click();
  await page.getByRole('dialog').getByLabel('Вага, кг', { exact: true }).fill('70');
  await btn(page, 'Застосувати').click();
  await expect(page.getByText('Числа змінено вручну.')).toBeVisible();
  await expect(page.getByText('70 кг', { exact: true })).toBeVisible();
  await btn(page, 'Змінити числа').click();
  await btn(page, 'Повернути розрахунок').click();
  await expect(page.getByText('Числа змінено вручну.')).toHaveCount(0);
});

test('a dangerous symptom pauses the plans', async ({ page }) => {
  await addRun(page);
  await create(page);
  await btn(page, 'Почати').click();
  await btn(page, 'Записати результат').click();
  await fine(page);
  await page.getByRole('radio', { name: 'Так', exact: true }).click();
  await btn(page, 'Зберегти').click();
  await expect(page.getByRole('alert')).toHaveText('Познач, що саме боліло або турбувало');
  await page.getByLabel('Біль або тиск у грудях').check();
  await btn(page, 'Зберегти').click();
  await expect(page.getByRole('heading', { name: 'Плани на паузі' })).toBeVisible();
  await page.goto('/progression');
  await expect(page.getByRole('heading', { name: 'Плани на паузі' })).toBeVisible();
  await expect(btn(page, 'Почати')).toHaveCount(0);
});

test('impossible and contradicting results are refused', async ({ page }) => {
  await page.goto('/progression/new/aerobic');
  await page.getByLabel('Дистанція, м', { exact: true }).first().fill('5000');
  await page.getByLabel(/^Час/).first().fill('5:00');
  await next(page);
  await expect(page.getByRole('alert')).toContainText('Така швидкість неможлива');
  await page.getByLabel(/^Час/).first().fill('25:00');
  await page.getByLabel('Найдовше тренування за місяць, хв').fill('300');
  await next(page);
  await expect(page.getByRole('alert')).toContainText('суперечать');
  await page.goto('/progression/new/strength');
  await page.getByLabel('Вага, кг', { exact: true }).fill('900');
  await next(page);
  await expect(page.getByRole('alert')).toContainText('поза можливими');
});

test('the calculator opens from the training page and plans for the chosen term', async ({ page }) => {
  await page.goto('/training');
  await page.getByRole('link', { name: /Калькулятор прогресії/ }).click();
  await expect(h1(page)).toHaveText('Калькулятор прогресії');
  await shot(page, 'calculator');
  await page.getByRole('link', { name: /Силова вправа/ }).click();
  await page.getByLabel('Вправа').selectOption('own');
  await page.getByLabel('Назва').fill('Тяга в машині');
  await page.getByLabel('Вага, кг', { exact: true }).fill('60');
  await next(page);
  await next(page);
  await page.getByRole('radio', { name: '8', exact: true }).click();
  await shot(page, 'term');
  await next(page);
  await healthy(page);
  await btn(page, 'Створити план').click();
  await expect(h1(page)).toHaveText('План на 8 тижнів');
  await expect(page.getByRole('button', { name: /^(Цей тиждень|Тиждень)/ })).toHaveCount(8);
  await expect(page.getByText(/^Від .+ кг до .+ кг\. Спершу додаються повтори/)).toBeVisible();

  // Two weeks later a run joins the plan, or restarts it with another term
  await page.clock.setFixedTime(new Date('2027-01-12T10:00:00'));
  await page.goto('/progression/new/aerobic');
  await page.getByLabel('Дистанція, м', { exact: true }).first().fill('3000');
  await page.getByLabel(/^Час/).first().fill('14:00');
  await next(page);
  await next(page);
  await expect(page.getByText(/Зараз тиждень 3 з 8/)).toBeVisible();
  await page.getByRole('radio', { name: '24', exact: true }).click();
  await expect(page.getByText(/почнеться від сьогодні й триватиме 24 тижні/)).toBeVisible();
  await next(page);
  await btn(page, 'Створити план').click();
  await expect(h1(page)).toHaveText('План на 24 тижні');
  await expect(page.getByRole('button', { name: /^Цей тиждень/ })).toContainText('12 січ');
  await expect(page.getByText(/хвилин на тиждень\. Спершу зростає обсяг/)).toBeVisible();
  await expect(page.getByRole('button', { name: /^Цей тиждень/ })).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText(/може довго не змінюватися/)).toBeVisible();
  await shot(page, 'plan-24');
});

test('the whole plan is a list of weeks', async ({ page }) => {
  await addSquat(page);
  await create(page);
  await addRun(page);
  await create(page);
  await page.getByRole('link', { name: /Весь план/ }).click();
  await expect(h1(page)).toHaveText('План на 12 тижнів');
  await expect(page.getByRole('button', { name: /^(Цей тиждень|Тиждень)/ })).toHaveCount(12);
  await page.getByRole('button', { name: /^Тиждень 8/ }).click();
  await expect(page.locator('main ol ul > li')).toHaveCount(7);
  await page.locator('main ol ul a').first().click();
  await expect(page.getByText(/Це прогноз/)).toBeVisible();
  await expect(page.getByText('Чому цього дня')).toBeVisible();
  await expect(btn(page, 'Записати результат')).toHaveCount(0);
});

test('what was done differently is recorded', async ({ page }) => {
  await addSquat(page);
  await create(page);
  await btn(page, 'Почати').click();
  await btn(page, 'Записати результат').click();
  await page.getByRole('radio', { name: 'Було інакше' }).click();
  await page.getByRole('group', { name: 'Підхід 1' }).getByLabel('Вага, кг').fill('70');
  await btn(page, 'Прибрати підхід').click();
  await fine(page);
  await btn(page, 'Зберегти').click();
  await expect(h1(page)).toHaveText('План перераховано');
  await btn(page, 'До плану').click();
  await page.getByRole('link', { name: /максимум на один раз/ }).click();
  await expect(page.getByText(/^70 × \d+, 75 × \d+$/)).toBeVisible();
});

test('a missed day is noticed and the plan goes on without extra work', async ({ page }) => {
  await addSquat(page);
  await create(page);
  await expect(btn(page, 'Почати')).toBeVisible();
  await page.clock.setFixedTime(new Date('2027-01-03T10:00:00'));
  await page.goto('/progression');
  await page.getByRole('link', { name: /максимум на один раз/ }).click();
  await expect(page.getByText('Пропущено').first()).toBeVisible();
});

test('marks, settings, science and English', async ({ page }) => {
  await addRun(page);
  await create(page);
  await page.getByRole('link', { name: /Відновлення/ }).click();
  await page.getByRole('radio', { name: '1, погано' }).click();
  await btn(page, 'Зберегти').click();
  await expect(btn(page, 'Збережено')).toBeVisible();
  await shot(page, 'recovery');
  await page.goto('/progression/settings');
  await page.getByRole('radio', { name: '52' }).click();
  await shot(page, 'settings');
  await btn(page, 'Зберегти').click();
  await expect(page.getByText('Тиждень 1 з 52')).toBeVisible();
  await page.goto('/progression/science');
  await page.getByText('Розрахунковий максимум', { exact: true }).click();
  await expect(page.getByRole('link', { name: /LeSuer/ })).toBeVisible();
  await shot(page, 'science');
  await page.goto('/profile');
  await page.getByRole('radio', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  for (const path of ['', '/new', '/plan', '/recovery', '/settings', '/science', '/new/strength', '/new/aerobic']) {
    await page.goto(`/progression${path}`);
    await expect(h1(page)).toBeVisible();
    expect(await page.locator('main').innerText(), path).not.toMatch(/[а-яіїєґ]/i);
  }
});

for (const width of [320, 375, 768, 1024, 1440]) {
  test(`nothing overflows at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await addSquat(page);
    await create(page);
    await addRun(page);
    await create(page);
    const keys = await page.getByRole('link').evaluateAll((xs) => xs.map((x) => x.getAttribute('href')!).filter((h) => h.includes('/track/')));
    for (const path of ['/progression', '/progression/new', '/progression/plan', '/progression/recovery', '/progression/settings', '/progression/science', '/progression/new/strength', '/progression/session/strength-0', '/progression/session/aerobic-0', '/progression/log/strength-0', '/progression/log/aerobic-0', ...keys]) {
      await page.goto(path);
      await expect(h1(page)).toBeVisible();
      await page.clock.runFor(300);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
      if (width === 320 || width === 1440) await shot(page, `w${path.replace(/\W+/g, '-').slice(0, 40)}`);
    }
    // The steps of the form that hold the most buttons
    await page.goto('/progression/new/aerobic');
    await page.getByLabel('Дистанція, м', { exact: true }).first().fill('5000');
    await page.getByLabel(/^Час/).first().fill('25:00');
    await next(page);
    await page.getByRole('radio', { name: 'Дистанція', exact: true }).click();
    await page.getByRole('radio', { name: 'Марафон', exact: true }).click();
    await page.getByLabel(/^Бажаний час/).fill('4:00:00');
    for (const step of ['race', 'time', 'ready']) {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), step).toBeLessThanOrEqual(0);
      expect(await page.getByRole('radio').evaluateAll((xs) => xs.filter((x) => x.scrollWidth > x.clientWidth).map((x) => x.textContent)), step).toEqual([]);
      if (width === 320 || width === 1440) await shot(page, `wf-${step}`);
      if (step !== 'ready') await next(page);
    }
  });
}

test('a target gets an honest answer before and after the plan is made', async ({ page }) => {
  await page.goto('/progression/new/strength');
  await page.getByLabel('Вага, кг', { exact: true }).fill('130');
  await page.getByLabel('Повтори', { exact: true }).fill('1');
  await page.getByRole('radio', { name: '0', exact: true }).click();
  await next(page);
  await page.getByLabel('Бажаний максимум на один раз, кг').fill('160');
  await shot(page, 'target-form');
  await next(page);
  await page.getByRole('radio', { name: '45', exact: true }).click();
  await shot(page, 'time-form');
  await next(page);
  await healthy(page);
  await expect(page.getByTestId('target')).toContainText('160 кг');
  await expect(page.getByTestId('target')).toContainText('Далека ціль');
  await shot(page, 'target-strength');
  await create(page);
  await page.getByRole('link', { name: /максимум на один раз/ }).click();
  await expect(page.getByTestId('target')).toContainText('Далека ціль');
  await shot(page, 'target-track');
  // A closer target is judged at once, and it is not a change of the plan
  await btn(page, 'Змінити мету').click();
  await page.getByLabel('Бажаний максимум на один раз, кг').fill('131');
  await expect(page.getByTestId('target')).toContainText('Реально');
  await btn(page, 'Зберегти').click();
  await expect(page.getByTestId('target')).toContainText('Реально');
  await expect(page.getByText('Тут з’являться записи')).toBeVisible();
});

test('a race has its own plan, a time and a pace', async ({ page }) => {
  await page.goto('/progression/new/aerobic');
  await page.getByLabel('Дистанція, м', { exact: true }).first().fill('5000');
  await page.getByLabel(/^Час/).first().fill('25:00');
  await next(page);
  await page.getByRole('radio', { name: 'Дистанція', exact: true }).click();
  await page.getByRole('radio', { name: 'Півмарафон', exact: true }).click();
  await page.getByLabel(/^Бажаний час/).fill('5:00');
  await next(page);
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByLabel(/^Бажаний час/).fill('1:52:00');
  await shot(page, 'race-form');
  await next(page);
  await next(page);
  await healthy(page);
  await expect(page.getByTestId('target')).toContainText('Півмарафон, 1:52:00');
  await expect(page.getByTestId('target')).toContainText('кілометрів у плані замало');
  await shot(page, 'race-ready');
  await btn(page, 'Створити план').click();
  await expect(page.getByText(/Дистанція довга/)).toBeVisible();
  await shot(page, 'race-plan');
  await page.getByRole('button', { name: /^Тиждень 9/ }).click();
  await expect(page.getByText('У темпі дистанції').first()).toBeVisible();
});

test('another goal keeps the progress and stands in the history', async ({ page }) => {
  await addSquat(page);
  await create(page);
  await btn(page, 'Почати').click();
  await btn(page, 'Записати результат').click();
  await fine(page);
  await btn(page, 'Зберегти').click();
  await btn(page, 'До плану').click();
  const row = page.getByRole('link', { name: /максимум на один раз/ });
  const before = (await row.textContent())!.match(/≈ (\d+)/)![1];
  await row.click();
  await btn(page, 'Змінити мету').click();
  await page.getByRole('radio', { name: 'М’язи', exact: true }).click();
  await page.clock.runFor(1000);
  await btn(page, 'Зберегти').click();
  await expect(page.getByText('Мета: Сила → М’язи')).toBeVisible();
  await shot(page, 'goal-history');
  await btn(page, 'Назад').click();
  expect((await row.textContent())!.match(/≈ (\d+)/)![1]).toBe(before);
});

test('the time of one training can be changed later', async ({ page }) => {
  await addRun(page);
  await create(page);
  await page.goto('/progression/settings');
  await page.getByRole('radio', { name: '30', exact: true }).click();
  await shot(page, 'settings-time');
  await btn(page, 'Зберегти').click();
  await expect(page).toHaveURL(/\/progression$/);
  await btn(page, 'Почати').click();
  await expect(page.getByText(/скорочено, щоб вкластися/)).toBeVisible();
});

test('a plan that is not needed is deleted by parts or as a whole', async ({ page }) => {
  await addSquat(page);
  await create(page);
  await addRun(page);
  await create(page);
  await page.goto('/progression/plan');
  await btn(page, 'Видалити з плану: Біг').click();
  await expect(page.getByRole('dialog')).toContainText('Видалити «Біг» з плану?');
  await btn(page, 'Скасувати').click();
  await shot(page, 'manage');
  await btn(page, 'Видалити з плану: Біг').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Видалити з плану' }).click();
  await expect(btn(page, /Видалити з плану/)).toHaveCount(0);
  await btn(page, 'Видалити весь план').click();
  await shot(page, 'delete-ask');
  await page.getByRole('dialog').getByRole('button', { name: 'Видалити весь план' }).click();
  await expect(page).toHaveURL(/\/progression$/);
  await expect(page.getByRole('link', { name: /максимум на один раз/ })).toHaveCount(0);
  await page.reload();
  await expect(btn(page, 'Почати')).toHaveCount(0);
  // The next plan starts clean
  await addSquat(page);
  await create(page);
  await page.getByRole('link', { name: /максимум на один раз/ }).click();
  await shot(page, 'track-remove');
  await btn(page, 'Видалити з плану').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Видалити з плану' }).click();
  await expect(page).toHaveURL(/\/progression$/);
  await expect(btn(page, 'Почати')).toHaveCount(0);
});
