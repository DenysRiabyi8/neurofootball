import { useData } from '@/hooks/useData';

const uk = {
  title: 'Мої інтервали', create: 'Новий інтервал', empty: 'Тут будуть твої інтервали. Створи свій або почни з готового.', samples: 'Готові зразки',
  start: 'Почати', save: 'Зберегти', edit: 'Змінити', editTitle: 'Інтервал',
  names: { 'sample-30-15': '30/15', 'sample-tabata': 'Табата', 'sample-4x4': '4 × 4 хвилини', 'sample-pyramid': 'Піраміда' } as Record<string, string>,
  mode: 'Вид інтервалу', same: 'Однакові', mixed: 'Різні',
  work: 'Робота', rest: 'Відпочинок', open: 'До кнопки', reps: 'Повтори', sets: 'Серії', setRest: 'Відпочинок між серіями', ready: 'Підготовка перед стартом', off: 'Без неї',
  seconds: 'секунди', sec: 'с', isTime: (t: string) => `це ${t} хв`, range: (a: number, b: number) => `Введи від ${a} до ${b}`,
  less: 'менше', more: 'більше', extra: 'Серії та підготовка', repeatAll: 'Повторити все', round: 'Відпочинок між колами',
  name: 'Назва', nameHint: 'Можна не заповнювати', addWork: 'Робота', addRest: 'Відпочинок', addOpen: 'Відрізок без часу, до кнопки',
  label: 'Назва відрізка', labelHint: 'Наприклад, 400 м', up: 'Вище', down: 'Нижче', copy: 'Копія', remove: 'Видалити', openPart: (n: string) => `${n}: налаштувати`,
  total: 'Усього', plusOpen: '+ без часу', times: (n: number) => `повторів: ${n}`, parts: (n: number) => `відрізків: ${n}`, setsCount: (n: number) => `серій: ${n}`,
  duplicate: 'Створити копію', copyOf: (n: string) => `${n}, копія`, removeTitle: 'Видалити інтервал?', removeText: 'Історія виконаних тренувань залишиться.',
  unsaved: 'Зберегти зміни?', unsavedText: 'Без збереження зміни зникнуть.', drop: 'Не зберігати',
  history: 'Виконані', showAll: 'Показати всі', done: (a: number, b: number) => `${a} з ${b}`, removeLog: 'Видалити запис?', removeLogText: 'Запис зникне з історії назавжди.',
  soundOff: 'Звук вимкнено. Увімкни його в профілі, щоб чути сигнали.', keep: 'Тримай екран увімкненим: із заблокованим телефоном сигнали зникають.',
  kinds: { ready: 'Приготуйся', work: 'Робота', rest: 'Відпочинок', open: 'До кнопки', setRest: 'Відпочинок між серіями' },
  rep: (a: number, b: number) => `Повтор ${a} з ${b}`, set: (a: number, b: number) => `Серія ${a} з ${b}`, left: 'Лишилося', next: 'Далі', last: 'Останній відрізок', paused: 'Пауза', pause: 'Пауза', resume: 'Продовжити', finishPart: 'Готово, далі', back: 'Назад на відрізок', skip: 'Наступний відрізок', stop: 'Завершити',
  hidden: 'Застосунок був згорнутий, частина сигналів могла пропасти.', stopTitle: 'Завершити тренування?', stopText: (a: number, b: number) => `Виконано ${a} з ${b}.`, stopSave: 'Завершити й зберегти', stopDrop: 'Вийти без збереження', stay: 'Повернутися',
  finished: 'Готово', finishedText: 'Збережено в «Мої інтервали».', time: 'Час', repsDone: 'Виконано повторів', again: 'Ще раз', close: 'До списку', sayLast: 'Останній повтор', sayFinish: 'Тренування завершено',
};
type Dict = typeof uk;

const en: Dict = {
  title: 'My intervals', create: 'New interval', empty: 'Your intervals will be here. Create one or start with a sample.', samples: 'Samples',
  start: 'Start', save: 'Save', edit: 'Edit', editTitle: 'Interval',
  names: { 'sample-30-15': '30/15', 'sample-tabata': 'Tabata', 'sample-4x4': '4 × 4 minutes', 'sample-pyramid': 'Pyramid' },
  mode: 'Interval type', same: 'Equal', mixed: 'Mixed',
  work: 'Work', rest: 'Rest', open: 'Until tapped', reps: 'Repeats', sets: 'Sets', setRest: 'Rest between sets', ready: 'Get ready time', off: 'None',
  seconds: 'seconds', sec: 's', isTime: (t) => `${t} min`, range: (a, b) => `Enter ${a} to ${b}`,
  less: 'less', more: 'more', extra: 'Sets and get ready time', repeatAll: 'Repeat everything', round: 'Rest between rounds',
  name: 'Name', nameHint: 'Optional', addWork: 'Work', addRest: 'Rest', addOpen: 'Part without time, until tapped',
  label: 'Part name', labelHint: 'For example, 400 m', up: 'Up', down: 'Down', copy: 'Copy', remove: 'Delete', openPart: (n) => `${n}: options`,
  total: 'Total', plusOpen: '+ untimed', times: (n) => `repeats: ${n}`, parts: (n) => `parts: ${n}`, setsCount: (n) => `sets: ${n}`,
  duplicate: 'Make a copy', copyOf: (n) => `${n}, copy`, removeTitle: 'Delete this interval?', removeText: 'The history of finished sessions stays.',
  unsaved: 'Save changes?', unsavedText: 'Without saving, the changes will be lost.', drop: 'Do not save',
  history: 'Finished', showAll: 'Show all', done: (a, b) => `${a} of ${b}`, removeLog: 'Delete this record?', removeLogText: 'It will leave the history for good.',
  soundOff: 'Sound is off. Turn it on in the profile to hear the signals.', keep: 'Keep the screen on: signals stop when the phone is locked.',
  kinds: { ready: 'Get ready', work: 'Work', rest: 'Rest', open: 'Until tapped', setRest: 'Rest between sets' },
  rep: (a, b) => `Repeat ${a} of ${b}`, set: (a, b) => `Set ${a} of ${b}`, left: 'Left', next: 'Next', last: 'Last part', paused: 'Paused', pause: 'Pause', resume: 'Resume', finishPart: 'Done, next', back: 'Back one part', skip: 'Next part', stop: 'Finish',
  hidden: 'The app was in the background, some signals may be missing.', stopTitle: 'Finish the session?', stopText: (a, b) => `${a} of ${b} done.`, stopSave: 'Finish and save', stopDrop: 'Leave without saving', stay: 'Go back',
  finished: 'Done', finishedText: 'Saved to My intervals.', time: 'Time', repsDone: 'Repeats done', again: 'Again', close: 'To the list', sayLast: 'Last repeat', sayFinish: 'Session finished',
};

export const useI = (): Dict => (useData().prefs.lang === 'en' ? en : uk);
