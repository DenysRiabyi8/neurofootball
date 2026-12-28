import type { Page } from '@playwright/test';

/**
 * Plays an exercise through the real interface on a controlled clock.
 * It answers without looking for the right answer: accuracy is covered by unit tests.
 */
export async function play(page: Page, onView?: (key: string) => Promise<void>, limitMs = 400_000) {
  const seen = new Set<string>();
  const stage = page.locator('.stage');
  for (let t = 0; t < limitMs; t += 250) {
    if (!(await stage.count())) return seen;
    const view = (await stage.getAttribute('data-view', { timeout: 500 }).catch(() => null)) ?? 'end';
    if (onView && !seen.has(view)) await onView(view);
    seen.add(view);
    await answer(page, view);
    await page.clock.runFor(250);
  }
  throw new Error(`Not finished. Seen: ${[...seen].join(', ')}`);
}

async function answer(page: Page, view: string) {
  const click = async (selector: string) => {
    const el = page.locator(selector);
    if (await el.count()) await el.first().dispatchEvent('click').catch(() => {});
  };
  if (view === 'rules' || view === 'rest') await click('.stage-main button.w-full, .stage-main button.min-h-13');
  if (view === 'review') await click('.stage-main button.bg-linear-\\[100deg\\,\\#7149ff\\,\\#3f62f5\\]');
  if (view === 'keypad') {
    await page.locator('.stage-main button', { hasText: /^7$/ }).click();
    await page.locator('.stage-main button').nth(11).click();
  }
  if (view === 'recall') {
    const slots = await page.locator('.stage-main ol > li').count();
    for (let i = 0; i < slots; i++) await page.locator('.stage-main button[aria-pressed=false]').first().click();
    await page.locator('.stage-main button').last().click();
  }
  if (view === 'targets') await page.locator('[data-state=on]').first().dispatchEvent('pointerdown').catch(() => {});
  if (view === 'choice') {
    const b = page.locator('.stage-main button');
    if (await b.count()) await b.first().dispatchEvent('pointerdown').catch(() => {});
  }
  if (view === 'go') await page.locator('.stage').dispatchEvent('pointerdown').catch(() => {});
  if (view === 'field' || view === 'pitch') {
    const check = page.locator('.stage-foot button.w-full:not(.invisible)');
    if (await check.count()) {
      if (await check.isEnabled()) await check.click();
      else await tapPlayers(page);
    }
  }
}

/** The canvas has no elements, so objects that are not picked yet are found by their color. */
async function tapPlayers(page: Page) {
  const box = (await page.getByTestId('field').boundingBox())!;
  const at = await page.getByTestId('field').evaluate((el: HTMLCanvasElement) => {
    const { width, height } = el;
    const { data } = el.getContext('2d')!.getImageData(0, 0, width, height);
    const free = (x: number, y: number) => {
      const i = (Math.round(y) * width + Math.round(x)) * 4;
      const rgb = `${data[i]},${data[i + 1]},${data[i + 2]},${data[i + 3]}`;
      return ['43,45,64,255', '255,255,255,255', '21,22,34,255'].includes(rgb);
    };
    const k = width / el.clientWidth;
    const found: { x: number; y: number }[] = [];
    for (let y = 12 * k; y < height - 12 * k; y += 4 * k) {
      for (let x = 12 * k; x < width - 12 * k; x += 4 * k) {
        if ([[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]].every(([a, b]) => free(x + a! * k, y + b! * k))) found.push({ x: x / k, y: y / k });
      }
    }
    return found[Math.floor(Math.random() * found.length)] ?? null;
  });
  if (at) await page.mouse.click(box.x + at.x, box.y + at.y);
}
