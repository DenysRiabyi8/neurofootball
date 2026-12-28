import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { uk as aerobic } from '@/aerobic/text/uk';
import signals from '@/assets/audio/signals.json';
import voice from '@/assets/audio/voice-uk.json';
import { createProblem } from '@/exercises/ball-math';
import { uk } from '@/locales/uk';
import { recorded } from '@/services/speech';
import { seeded } from '@/utils/rng';

const math = (s: string) => s.replaceAll('+', uk.speech.plus).replaceAll('−', uk.speech.minus).replaceAll('×', uk.speech.times).replaceAll('÷', uk.speech.divide);

describe('recorded voice', () => {
  it('has every command of the app', () => {
    const texts = [
      ...Object.values(uk.actions), ...Object.values(uk.rules), uk.go, uk.noGo, uk.speech.recall, uk.speech.rest, uk.stage.right,
      ...Object.values(aerobic.run.say), aerobic.test.last30, ...[1, 2, 3, 4, 5].map(aerobic.test.minutesLeft),
      'Робота', 'До кнопки', 'Приготуйся', 'Відпочинок між серіями', 'Наступний підхід', 'Останній повтор', 'Тренування завершено',
    ];
    expect(texts.filter((x) => !recorded(x))).toEqual([]);
  });
  it('joins actions, sums and running speeds', () => {
    expect(recorded([uk.actions.feint, uk.actions.switchFoot].join(uk.speech.then))).toEqual(['Фінт', 'потім', 'Зміна ноги']);
    expect(recorded(math('12 + 7 − 3'))).toEqual(['12', 'плюс', '7', 'мінус', '3']);
    expect(recorded(`${aerobic.test.line('A')}. 13,5`)).toEqual(['Лінія A', '13', 'і п’ять']);
    expect(recorded(`${aerobic.test.line('C')}. 9,0`)).toEqual(['Лінія C', '9']);
  });
  it('covers every sum the exercise can make', () => {
    const r = seeded(5);
    for (const ops of ['add10', 'addSub20', 'mulSub', 'twoOps', 'mixed'] as const) for (let i = 0; i < 500; i++) expect(recorded(math(createProblem(r, ops).text))).not.toBeNull();
  });
  it('leaves unknown words to the voice of the device', () => expect([recorded('Фінт Марадони'), recorded('8,3'), recorded('')]).toEqual([null, null, null]));
  it('the index matches the files', () => {
    for (const [name, index] of [['signals', signals], ['voice-uk', voice]] as const) {
      const size = readFileSync(`src/assets/audio/${name}.bin`).length;
      const end = Object.values(index).sort((a, b) => a[0]! - b[0]!).reduce((at, [offset, length]) => { expect(offset).toBe(at); return at + length!; }, 0);
      expect(end).toBe(size);
    }
  });
});
