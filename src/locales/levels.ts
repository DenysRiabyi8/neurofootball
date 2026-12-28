import { levelConfig } from '@/config/levels';
import type { ExerciseId, Lang, Level } from '@/types';
import { pluralUk } from './uk';

/** Level descriptions are built from the real configuration, so they can never disagree with it. */
export function levelText(id: ExerciseId, level: Level, lang: Lang): string {
  const uk = lang === 'uk';
  const num = (n: number) => (uk ? String(n).replace('.', ',') : String(n));
  const sec = (ms: number) => `${num(ms / 1000)} ${uk ? 'с' : 's'}`;
  const range = ([a, b]: readonly [number, number]) =>
    a === b ? sec(a) : `${num(a / 1000)}–${num(b / 1000)} ${uk ? 'с' : 's'}`;
  const n = (k: number, one: string, few: string, many: string, en: string, enMany = `${en}s`) =>
    uk ? `${k} ${pluralUk(k, one, few, many)}` : `${k} ${k === 1 ? en : enMany}`;
  const every = (r: readonly [number, number]) => (uk ? `сигнал кожні ${range(r)}` : `a signal every ${range(r)}`);
  const show = (ms: number) => (uk ? `показ ${sec(ms)}` : `shown for ${sec(ms)}`);
  const t = (a: string, b: string) => (uk ? a : b);
  const join = (...xs: (string | false)[]) => xs.filter(Boolean).join(', ');

  switch (id) {
    case 'scan-numbers': {
      const c = levelConfig(id, level);
      return join(n(c.digits, 'цифра', 'цифри', 'цифр', 'digit'), c.scatter && t('у різних частинах екрана', 'in different parts of the screen'), show(c.showMs), every(c.every));
    }
    case 'scan-colors': {
      const c = levelConfig(id, level);
      return join(n(c.colors, 'колір', 'кольори', 'кольорів', 'color'), show(c.showMs), !!c.remapEveryMs && t('значення змінюються', 'meanings change'), every(c.every));
    }
    case 'scan-direction': {
      const c = levelConfig(id, level);
      return join(n(c.dirs, 'напрямок', 'напрямки', 'напрямків', 'direction'), c.sequence > 1 && t('по два поспіль', 'two in a row'), c.inverse && t('прямі та інверсні команди', 'direct and inverse commands'), show(c.showMs), every(c.every));
    }
    case 'scan-memory': {
      const c = levelConfig(id, level);
      return join(c.mixed ? t(`${c.length} сигналів: цифри, кольори, символи`, `${c.length} signals: digits, colors, symbols`) : n(c.length, 'цифра', 'цифри', 'цифр', 'digit'), c.reverse && t('у зворотному порядку', 'in reverse order'), show(c.showMs));
    }
    case 'ball-math': {
      const c = levelConfig(id, level);
      const ops = {
        add10: t('додавання до 10', 'addition up to 10'), addSub20: t('додавання й віднімання до 20', 'addition and subtraction up to 20'), mulSub: t('множення й віднімання', 'multiplication and subtraction'),
        twoOps: t('дві дії в одному прикладі', 'two operations in one sum'), mixed: t('змішані дії', 'mixed operations'),
      }[c.ops];
      const text = join(ops, c.limitMs ? t(`на відповідь ${sec(c.limitMs)}`, `${sec(c.limitMs)} to answer`) : false);
      return text[0]!.toUpperCase() + text.slice(1);
    }
    case 'ball-memory': {
      const c = levelConfig(id, level);
      return join(n(c.length, 'символ', 'символи', 'символів', 'symbol'), t(`${sec(c.workMs)} роботи з м’ячем`, `${sec(c.workMs)} of ball work`), c.reverse && t('у зворотному порядку', 'in reverse order'));
    }
    case 'ball-decision': {
      const c = levelConfig(id, level);
      return join(n(c.actions, 'дія', 'дії', 'дій', 'action'), c.combo && t('по дві поспіль', 'two in a row'), c.coded && t('команда зашифрована кольором і символом', 'coded by color and symbol'), every(c.every));
    }
    case 'rule-switching': {
      const c = levelConfig(id, level);
      return join(n(c.signals, 'сигнал', 'сигнали', 'сигналів', 'signal'), n(c.ruleSets, 'правило', 'правила', 'правил', 'rule'),
        c.switchEveryMs ? t(`зміна кожні ${range(c.switchEveryMs)}`, `switch every ${range(c.switchEveryMs)}`) : t('правило вмикає рамка', 'a frame selects the rule'));
    }
    case 'multiple-object-tracking': {
      const c = levelConfig(id, level);
      return join(n(c.objects, 'об’єкт', 'об’єкти', 'об’єктів', 'object'), n(c.targets, 'ціль', 'цілі', 'цілей', 'target'), t(`рух ${sec(c.moveMs)}`, `${sec(c.moveMs)} of movement`));
    }
    case 'football-tracking': {
      const c = levelConfig(id, level);
      return join(t(`${c.targets} з ${c.players} гравців`, `${c.targets} of ${c.players} players`), c.freePartner ? t('і вільний партнер', 'plus the free team-mate') : c.ball && t('і м’яч', 'plus the ball'), t(`рух ${sec(c.moveMs)}`, `${sec(c.moveMs)} of movement`));
    }
    case 'peripheral-vision': {
      const c = levelConfig(id, level);
      return join(n(c.items, 'символ', 'символи', 'символів', 'symbol'), c.centre && t('цифра в центрі', 'a digit in the centre'), c.distance > 0.6 && t('далі від центру', 'farther from the centre'), show(c.showMs));
    }
    case 'reaction-touch': {
      const c = levelConfig(id, level);
      return join(n(c.targets, 'ціль', 'цілі', 'цілей', 'target'), c.varied && t('різні розміри й місця', 'different sizes and places'), c.moving && t('рух і хибні сигнали', 'movement and false signals'), t(`на дотик ${sec(c.windowMs)}`, `${sec(c.windowMs)} to tap`));
    }
    case 'go-no-go': {
      const c = levelConfig(id, level);
      const rule = {
        single: t('один дозволений і один заборонений сигнал', 'one allowed and one forbidden signal'), multi: t('два дозволені й два заборонені', 'two allowed and two forbidden'),
        combo: t('поєднання кольору й форми', 'color and shape combined'), dynamic: t('правило змінюється', 'the rule changes'),
      }[c.rule];
      return join(rule[0]!.toUpperCase() + rule.slice(1), t(`на екрані ${sec(c.windowMs)}`, `on screen for ${sec(c.windowMs)}`));
    }
    case 'choice-reaction': {
      const c = levelConfig(id, level);
      return join(n(c.options, 'варіант', 'варіанти', 'варіантів', 'option'), c.conflict && t('колір і форма суперечать', 'color and shape conflict'), t(`на відповідь ${sec(c.windowMs)}`, `${sec(c.windowMs)} to answer`));
    }
    case 'audio-visual-reaction': {
      const c = levelConfig(id, level);
      return join(n(c.tones, 'звук', 'звуки', 'звуків', 'sound'), c.visuals > 0 && n(c.visuals, 'символ', 'символи', 'символів', 'symbol'),
        c.priority ? t('суперечать, пріоритет змінюється', 'in conflict, priority changes') : c.simultaneous ? t('одночасно', 'at the same time') : c.visuals > 0 && (c.order === 'random' ? t('у випадковому порядку', 'in random order') : t('по черзі', 'taking turns')));
    }
  }
}
