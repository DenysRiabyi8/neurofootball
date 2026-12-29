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
const rate = (page: Page, group: string, value: string) => page.getByRole('radiogroup', { name: group, exact: true }).getByRole('radio').filter({ hasText: new RegExp(`^${value}$`) }).click();
/** Moves the clock in small steps, so timers and the screen stay together. */
const pass = async (page: Page, seconds: number) => {
  for (let left = seconds; left > 0; left -= 20) await page.clock.runFor(Math.min(20, left) * 1000);
};

async function setup(page: Page, healthy = true) {
  await page.goto('/aerobic/setup');
  const groups = page.getByRole('radiogroup').filter({ has: page.getByRole('radio', { name: 'Ні', exact: true }) });
  await expect(groups).toHaveCount(3);
  for (let i = 0; i < 3; i++) await groups.nth(i).getByRole('radio', { name: !healthy && i === 0 ? 'Так' : 'Ні', exact: true }).click();
  await btn(page, 'Зберегти').click();
  await expect(page).toHaveURL(/\/aerobic$/);
}
async function manualTest(page: Page, id: string, fill: () => Promise<void>) {
  await page.goto(`/aerobic/test/${id}`);
  await btn(page, 'Ввести результат').click();
  await fill();
  await btn(page, 'Зберегти результат').click();
  await expect(page.getByTestId('test-saved')).toBeVisible();
}
const sixMinutes = (page: Page, metres: string) => manualTest(page, 'six', () => page.getByLabel('Дистанція, м').fill(metres));
async function readyAndStart(page: Page, mark = '4') {
  await btn(page, 'Почати').click();
  for (const g of ['Сон', 'Енергія', 'Ноги', 'Настрій і бажання']) await rate(page, g, mark);
  await btn(page, 'Перевірити').click();
}
async function report(page: Page, rpe: string, symptom?: string) {
  await rate(page, 'Важкість усього тренування', rpe);
  for (const g of ['Сили зараз', 'Самопочуття', 'Відновлення перед сесією']) await rate(page, g, '4');
  if (symptom) await page.getByLabel(symptom).check();
  await btn(page, 'Зберегти').click();
  await expect(page.getByTestId('decision')).toBeVisible();
}

test('the running module opens from the training page and hides nothing of the old one', async ({ page }) => {
  await page.goto('/training');
  await expect(page.getByRole('main').locator('a[href^="/module/"]')).toHaveCount(4);
  await page.getByRole('link', { name: /^Біг/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Біг');
  await btn(page, 'Налаштувати').click();
  await expect(page).toHaveURL(/setup/);
});

test('setup, test and program: the session shows speed, pace and metres', async ({ page }) => {
  await setup(page);
  await expect(page.getByText('Швидкості ще невідомі')).toBeVisible();
  await sixMinutes(page, '1500');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('15 км/год');
  await btn(page, 'До плану').click();
  await btn(page, 'Створити програму').click();
  await page.getByText('8 тиж.').click();
  await btn(page, 'Створити програму').click();
  await expect(page.getByText(/Тиждень 1 з 8/).first()).toBeVisible();
  await btn(page, 'Відкрити').click();
  await expect(page.getByText('км/год').first()).toBeVisible();
  await expect(page.getByText('хв/км').first()).toBeVisible();
  await expect(page.getByText('Метрів за інтервал')).toBeVisible();
  for (const q of ['Що дає', 'Чому такі числа']) await expect(page.getByText(q, { exact: true })).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/aero-session.png`, fullPage: true });
});

test('an interval session runs by the clock, is saved and explained', async ({ page }) => {
  test.slow();
  await setup(page);
  await sixMinutes(page, '1500');
  await page.goto('/aerobic/plan/new');
  await btn(page, 'Створити програму').click();
  await btn(page, 'Відкрити').click();
  await readyAndStart(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Біжи за планом');
  await btn(page, 'До таймера').click();
  await page.getByText('Розминка в застосунку').click();
  await btn(page, 'Почати').click();
  const stage = page.getByTestId('aerobic-stage');
  await expect(stage).toHaveAttribute('data-kind', 'ready');
  await pass(page, 11);
  await expect(stage).toHaveAttribute('data-kind', 'work');
  const before = await page.getByTestId('aerobic-left').textContent();
  await btn(page, 'Пауза').click();
  await pass(page, 40);
  await expect(page.getByTestId('aerobic-left')).toHaveText(before!);
  await btn(page, 'Продовжити').click();
  for (let i = 0; i < 100 && (await stage.isVisible()); i++) await pass(page, 40);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Як пройшло?');
  await report(page, '7');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Залишаємо обсяг');
  await expect(page.getByText('Добра сесія. Обсяг виросте, якщо наступна буде такою самою.')).toBeVisible();
  await btn(page, 'Готово').click();
  await page.goto('/aerobic/progress');
  await expect(page.getByText('1 з 1 запланованих до сьогодні')).toBeVisible();
  await expect(page.getByRole('img', { name: /Навантаження за тиждень/ })).toBeVisible();
});

test('a session stopped early counts only what was run and lowers the dose', async ({ page }) => {
  await setup(page);
  await sixMinutes(page, '1500');
  await page.goto('/aerobic/protocol/long');
  await readyAndStart(page);
  await btn(page, 'До таймера').click();
  await page.getByText('Розминка в застосунку').click();
  await btn(page, 'Почати').click();
  await pass(page, 200);
  await btn(page, 'Завершити').click();
  await expect(page.getByText(/Виконано 1 з/)).toBeVisible();
  await btn(page, 'Завершити й зберегти').click();
  await report(page, '9');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Зменшуємо обсяг');
  await expect(page.getByText('Виконано менше ніж 75% інтервалів.')).toBeVisible();
});

test('warning symptoms stop hard running until a new health check', async ({ page }) => {
  await setup(page);
  await page.goto('/aerobic/protocol/easy');
  await readyAndStart(page);
  await btn(page, 'До таймера').click();
  await page.getByText('Розминка в застосунку').click();
  await btn(page, 'Почати').click();
  await pass(page, 100);
  await btn(page, 'Завершити').click();
  await btn(page, 'Завершити й зберегти').click();
  await report(page, '4', 'Біль або тиск у грудях');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Інтенсивний біг зупинено');
  await btn(page, 'Готово').click();
  await expect(page.getByRole('heading', { name: 'Інтенсивний біг зупинено' })).toBeVisible();
  await page.goto('/aerobic-run/long/0/0/free');
  await expect(page.getByTestId('aerobic-stage')).toHaveCount(0);
  await expect(btn(page, 'Почати')).toHaveCount(0);
  await setup(page);
  await expect(page.getByRole('heading', { name: 'Інтенсивний біг зупинено' })).toHaveCount(0);
});

test('chest pain before a session gives no start button', async ({ page }) => {
  await setup(page);
  await page.goto('/aerobic/protocol/long');
  await btn(page, 'Почати').click();
  for (const g of ['Сон', 'Енергія', 'Ноги', 'Настрій і бажання']) await rate(page, g, '5');
  await page.getByLabel('Біль або тиск у грудях').check();
  await btn(page, 'Перевірити').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Не бігай і звернися до лікаря');
  await expect(btn(page, 'До таймера')).toHaveCount(0);
});

const answers = async (page: Page, yes: number | null) => {
  const all = page.getByRole('radiogroup');
  const n = await all.count();
  for (let i = 0; i < n; i++) await all.nth(i).getByRole('radio', { name: i === yes ? 'Так' : 'Ні', exact: true }).click();
};

test('a maximal test is closed after a warning answer', async ({ page }) => {
  await page.goto('/aerobic/test/ift');
  await btn(page, 'Пройти тест').click();
  await expect(btn(page, 'До старту')).toBeDisabled();
  await answers(page, 1);
  await expect(page.getByText('Спершу лікар')).toBeVisible();
  await expect(btn(page, 'До старту')).toHaveCount(0);
});

test('30-15 IFT keeps the protocol times and offers the last full stage', async ({ page }) => {
  test.slow();
  await page.goto('/aerobic/test/ift');
  await btn(page, 'Пройти тест').click();
  await answers(page, null);
  await btn(page, 'До старту').click();
  await btn(page, 'Старт').click();
  const stage = page.getByTestId('test-stage');
  await pass(page, 6);
  await expect(stage).toContainText('8,0');
  await expect(stage).toContainText('Біг');
  await pass(page, 30);
  await expect(stage).toContainText('Ходьба');
  await expect(stage).toContainText('8,5');
  await pass(page, 45 * 4);
  await btn(page, 'Зупинитися').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Результат тесту');
  await btn(page, 'Зберегти результат').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('10 км/год');
});

test('every test opens, runs and stops', async ({ page }) => {
  test.slow();
  for (const id of ['yoyo1', 'yoyo2', 'six', 'mas', 'vameval']) {
    await page.goto(`/aerobic/test/${id}`);
    await btn(page, 'Пройти тест').click();
    await answers(page, null);
    await btn(page, 'До старту').click();
    await btn(page, 'Старт').click();
    await pass(page, id === 'mas' ? 425 : id === 'six' ? 366 : 100);
    if (id !== 'six') await btn(page, id === 'mas' ? 'Фініш' : 'Зупинитися').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Результат тесту');
    if (id === 'six') await page.getByLabel('Дистанція, м').fill('1600');
    await btn(page, 'Зберегти результат').click();
    await expect(page.getByTestId('test-saved')).toBeVisible();
  }
  await page.goto('/aerobic/tests');
  await expect(page.getByRole('main').getByText('16 км/год')).toBeVisible();
});

test('a new test changes the speeds and is compared with the old one', async ({ page }) => {
  await setup(page);
  await sixMinutes(page, '1500');
  await page.goto('/aerobic/protocol/masref');
  await expect(page.getByText('15,0 км/год').first()).toBeVisible();
  await sixMinutes(page, '1600');
  await expect(page.getByText('Різниця більша за типову похибку тесту, тож це, ймовірно, справжній ріст.')).toBeVisible();
  await page.goto('/aerobic/protocol/masref');
  await expect(page.getByText('16,0 км/год').first()).toBeVisible();
  await page.goto('/aerobic/protocol/viftref');
  await expect(page.getByText('Потрібен 30-15 IFT')).toBeVisible();
});

test('a match moves the hard sessions away and team load is saved', async ({ page }) => {
  await setup(page);
  await page.goto('/aerobic/plan/new');
  await btn(page, 'Створити програму').click();
  const grid = page.getByRole('group', { name: 'Календар' });
  await expect(grid.getByRole('button', { name: /28 грудня, Інтервали/ })).toBeVisible();
  await grid.getByRole('button', { name: /29 грудня/ }).click();
  await page.getByText('Матч цього дня').click();
  await expect(grid.getByRole('button', { name: /29 грудня, Матч/ })).toBeVisible();
  await expect(grid.getByRole('button', { name: /28 грудня, Інтервали/ })).toHaveCount(0);
  await grid.getByRole('button', { name: /28 грудня/ }).click();
  await btn(page, 'Додати навантаження').click();
  await rate(page, 'Важкість усього тренування', '6');
  await page.getByRole('dialog').getByRole('button', { name: 'Зберегти' }).click();
  await expect(page.getByText(/90 хв, 540/)).toBeVisible();
});

test('works in English', async ({ page }) => {
  await page.goto('/profile');
  await page.getByText('English').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Profile');
  for (const [path, title] of [['', 'Running'], ['/tests', 'Tests'], ['/protocols', 'Interval library'], ['/science', 'The science'], ['/setup', 'Running settings']]) {
    await page.goto(`/aerobic${path}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title!);
    expect(await page.getByRole('main').innerText()).not.toMatch(/[а-яіїєґ]/i);
  }
});

test('a plan that is not needed is deleted', async ({ page }) => {
  await setup(page);
  await sixMinutes(page, '1500');
  await page.goto('/aerobic/plan/new');
  await btn(page, 'Створити програму').click();
  await expect(page).not.toHaveURL(/plan\/new$/);
  await page.goto('/aerobic/plan');
  await btn(page, 'Видалити програму').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Видалити програму', exact: true }).click();
  await expect(btn(page, 'Видалити програму')).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(btn(page, 'Видалити програму')).toHaveCount(0);
});
