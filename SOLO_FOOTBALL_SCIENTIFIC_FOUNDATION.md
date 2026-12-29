# Наукова основа модуля «Соло-симулятор» (Solo Football Simulator)

Що відомо з досліджень, що є теорією, а що ми вирішили самі. Записи літератури звірено з PubMed. Джерела без PMID звірено з Crossref.

**Головне обмеження.** Жодного із семи сценаріїв не перевіряли в дослідженні. Докази стосуються механізмів і схожих методів тренування, здебільшого ігор із партнерами й суперниками. Модуль не ставить діагнозів, не вимірює футбольного інтелекту й не гарантує кращої гри.

## Позначки

| Позначка | Значення |
| --- | --- |
| **Evidence-Based** | твердження прямо підтверджують дослідження на спортсменах або стійко відтворені результати |
| **Theory-Informed** | механізм описано в дослідженнях, але конкретну вправу не перевіряли |
| **Experimental Product Design** | рішення розробки: доказів саме для нього немає |

## 1. Що кажуть дослідження

### 1.1. Навчання в умовах, схожих на гру

**Evidence-Based** для командних вправ, **не для роботи наодинці.** Огляди підтримують самостійний пошук рішень у схожих на гру ситуаціях [1](#джерела) [2](#джерела). Просте повторення теж поліпшує техніку: техніка зростала подібно за обох підходів, а тактика частіше вигравала від варіативного [2](#джерела). Теоретичну рамку дають зміна обмежень завдання [3](#джерела) [4](#джерела) [5](#джерела), схожість тренування з грою [6](#джерела) і поділ підготовки на етапи [7](#джерела).

**Що з цього взято:** застосунок задає умови (простір, тиск, мета, час) і не диктує прийому.

### 1.2. Огляд поля

**Evidence-Based**, зв’язок спостережний. Гравці, які частіше озираються перед прийомом м’яча, трохи частіше діють удало [8](#джерела) [9](#джерела). Частота огляду залежить від ролі, місця на полі й фази гри [10](#джерела) [11](#джерела). Інше дослідження не знайшло різниці між суперелітою та елітою [12](#джерела). Перенесення вправ з екраном на поле не доведене.

### 1.3. Варіативність

**Theory-Informed.** Змінний порядок завдань допомагає зберегти й перенести навичку, але ефект залежить від віку й досвіду [13](#джерела) [14](#джерела). Диференційне навчання [15](#джерела) має обнадійливі результати у футболі [16](#джерела), проте загальні докази неоднорідні [17](#джерела).

### 1.4. На що спрямувати увагу

**Evidence-Based, результат суперечливий.** Метааналіз 2021 року радив увагу на результат руху [18](#джерела). Після поправки на вибіркову публікацію в аналізі 2024 року перевага майже зникла [19](#джерела). Тому підказки описують ситуацію, але переваг ми не обіцяємо.

### 1.5. Рахунок і час

**Theory-Informed.** У матчах володіння й технічна активність команд пов’язані з рахунком [20](#джерела) [21](#джерела) [22](#джерела). Те, що знак рахунку на телефоні тренує цю навичку, є нашим припущенням.

### 1.6. Безпека рухів

**Evidence-Based.** У відеоаналізі 128 травм передньої хрестоподібної зв’язки в елітних футболістів майже третина сталася під час відбору м’яча [23](#джерела). Непередбачувані зміни напрямку збільшують навантаження на коліно [24](#джерела) [25](#джерела). Тому захисна фаза тут складається з коротких приставних кроків, а кожна ситуація має запас часу.

## 2. Evidence-to-Feature Mapping

| Функція | Основа | Позначка |
| --- | --- | --- |
| Умови замість наказу «роби цей прийом» | обмеження завдання [3](#джерела) [4](#джерела), огляди [1](#джерела) [2](#джерела) | Theory-Informed |
| Ситуація випливає з попередньої | рішення як безперервна взаємодія із середовищем [26](#джерела) [27](#джерела) | Theory-Informed |
| 15 станів гри та ймовірності переходів між ними | немає | Experimental Product Design |
| Вікна можливостей з обмеженим часом | ситуації 1 на 1 [28](#джерела) [29](#джерела) | Theory-Informed |
| Рахунок і час на екрані | аналіз матчів [20](#джерела) [21](#джерела) [22](#джерела) | Experimental Product Design |
| Втрата м’яча та перемикання завдання | важливість переходів у матчах [30](#джерела) [31](#джерела), перемикання завдань у спортсменів (волейбол) [32](#джерела) | Theory-Informed |
| Знак ховається, ситуацію треба пам’ятати | огляд до дії [8](#джерела) [9](#джерела) | Experimental Product Design |
| Акценти семи позицій | загальне уявлення тренерів, норм немає | Experimental Product Design |
| Час ситуації за власним темпом | безпека змін напрямку [24](#джерела) [25](#джерела) | Theory-Informed |
| Пороги прогресії | немає | Experimental Product Design |
| Тривалість раундів, занять і циклів | немає прямих даних | Experimental Product Design |

## 3. Сценарії

Для всіх сценаріїв однаково: **населення** в джерелах це переважно тренувальні групи й професійні команди, а не люди, які працюють наодинці з телефоном. **Дозування** (4 раунди по 60 секунд, відпочинок 40 секунд) і **кроки складності** є рішеннями застосунку. **Вимірюється** лише те, що показав екран. Якість гри оцінюєш ти.

### 3.1. Вихід з-під тиску (Pressure Escape)
- **Мета:** знайти вихід, коли тиск росте або простір закривається.
- **Механізм:** рішення залежать від відстані до суперника, воріт і вільного простору [29](#джерела) [33](#джерела) [27](#джерела). Тренування в умовах психологічного тиску має докази в різних видах діяльності [34](#джерела), але там тиск створювали люди й наслідки, а не знак на екрані. **Theory-Informed.**
- **Прогресія:** один бік тиску → зміна боку → сильний тиск і зони, що закриваються → менше виходів. Кроки: частота змін, далі сила тиску.
- **Межа перенесення:** знак лише нагадує про тиск. Руху й тіла суперника немає.

### 3.2. Контроль темпу (Tempo Control)
- **Мета:** свідомо сповільнювати, прискорювати й утримувати ритм.
- **Механізм:** успіх обіграшу пов’язаний із взаємодією гравця й оточення [28](#джерела), рух розглядають як розв’язання задачі [35](#джерела). Прямих досліджень темпу за сигналами телефона ми не знайшли. **Experimental Product Design.**
- **Прогресія:** два темпи → три → разом із простором → темп обираєш ти. Кроки: непередбачуваність, далі темп дотиків.
- **Межа перенесення:** справжній темп задають суперник і партнери.

### 3.3. Зберегти чи просунутися (Protect & Progress)
- **Мета:** вибирати між захистом м’яча й рухом уперед.
- **Механізм:** рішення як вибір серед можливостей, які дає ситуація [26](#джерела) [27](#джерела), схожість завдання з грою [6](#джерела). **Theory-Informed.**
- **Прогресія:** відкрито чи закрито → тиск → укривання → коротші вікна → два вікна. Кроки: тривалість вікна, далі кількість варіантів.
- **Межа перенесення:** силової боротьби за м’яч немає.

### 3.4. Вікно можливостей (Opportunity Window)
- **Мета:** помітити нагоду й вирішити, чи варта вона дії.
- **Механізм:** можливість для обіграшу існує обмежений час і залежить від простору [28](#джерела) [29](#джерела). Огляд до дії пов’язаний з удалими діями [8](#джерела). **Theory-Informed.**
- **Прогресія:** довге вікно → коротше → з тиском → два вікна з різною тривалістю. Кроки: тривалість вікна, далі потреба в огляді.
- **Межа перенесення:** вікно на екрані відкриває таймер, а не помилка суперника. Нагоду дозволено пропустити.

### 3.5. Ризик і вигода (Risk & Reward)
- **Мета:** зважувати безпечний і сміливий варіант за рахунком і часом.
- **Механізм:** поведінка команд змінюється за рахунком [20](#джерела) [21](#джерела) [22](#джерела). **Experimental Product Design.**
- **Прогресія:** один безпечний варіант → два → тиск → рахунок змінюється → мета прихована. Кроки: цілі, далі одночасна інформація.
- **Межа перенесення:** ймовірностей успіху застосунок не показує, бо не має для них даних. Правильної відповіді немає.

### 3.6. Перехідні фази (Transition Play)
- **Мета:** швидко змінити завдання після втрати й повернення м’яча.
- **Механізм:** перші секунди після втрати важливі в матчах [30](#джерела) [31](#джерела). Перемикання завдань досліджували у волейболістів [32](#джерела). Захисний рух обмежено через дані про травми [23](#джерела). **Theory-Informed.**
- **Прогресія:** одна втрата → повний цикл → тиск → нестабільний темп. Кроки: частота переходів, далі тривалість.
- **Межа перенесення:** командний контрпресинг наодинці не тренується.

### 3.7. Потік гри (Game Flow)
- **Мета:** приймати рішення в безперервній грі, де ситуації виростають одна з одної.
- **Механізм:** схожість тренування з грою [6](#джерела) [36](#джерела), варіативність [14](#джерела). Розумова втома погіршує футбольні рішення [37](#джерела), тому раунди короткі. **Experimental Product Design.**
- **Прогресія:** простір і тиск → темп і закриття → ризик → переходи → усі стани з прихованою метою. Кроки: непередбачуваність, далі технічна умова.
- **Межа перенесення:** переходи задано логікою гри, а не статистикою матчів.

## 4. Час і безпека

Мінімальний час ситуації: `час прочитати знак + час на рішення + час твоєї дії + запас`. Перше й третє беруться з калібрування. Жодне налаштування не робить ситуацію коротшою за цю межу. Формула є рішенням застосунку.

Кожну ситуацію рушій перевіряє до показу:
- є хоча б один вихід, відкритий увесь час ситуації;
- у бік тиску відкритого шляху немає;
- бік, якого немає на твоєму майданчику, ніколи не відкривається;
- найсильніший тиск триває поспіль не довше 20 секунд, найшвидші дотики не довше 18;
- одночасно змінюється обмежена кількість видів інформації.

Після паузи перервана ситуація починається спочатку. Застосунок не просить спринту в малому просторі, різкого гальмування, бігу спиною вперед і постійного погляду в екран. За болю, запаморочення або втрати контролю тренування треба зупинити.

## 5. Тестування

Сім раундів по 45 секунд на другому рівні, перед кожним 20 секунд знайомства. Результат складається з твоїх оцінок і дає стартові рівні, найбільше третій. «Не знаю» й пропуск допустимі.

- Це **не** перевірений тест футбольного інтелекту. Надійність і валідність не досліджено.
- Повторний тест порівнюється лише за однакової версії протоколу, того самого майданчика й близького часу дії (різниця до 0,3 секунди).
- Послідовність ситуацій щоразу інша, тому невелика різниця між тестами нічого не доводить.

## 6. Прогресія

| Рішення | Коли | Що змінюється |
| --- | --- | --- |
| Складніше | більшість рішень удалі й контроль від 4 із 5 у двох тренуваннях поспіль | один параметр або наступний рівень |
| Закріпити | добре лише раз, частково вдало або немає оцінки | нічого |
| Повторити | оцінка середня, а думати було дуже важко або названо проблему | нічого |
| Легше | менше половини вдалих рішень або контроль до 2 із 5 | параметр, пов’язаний із проблемою, або крок назад |
| Менше навантаження | фізично 5 із 5 або проблема «втома» | коротший раунд і слабший тиск |

Пороги є рішенням застосунку. Кількість добрих тренувань і саму автоматику можна змінити.

## 7. Чого телефон не відтворює

1. Поведінку й обманні рухи справжнього суперника.
2. Фізичний опір і боротьбу за м’яч.
3. Партнерів, їхні рухи й спілкування.
4. Траєкторію передачі та прийом м’яча від іншого.
5. Рух двох команд у просторі.
6. Взаємне пристосування гравця й суперника.

Модуль доповнює командні тренування й не замінює їх.

## 8. Чого модуль не вимірює

Час реакції, швидкість ведення, точність, кількість дотиків, втрат і вдалих фінтів, положення та напрямок руху. Для цього потрібні камера або датчики, яких тут немає. Рахується лише показане: час, раунди, ситуації, епізоди тиску, вікна, зміни темпу, фаз і мети. Поруч окремо зберігаються твої оцінки.

## Джерела

1. Bergmann F et al. Perceptual-Motor and Perceptual-Cognitive Skill Acquisition in Soccer: A Systematic Review on the Influence of Practice Design and Coaching Behavior. Front Psychol, 2021. DOI [10.3389/fpsyg.2021.772201](https://doi.org/10.3389/fpsyg.2021.772201). PMID [34925173](https://pubmed.ncbi.nlm.nih.gov/34925173/)
2. Bromilow L et al. The Effectiveness of Linear and Nonlinear Pedagogical Approaches in Team-Invasion Ball Sports: A Systematic Review. Sports Med Open, 2025. DOI [10.1186/s40798-025-00893-y](https://doi.org/10.1186/s40798-025-00893-y). PMID [40759833](https://pubmed.ncbi.nlm.nih.gov/40759833/)
3. Newell KM. Constraints on the Development of Coordination. In: Motor Development in Children, 1986. DOI [10.1007/978-94-009-4460-2_19](https://doi.org/10.1007/978-94-009-4460-2_19)
4. Renshaw I et al. A constraints-led perspective to understanding skill acquisition and game play. Phys Educ Sport Pedagogy, 2010. DOI [10.1080/17408980902791586](https://doi.org/10.1080/17408980902791586)
5. Chow JY et al. The Role of Nonlinear Pedagogy in Supporting the Design of Modified Games in Junior Sports. Front Psychol, 2021. DOI [10.3389/fpsyg.2021.744814](https://doi.org/10.3389/fpsyg.2021.744814). PMID [34777136](https://pubmed.ncbi.nlm.nih.gov/34777136/)
6. Pinder RA et al. Representative learning design and functionality of research and practice in sport. J Sport Exerc Psychol, 2011. DOI [10.1123/jsep.33.1.146](https://doi.org/10.1123/jsep.33.1.146). PMID [21451175](https://pubmed.ncbi.nlm.nih.gov/21451175/)
7. Otte FW et al. Skill Training Periodization in “Specialist” Sports Coaching: An Introduction of the “PoST” Framework for Skill Development. Front Sports Act Living, 2019. DOI [10.3389/fspor.2019.00061](https://doi.org/10.3389/fspor.2019.00061). PMID [33344984](https://pubmed.ncbi.nlm.nih.gov/33344984/)
8. Jordet G et al. Scanning, Contextual Factors, and Association With Performance in English Premier League Footballers. Front Psychol, 2020. DOI [10.3389/fpsyg.2020.553813](https://doi.org/10.3389/fpsyg.2020.553813). PMID [33123039](https://pubmed.ncbi.nlm.nih.gov/33123039/)
9. McGuckian TB et al. Don’t Turn Blind! The Relationship Between Exploration Before Ball Possession and On-Ball Performance in Association Football. Front Psychol, 2018. DOI [10.3389/fpsyg.2018.02520](https://doi.org/10.3389/fpsyg.2018.02520). PMID [30618946](https://pubmed.ncbi.nlm.nih.gov/30618946/)
10. McGuckian TB et al. Constraints on visual exploration of youth football players during 11v11 match-play: The influence of playing role, pitch position and phase of play. J Sports Sci, 2020. DOI [10.1080/02640414.2020.1723375](https://doi.org/10.1080/02640414.2020.1723375). PMID [32009533](https://pubmed.ncbi.nlm.nih.gov/32009533/)
11. Aksum KM et al. Scanning activity in elite youth football players. J Sports Sci, 2021. DOI [10.1080/02640414.2021.1935115](https://doi.org/10.1080/02640414.2021.1935115). PMID [34078235](https://pubmed.ncbi.nlm.nih.gov/34078235/)
12. Caso S et al. No evidence that visual exploratory activity distinguishes the super elite from elite football players. Sci Med Footb, 2025. DOI [10.1080/24733938.2024.2325139](https://doi.org/10.1080/24733938.2024.2325139). PMID [38451112](https://pubmed.ncbi.nlm.nih.gov/38451112/)
13. Czyż SH et al. High contextual interference improves retention in motor learning: systematic review and meta-analysis. Sci Rep, 2024. DOI [10.1038/s41598-024-65753-3](https://doi.org/10.1038/s41598-024-65753-3). PMID [38987617](https://pubmed.ncbi.nlm.nih.gov/38987617/)
14. Czyż SH et al. The effect of contextual interference on transfer in motor learning: a systematic review and meta-analysis. Front Psychol, 2024. DOI [10.3389/fpsyg.2024.1377122](https://doi.org/10.3389/fpsyg.2024.1377122). PMID [39205981](https://pubmed.ncbi.nlm.nih.gov/39205981/)
15. Schöllhorn WI et al. The Nonlinear Nature of Learning: A Differential Learning Approach. Open Sports Sci J, 2012. DOI [10.2174/1875399x01205010100](https://doi.org/10.2174/1875399x01205010100)
16. Santos S et al. Differential Learning as a Key Training Approach to Improve Creative and Tactical Behavior in Soccer. Res Q Exerc Sport, 2018. DOI [10.1080/02701367.2017.1412063](https://doi.org/10.1080/02701367.2017.1412063). PMID [29351500](https://pubmed.ncbi.nlm.nih.gov/29351500/)
17. Tassignon B et al. An Exploratory Meta-Analytic Review on the Empirical Evidence of Differential Learning as an Enhanced Motor Learning Method. Front Psychol, 2021. DOI [10.3389/fpsyg.2021.533033](https://doi.org/10.3389/fpsyg.2021.533033)
18. Chua LK et al. Superiority of external attentional focus for motor performance and learning: Systematic reviews and meta-analyses. Psychol Bull, 2021. DOI [10.1037/bul0000335](https://doi.org/10.1037/bul0000335). PMID [34843301](https://pubmed.ncbi.nlm.nih.gov/34843301/)
19. McKay B et al. Reporting bias, not external focus: A robust Bayesian meta-analysis and systematic review of the external focus of attention literature. Psychol Bull, 2024. DOI [10.1037/bul0000451](https://doi.org/10.1037/bul0000451). PMID [39480294](https://pubmed.ncbi.nlm.nih.gov/39480294/)
20. Lago C. The influence of match location, quality of opposition, and match status on possession strategies in professional association football. J Sports Sci, 2009. DOI [10.1080/02640410903131681](https://doi.org/10.1080/02640410903131681)
21. Taylor JB et al. The influence of match location, quality of opposition, and match status on technical performance in professional association football. J Sports Sci, 2008. DOI [10.1080/02640410701836887](https://doi.org/10.1080/02640410701836887)
22. Konefał M et al. What Frequency of Technical Activity Is Needed to Improve Results? New Approach to Analysis of Match Status in Professional Soccer. Int J Environ Res Public Health, 2019. DOI [10.3390/ijerph16122233](https://doi.org/10.3390/ijerph16122233). PMID [31242550](https://pubmed.ncbi.nlm.nih.gov/31242550/)
23. De Carli A et al. Anterior cruciate ligament injury in elite football players: video analysis of 128 cases. J Sports Med Phys Fitness, 2022. DOI [10.23736/S0022-4707.21.11230-7](https://doi.org/10.23736/S0022-4707.21.11230-7). PMID [34080810](https://pubmed.ncbi.nlm.nih.gov/34080810/)
24. Giesche F et al. Effect of unplanned athletic movement on knee mechanics: a systematic review with multilevel meta-analysis. Br J Sports Med, 2021. DOI [10.1136/bjsports-2021-103933](https://doi.org/10.1136/bjsports-2021-103933). PMID [34344709](https://pubmed.ncbi.nlm.nih.gov/34344709/)
25. Xu Y et al. Influence of unanticipated side-step cutting and landing on trunk and lower limb biomechanics: A systematic review and meta-analysis. J Biomech, 2025. DOI [10.1016/j.jbiomech.2025.112863](https://doi.org/10.1016/j.jbiomech.2025.112863). PMID [40706325](https://pubmed.ncbi.nlm.nih.gov/40706325/)
26. Araújo D et al. The ecological dynamics of decision making in sport. Psychol Sport Exerc, 2006. DOI [10.1016/j.psychsport.2006.07.002](https://doi.org/10.1016/j.psychsport.2006.07.002)
27. Araújo D et al. Ecological cognition: expert decision-making behaviour in sport. Int Rev Sport Exerc Psychol, 2017. DOI [10.1080/1750984x.2017.1349826](https://doi.org/10.1080/1750984x.2017.1349826)
28. Oonk GA et al. The interaction between attacker and environment predicts successfulness in one-on-one dribbles in male elite football. J Sports Sci, 2025. DOI [10.1080/02640414.2025.2555117](https://doi.org/10.1080/02640414.2025.2555117). PMID [40990856](https://pubmed.ncbi.nlm.nih.gov/40990856/)
29. Headrick J et al. Proximity-to-goal as a constraint on patterns of behaviour in attacker–defender dyads in team games. J Sports Sci, 2012. DOI [10.1080/02640414.2011.640706](https://doi.org/10.1080/02640414.2011.640706). PMID [22176036](https://pubmed.ncbi.nlm.nih.gov/22176036/)
30. Vogelbein M et al. Defensive transition in soccer: are prompt possession regains a measure of success? A quantitative analysis of German Fußball-Bundesliga 2010/2011. J Sports Sci, 2014. DOI [10.1080/02640414.2013.879671](https://doi.org/10.1080/02640414.2013.879671). PMID [24506111](https://pubmed.ncbi.nlm.nih.gov/24506111/)
31. Eusebio P et al. An analysis of transition-resulted goal scoring patterns in football leagues: a comparison of the first 5 rounds and the last 5 rounds prior midway of the season. BMC Sports Sci Med Rehabil, 2024. DOI [10.1186/s13102-024-00854-0](https://doi.org/10.1186/s13102-024-00854-0). PMID [38431659](https://pubmed.ncbi.nlm.nih.gov/38431659/)
32. Montuori S et al. Executive functioning profiles in elite volleyball athletes: Preliminary results by a sport-specific task switching protocol. Hum Mov Sci, 2019. DOI [10.1016/j.humov.2018.11.011](https://doi.org/10.1016/j.humov.2018.11.011). PMID [30503984](https://pubmed.ncbi.nlm.nih.gov/30503984/)
33. Vilar L et al. Coordination tendencies are shaped by attacker and defender interactions with the goal and the ball in futsal. Hum Mov Sci, 2014. DOI [10.1016/j.humov.2013.08.012](https://doi.org/10.1016/j.humov.2013.08.012)
34. Low WR et al. Pressure training for performance domains: A meta-analysis. Sport Exerc Perform Psychol, 2021. DOI [10.1037/spy0000202](https://doi.org/10.1037/spy0000202)
35. Myszka S et al. (Re)conceptualizing movement behavior in sport as a problem-solving activity. Front Sports Act Living, 2023. DOI [10.3389/fspor.2023.1130131](https://doi.org/10.3389/fspor.2023.1130131). PMID [37346385](https://pubmed.ncbi.nlm.nih.gov/37346385/)
36. Renshaw I et al. Evaluating Weaknesses of "Perceptual-Cognitive Training" and "Brain Training" Methods in Sport: An Ecological Dynamics Critique. Front Psychol, 2019. DOI [10.3389/fpsyg.2018.02468](https://doi.org/10.3389/fpsyg.2018.02468). PMID [30719015](https://pubmed.ncbi.nlm.nih.gov/30719015/)
37. Smith MR et al. Mental fatigue impairs soccer-specific decision-making skill. J Sports Sci, 2016. DOI [10.1080/02640414.2016.1156241](https://doi.org/10.1080/02640414.2016.1156241). PMID [26949830](https://pubmed.ncbi.nlm.nih.gov/26949830/)
