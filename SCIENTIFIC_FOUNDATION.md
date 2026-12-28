# Наукова основа модуля «Аеробна потужність»

Опис методів, формул і правил, за якими застосунок призначає біг. Тут розділено те, що підтверджено дослідженнями, і те, що вирішує сам застосунок. Записи літератури звірено з PubMed, крім джерел, біля яких немає PMID.

Модуль не ставить діагнозів, не прогнозує травм і не гарантує результату на полі.

## Рівні підстави

| Позначка | Значення |
| --- | --- |
| Дослідження | Протокол або формулу перевірено в опублікованому дослідженні |
| Огляд | Діапазон із наукового огляду, конкретне число всередині нього вибрав застосунок |
| Консенсус | Узгоджена позиція експертів |
| Практична рекомендація | Поради автора методу, без окремого експерименту |
| **Рішення застосунку** | Власне правило. Числа обережні, але прямого доказу для них немає |

Це власна шкала для зручності, а не формальна оцінка GRADE.

## 1. Тести

| Тест | Що дає | Типова похибка | Джерела |
| --- | --- | --- | --- |
| 30-15 IFT | VIFT, км/год | 2,5% (в огляді 1,5–2,5%) | [1](#джерела) [2](#джерела) [3](#джерела) [4](#джерела) |
| Yo-Yo IR1 | дистанція, м | 4,9% | [5](#джерела) [6](#джерела) [7](#джерела) |
| Yo-Yo IR2 | дистанція, м | 9,6% | [8](#джерела) [6](#джерела) [7](#джерела) |
| 6 хвилин | MAS | 2,7% | [9](#джерела) [10](#джерела) |
| MAS-тест, 1200–2200 м | MAS | не знайдено | [11](#джерела) |
| VAMEVAL | MAS | 3,5% | [4](#джерела) [12](#джерела) [13](#джерела) |

**MAS, VIFT і Yo-Yo не взаємозамінні.** VIFT вища за MAS, бо містить також розвороти, відновлення та анаеробний запас [1](#джерела) [4](#джерела). Yo-Yo вимірює дистанцію, а не швидкість. Застосунок ніде не переводить один показник в інший і не рахує VO₂max. Без MAS і VIFT він призначає навантаження за відчуттям і пульсом або закриває протокол. Точність польових тестів MAS щодо лабораторного вимірювання загалом обмежена [14](#джерела).

### Протоколи

- **30-15 IFT.** Човник 40 м, 30 с бігу і 15 с ходьби, старт 8 км/год (можна 10 або 12), +0,5 км/год щоступеня. Кінець, коли тричі поспіль не вдалося потрапити в зону 3 м. Результат: швидкість останнього повного ступеня [1](#джерела) [15](#джерела).
- **Yo-Yo IR1 та IR2.** Відрізки 2 × 20 м, 10 с активного відновлення. Кінець після другого запізнення. Послідовність швидкостей за [6](#джерела) [7](#джерела). В одному з вебописів другий рівень IR1 має 11,5 км/год, тут використано 12 км/год.
- **VAMEVAL.** Старт 8 км/год, +0,5 км/год щохвилини, конуси через 20 м. Правило зупинки в описах різне, тут узято два запізнення поспіль.
- **6 хвилин.** Перевірено на чоловіках, що тренують витривалість. Жінки в цьому дослідженні витримували MAS 5–5,5 хв, тому для них тест може занижувати MAS [9](#джерела). Час роботи на MAS дуже різний, коефіцієнт варіації близько 25% [10](#джерела).
- **MAS-тест.** Формула діє лише для 1200–2200 м, найкраще для 2000 м. Її отримано на гравцях в австралійський футбол [11](#джерела).

Сигнали застосунок рахує сам за опублікованими протоколами. Офіційних записів він не містить, тому результат порівнюй із тестами, пройденими в цьому ж застосунку.

**Рішення застосунку:** різницю, не більшу за типову похибку, не вважаємо зміною. Це м’який поріг: для високої впевненості різниця має бути більшою. Зміна понад 15% викликає прохання перевірити числа.

## 2. Формули

| Величина | Формула | Підстава |
| --- | --- | --- |
| Темп, хв/км | 60 / швидкість | арифметика |
| Метри за інтервал | швидкість / 3,6 × секунди | арифметика |
| Метри на човнику | швидкість / 3,6 × (секунди − 0,7 × розвороти) | 0,7 с на розворот відновлено з таблиці автора тесту [16](#джерела) |
| MAS, VAMEVAL | V + 0,5 × t / 60 (V: останній повний ступінь, t: секунди в наступному) | [13](#джерела) |
| MAS, 6 хвилин | метри / 100 | середня швидкість за 6 хв [9](#джерела) |
| MAS, 1200–2200 м | середня швидкість × (0,766 + 0,117 × км) | [11](#джерела) |
| HRmax за віком | 208 − 0,7 × вік | [17](#джерела); індивідуальна помилка може бути 10 ударів і більше |
| Навантаження сесії | хвилини × RPE (0–10) | [18](#джерела) [19](#джерела) |

Виміряний максимальний пульс завжди важливіший за оцінку за віком.

## 3. Протоколи

Перша доза ліворуч, найбільша праворуч. Росте лише обсяг, швидкість змінює тільки новий тест.

| Протокол | Робота / пауза | Швидкість | Доза | Підстава |
| --- | --- | --- | --- | --- |
| Довгі інтервали | 3 хв / 2 хв ходьби | 95% MAS або 85% VIFT | 3–7 повторів | Огляд [20](#джерела) [21](#джерела), для VIFT рекомендація автора [15](#джерела) |
| 4 × 4 | 4 хв / 3 хв бігу | пульс 90–95% HRmax | 2–5 | Дослідження [22](#джерела) [23](#джерела) |
| MAS | 2 хв / 2 хв ходьби | 100% MAS | 4–8 | Огляд [21](#джерела) [4](#джерела) |
| Короткі | 20 с / 20 с бігу | 95% VIFT або 110% MAS | 2 × 6 – 3 × 10 | Огляд [21](#джерела) |
| 15/15 | 15 с / 15 с | 95% VIFT або 120% MAS | 2 × 8 – 2 × 16 | Дослідження [24](#джерела) [25](#джерела) [26](#джерела) |
| 30/15 | 30 с / 15 с | 90% VIFT або 100% MAS | 2 × 6 – 3 × 10 | Рекомендація автора [15](#джерела) |
| 30/30 | 30 с / 30 с бігу | 100% MAS або 90% VIFT | 2 × 5 – 2 × 12 | Дослідження [27](#джерела), для VIFT [15](#джерела) |
| За VIFT | 45 с / 15 с | 90% VIFT | 2 × 5 – 3 × 7 | Рекомендація автора [15](#джерела) |
| Футбольний човник | 30 с / 30 с, 40 м | 93% VIFT | 2 × 6 – 3 × 10 | Рекомендація автора [15](#джерела) |
| Легкий біг | 20–40 хв | 60% MAS, 60–70% HRmax | – | **Рішення застосунку** |

Що показали дослідження:

- 4 × 4 хв двічі на тиждень протягом 8 тижнів: VO₂max юних футболістів зріс із 58,1 до 64,3 мл/кг/хв [22](#джерела).
- 12–15 × 15 с на 120% MAS у сезоні: MAS +8,1% [24](#джерела).
- 15/15 на 120% MAS і на 95% VIFT протягом 6 тижнів: обидва способи підвищили VO₂max [26](#джерела).
- Мета-аналіз інтервального бігу й ігор на малих полях у футболі оцінює якість доказів як дуже низьку [28](#джерела). Тому застосунок не обіцяє приросту.

**Рішення застосунку в протоколах:**

- початкові дози менші за дослідницькі, бо користувач тренується без нагляду;
- швидкості для 4 × 4 (90% MAS або 80% VIFT) є лише підказкою, головний тут пульс;
- пауза 3 хв між серіями, розминка 10 хв, заминка 5 хв;
- цільова важкість сесії 6–8 з 10 для інтервалів і 2–4 для легкого бігу;
- пульс не є ціллю в коротких інтервалах, бо запізнюється.

## 4. Програма на 4, 6, 8 і 12 тижнів

**На що спираємося**

- Після матчу 72 год може не вистачити для повного відновлення [29](#джерела).
- Професійні команди знижують навантаження напередодні матчу [30](#джерела).
- Зменшення обсягу на 41–60% зі збереженою інтенсивністю поліпшує результат перед змаганнями [31](#джерела).
- Форму можна підтримувати меншим обсягом, якщо зберегти інтенсивність [32](#джерела).
- Розвантажувальні тижні спираються переважно на думку експертів, і то в силових видах [33](#джерела).

**Рішення застосунку**

| Правило | Значення |
| --- | --- |
| Важких сесій на тиждень | 2; одна, якщо є матч або 5 і більше командних тренувань |
| Після матчу | без інтервалів перші 2 дні, від третього дня можна |
| Перед матчем | за день без інтервалів, за 2 дні скорочена сесія |
| Між важкими сесіями | щонайменше 48 год |
| Легкий тиждень | 4, 8, 12 (у програмі на 6 тижнів 4 і 6), близько половини обсягу |
| Повторний тест | у тижні 4 / 6 / 4 і 8 / 4, 8 і 12, у найсвіжіший день |
| Новачки | перші 2 тижні тільки легкий біг, без 15/15 і човника |
| Порядок | довгі та 30/30 → 4 × 4 та 30/15 → MAS, 15/15 та човник |
| Перерва | −1 крок обсягу за кожні 14 днів |
| Пропуск | не надолужується |

Зміна матчу, тесту або налаштувань переставляє лише майбутні сесії. Минуле не змінюється.

## 5. Корекція після кожної сесії

Самозвіт про стан добре відображає реакцію на навантаження [34](#джерела), а важкість сесії описує навантаження футболіста [19](#джерела). Тривале поєднання великого навантаження з недостатнім відновленням може призвести до перевтоми [35](#джерела). **Самі пороги нижче є рішенням застосунку.**

| Ознака | М’яка | Сильна |
| --- | --- | --- |
| Виконано повторів | менше 95% | менше 75% |
| Важкість сесії | вища за ціль | вища на 2 і більше |
| Середнє сил, самопочуття, відновлення (1–5) | менше 3 | 2 і менше |
| Середній пульс | вищий за ціль | – |

| Стан | Рішення |
| --- | --- |
| Будь-який симптом або біль | інтенсивний біг зупинено до нової перевірки здоров’я |
| Сильна ознака або дві м’які | −1 крок обсягу |
| Те саме вдруге поспіль або на найменшій дозі | наступні інтервали замінено легким бігом |
| Одна м’яка ознака | без змін |
| Дві чисті сесії поспіль на тій самій дозі або чиста сесія, легша за ціль | +1 крок, не частіше ніж раз на 7 днів |
| Мета «Підтримати» або скорочена сесія | обсяг не росте |

Кожне рішення застосунок показує разом із причинами. За самим календарем обсяг не росте ніколи.

**Чого немає навмисно:** співвідношення гострого й хронічного навантаження (ACWR). Його концептуальні вади описано в [36](#джерела), тому графік навантаження лише показує суму і не прогнозує травм.

## 6. Безпека

Перевірка перед максимальним тестом побудована за логікою сучасного скринінгу: відома хвороба, симптоми, рівень активності [37](#джерела) [38](#джерела). Це скорочений фільтр, а не офіційна анкета PAR-Q+ чи ACSM.

| Відповідь | Результат |
| --- | --- |
| Хвороба серця, судин, легень, нирок, діабет; симптоми під час навантаження; обмеження лікаря або ліки для серця чи тиску | тест закрито, спершу лікар |
| Хвороба, травма, матч за останні 2–3 дні, поганий сон | тест перенести |
| Менше 3 тренувань на тиждень за 3 місяці | почати з легкого бігу |
| До 18 років | лише з тренером або дорослим |

Зупинитися одразу: біль у грудях, запаморочення, незвична задишка, перебої серця. Тренування під час хвороби може погіршити стан, повернення має бути поступовим [39](#джерела) [40](#джерела).

Перед кожною сесією застосунок питає про сон, сили, ноги, настрій і симптоми. Пороги відповідей («скоротити», «тільки легко», «відпочинок») є **рішенням застосунку**.

## 7. Обмеження

- Більшість досліджень проведено на чоловіках, часто юних або професійних гравцях. Для інших груп числа менш певні.
- Застосунок не вимірює швидкості та дистанції. Точність залежить від розмітки й дотримання сигналів.
- Важкість, самопочуття, пульс і виконані повтори вводить сам користувач.
- Алгоритм корекції перевірено програмними тестами на правильність роботи. Його вплив на форму в дослідженнях не вивчали.
- Опитування не бачить прихованих хвороб серця.

## Джерела

1. Buchheit M. The 30-15 intermittent fitness test: accuracy for individualizing interval training of young intermittent sport players. J Strength Cond Res, 2008. [doi:10.1519/JSC.0b013e3181635b2e](https://doi.org/10.1519/JSC.0b013e3181635b2e), PMID [18550949](https://pubmed.ncbi.nlm.nih.gov/18550949/)
2. Buchheit M et al. Cardiorespiratory and cardiac autonomic responses to 30-15 intermittent fitness test in team sport players. J Strength Cond Res, 2009. [doi:10.1519/JSC.0b013e31818b9721](https://doi.org/10.1519/JSC.0b013e31818b9721), PMID [19057401](https://pubmed.ncbi.nlm.nih.gov/19057401/)
3. Buchheit M, Rabbani A. The 30-15 Intermittent Fitness Test versus the Yo-Yo Intermittent Recovery Test Level 1: relationship and sensitivity to training. Int J Sports Physiol Perform, 2014. [doi:10.1123/ijspp.2012-0335](https://doi.org/10.1123/ijspp.2012-0335), PMID [23475226](https://pubmed.ncbi.nlm.nih.gov/23475226/)
4. Bok D, Foster C. Applicability of Field Aerobic Fitness Tests in Soccer: Which One to Choose? J Funct Morphol Kinesiol, 2021. [doi:10.3390/jfmk6030069](https://doi.org/10.3390/jfmk6030069), PMID [34449680](https://pubmed.ncbi.nlm.nih.gov/34449680/)
5. Krustrup P et al. The yo-yo intermittent recovery test: physiological response, reliability, and validity. Med Sci Sports Exerc, 2003. [doi:10.1249/01.MSS.0000058441.94520.32](https://doi.org/10.1249/01.MSS.0000058441.94520.32), PMID [12673156](https://pubmed.ncbi.nlm.nih.gov/12673156/)
6. Bangsbo J et al. The Yo-Yo intermittent recovery test : a useful tool for evaluation of physical performance in intermittent sports. Sports Med, 2008. [doi:10.2165/00007256-200838010-00004](https://doi.org/10.2165/00007256-200838010-00004), PMID [18081366](https://pubmed.ncbi.nlm.nih.gov/18081366/)
7. Schmitz B et al. The Yo-Yo Intermittent Tests: A Systematic Review and Structured Compendium of Test Results. Front Physiol, 2018. [doi:10.3389/fphys.2018.00870](https://doi.org/10.3389/fphys.2018.00870), PMID [30026706](https://pubmed.ncbi.nlm.nih.gov/30026706/)
8. Krustrup P et al. The Yo-Yo IR2 test: physiological response, reliability, and application to elite soccer. Med Sci Sports Exerc, 2006. [doi:10.1249/01.mss.0000227538.20799.08](https://doi.org/10.1249/01.mss.0000227538.20799.08), PMID [16960529](https://pubmed.ncbi.nlm.nih.gov/16960529/)
9. Huerta Ojeda Á, et al. Validation of the 6-minute race test as a predictor of maximal aerobic speed in university endurance athletes. Isokinet Exerc Sci, 2020. [doi:10.3233/IES-192229](https://doi.org/10.3233/IES-192229), немає в PubMed
10. Billat LV, Koralsztein JP. Significance of the velocity at VO2max and time to exhaustion at this velocity. Sports Med, 1996. [doi:10.2165/00007256-199622020-00004](https://doi.org/10.2165/00007256-199622020-00004), PMID [8857705](https://pubmed.ncbi.nlm.nih.gov/8857705/)
11. Bellenger CR et al. Predicting maximal aerobic speed through set distance time-trials. Eur J Appl Physiol, 2015. [doi:10.1007/s00421-015-3233-6](https://doi.org/10.1007/s00421-015-3233-6), PMID [26242778](https://pubmed.ncbi.nlm.nih.gov/26242778/)
12. Carminatti LJ et al. Intermittent versus Continuous Incremental Field Tests: Are Maximal Variables Interchangeable? J Sports Sci Med, 2013. [Посилання](https://pubmed.ncbi.nlm.nih.gov/24149741/), PMID [24149741](https://pubmed.ncbi.nlm.nih.gov/24149741/)
13. Kuipers H et al. Variability of aerobic performance in the laboratory and its physiologic correlates. Int J Sports Med, 1985. [doi:10.1055/s-2008-1025839](https://doi.org/10.1055/s-2008-1025839), PMID [4044103](https://pubmed.ncbi.nlm.nih.gov/4044103/)
14. Thron M et al. Assessing anaerobic speed reserve: A systematic review on the validity and reliability of methods to determine maximal aerobic speed and maximal sprinting speed in running-based sports. PLoS One, 2024. [doi:10.1371/journal.pone.0296866](https://doi.org/10.1371/journal.pone.0296866), PMID [38252665](https://pubmed.ncbi.nlm.nih.gov/38252665/)
15. Buchheit M. Individualizing high-intensity interval training in intermittent sport athletes with the 30-15 IFT. NSCA Hot Topic, 2011. [Посилання](https://30-15ift.com/wp-content/uploads/2013/07/buchheit-30-15ift-hottopic-nsca.pdf), немає в PubMed
16. Buchheit M. Spreadsheet for interval distances from VIFT, with turns. 30-15ift.com. [Посилання](https://30-15ift.com/wp-content/uploads/2026/05/cod_prescription_legacy_2000_es.xlsx), немає в PubMed
17. Tanaka H et al. Age-predicted maximal heart rate revisited. J Am Coll Cardiol, 2001. [doi:10.1016/s0735-1097(00)01054-8](https://doi.org/10.1016/s0735-1097%2800%2901054-8), PMID [11153730](https://pubmed.ncbi.nlm.nih.gov/11153730/)
18. Foster C et al. A new approach to monitoring exercise training. J Strength Cond Res, 2001. [Посилання](https://pubmed.ncbi.nlm.nih.gov/11708692/), PMID [11708692](https://pubmed.ncbi.nlm.nih.gov/11708692/)
19. Impellizzeri FM et al. Use of RPE-based training load in soccer. Med Sci Sports Exerc, 2004. [doi:10.1249/01.mss.0000128199.23901.2f](https://doi.org/10.1249/01.mss.0000128199.23901.2f), PMID [15179175](https://pubmed.ncbi.nlm.nih.gov/15179175/)
20. Buchheit M, Laursen PB. High-intensity interval training, solutions to the programming puzzle: Part I: cardiopulmonary emphasis. Sports Med, 2013. [doi:10.1007/s40279-013-0029-x](https://doi.org/10.1007/s40279-013-0029-x), PMID [23539308](https://pubmed.ncbi.nlm.nih.gov/23539308/)
21. Buchheit M, Laursen PB. High-intensity interval training, solutions to the programming puzzle. Part II: anaerobic energy, neuromuscular load and practical applications. Sports Med, 2013. [doi:10.1007/s40279-013-0066-5](https://doi.org/10.1007/s40279-013-0066-5), PMID [23832851](https://pubmed.ncbi.nlm.nih.gov/23832851/)
22. Helgerud J et al. Aerobic endurance training improves soccer performance. Med Sci Sports Exerc, 2001. [doi:10.1097/00005768-200111000-00019](https://doi.org/10.1097/00005768-200111000-00019), PMID [11689745](https://pubmed.ncbi.nlm.nih.gov/11689745/)
23. Impellizzeri FM et al. Physiological and performance effects of generic versus specific aerobic training in soccer players. Int J Sports Med, 2006. [doi:10.1055/s-2005-865839](https://doi.org/10.1055/s-2005-865839), PMID [16767613](https://pubmed.ncbi.nlm.nih.gov/16767613/)
24. Dupont G et al. The effect of in-season, high-intensity interval training in soccer players. J Strength Cond Res, 2004. [doi:10.1519/1533-4287(2004)18&lt;584:TEOIHI&gt;2.0.CO;2](https://doi.org/10.1519/1533-4287%282004%2918%3C584:TEOIHI%3E2.0.CO;2), PMID [15320689](https://pubmed.ncbi.nlm.nih.gov/15320689/)
25. Buchheit M et al. Game-based training in young elite handball players. Int J Sports Med, 2009. [doi:10.1055/s-0028-1105943](https://doi.org/10.1055/s-0028-1105943), PMID [19199207](https://pubmed.ncbi.nlm.nih.gov/19199207/)
26. Dai L, Xie B. Adaptations to Optimized Interval Training in Soccer Players: A Comparative Analysis of Standardized Methods for Individualizing Interval Interventions. J Sports Sci Med, 2023. [doi:10.52082/jssm.2023.760](https://doi.org/10.52082/jssm.2023.760), PMID [38045737](https://pubmed.ncbi.nlm.nih.gov/38045737/)
27. Billat VL et al. Intermittent runs at the velocity associated with maximal oxygen uptake enables subjects to remain at maximal oxygen uptake for a longer time than intense but submaximal runs. Eur J Appl Physiol, 2000. [doi:10.1007/s004210050029](https://doi.org/10.1007/s004210050029), PMID [10638376](https://pubmed.ncbi.nlm.nih.gov/10638376/)
28. Clemente FM et al. Endurance Performance Adaptations between SSG and HIIT in Soccer Players: A Meta-analysis. Int J Sports Med, 2024. [doi:10.1055/a-2171-3255](https://doi.org/10.1055/a-2171-3255), PMID [37678559](https://pubmed.ncbi.nlm.nih.gov/37678559/)
29. Silva JR et al. Acute and Residual Soccer Match-Related Fatigue: A Systematic Review and Meta-analysis. Sports Med, 2018. [doi:10.1007/s40279-017-0798-8](https://doi.org/10.1007/s40279-017-0798-8), PMID [29098658](https://pubmed.ncbi.nlm.nih.gov/29098658/)
30. Malone JJ et al. Seasonal training-load quantification in elite English premier league soccer players. Int J Sports Physiol Perform, 2015. [doi:10.1123/ijspp.2014-0352](https://doi.org/10.1123/ijspp.2014-0352), PMID [25393111](https://pubmed.ncbi.nlm.nih.gov/25393111/)
31. Bosquet L et al. Effects of tapering on performance: a meta-analysis. Med Sci Sports Exerc, 2007. [doi:10.1249/mss.0b013e31806010e0](https://doi.org/10.1249/mss.0b013e31806010e0), PMID [17762369](https://pubmed.ncbi.nlm.nih.gov/17762369/)
32. Spiering BA et al. Maintaining Physical Performance: The Minimal Dose of Exercise Needed to Preserve Endurance and Strength Over Time. J Strength Cond Res, 2021. [doi:10.1519/JSC.0000000000003964](https://doi.org/10.1519/JSC.0000000000003964), PMID [33629972](https://pubmed.ncbi.nlm.nih.gov/33629972/)
33. Bell L et al. Integrating Deloading into Strength and Physique Sports Training Programmes: An International Delphi Consensus Approach. Sports Med Open, 2023. [doi:10.1186/s40798-023-00633-0](https://doi.org/10.1186/s40798-023-00633-0), PMID [37730925](https://pubmed.ncbi.nlm.nih.gov/37730925/)
34. Saw AE et al. Monitoring the athlete training response: subjective self-reported measures trump commonly used objective measures: a systematic review. Br J Sports Med, 2016. [doi:10.1136/bjsports-2015-094758](https://doi.org/10.1136/bjsports-2015-094758), PMID [26423706](https://pubmed.ncbi.nlm.nih.gov/26423706/)
35. Meeusen R et al. Prevention, diagnosis, and treatment of the overtraining syndrome: joint consensus statement of the European College of Sport Science and the American College of Sports Medicine. Med Sci Sports Exerc, 2013. [doi:10.1249/MSS.0b013e318279a10a](https://doi.org/10.1249/MSS.0b013e318279a10a), PMID [23247672](https://pubmed.ncbi.nlm.nih.gov/23247672/)
36. Impellizzeri FM et al. Acute:Chronic Workload Ratio: Conceptual Issues and Fundamental Pitfalls. Int J Sports Physiol Perform, 2020. [doi:10.1123/ijspp.2019-0864](https://doi.org/10.1123/ijspp.2019-0864), PMID [32502973](https://pubmed.ncbi.nlm.nih.gov/32502973/)
37. Warburton DE et al. Evidence-based risk assessment and recommendations for physical activity clearance: an introduction. Appl Physiol Nutr Metab, 2011. [doi:10.1139/h11-060](https://doi.org/10.1139/h11-060), PMID [21800937](https://pubmed.ncbi.nlm.nih.gov/21800937/)
38. Riebe D et al. Updating ACSM's Recommendations for Exercise Preparticipation Health Screening. Med Sci Sports Exerc, 2015. [doi:10.1249/MSS.0000000000000664](https://doi.org/10.1249/MSS.0000000000000664), PMID [26473759](https://pubmed.ncbi.nlm.nih.gov/26473759/)
39. Schwellnus M et al. How much is too much? (Part 2) International Olympic Committee consensus statement on load in sport and risk of illness. Br J Sports Med, 2016. [doi:10.1136/bjsports-2016-096572](https://doi.org/10.1136/bjsports-2016-096572), PMID [27535991](https://pubmed.ncbi.nlm.nih.gov/27535991/)
40. Schwellnus M et al. International Olympic Committee (IOC) consensus statement on acute respiratory illness in athletes part 1: acute respiratory infections. Br J Sports Med, 2022. [doi:10.1136/bjsports-2022-105759](https://doi.org/10.1136/bjsports-2022-105759), PMID [35863871](https://pubmed.ncbi.nlm.nih.gov/35863871/)
41. Dellal A et al. Small-sided games versus interval training in amateur soccer players: effects on the aerobic capacity and the ability to perform intermittent exercises with changes of direction. J Strength Cond Res, 2012. [doi:10.1519/JSC.0b013e31824294c4](https://doi.org/10.1519/JSC.0b013e31824294c4), PMID [22130398](https://pubmed.ncbi.nlm.nih.gov/22130398/)
