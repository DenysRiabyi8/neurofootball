import { expect, type Page, test } from '@playwright/test';

/** Listens to what really reaches the speakers, and to requests for the voice of the device. */
interface Heard { cues: { at: number; sec: number }[]; loud: { at: number; peak: number }[]; device: number }
declare global { interface Window { heard: Heard } }

test.beforeEach(({ page }) => page.addInitScript(() => {
  window.heard = { cues: [], loud: [], device: 0 };
  const connect = AudioNode.prototype.connect as (this: AudioNode, to: AudioNode) => AudioNode;
  const taps = new WeakMap<BaseAudioContext, AnalyserNode>();
  AudioNode.prototype.connect = function (this: AudioNode, to: AudioNode) {
    if (to === this.context.destination && this.context instanceof AudioContext) {
      let tap = taps.get(this.context);
      if (!tap) {
        tap = this.context.createAnalyser();
        tap.fftSize = 4096;
        taps.set(this.context, tap);
        const data = new Float32Array(tap.fftSize);
        setInterval(() => {
          tap!.getFloatTimeDomainData(data);
          window.heard.loud.push({ at: performance.now(), peak: Math.max(...data.map(Math.abs)) });
        }, 40);
      }
      connect.call(this, tap);
    }
    return connect.call(this, to);
  } as typeof AudioNode.prototype.connect;
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    window.heard.cues.push({ at: performance.now(), sec: this.buffer!.duration });
    return start.apply(this, args);
  };
  speechSynthesis.speak = () => { window.heard.device++; };
}));

const heard = (page: Page) => page.evaluate(() => window.heard);

test('the test button plays a signal and a recorded voice', async ({ page }) => {
  const signals = page.waitForResponse(/signals.*\.bin/);
  await page.goto('/profile');
  await signals;
  // Until the recordings are decoded a simple tone stands in for the signal
  await page.waitForTimeout(1000);
  await page.getByRole('button', { name: 'Перевірити звук' }).click();
  await expect.poll(async () => (await heard(page)).cues.length).toBe(2);
  await page.waitForTimeout(1500);
  const { loud, device } = await heard(page);
  expect(Math.max(...loud.map((l) => l.peak))).toBeGreaterThan(0.2);
  expect(Math.max(...loud.map((l) => l.peak))).toBeLessThanOrEqual(1);
  expect(device).toBe(0);
});

test('an interval is heard from the countdown to the finish', async ({ page }) => {
  await page.goto('/intervals/new');
  await page.getByLabel('Робота, секунди').fill('6');
  await page.getByLabel('Відпочинок, секунди').fill('5');
  await page.getByLabel('Повтори', { exact: true }).fill('2');
  await page.getByRole('button', { name: 'Почати', exact: true }).click();
  const at = async (kind: string) => {
    await expect(page.getByTestId('interval-stage')).toHaveAttribute('data-kind', kind, { timeout: 15_000 });
    return page.evaluate(() => performance.now());
  };
  const work = await at('work');
  const rest = await at('rest');
  await expect(page.getByTestId('interval-finished')).toBeVisible({ timeout: 20_000 });
  const finish = await page.evaluate(() => performance.now());
  await page.waitForTimeout(2500);
  const { cues, loud, device } = await heard(page);
  const peak = (from: number, to: number) => Math.max(0, ...loud.filter((l) => l.at >= from && l.at <= to).map((l) => l.peak));
  for (const start of [work, rest, finish]) expect(peak(start - 100, start + 600)).toBeGreaterThan(0.2);
  for (const start of [work, rest, finish]) expect(peak(start + 700, start + 2300)).toBeGreaterThan(0.1);
  expect(Math.max(...loud.map((l) => l.peak))).toBeLessThanOrEqual(1);
  expect(cues.length).toBeGreaterThanOrEqual(15);
  expect(device).toBe(0);
});
