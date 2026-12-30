'use strict';
const plural = (n, one, few, many) =>
  n % 10 === 1 && n % 100 !== 11 ? one : [2, 3, 4].includes(n % 10) && !(n % 100 >= 12 && n % 100 <= 14) ? few : many;
const es2 = (n, one, many) => (n === 1 ? one : many);
// Catalog texts. Ukrainian = the main site as it always was; Spanish (Spain, «tú») for the Spanish site.
const T = KF.i18n({
  uk: {
    title: 'Keeper Fun Games — грай і збирай картки',
    coins: 'Монети',
    nCoins: ({ n }) => `${n} ${plural(n, 'монета', 'монети', 'монет')}`,
    nCards: ({ n }) => `${n} ${plural(n, 'картка', 'картки', 'карток')}`,
    close: 'Закрити',
    no: 'Ні',
    back: '← Назад',
    'hero.eyebrow': '⚡ Виходь на поле',
    'hero.eyebrowName': '⚡ {name}, виходь на поле',
    'hero.title1': 'Грай. Забивай.',
    'hero.title2': 'Збирай команду.',
    'hero.text': 'Короткі ігри, голи й картки футболістів. Обирай гру та починай матч!',
    'hero.tag1': '+1 🪙 за гол',
    'hero.tag2': '🏆 Твоя команда',
    tabs: 'Розділи',
    'tab.games': '⚽ Ігри',
    'tab.album': '📒 Альбом',
    'tab.awards': '🏅 Досягнення',
    'games.title': 'Обери матч',
    'games.text': 'Одна гра — кілька хвилин.',
    'game.beta': 'Бета',
    'game.record': ({ best, max, plays }) => `Рекорд ${best}/${max} · ${plays} ${plural(plays, 'матч', 'матчі', 'матчів')}`,
    'game.first': 'Твій перший матч чекає',
    'game.wip': 'Ще готуємо',
    'game.play': 'Грати →',
    'game.soon': '🔒 Скоро',
    'game.review': ({ title, n }) => `${title} — Питань на повторення: ${n}`,
    'album.title': 'Альбом карток',
    'album.text': 'Відкривай пакунки й збирай футболістів.',
    'album.of': 'з {n}',
    'album.total': 'Зібрано {got} з {all} карток',
    'pack.title': 'Пакунок карток',
    'pack.text': 'У ньому 3 картки. Може випасти легенда!',
    'pack.open': 'Відкрити',
    'pack.need': ({ n }) => `Ще ${T('nCoins', { n })} — і пакунок твій! Монети дають за правильні відповіді в іграх.`,
    filter: 'Які картки показати',
    own: 'Мої чи ні',
    'own.all': 'Усі картки',
    'own.mine': 'Мої',
    'own.missing': 'Бракує',
    'chip.all': 'Усі',
    'chip.ua': 'Україна',
    'chip.futsal': 'Футзал',
    'group.common': 'Звичайні',
    'group.futsal': 'Футзал',
    'group.rare': 'Рідкісні',
    'group.legend': 'Легенди',
    'sell.all': '🪙 Продати повторки ({n}) · +{coins} 🪙',
    'tile.new': 'НОВА',
    'tile.secret': 'Таємна легенда: ще не знайдена',
    'tile.missing': '{name}: ще не знайдена',
    'tile.have': ({ name, cat, n }) => `${name}, ${cat}${n > 1 ? `, у тебе ${n}` : ''}`,
    'empty.mine': 'Тут поки порожньо. Відкрий пакунок — і тут зʼявляться твої картки!',
    'empty.done': 'Ти зібрав тут усі картки! 🏆',
    'sell.title': 'Продати всі повторки за монети?',
    'sell.text': 'Повторок: {n}. За них ти отримаєш +{coins} 🪙. По одній картці кожного футболіста залишиться в альбомі.',
    'sell.yes': 'Так, +{coins} 🪙',
    'detail.dups': ({ n }) =>
      `У тебе ${T('nCards', { n })}: одна в альбомі і ${n - 1} ${plural(n - 1, 'повторка', 'повторки', 'повторок')}.`,
    'detail.one': 'Ця картка вже у твоєму альбомі.',
    'gift.title': 'Сюрприз!',
    'gift.new': 'Нова картка!',
    'detail.sell': '🪙 Продати за монети · +{coins}',
    'detail.note': 'Одна картка завжди залишається в альбомі.',
    'card.pos': 'Картка {i} / {n}',
    'card.prev': 'Попередня картка',
    'card.next': 'Наступна картка',
    'col.label': 'Колекції',
    'col.football': 'Футболісти',
    'col.creatures': 'Істоти',
    'col.aria': '{name}: {got} з {all}',
    'cr.eyebrow': '✦ Чарівний альбом ✦',
    'cr.title': 'Чарівні істоти',
    'cr.text': 'Збирай істот із казкового лісу. Переверни картку — там її сили та історія!',
    'cr.total': 'Зібрано {got} з {all} істот',
    'cr.packTitle': 'Чарівний пакунок',
    'cr.packText': 'У ньому 3 істоти. Може трапитися легенда!',
    'cr.packWord': 'ІСТОТИ',
    'cr.filter': 'Яких істот показати',
    'cr.all': 'Усі істоти',
    'el.all': 'Усі',
    'el.magic': 'Магія',
    'el.nature': 'Природа',
    'el.water': 'Вода',
    'el.wind': 'Вітер',
    'el.cosmos': 'Космос',
    'el.earth': 'Земля',
    'el.tech': 'Винаходи',
    'el.fire': 'Вогонь',
    'el.sound': 'Музика',
    'el.ice': 'Лід',
    'el.shadow': 'Тінь',
    'cr.no': '№ {n}',
    'cr.missing': '№ {n}: ще не знайдена',
    'cr.sellText': 'Повторок: {n}. За них ти отримаєш +{coins} 🪙. По одній картці кожної істоти залишиться в альбомі.',
    'cr.emptyMine': 'Тут поки порожньо. Відкрий чарівний пакунок — і тут зʼявляться твої істоти!',
    'cr.emptyDone': 'Ти зібрав тут усіх істот! 🏆',
    'cr.pos': 'Істота {i} / {n}',
    'cr.flip': 'Переверни',
    'cr.cardFront': '{name}. Натисни, щоб перевернути картку',
    'cr.cardBack': '{name}, зворот: сили та історія. Натисни, щоб перевернути назад',
    'cr.backAlt': 'Зворот картки «{name}»: сили, історія і характеристики',
    'cr.zoom': 'Читати',
    'cr.zoomLabel': 'Читати: збільшити зворот картки',
    'cr.zoomTitle': '🔍 Лупа',
    'cr.zoomOut': '✕ Закрити лупу',
    'cr.keys': '<kbd>F</kbd> — перевернути · <kbd>←</kbd> <kbd>→</kbd> — інші',
    'tease.crRare': '💎 Ого, рідкісна істота!',
    'col.starwars': 'Зоряні війни',
    'sw.eyebrow': '★ Галактичний альбом ★',
    'sw.title': 'Зоряні війни',
    'sw.text': 'Збирай джедаїв, пілотів, дроїдів і мисливців. Переверни картку — там досьє героя і факти з фільмів!',
    'sw.total': 'Зібрано {got} з {all} карток Зоряних війн',
    'sw.packTitle': 'Галактичний пакунок',
    'sw.packText': 'У ньому 3 картки. Може трапитися легенда!',
    'sw.packWord': 'ЗОРЯНІ ВІЙНИ',
    'sw.filter': 'Яку команду показати',
    'sw.all': 'Усі картки',
    'sw.sellText': 'Повторок: {n}. За них ти отримаєш +{coins} 🪙. По одній картці кожного героя залишиться в альбомі.',
    'sw.emptyMine': 'Тут поки порожньо. Відкрий галактичний пакунок — і тут зʼявляться твої герої!',
    'sw.emptyDone': 'Ти зібрав тут усі картки! 🏆',
    'sw.pos': 'Картка {i} / {n}',
    'sw.cardFront': '{name}. Натисни, щоб перевернути картку',
    'sw.cardBack': '{name}, зворот: досьє і факти з фільмів. Натисни, щоб перевернути назад',
    'sw.backAlt': 'Зворот картки «{name}»: досьє, характеристики і факти з фільмів',
    'fac.all': 'Усі',
    'fac.jedi': 'Джедаї',
    'fac.sith': 'Ситхи',
    'fac.rebels': 'Повстанці',
    'fac.empire': 'Імперія',
    'fac.republic': 'Республіка',
    'fac.separatists': 'Сепаратисти',
    'fac.hunters': 'Мисливці',
    'fac.droids': 'Дроїди',
    'tease.swRare': '💎 Ого, рідкісна картка!',
    'tease.swLegend': '🌟 Невже… ЛЕГЕНДА галактики?!',
    'pk.next': 'Далі →',
    'pk.all': 'Усі три →',
    'pk.tip': 'Торкнись картки, щоб перевернути',
    'pk.keys': '<span class="tip-keys"><kbd>F</kbd> перевернути · <kbd>Enter</kbd> далі</span>',
    'pk.look': 'Натисни, щоб роздивитися',
    'pack.word': 'КАРТКИ',
    'pack.new': 'Новий пакунок',
    'pack.skip': 'Показати всі',
    'pack.done': 'До альбому',
    'pack.mine': 'Твій пакунок',
    'tease.futsal': '🥅 Футзал!',
    'tease.rare': '💎 Ого, щось рідкісне!',
    'tease.legend': '🌟 Невже… ЛЕГЕНДА?!',
    'hit.open': 'Відкрити пакунок',
    'hit.flip': 'Перевернути картку',
    'hit.all': 'Показати всі картки',
    'tip.open': 'Торкнись пакунка або натисни <kbd>Enter</kbd>',
    'tip.tear': 'Проведи вздовж краю й розірви пакунок! <span class="tip-key">Або <kbd>Enter</kbd></span>',
    'tip.flip': 'Торкнись, щоб перевернути',
    'tip.all': 'Торкнись, щоб побачити всі три',
    'tip.next': 'Торкнись — наступна картка',
    'tag.new': 'НОВА!',
    'tag.dup': 'Повторка ×{n} · +{coins} 🪙',
    'sum.new': 'нова',
    'sum.dup': 'повторка',
    'sum.allNew': 'Усі картки нові! 🎉',
    'sum.someNew': 'Нових карток: {n} 🎉',
    'sum.noNew': 'Цього разу — повторки',
    'sum.dupText': 'Повторки можна продати за монети або покласти в обмінник.',
    'sum.newText': 'Вони вже у твоєму альбомі.',
    'pack.again': 'Ще пакунок · {price} 🪙',
    'pack.againNeed': ({ n }) => `Для нового пакунка треба ще ${T('nCoins', { n })}.`,
    'awards.title': 'Досягнення',
    'awards.text': 'Кожен матч наближає до нової нагороди.',
    'awards.got': 'Отримано ✓',
    parents: '⚙️ Для батьків',
    'test.title': 'Тест-режим',
    'test.text': 'Можна грати без зарахування прогресу. Дитячий прогрес не зміниться.',
    'test.on': '🧪 Увімкнути тест-режим',
    'test.onText':
      'Зараз увімкнено: статистика, код і скидання нижче стосуються тільки тестового прогресу. Вхід у профіль і синхронізація в тест-режимі вимкнені.',
    'test.off': 'Вимкнути тест-режим',
    'test.pinHint': '🧪 Тест: PIN демо-гравця — 1234',
    'app.title': 'Іконка на екрані',
    'app.ios':
      'Відкрийте сайт у Safari, торкніть «Поширити», потім «На Початковий екран». Гра відкриватиметься як програма, без адресного рядка.',
    'app.android':
      'Відкрийте меню браузера ⋮ і виберіть «Встановити додаток» або «Додати на головний екран». Гра відкриватиметься без адресного рядка.',
    'app.other': 'У Chrome або Edge відкрийте меню браузера ⋮ і виберіть встановлення сторінки як додатка.',
    'app.login':
      'Спершу увійдіть у профіль: на iPad та iPhone гра з іконки не бачить прогресу гостя із Safari. У програмі увійдіть ще раз тим самим PIN.',
    'sync.local': 'Прогрес зберігається лише в цьому браузері. Щоб перенести його на інший пристрій, скопіюйте код.',
    'sync.user': 'Профіль «{name}»: прогрес зберігається на сервері й сам переходить на інші пристрої. Код нижче — запасний варіант.',
    'sync.guest':
      'Прогрес гостя зберігається лише в цьому браузері. Щоб він був на всіх пристроях, увійдіть у профіль («Увійти» вгорі) або перенесіть кодом.',
    'stat.games': 'Матчі',
    'stat.correct': 'Правильні відповіді',
    'stat.packs': 'Пакунки',
    'stat.cards': 'Картки',
    'stat.creatures': 'Істоти',
    'stat.starwars': 'Зоряні війни',
    'code.box': '🔑 Код прогресу',
    'code.show': 'Показати',
    'code.hide': 'Сховати',
    'code.save': 'Зберегти прогрес',
    'code.saveLabel': 'Код для збереження прогресу',
    'code.copy': 'Скопіювати код',
    'code.copied': 'Код скопійовано!',
    'code.copyByHand': 'Виділений код можна скопіювати вручну.',
    'code.restore': 'Відновити прогрес',
    'code.restoreText': 'Вставте код з іншого пристрою. Це замінить поточний прогрес.',
    'code.restoreLabel': 'Код для відновлення прогресу',
    'code.paste': 'Вставте код сюди',
    'code.restoreBtn': 'Відновити',
    'code.confirm': 'Замінити поточний прогрес збереженим кодом?',
    'code.restored': 'Прогрес відновлено!',
    'code.bad': 'Код не підходить. Перевірте його й спробуйте ще раз.',
    reset: 'Скинути весь прогрес',
    'reset.confirm': 'Скинути ВЕСЬ прогрес? Це не можна скасувати.',
    'reset.done': 'Прогрес скинуто.',
    'who.login': 'Увійти',
    'who.now': 'Зараз грає',
    'who.logout': '👋 Вийти',
    'who.profile': '👕 Мій профіль',
    'who.other': 'Інший гравець',
    'who.saving': 'Зберігаю…',
    'unsaved.title': 'Ще не все збережено',
    'unsaved.text':
      'Частина прогресу ще не долетіла до сервера. Якщо вийти зараз, її можна загубити. Краще зачекати, поки зʼявиться інтернет.',
    'unsaved.stay': 'Залишитись',
    'unsaved.leave': 'Вийти все одно',
    'logout.fail': 'Поки не вийшло вийти. Спробуй, коли зʼявиться інтернет.',
    'logout.done': 'Тепер граємо як гість 👋',
    'login.eyebrow': '⚽ Роздягальня',
    'pick.title': 'Хто грає?',
    'pick.text': 'Натисни на своє імʼя.',
    'pick.retry': 'Спробувати ще',
    'pick.guest': 'Грати як гість',
    'pick.offline': '📶 Немає інтернету, тому список гравців не завантажився. Можна грати як гість!',
    'pick.fail': '📶 Не вдалося завантажити гравців. Спробуй ще раз або грай як гість.',
    'pick.empty': 'Тут ще нікого немає.',
    'pick.emptyAdd': 'Тут ще нікого немає. Створи свого гравця!',
    'pick.add': 'Новий гравець',
    'pin.hi': 'Привіт!',
    'pin.hiName': 'Привіт, {name}!',
    'pin.text': 'Введи свій PIN: 4 цифри.',
    'pin.other': '← Інший гравець',
    'pin.again': 'Введи PIN ще раз, щоб прогрес зберігався.',
    'pin.dots0': 'PIN: введено 0 з 4',
    'pin.dots': 'PIN: введено {n} з 4',
    'pin.erase': 'Стерти',
    'pin.checking': 'Перевіряю…',
    'pin.bad': 'Не той PIN, спробуй ще 🙂',
    'pin.left': ' Залишилось спроб: {n}.',
    'pin.noUser': 'Цього гравця вже немає. Обери ще раз.',
    'pin.offline': '📶 Немає інтернету. Перевір Wi‑Fi і спробуй ще раз.',
    'pin.fail': '📶 Не вдалося зʼєднатися. Спробуй ще раз трохи згодом.',
    'pin.unlocked': 'Можна пробувати знову 🙂',
    'pin.locked': 'Багато спроб підряд. Зачекай {min} хв і спробуй ще ⏳',
    'new.title': 'Як тебе звати?',
    'new.placeholder': 'Твоє імʼя',
    'new.avatar': 'Обери картинку на футболку',
    'new.color': 'Колір футболки',
    'color.red': 'Червоний',
    'color.orange': 'Помаранчевий',
    'color.yellow': 'Жовтий',
    'color.green': 'Зелений',
    'color.teal': 'Бірюзовий',
    'color.sky': 'Блакитний',
    'color.blue': 'Синій',
    'color.navy': 'Темно-синій',
    'color.purple': 'Фіолетовий',
    'color.pink': 'Рожевий',
    'color.white': 'Білий',
    'color.black': 'Чорний',
    'new.next': 'Далі →',
    'new.step': 'Крок {n} з 3',
    'new.empty': 'Напиши своє імʼя 🙂',
    'new.taken': 'Таке імʼя вже є. Додай першу літеру прізвища або обери інше.',
    'new.badName': 'Тільки літери, пробіл, дефіс або апостроф',
    'new.create': 'Придумай PIN',
    'new.createText': '4 цифри. Запиши або запамʼятай PIN — його попросять на іншому пристрої.',
    'new.repeat': 'Повтори PIN',
    'new.repeatText': 'Набери ті самі 4 цифри ще раз.',
    'new.mismatch': 'PIN не збігся, придумай ще раз 🙂',
    'new.busy': 'Створюю гравця…',
    'new.tooMany': 'Сьогодні вже створили кілька гравців. Спробуй завтра або попроси батьків.',
    'new.full': 'Місць для нових гравців немає. Попроси батьків.',
    'new.testMode': 'У тест-режимі нових гравців не створюють.',
    'new.offline': '📶 Немає інтернету. Перевір Wi‑Fi і набери PIN ще раз.',
    'new.fail': '📶 Не вдалося зʼєднатися. Набери PIN ще раз трохи згодом.',
    'new.done': 'Гравця створено! ⚽',
    'new.welcome': 'Вітаємо в команді, {name}! 🎉',
    'login.done': 'Готово! ⚽',
    'login.hello': 'Привіт, {name}! ⚽',
    'merge.title': 'Знайшли прогрес гостя',
    'merge.text': ({ parts, name }) => `На цьому пристрої є прогрес гостя${parts ? ` (${parts})` : ''}. Додати його в профіль ${name}?`,
    'merge.yes': 'Так, додати',
    'merge.done': 'Готово! Прогрес гостя тепер у профілі {name} 🎉',
    'merge.fail': 'Не вийшло додати. Спробуй ще раз пізніше.',
    'news.eyebrow': 'Новини клубу',
    'news.title': 'Що нового',
    'news.text': 'Ми додали дещо нове — подивись!',
    'news.play': 'Грати →',
    'news.open': 'Відкрити →',
    'news.ok': 'Круто!',
    'tools.locked':
      'У профілі гравця прогрес зберігається на сервері, тому відновити його з коду чи скинути тут не можна. Це можна зробити лише для гостя: спершу вийдіть із профілю.',
    // card exchanger
    't.days': ({ n }) => `${n} ${plural(n, 'день', 'дні', 'днів')}`,
    't.hours': ({ n }) => `${n} ${plural(n, 'годину', 'години', 'годин')}`,
    't.mins': ({ n }) => `${n} ${plural(n, 'хвилину', 'хвилини', 'хвилин')}`,
    'tr.btn': 'Обмінник',
    'tr.btnLabel': ({ n }) => (n ? `Обмінник: нового ${n}` : 'Обмінник'),
    'tr.eyebrow': '🔁 Обмінник карток',
    'tr.title': 'Обмінник',
    'tr.colLabel': 'Колекція',
    'tr.tabs': 'Де мінятися',
    'tr.general': '🌍 Для всіх',
    'tr.friends': '🤝 З друзями',
    'tr.how': 'Як це працює',
    'tr.how1': 'Поклади сюди повторку.',
    'tr.how2': 'За неї ти отримаєш квиток 🎟️.',
    'tr.how3': 'Квиток стане новою карткою тієї ж рідкості, якої ще немає в альбомі.',
    'tr.howGeneral': 'Картку дасть хтось із гравців або сам обмінник — не пізніше ніж через 3 дні.',
    'tr.add': '➕ Покласти повторку',
    'tr.waiting': 'Квитки чекають',
    'tr.received': 'Нові картки',
    'tr.wait': 'Чекає на нову картку',
    'tr.waitLeft': ({ left }) => `⏳ не пізніше ніж через ${left}`,
    'tr.waitSoon': '⏳ ось-ось!',
    'tr.gave': 'за «{name}»',
    'tr.fromPlayer': 'від когось із гравців',
    'tr.fromSystem': 'від обмінника',
    'tr.emptyGeneral': 'Тут поки порожньо. Поклади повторку — і чекай на нову картку!',
    'tr.invite': '➕ Запросити когось',
    'tr.inviteFull': 'З друзями можна мати 2 обмінники. Закрий один, щоб покликати когось ще.',
    'tr.emptyFriends': 'Ще немає обмінників з друзями. Поклич когось!',
    'tr.friendsText': 'Тут ви бачите картки одне одного й самі обираєте, що забрати.',
    'tr.pair': 'Ти + {name}',
    'st.active': 'Можна мінятися',
    'st.closing': ({ left }) => `Закриється через ${left}`,
    'st.sent': 'Чекаємо на відповідь',
    'st.invites': 'Кличе тебе!',
    'tr.yes': 'Так 🤝',
    'tr.cancel': 'Скасувати',
    'tr.go': 'Відкрити →',
    'tr.pickTitle': 'Кого покликати?',
    'tr.pickText': 'Обери, з ким хочеш мінятися.',
    'tr.pickEmpty': 'Поки що нема з ким мінятися. Інші гравці зʼявляться тут, коли пограють.',
    'tr.pickHas': 'Уже є обмінник',
    'tr.invited': '📨 {name} отримає запрошення! Коли буде «Так», можна мінятися.',
    'tr.crossed': '🤝 {name} теж кличе тебе — обмінник уже відкрито!',
    'tr.offers': '{name} пропонує',
    'tr.offersEmpty': '{name} поки нічого не пропонує в цій колекції.',
    'tr.offersHint': 'Щоб забрати картку, потрібен квиток 🎟️ тієї ж рідкості. Квиток дають за повторку, яку ти кладеш сюди.',
    'tr.tickets': ({ n }) => `у тебе 🎟️ ${n}`,
    'tr.myTickets': 'Твої квитки тут',
    'tr.myTicketsEmpty': 'Квитків ще немає. Поклади повторку!',
    'tr.ticketHere': 'Обери картку: {cat}',
    'tr.myOffers': 'Ти пропонуєш',
    'tr.offerWait': 'чекає',
    'tr.offerTaken': '✓ забрали',
    'tr.offerBack': 'повернулася',
    'tr.owned': '✓ Уже є',
    'tr.needTicket': '🎟️ Потрібен квиток',
    'tr.take': 'Забрати',
    'tr.takeLabel': 'Забрати «{name}»',
    'tr.ownedLabel': '{name}: уже є в альбомі',
    'tr.needLabel': '{name}: потрібен квиток «{cat}»',
    'tr.takeTitle': 'Забрати «{name}»?',
    'tr.takeText': 'Твій квиток «{cat}» обміняється на цю картку.',
    'tr.takeYes': 'Так, забрати!',
    'tr.took': 'Ура! «{name}» тепер у твоєму альбомі 🎉',
    'tr.close': 'Закрити обмінник',
    'tr.closeTitle': 'Закрити обмінник?',
    'tr.close1': 'Ще 3 дні ви обоє зможете забирати картки.',
    'tr.close2': 'Потім картки, що залишилися, повернуться власникам.',
    'tr.close3': 'Якщо твою картку забрали, а квиток ще не витрачено, він перейде в «Для всіх».',
    'tr.closeYes': 'Так, закрити',
    'tr.closeNo': 'Ні, залишити',
    'tr.closing': ({ left }) => `Обмінник закриється через ${left}. Класти картки вже не можна, а забирати — ще можна.`,
    'tr.closeDone': 'Добре! Обмінник закриється через 3 дні.',
    'tr.dupsTitle': 'Яку повторку покласти?',
    'tr.dupsText': 'Натисни на картку. Вона піде в обмінник «{where}».',
    'tr.noDups': 'У цій колекції ще немає повторок. Відкривай пакунки!',
    'tr.putTitle': 'Покласти «{name}»?',
    'tr.putGeneral': 'Ти отримаєш квиток. Нова картка прийде не пізніше ніж через 3 дні.',
    'tr.putFriend': 'Ти отримаєш квиток і зможеш обрати картку, яку пропонує {name}.',
    'tr.putYes': 'Так, покласти',
    'tr.putDone': 'Готово! Квиток 🎟️ уже чекає.',
    'tr.putDoneFriend': 'Готово! Тепер обери картку, яку пропонує {name}.',
    'tr.putGot': 'Ура! Одразу нова картка: «{name}» 🎉',
    'tr.ok': 'Круто!',
    'tr.guest': 'Мінятися можна у своєму профілі. Увійди — і вперед!',
    'tr.login': '👤 Увійти',
    'tr.notEligible': 'Спочатку зроби вправу або відкрий пакунок — і можна мінятися!',
    'tr.toGames': 'До школи',
    'tr.offline': '📶 Для обміну потрібен інтернет. Перевір Wi‑Fi і спробуй ще.',
    'tr.unsafe': 'У цьому браузері обмінник не працює. Онови браузер або візьми інший пристрій.',
    'tr.retry': 'Спробувати ще',
    'tr.loading': 'Хвилинку…',
    'tr.fail': 'Щось пішло не так. Спробуй ще раз.',
    'tr.stale': 'Ой, цю картку вже забрали 🙈 Обери іншу.',
    'tr.closed': 'Цей обмінник уже закривається або закритий.',
    'tr.noDup': 'Цієї повторки вже немає.',
    'tr.noMissing': 'Для цієї рідкості більше нема на що міняти. Спробуй іншу повторку!',
    'tr.gone': 'Цього обмінника вже немає.',
    'lim.tokens': 'Уже 10 квитків чекають. Коли якийсь обміняється, можна класти ще.',
    'lim.deposits': ({ left }) => `Сьогодні вже 10 карток. Ще можна буде через ${left}.`,
    'lim.exchangers': 'З друзями можна мати 2 обмінники. Спершу закрий один.',
    'lim.invites': ({ left }) => `Сьогодні вже 5 запрошень. Ще можна буде через ${left}.`,
    'lim.inviteSame': ({ name, left }) => `${name} уже має твоє запрошення. Ще раз можна через ${left}.`,
    'lim.pair': 'Обмінник «Ти + {name}» уже є.',
    'lim.rate': 'Забагато натискань 🙂 Зачекай хвилинку.',
    'lim.friend': '{name} ще не може мінятися: спершу треба пограти.',
    'deal.trade': '🔁 Покласти в обмінник',
    'deal.where': 'Куди покласти повторку?',
    'deal.whereText': 'Ти віддаєш одну повторку й отримуєш картку тієї ж рідкості, якої ще немає.',
    'deal.general': 'Для всіх',
    'deal.generalSub': 'нова картка прийде до 3 днів',
    'deal.friendSub': 'картку обираєш ти',
    'deal.open': '🔁 Відкрити обмінник',
    'deal.see': 'Подивитися',
    'nt.title': 'Ось що сталося',
    'nt.ok': 'Круто!',
    'nt.open': 'Відкрити обмінник',
    'nt.more': ({ n }) => `І ще ${n} — усе в обміннику.`,
    'nt.award': 'Нова картка! 🎉',
    'nt.awardPlayer': 'Від когось із гравців · за «{gave}»',
    'nt.awardSystem': 'Від обмінника · за «{gave}»',
    'nt.taken': 'Твою картку обміняли 🎁',
    'nt.takenText': '{name} тепер має «{card}».',
    'nt.closing': '{name} закриває обмінник',
    'nt.closingText': ({ left }) => `Встигни забрати картки: обмінник закриється через ${left}.`,
    'nt.closed': 'Обмінник закрито',
    'nt.closedName': 'Обмінник «Ти + {name}» закрито',
    'nt.closedText': 'Усе, що було можна, уже обміняно 👍',
    'nt.returned': 'Повернулася в альбом',
    'nt.moved': 'Квиток тепер у «Для всіх»',
    'nt.movedText': 'Нова картка «{cat}» прийде звідти.',
    'nt.refund': 'У тебе вже є всі такі картки!',
    'nt.refundText': '«{card}» повернулася в альбом.',
    'nt.accepted': '{name} каже «Так»! 🤝',
    'nt.acceptedText': 'Тепер можна мінятися.',
    'nt.declined': '{name} поки не хоче мінятися',
    'nt.declinedText': 'Можна покликати когось іншого.',
    'nt.expired': 'Запрошення вже не діє',
    'nt.expiredText': 'Минуло 7 днів. Можна покликати ще раз.',
    'iv.title': '{name} кличе тебе міняти картки!',
    'iv.1': 'Ви кладете повторки у спільний обмінник.',
    'iv.2': 'Ви бачите картки одне одного й обираєте ті, яких бракує.',
    'iv.3': 'Міняються картки однакової рідкості. Монети не потрібні!',
    'iv.yes': 'Так, мінятися! 🤝',
    'iv.no': 'Ні, дякую',
    'iv.done': 'Готово! Обмінник «Ти + {name}» відкрито 🤝',
    'iv.declined': 'Добре, цього разу без обміну.',
    'iv.gone': 'Це запрошення вже не діє.',
  },
  es: {
    title: 'Keeper Fun Games — juega y colecciona cartas',
    coins: 'Monedas',
    nCoins: ({ n }) => `${n} ${es2(n, 'moneda', 'monedas')}`,
    nCards: ({ n }) => `${n} ${es2(n, 'carta', 'cartas')}`,
    close: 'Cerrar',
    no: 'No',
    back: '← Atrás',
    'hero.eyebrow': '⚡ ¡Sal al campo!',
    'hero.eyebrowName': '⚡ ¡{name}, sal al campo!',
    'hero.title1': 'Juega. Marca.',
    'hero.title2': 'Forma tu equipo.',
    'hero.text': 'Juegos cortos, goles y cartas de futbolistas. ¡Elige un juego y empieza el partido!',
    'hero.tag1': '+1 🪙 por gol',
    'hero.tag2': '🏆 Tu equipo',
    tabs: 'Secciones',
    'tab.games': '⚽ Juegos',
    'tab.album': '📒 Álbum',
    'tab.awards': '🏅 Logros',
    'games.title': 'Elige tu partido',
    'games.text': 'Cada juego dura unos minutos.',
    'game.beta': 'Beta',
    'game.record': ({ best, max, plays }) => `Récord ${best}/${max} · ${plays} ${es2(plays, 'partido', 'partidos')}`,
    'game.first': 'Tu primer partido te espera',
    'game.wip': 'Lo estamos preparando',
    'game.play': 'Jugar →',
    'game.soon': '🔒 Pronto',
    'game.review': ({ title, n }) => `${title} — Preguntas para repasar: ${n}`,
    'album.title': 'Álbum de cartas',
    'album.text': 'Abre sobres y colecciona futbolistas.',
    'album.of': 'de {n}',
    'album.total': 'Tienes {got} de {all} cartas',
    'pack.title': 'Sobre de cartas',
    'pack.text': 'Trae 3 cartas. ¡Te puede salir una leyenda!',
    'pack.open': 'Abrir',
    'pack.need': ({ n }) =>
      `${es2(n, 'Te falta', 'Te faltan')} ${T('nCoins', { n })} para el sobre. Ganas monedas acertando en los juegos.`,
    filter: 'Qué cartas ver',
    own: 'Mías o no',
    'own.all': 'Todas',
    'own.mine': 'Mías',
    'own.missing': 'Me faltan',
    'chip.all': 'Todas',
    'chip.ua': 'Ucrania',
    'chip.futsal': 'Futsal',
    'group.common': 'Comunes',
    'group.futsal': 'Fútbol sala',
    'group.rare': 'Raras',
    'group.legend': 'Leyendas',
    'sell.all': '🪙 Vender repetidas ({n}) · +{coins} 🪙',
    'tile.new': 'NUEVA',
    'tile.secret': 'Leyenda secreta: aún no la tienes',
    'tile.missing': '{name}: aún no la tienes',
    'tile.have': ({ name, cat, n }) => `${name}, ${cat}${n > 1 ? `, tienes ${n}` : ''}`,
    'empty.mine': 'Aquí aún no hay nada. ¡Abre un sobre y aquí saldrán tus cartas!',
    'empty.done': '¡Ya tienes todas las cartas de aquí! 🏆',
    'sell.title': '¿Vender todas las repetidas por monedas?',
    'sell.text': 'Repetidas: {n}. Te dan +{coins} 🪙. Una carta de cada futbolista se queda en el álbum.',
    'sell.yes': 'Sí, +{coins} 🪙',
    'detail.dups': ({ n }) => `Tienes ${T('nCards', { n })}: una en el álbum y ${n - 1} ${es2(n - 1, 'repetida', 'repetidas')}.`,
    'detail.one': 'Esta carta ya está en tu álbum.',
    'gift.title': '¡Sorpresa!',
    'gift.new': '¡Carta nueva!',
    'detail.sell': '🪙 Vender por monedas · +{coins}',
    'detail.note': 'Una carta siempre se queda en el álbum.',
    'card.pos': 'Carta {i} / {n}',
    'card.prev': 'Carta anterior',
    'card.next': 'Carta siguiente',
    'col.label': 'Colecciones',
    'col.football': 'Futbolistas',
    'col.creatures': 'Criaturas',
    'col.aria': '{name}: {got} de {all}',
    'cr.eyebrow': '✦ Álbum mágico ✦',
    'cr.title': 'Criaturas mágicas',
    'cr.text': 'Colecciona criaturas del bosque encantado. Dale la vuelta a la carta: ¡detrás están sus poderes y su historia!',
    'cr.total': 'Tienes {got} de {all} criaturas',
    'cr.packTitle': 'Sobre mágico',
    'cr.packText': 'Trae 3 criaturas. ¡Te puede salir una legendaria!',
    'cr.packWord': 'CRIATURAS',
    'cr.filter': 'Qué criaturas ver',
    'cr.all': 'Todas',
    'el.all': 'Todas',
    'el.magic': 'Magia',
    'el.nature': 'Naturaleza',
    'el.water': 'Agua',
    'el.wind': 'Viento',
    'el.cosmos': 'Cosmos',
    'el.earth': 'Tierra',
    'el.tech': 'Inventos',
    'el.fire': 'Fuego',
    'el.sound': 'Música',
    'el.ice': 'Hielo',
    'el.shadow': 'Sombra',
    'cr.no': 'Nº {n}',
    'cr.missing': 'Nº {n}: aún no la tienes',
    'cr.sellText': 'Repetidas: {n}. Te dan +{coins} 🪙. Una carta de cada criatura se queda en el álbum.',
    'cr.emptyMine': 'Aquí aún no hay nada. ¡Abre un sobre mágico y aquí saldrán tus criaturas!',
    'cr.emptyDone': '¡Ya tienes todas las criaturas de aquí! 🏆',
    'cr.pos': 'Criatura {i} / {n}',
    'cr.flip': 'Dale la vuelta',
    'cr.cardFront': '{name}. Toca para darle la vuelta a la carta',
    'cr.cardBack': '{name}, parte de atrás: poderes e historia. Toca para volver',
    'cr.backAlt': 'Parte de atrás de «{name}»: poderes, historia y puntos',
    'cr.zoom': 'Leer',
    'cr.zoomLabel': 'Leer: ampliar la parte de atrás',
    'cr.zoomTitle': '🔍 Lupa',
    'cr.zoomOut': '✕ Cerrar la lupa',
    'cr.keys': '<kbd>F</kbd> dar la vuelta · <kbd>←</kbd> <kbd>→</kbd> otras',
    'tease.crRare': '💎 ¡Hala, una criatura rara!',
    'col.starwars': 'Star Wars',
    'sw.eyebrow': '★ Álbum galáctico ★',
    'sw.title': 'Star Wars',
    'sw.text':
      'Colecciona jedis, pilotos, droides y cazarrecompensas. Dale la vuelta a la carta: ¡detrás está su ficha y datos de las películas!',
    'sw.total': 'Tienes {got} de {all} cartas de Star Wars',
    'sw.packTitle': 'Sobre galáctico',
    'sw.packText': 'Trae 3 cartas. ¡Te puede salir una legendaria!',
    'sw.packWord': 'STAR WARS',
    'sw.filter': 'Qué bando ver',
    'sw.all': 'Todas',
    'sw.sellText': 'Repetidas: {n}. Te dan +{coins} 🪙. Una carta de cada personaje se queda en el álbum.',
    'sw.emptyMine': 'Aquí aún no hay nada. ¡Abre un sobre galáctico y aquí saldrán tus personajes!',
    'sw.emptyDone': '¡Ya tienes todas las cartas de aquí! 🏆',
    'sw.pos': 'Carta {i} / {n}',
    'sw.cardFront': '{name}. Toca para darle la vuelta a la carta',
    'sw.cardBack': '{name}, parte de atrás: ficha y datos de las películas. Toca para volver',
    'sw.backAlt': 'Parte de atrás de «{name}»: ficha, puntos y datos de las películas',
    'fac.all': 'Todos',
    'fac.jedi': 'Jedi',
    'fac.sith': 'Sith',
    'fac.rebels': 'Rebeldes',
    'fac.empire': 'Imperio',
    'fac.republic': 'República',
    'fac.separatists': 'Separatistas',
    'fac.hunters': 'Cazarrecompensas',
    'fac.huntersChip': 'Cazarre\u00adcompensas', // soft hyphen: the narrow phone chip may break it
    'fac.droids': 'Droides',
    'tease.swRare': '💎 ¡Hala, una carta rara!',
    'tease.swLegend': '🌟 ¿Será… una LEYENDA de la galaxia?',
    'pk.next': 'Siguiente →',
    'pk.all': 'Ver las tres →',
    'pk.tip': 'Toca la carta para darle la vuelta',
    'pk.keys': '<span class="tip-keys"><kbd>F</kbd> dar la vuelta · <kbd>Enter</kbd> seguir</span>',
    'pk.look': 'Tócala para verla en grande',
    'pack.word': 'CARTAS',
    'pack.new': 'Sobre nuevo',
    'pack.skip': 'Ver todas',
    'pack.done': 'Al álbum',
    'pack.mine': 'Tu sobre',
    'tease.futsal': '🥅 ¡Fútbol sala!',
    'tease.rare': '💎 ¡Hala, una carta rara!',
    'tease.legend': '🌟 ¿Será… una LEYENDA?',
    'hit.open': 'Abrir el sobre',
    'hit.flip': 'Dar la vuelta a la carta',
    'hit.all': 'Ver todas las cartas',
    'tip.open': 'Toca el sobre o pulsa <kbd>Enter</kbd>',
    'tip.tear': '¡Desliza por el borde y rasga el sobre! <span class="tip-key">O pulsa <kbd>Enter</kbd></span>',
    'tip.flip': 'Toca para darle la vuelta',
    'tip.all': 'Toca para ver las tres',
    'tip.next': 'Toca para ver la siguiente',
    'tag.new': '¡NUEVA!',
    'tag.dup': 'Repetida ×{n} · +{coins} 🪙',
    'sum.new': 'nueva',
    'sum.dup': 'repetida',
    'sum.allNew': '¡Todas son nuevas! 🎉',
    'sum.someNew': ({ n }) => `${es2(n, 'Carta nueva', 'Cartas nuevas')}: ${n} 🎉`,
    'sum.noNew': 'Esta vez, repetidas',
    'sum.dupText': 'Las repetidas se pueden vender por monedas o dejar en el intercambio.',
    'sum.newText': 'Ya están en tu álbum.',
    'pack.again': 'Otro sobre · {price} 🪙',
    'pack.againNeed': ({ n }) => `Para otro sobre ${es2(n, 'te falta', 'te faltan')} ${T('nCoins', { n })}.`,
    'awards.title': 'Logros',
    'awards.text': 'Cada partido te acerca a un premio nuevo.',
    'awards.got': 'Conseguido ✓',
    parents: '⚙️ Para las familias',
    'test.title': 'Modo de prueba',
    'test.text': 'Puedes jugar sin que cuente el progreso. El progreso real no cambia.',
    'test.on': '🧪 Activar el modo de prueba',
    'test.onText':
      'Está activado: las estadísticas, el código y el borrado de abajo solo afectan al progreso de prueba. En el modo de prueba no se puede entrar en un perfil ni sincronizar.',
    'test.off': 'Desactivar el modo de prueba',
    'test.pinHint': '🧪 Prueba: el PIN del jugador de prueba es 1234',
    'app.title': 'Icono en la pantalla',
    'app.ios':
      'Abre la web en Safari, toca «Compartir» y después «Añadir a pantalla de inicio». El juego se abrirá como una app, sin la barra de direcciones.',
    'app.android':
      'Abre el menú del navegador ⋮ y elige «Instalar aplicación» o «Añadir a pantalla de inicio». El juego se abrirá sin la barra de direcciones.',
    'app.other': 'En Chrome o Edge abre el menú del navegador ⋮ y elige instalar la página como aplicación.',
    'app.login':
      'Antes entra en tu perfil: en el iPad y el iPhone, el juego abierto desde el icono no ve el progreso de invitado de Safari. En la app entra otra vez con el mismo PIN.',
    'sync.local': 'El progreso se guarda solo en este navegador. Para pasarlo a otro dispositivo, copia el código.',
    'sync.user':
      'Perfil «{name}»: el progreso se guarda en el servidor y pasa solo a otros dispositivos. El código de abajo es una copia de reserva.',
    'sync.guest':
      'El progreso de invitado se guarda solo en este navegador. Para tenerlo en todos los dispositivos, entra en un perfil («Entrar», arriba) o pásalo con el código.',
    'stat.games': 'Partidos',
    'stat.correct': 'Respuestas correctas',
    'stat.packs': 'Sobres',
    'stat.cards': 'Cartas',
    'stat.creatures': 'Criaturas',
    'stat.starwars': 'Star Wars',
    'code.box': '🔑 Código de progreso',
    'code.show': 'Mostrar',
    'code.hide': 'Ocultar',
    'code.save': 'Guardar el progreso',
    'code.saveLabel': 'Código para guardar el progreso',
    'code.copy': 'Copiar el código',
    'code.copied': '¡Código copiado!',
    'code.copyByHand': 'El código está seleccionado: cópialo a mano.',
    'code.restore': 'Recuperar el progreso',
    'code.restoreText': 'Pega el código de otro dispositivo. Sustituirá el progreso de ahora.',
    'code.restoreLabel': 'Código para recuperar el progreso',
    'code.paste': 'Pega el código aquí',
    'code.restoreBtn': 'Recuperar',
    'code.confirm': '¿Cambiar el progreso de ahora por el del código?',
    'code.restored': '¡Progreso recuperado!',
    'code.bad': 'Este código no vale. Revísalo y prueba otra vez.',
    reset: 'Borrar todo el progreso',
    'reset.confirm': '¿Borrar TODO el progreso? No se puede deshacer.',
    'reset.done': 'Progreso borrado.',
    'who.login': 'Entrar',
    'who.now': 'Está jugando',
    'who.logout': '👋 Salir',
    'who.profile': '👕 Mi perfil',
    'who.other': 'Otro jugador',
    'who.saving': 'Guardando…',
    'unsaved.title': 'Aún no está todo guardado',
    'unsaved.text':
      'Una parte del progreso aún no ha llegado al servidor. Si sales ahora, se puede perder. Mejor espera a que vuelva internet.',
    'unsaved.stay': 'Me quedo',
    'unsaved.leave': 'Salir igualmente',
    'logout.fail': 'No se ha podido salir. Prueba cuando vuelva internet.',
    'logout.done': 'Ahora juegas como invitado 👋',
    'login.eyebrow': '⚽ Vestuario',
    'pick.title': '¿Quién juega?',
    'pick.text': 'Toca tu nombre.',
    'pick.retry': 'Probar otra vez',
    'pick.guest': 'Jugar como invitado',
    'pick.offline': '📶 No hay internet, así que no se ha cargado la lista de jugadores. ¡Puedes jugar como invitado!',
    'pick.fail': '📶 No se han podido cargar los jugadores. Prueba otra vez o juega como invitado.',
    'pick.empty': 'Aquí aún no hay nadie.',
    'pick.emptyAdd': 'Aquí aún no hay nadie. ¡Crea tu jugador!',
    'pick.add': 'Nuevo jugador',
    'pin.hi': '¡Hola!',
    'pin.hiName': '¡Hola, {name}!',
    'pin.text': 'Escribe tu PIN: 4 números.',
    'pin.other': '← Otro jugador',
    'pin.again': 'Escribe tu PIN otra vez para que se guarde tu progreso.',
    'pin.dots0': 'PIN: 0 de 4',
    'pin.dots': 'PIN: {n} de 4',
    'pin.erase': 'Borrar',
    'pin.checking': 'Comprobando…',
    'pin.bad': 'Ese PIN no es, prueba otra vez 🙂',
    'pin.left': ({ n }) => ` ${es2(n, 'Te queda 1 intento', `Te quedan ${n} intentos`)}.`,
    'pin.noUser': 'Este jugador ya no está. Elige otra vez.',
    'pin.offline': '📶 No hay internet. Mira el wifi y prueba otra vez.',
    'pin.fail': '📶 No se ha podido conectar. Prueba otra vez dentro de un rato.',
    'pin.unlocked': 'Ya puedes probar otra vez 🙂',
    'pin.locked': 'Muchos intentos seguidos. Espera {min} min y prueba otra vez ⏳',
    'new.title': '¿Cómo te llamas?',
    'new.placeholder': 'Tu nombre',
    'new.avatar': 'Elige un dibujo para tu camiseta',
    'new.color': 'Color de la camiseta',
    'color.red': 'Rojo',
    'color.orange': 'Naranja',
    'color.yellow': 'Amarillo',
    'color.green': 'Verde',
    'color.teal': 'Turquesa',
    'color.sky': 'Celeste',
    'color.blue': 'Azul',
    'color.navy': 'Azul marino',
    'color.purple': 'Morado',
    'color.pink': 'Rosa',
    'color.white': 'Blanco',
    'color.black': 'Negro',
    'new.next': 'Siguiente →',
    'new.step': 'Paso {n} de 3',
    'new.empty': 'Escribe tu nombre 🙂',
    'new.taken': 'Ese nombre ya existe. Añade la primera letra de tu apellido o elige otro.',
    'new.badName': 'Solo letras, espacios, guiones o apóstrofos',
    'new.create': 'Crea tu PIN',
    'new.createText': '4 números. Apúntalo o apréndetelo: te lo pedirán en otro dispositivo.',
    'new.repeat': 'Repite el PIN',
    'new.repeatText': 'Escribe otra vez los mismos 4 números.',
    'new.mismatch': 'Los PIN no son iguales. Crea uno nuevo 🙂',
    'new.busy': 'Creando tu jugador…',
    'new.tooMany': 'Hoy ya se han creado varios jugadores. Prueba mañana o pide ayuda en casa.',
    'new.full': 'Ya no hay sitio para más jugadores. Pide ayuda en casa.',
    'new.testMode': 'En el modo de prueba no se crean jugadores nuevos.',
    'new.offline': '📶 No hay internet. Mira el wifi y escribe el PIN otra vez.',
    'new.fail': '📶 No se ha podido conectar. Escribe el PIN otra vez dentro de un rato.',
    'new.done': '¡Jugador creado! ⚽',
    'new.welcome': '¡Ya estás en el equipo, {name}! 🎉',
    'login.done': '¡Listo! ⚽',
    'login.hello': '¡Hola, {name}! ⚽',
    'merge.title': 'Hay progreso de invitado',
    'merge.text': ({ parts, name }) =>
      `En este dispositivo hay progreso de invitado${parts ? ` (${parts})` : ''}. ¿Lo añadimos al perfil de ${name}?`,
    'merge.yes': 'Sí, añadir',
    'merge.done': '¡Listo! El progreso de invitado ya está en el perfil de {name} 🎉',
    'merge.fail': 'No se ha podido añadir. Prueba otra vez más tarde.',
    'news.eyebrow': 'Noticias del club',
    'news.title': 'Novedades',
    'news.text': 'Hemos añadido cosas nuevas. ¡Échales un vistazo!',
    'news.play': 'Jugar →',
    'news.open': 'Abrir →',
    'news.ok': '¡Genial!',
    'tools.locked':
      'En un perfil, el progreso se guarda en el servidor, así que aquí no se puede recuperar con un código ni borrar. Eso solo se puede hacer como invitado: primero sal del perfil.',
    // card exchanger
    't.days': ({ n }) => `${n} ${es2(n, 'día', 'días')}`,
    't.hours': ({ n }) => `${n} ${es2(n, 'hora', 'horas')}`,
    't.mins': ({ n }) => `${n} ${es2(n, 'minuto', 'minutos')}`,
    'tr.btn': 'Intercambio',
    'tr.btnLabel': ({ n }) => (n ? `Intercambio: ${n} ${es2(n, 'novedad', 'novedades')}` : 'Intercambio'),
    'tr.eyebrow': '🔁 Intercambio de cartas',
    'tr.title': 'Intercambio',
    'tr.colLabel': 'Colección',
    'tr.tabs': 'Dónde intercambiar',
    'tr.general': '🌍 Para todos',
    'tr.friends': '🤝 Con amigos',
    'tr.how': 'Cómo funciona',
    'tr.how1': 'Deja aquí una carta repetida.',
    'tr.how2': 'A cambio te dan un ticket 🎟️.',
    'tr.how3': 'El ticket se convierte en una carta nueva de la misma rareza que aún no tienes.',
    'tr.howGeneral': 'Te la da otro jugador o el propio intercambio, como mucho en 3 días.',
    'tr.add': '➕ Dejar una repetida',
    'tr.waiting': 'Tickets esperando',
    'tr.received': 'Cartas nuevas',
    'tr.wait': 'Esperando una carta nueva',
    'tr.waitLeft': ({ left }) => `⏳ como mucho en ${left}`,
    'tr.waitSoon': '⏳ ¡ya casi!',
    'tr.gave': 'por «{name}»',
    'tr.fromPlayer': 'de un jugador',
    'tr.fromSystem': 'del intercambio',
    'tr.emptyGeneral': 'Aquí aún no hay nada. ¡Deja una repetida y espera tu carta nueva!',
    'tr.invite': '➕ Invitar a alguien',
    'tr.inviteFull': 'Puedes tener 2 intercambios con amigos. Cierra uno para invitar a otra persona.',
    'tr.emptyFriends': 'Aún no tienes intercambios con amigos. ¡Invita a alguien!',
    'tr.friendsText': 'Aquí veis las cartas del otro y elegís cuál os lleváis.',
    'tr.pair': 'Tú + {name}',
    'st.active': 'Podéis intercambiar',
    'st.closing': ({ left }) => `Se cierra en ${left}`,
    'st.sent': 'Esperando respuesta',
    'st.invites': '¡Te invita!',
    'tr.yes': 'Sí 🤝',
    'tr.cancel': 'Cancelar',
    'tr.go': 'Abrir →',
    'tr.pickTitle': '¿A quién invitas?',
    'tr.pickText': 'Elige con quién quieres intercambiar.',
    'tr.pickEmpty': 'Aún no hay con quién intercambiar. Los demás saldrán aquí cuando jueguen.',
    'tr.pickHas': 'Ya tenéis intercambio',
    'tr.invited': '📨 ¡{name} recibirá tu invitación! Cuando diga «Sí», podréis intercambiar.',
    'tr.crossed': '🤝 ¡{name} también te había invitado! El intercambio ya está abierto.',
    'tr.offers': '{name} ofrece',
    'tr.offersEmpty': '{name} aún no ofrece nada en esta colección.',
    'tr.offersHint': 'Para llevarte una carta necesitas un ticket 🎟️ de la misma rareza. Te lo dan por cada repetida que dejas aquí.',
    'tr.tickets': ({ n }) => `tienes 🎟️ ${n}`,
    'tr.myTickets': 'Tus tickets aquí',
    'tr.myTicketsEmpty': 'Aún no tienes tickets. ¡Deja una repetida!',
    'tr.ticketHere': 'Elige una carta: {cat}',
    'tr.myOffers': 'Tú ofreces',
    'tr.offerWait': 'esperando',
    'tr.offerTaken': '✓ se la llevaron',
    'tr.offerBack': 'ha vuelto',
    'tr.owned': '✓ Ya la tienes',
    'tr.needTicket': '🎟️ Falta ticket',
    'tr.take': 'Llevármela',
    'tr.takeLabel': 'Llevarme «{name}»',
    'tr.ownedLabel': '{name}: ya está en tu álbum',
    'tr.needLabel': '{name}: necesitas un ticket «{cat}»',
    'tr.takeTitle': '¿Te llevas «{name}»?',
    'tr.takeText': 'Tu ticket «{cat}» se cambia por esta carta.',
    'tr.takeYes': '¡Sí, me la llevo!',
    'tr.took': '¡Bien! «{name}» ya está en tu álbum 🎉',
    'tr.close': 'Cerrar el intercambio',
    'tr.closeTitle': '¿Cerrar el intercambio?',
    'tr.close1': 'Durante 3 días los dos podréis seguir llevándoos cartas.',
    'tr.close2': 'Después, las cartas que nadie se llevó vuelven a su dueño.',
    'tr.close3': 'Si se llevaron tu carta y aún no has usado tu ticket, pasará a «Para todos».',
    'tr.closeYes': 'Sí, cerrar',
    'tr.closeNo': 'No, seguir',
    'tr.closing': ({ left }) => `El intercambio se cierra en ${left}. Ya no se pueden dejar cartas, pero aún te puedes llevar alguna.`,
    'tr.closeDone': '¡Vale! El intercambio se cerrará en 3 días.',
    'tr.dupsTitle': '¿Qué repetida dejas?',
    'tr.dupsText': 'Toca una carta. Irá al intercambio «{where}».',
    'tr.noDups': 'En esta colección aún no tienes repetidas. ¡Abre sobres!',
    'tr.putTitle': '¿Dejar «{name}»?',
    'tr.putGeneral': 'Te dan un ticket. La carta nueva llegará como mucho en 3 días.',
    'tr.putFriend': 'Te dan un ticket y podrás elegir una de las cartas que ofrece {name}.',
    'tr.putYes': 'Sí, dejarla',
    'tr.putDone': '¡Listo! Tu ticket 🎟️ ya está esperando.',
    'tr.putDoneFriend': '¡Listo! Ahora elige una de las cartas que ofrece {name}.',
    'tr.putGot': '¡Bien! Carta nueva al momento: «{name}» 🎉',
    'tr.ok': '¡Genial!',
    'tr.guest': 'Para intercambiar, entra en tu perfil. ¡Y a por ello!',
    'tr.login': '👤 Entrar',
    'tr.notEligible': 'Primero haz un ejercicio o abre un sobre, ¡y ya podrás intercambiar!',
    'tr.toGames': 'Al cole',
    'tr.offline': '📶 Para intercambiar hace falta internet. Mira el wifi y prueba otra vez.',
    'tr.unsafe': 'En este navegador el intercambio no funciona. Actualiza el navegador o usa otro dispositivo.',
    'tr.retry': 'Probar otra vez',
    'tr.loading': 'Un momento…',
    'tr.fail': 'Algo ha salido mal. Prueba otra vez.',
    'tr.stale': 'Vaya, alguien ya se ha llevado esa carta 🙈 Elige otra.',
    'tr.closed': 'Este intercambio ya se está cerrando o está cerrado.',
    'tr.noDup': 'Ya no tienes esa repetida.',
    'tr.noMissing': 'Para esta rareza ya no hay nada que cambiar. ¡Prueba con otra repetida!',
    'tr.gone': 'Este intercambio ya no existe.',
    'lim.tokens': 'Ya tienes 10 tickets esperando. Cuando se cambie alguno, podrás dejar más.',
    'lim.deposits': ({ left }) => `Hoy ya has dejado 10 cartas. Podrás dejar más en ${left}.`,
    'lim.exchangers': 'Puedes tener 2 intercambios con amigos. Primero cierra uno.',
    'lim.invites': ({ left }) => `Hoy ya has enviado 5 invitaciones. Podrás enviar más en ${left}.`,
    'lim.inviteSame': ({ name, left }) => `${name} ya tiene tu invitación. Podrás invitar otra vez en ${left}.`,
    'lim.pair': 'Ya tienes el intercambio «Tú + {name}».',
    'lim.rate': 'Demasiados toques 🙂 Espera un minuto.',
    'lim.friend': '{name} aún no puede intercambiar: primero tiene que jugar un poco.',
    'deal.trade': '🔁 Dejar en el intercambio',
    'deal.where': '¿Dónde dejas la repetida?',
    'deal.whereText': 'Das una repetida y recibes una carta de la misma rareza que aún no tienes.',
    'deal.general': 'Para todos',
    'deal.generalSub': 'la carta nueva llega en 3 días o antes',
    'deal.friendSub': 'eliges tú la carta',
    'deal.open': '🔁 Abrir el intercambio',
    'deal.see': 'Verla',
    'nt.title': 'Mira lo que ha pasado',
    'nt.ok': '¡Genial!',
    'nt.open': 'Abrir el intercambio',
    'nt.more': ({ n }) => `Y ${n} más: lo tienes todo en el intercambio.`,
    'nt.award': '¡Carta nueva! 🎉',
    'nt.awardPlayer': 'De otro jugador · por «{gave}»',
    'nt.awardSystem': 'Del intercambio · por «{gave}»',
    'nt.taken': 'Han cambiado tu carta 🎁',
    'nt.takenText': '{name} ya tiene «{card}».',
    'nt.closing': '{name} cierra el intercambio',
    'nt.closingText': ({ left }) => `Llévate tus cartas a tiempo: el intercambio se cierra en ${left}.`,
    'nt.closed': 'Intercambio cerrado',
    'nt.closedName': 'Se ha cerrado «Tú + {name}»',
    'nt.closedText': 'Todo lo que se podía cambiar ya está cambiado 👍',
    'nt.returned': 'Ha vuelto a tu álbum',
    'nt.moved': 'Tu ticket ahora está en «Para todos»',
    'nt.movedText': 'De allí llegará tu carta nueva «{cat}».',
    'nt.refund': '¡Ya tienes todas las cartas de esta rareza!',
    'nt.refundText': '«{card}» ha vuelto a tu álbum.',
    'nt.accepted': '¡{name} dice que sí! 🤝',
    'nt.acceptedText': 'Ya podéis intercambiar.',
    'nt.declined': '{name} ahora no quiere intercambiar',
    'nt.declinedText': 'Puedes invitar a otra persona.',
    'nt.expired': 'La invitación ya no vale',
    'nt.expiredText': 'Han pasado 7 días. Puedes invitar otra vez.',
    'iv.title': '¡{name} te invita a intercambiar cartas!',
    'iv.1': 'Dejáis vuestras repetidas en un intercambio para los dos.',
    'iv.2': 'Cada uno ve las cartas del otro y elige la que le falta.',
    'iv.3': 'Se cambian cartas de la misma rareza. ¡Sin monedas!',
    'iv.yes': '¡Sí, a intercambiar! 🤝',
    'iv.no': 'No, gracias',
    'iv.done': '¡Listo! Ya está abierto «Tú + {name}» 🤝',
    'iv.declined': 'Vale, esta vez no.',
    'iv.gone': 'Esta invitación ya no vale.',
  },
});
// The school (home/main.js) is the first view when KF.HOME_ON: what it needs from this page. Without it nothing here changes.
if (KF.HOME_ON)
  window.KFCatalog = { player: () => {}, tradeCount: 0, onTrade: null, buildAlbums: () => {}, showGift: () => {}, toSchool: null };
else delete document.documentElement.dataset.home; // the gate in index.html guessed wrong
// Load-time dialogs come one at a time: the exchanger's invitations and notices first (they hold «what's new» while
// they are being decided), then the news. The exchanger sets `hold`; the news section sets `release` (its own check).
const Intro = { hold: false, release: () => {} };
// Static markup and the pack template, before anything is drawn; CSS labels come in as custom properties.
// How to put the icon on the screen (for the parents): the words of this device
{
  const { userAgent, maxTouchPoints } = navigator;
  const ios = /iPad|iPhone/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1); // an iPad says it is a Mac
  document.getElementById('app-text').dataset.i18n = ios ? 'app.ios' : /Android/.test(userAgent) ? 'app.android' : 'app.other';
  document.getElementById('app-help').hidden = matchMedia('(display-mode: standalone)').matches;
}
T.apply();
for (const id of ['pack-tpl', 'pack-tpl-creatures', 'pack-tpl-starwars'])
  T.apply(/** @type {HTMLTemplateElement} */ (document.getElementById(id)).content);
document.title = T('title');
for (const [prop, key] of [
  ['--t-new', 'tile.new'],
  ['--t-show', 'code.show'],
  ['--t-hide', 'code.hide'],
])
  document.documentElement.style.setProperty(prop, JSON.stringify(T(key)));
/** Writes a text with 🪙 🔁 🏆 … drawn as the school's icons. @param {Element | null} el @param {string} text */
const putText = (el, text) => el?.replaceChildren(...KFUI.icons(text));
// Small question dialog (sell duplicates, guest merge, logout warning). Resolves 'primary' | 'secondary' | null (Esc).
function askDialog({ icon, title, text, primary, secondary }) {
  const d = /** @type {HTMLDialogElement} */ (document.getElementById('ask-dialog'));
  for (const [id, value] of [
    ['ask-icon', icon],
    ['ask-title', title],
    ['ask-text', text],
    ['ask-yes', primary],
    ['ask-no', secondary],
  ])
    putText(document.getElementById(id), value);
  d.returnValue = '';
  d.showModal();
  document.getElementById('ask-yes').focus();
  return new Promise((resolve) => d.addEventListener('close', () => resolve(d.returnValue || null), { once: true }));
}
(() => {
  /** Elements are looked up by id and used as HTMLInputElement / HTMLDialogElement / ... as needed. @returns {any} */
  const $ = (id) => document.getElementById(id);
  // Markup here is built only from KF constants and safeCount() numbers.
  const setMarkup = (el, html) => el.replaceChildren(document.createRange().createContextualFragment(html));
  const tabs = [.../** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('.tabs > [role="tab"]'))]; // the main sections only (the exchanger has its own tabs)
  function showTab(name) {
    document.body.classList.toggle('games-view', name === 'games');
    KFUI.setTitle(T(`tab.${name}`)); // the sign in the header
    tabs.forEach((tab) => {
      const active = tab.dataset.tab === name;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      $(tab.getAttribute('aria-controls')).hidden = !active;
    });
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => showTab(tab.dataset.tab));
    tab.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      const next = tabs[(index + step + tabs.length) % tabs.length];
      showTab(next.dataset.tab);
      next.focus();
    });
  });
  const safeCount = (n) => (Number.isFinite(Number(n)) ? Math.max(0, Number(n)) : 0);
  function renderGames() {
    const state = KF.get();
    const siteGames = KF.siteGames ? KF.siteGames() : KF.GAMES.filter((g) => KF.isListed(g));
    setMarkup(
      $('games-list'),
      Object.entries(KF.CATEGORIES)
        .map(([key, category]) => {
          const games = siteGames.filter((g) => g.category === key);
          if (!games.length) return '';
          return `<div class="category"><h3>${category.emoji} ${category.title}</h3><div class="game-grid">${games
            .map((g) => {
              const record = state.games?.[g.slug];
              const ready = KF.isPlayable(g);
              const beta = g.status === 'beta' ? `<span class="beta-tag">${T('game.beta')}</span>` : '';
              const review =
                ready && g.reviewRound
                  ? `<a class="game-review kf-key" href="games/${g.slug}/?fallos" data-slug="${g.slug}" hidden></a>`
                  : '';
              return `<div class="game-item"><${ready ? 'a href="games/' + g.slug + '/"' : 'div'} class="game-card ${ready ? 'ready' : 'soon'}"><span class="game-icon" aria-hidden="true">${g.emoji}</span><strong>${g.title}${beta}</strong><p>${g.desc}</p><span class="game-bottom"><span>${ready && g.noRecord ? '' : record ? T('game.record', { best: safeCount(record.best), max: safeCount(record.max), plays: safeCount(record.plays) }) : T(ready ? 'game.first' : 'game.wip')}</span><span class="${ready ? 'game-go' : 'soon-label'}">${T(ready ? 'game.play' : 'game.soon')}</span></span></${ready ? 'a' : 'div'}>${review}</div>`;
            })
            .join('')}</div></div>`;
        })
        .join(''),
    );
    refreshReviewBadges();
  }
  // «🔁 N» on the exam-unit cards: tasks to review (unfixed + due), from the mistake log alone. Updated in place.
  function refreshReviewBadges() {
    if (!window.KFMistakes) return;
    const today = new Date().toISOString().slice(0, 10);
    const siteGames = KF.siteGames ? KF.siteGames() : KF.GAMES.filter((g) => KF.isListed(g));
    for (const el of /** @type {NodeListOf<HTMLAnchorElement>} */ (document.querySelectorAll('#games-list .game-review'))) {
      const g = siteGames.find((x) => x.slug === el.dataset.slug);
      const n = g ? KFMistakes.reviewRows(KF.mistakes(g.slug), today).length : 0;
      el.hidden = n === 0;
      el.replaceChildren(...KFUI.icons(`🔁 ${n}`));
      el.setAttribute('aria-label', T('game.review', { title: g?.title || '', n }));
    }
  }
  let midnight = 0;
  function armMidnight() {
    clearTimeout(midnight);
    midnight = setTimeout(
      () => {
        refreshReviewBadges();
        armMidnight();
      },
      Math.max(1000, Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`) + 864e5 - Date.now() + 500),
    );
  }
  addEventListener('pageshow', refreshReviewBadges);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refreshReviewBadges();
  });
  armMidnight();
  function renderAwards() {
    const earned = KF.get().achievements || {};
    $('award-progress').textContent = `${KF.ACHIEVEMENTS.filter((a) => earned[a.id]).length} / ${KF.ACHIEVEMENTS.length}`;
    setMarkup(
      $('achievement-grid'),
      KF.ACHIEVEMENTS.map(
        (a) =>
          `<div class="badge card ${earned[a.id] ? '' : 'locked'}"><span class="badge-icon" aria-hidden="true">${earned[a.id] ? a.icon : '🔒'}</span><span><strong>${a.title}</strong><p>${a.desc}</p>${earned[a.id] ? `<small>${T('awards.got')}</small>` : ''}</span></div>`,
      ).join(''),
    );
  }
  function renderParents() {
    const s = KF.get().stats;
    setMarkup(
      $('stats'),
      `<div class="stat">${T('stat.games')}: <b>${safeCount(s.games)}</b></div><div class="stat">${T('stat.correct')}: <b>${safeCount(s.correct)}</b></div><div class="stat">${T('stat.packs')}: <b>${safeCount(s.packs)}</b></div><div class="stat">${T('stat.cards')}: <b>${KF.CARDS.filter((c) => KF.get().cards?.[c.id] > 0).length} / ${KF.CARDS.length}</b></div>${KF.CREATURES?.length ? `<div class="stat">${T('stat.creatures')}: <b>${KF.CREATURES.filter((c) => KF.get().creatures?.[c.id] > 0).length} / ${KF.CREATURES.length}</b></div>` : ''}${KF.STARWARS?.length ? `<div class="stat">${T('stat.starwars')}: <b>${KF.STARWARS.filter((c) => KF.get().starwars?.[c.id] > 0).length} / ${KF.STARWARS.length}</b></div>` : ''}`,
    );
    $('export-code').value = KF.exportCode();
    // A logged-in account: restore / reset are refused by KF (the server owns the progress), so explain instead of offering them.
    const allowed = !KF.parentToolsAllowed || KF.parentToolsAllowed();
    $('restore-box').hidden = $('reset-btn').hidden = !allowed;
    $('tools-locked').hidden = allowed;
  }
  if (KF.TEST_MODE) {
    $('test-mode-text').className = 'test-note';
    $('test-mode-text').textContent = T('test.onText');
    $('test-mode-link').href = './?parent=off';
    $('test-mode-link').textContent = T('test.off');
  }
  function render() {
    renderGames();
    renderAwards();
    renderParents();
  }
  $('copy-code').addEventListener('click', async () => {
    $('export-code').select();
    try {
      await navigator.clipboard.writeText($('export-code').value);
      KFUI.toast(T('code.copied'));
    } catch {
      KFUI.toast(T('code.copyByHand'));
    }
  });
  $('import-btn').addEventListener('click', () => {
    if (!confirm(T('code.confirm'))) return;
    const ok = KF.importCode($('import-code').value);
    $('import-status').textContent = T(ok ? 'code.restored' : 'code.bad');
    if (ok) $('import-code').value = '';
  });
  $('reset-btn').addEventListener('click', () => {
    if (confirm(T('reset.confirm'))) {
      KF.reset();
      $('import-status').textContent = T('reset.done');
    }
  });
  KF.on('change', render);
  KF.on('auth', renderParents);
  render();
})();

// Card album, pack opening and the big card view. Three collections: football cards, creatures and Star Wars (both two-sided).
// Each album grid is built once; KF changes only update tiles in place, so hundreds of images are not re-created on every coin change.
// The pack stage, the big card view and the grid keys are shared: a collection object (COLS) says how to draw its cards.
(() => {
  /** Elements are looked up by id and used as HTMLInputElement / HTMLDialogElement / ... as needed. @returns {any} */
  const $ = (id) => document.getElementById(id);
  const h = (tag, props = {}, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...kids);
    return el;
  };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fx = KFCardFx;
  const CATS = KF.CARD_CATS;
  const GROUP = { common: T('group.common'), futsal: T('group.futsal'), rare: T('group.rare'), legend: T('group.legend') };
  const BY_ID = new Map(KF.CARDS.map((c) => [c.id, c]));
  const have = (id) => Math.max(0, Math.floor(Number(KF.get().cards?.[id]) || 0));
  const catClass = (cat) => `kf-cat-${CATS[cat] ? cat : 'common'}`;
  const catLabel = (cat) => (CATS[cat] || CATS.common).label;
  const sellOf = (cat) => (CATS[cat] || CATS.common).sell;
  const pct = (a, b) => `${b ? Math.round((a / b) * 100) : 0}%`;
  const packArt = (key = 'football') => ((key && $(`pack-tpl-${key}`)) || $('pack-tpl')).content.firstElementChild.cloneNode(true);
  /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('[data-pack-art]')).forEach((el) =>
    el.replaceWith(packArt(el.dataset.packArt)),
  );

  // Two-sided collections: groups = emoji + chip colour (creature element / Star Wars faction); the label comes from T.
  const ELEMENTS = {
    magic: ['✨', '#c99bff'],
    nature: ['🌿', '#7be07b'],
    water: ['💧', '#4fc3ff'],
    wind: ['🌬️', '#9fecdf'],
    cosmos: ['🌌', '#8f8cff'],
    earth: ['🪨', '#d8ae76'],
    tech: ['⚙️', '#ffb44d'],
    fire: ['🔥', '#ff7650'],
    sound: ['🎵', '#ff8fd6'],
    ice: ['❄️', '#bfefff'],
    shadow: ['🌙', '#ab9ee6'],
  };
  // Star Wars factions in display order (the colours follow the badges printed on the cards).
  const FACTIONS = {
    jedi: ['⚔️', '#6cc8ff'],
    sith: ['⚡', '#ff5a6a'],
    rebels: ['🔥', '#ff9d47'],
    empire: ['⚙️', '#b9c4d8'],
    republic: ['🏛️', '#f3d58a'],
    separatists: ['🪐', '#5fd6b0'],
    hunters: ['🎯', '#8fe07a'],
    droids: ['🤖', '#c4a8ff'],
  };

  // Card picture with a styled fallback (offline / missing image). full = big image, thumb shown underneath while it loads.
  function face(card, { full = false, lazy = false, missing = false } = {}) {
    const el = h('span', { className: `kf-cardface ${catClass(card.cat)}${missing ? ' is-missing' : ''}` });
    const secret = missing && card.cat === 'legend';
    const alt = h(
      'span',
      { className: 'kf-cardface-alt' },
      h('span', { className: 'kf-cardface-who', textContent: missing ? '?' : '⚽' }),
      h(
        'span',
        { className: 'kf-cardface-plate' },
        h('span', { className: 'kf-cardface-name', textContent: secret ? '???' : card.name }),
        h('span', { className: 'kf-cardface-cat', textContent: catLabel(card.cat) }),
      ),
    );
    alt.setAttribute('aria-hidden', 'true');
    if (!missing) {
      const img = h('img', { alt: '', decoding: 'async', width: 256, height: 512, draggable: false });
      if (lazy) img.loading = 'lazy';
      if (full) el.style.setProperty('--thumb', `url("${KF.cardImg(card.id, true)}")`);
      img.addEventListener('error', () => {
        if (full && !img.dataset.thumb) {
          img.dataset.thumb = '1';
          img.src = KF.cardImg(card.id, true);
          return;
        }
        el.classList.add('is-broken');
        el.style.removeProperty('--thumb');
      });
      img.src = KF.cardImg(card.id, !full);
      el.append(img);
    }
    el.append(alt);
    return el;
  }

  // Two-sided picture (2:3) of collection x: thumb (album), front (640px, thumb underneath while it loads) or back (description).
  function crFace(x, c, { thumb = false, lazy = false, back = false } = {}) {
    const el = h('span', { className: `cr-card ${x.cls(c.cat)}` });
    const front = !thumb && !back;
    const img = h('img', {
      alt: '',
      decoding: 'async',
      width: thumb ? 320 : back ? 1024 : 640,
      height: thumb ? 480 : back ? 1536 : 960,
      draggable: false,
    });
    if (lazy) img.loading = 'lazy';
    if (front) el.style.setProperty('--thumb', `url("${x.img(c.id, { thumb: true })}")`);
    img.addEventListener('error', () => {
      if (front && !img.dataset.thumb) {
        img.dataset.thumb = '1';
        img.src = x.img(c.id, { thumb: true });
        return;
      }
      el.classList.add('is-broken');
      el.style.removeProperty('--thumb');
    });
    img.src = x.img(c.id, { thumb, back });
    const alt = h(
      'span',
      { className: 'cr-alt' },
      h('span', { className: 'cr-alt-el', textContent: x.groupOf(c)[0] }),
      h('span', { className: 'cr-alt-name', textContent: x.name(c) }),
      h('span', { className: 'cr-alt-no', textContent: x.no(c) }),
    );
    alt.setAttribute('aria-hidden', 'true');
    el.append(img, alt);
    return el;
  }

  // Face-down card in the pack stage.
  const footballBack = () =>
    h(
      'span',
      { className: 'card-back' },
      h('span', { className: 'card-back-ball', textContent: '⚽' }),
      h('span', { className: 'card-back-word', textContent: 'KEEPER FUN' }),
    );
  const creatureBack = () =>
    h(
      'span',
      { className: 'card-back cr-back' },
      h('span', { className: 'cr-back-rune' }),
      h('span', { className: 'cr-back-orb', textContent: '🐉' }),
      h('span', { className: 'card-back-word', textContent: 'KEEPER FUN' }),
    );
  // Star Wars: navy with a gold frame, a starfield, hyperspace rings and a gold star (the cards print ★ for rarity).
  const starwarsBack = () =>
    h(
      'span',
      { className: 'card-back cr-back sw-back' },
      h('span', { className: 'cr-back-rune sw-back-rings' }),
      h('span', { className: 'cr-back-orb sw-back-star', textContent: '★' }),
      h('span', { className: 'card-back-word', textContent: 'KEEPER FUN' }),
    );

  // Owned cards of an album grid, in shown order; roving tabindex inside it.
  const shownOwned = (root) => [...root.querySelectorAll('button.tile:not([hidden])')];
  function rove(root, target) {
    for (const b of root.querySelectorAll('button.tile')) b.tabIndex = b === target ? 0 : -1;
  }
  const meter = () => {
    const i = h('i');
    return [h('span', { className: 'meter' }, i), i];
  };
  // Arrow keys move along a row of filter chips and press them.
  function chipKeys(group, list) {
    group.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      const all = list(),
        i = all.indexOf(e.target);
      if (!step || i < 0) return;
      e.preventDefault();
      const next = all[(i + step + all.length) % all.length];
      next.focus();
      next.click();
    });
  }

  // ---- Football album ----
  const tiles = new Map(); // id -> { card, el, owned, n }
  const secs = {};
  const chips = {};
  let catFilter = 'all',
    ownFilter = 'all',
    built = false;

  for (const cat of Object.keys(CATS)) {
    const list = KF.CARDS.filter((c) => c.cat === cat);
    if (!list.length) continue;
    const count = h('small'),
      [bar, fill] = meter();
    bar.setAttribute('aria-hidden', 'true');
    const grid = h('div', { className: 'card-grid' });
    for (const card of list) {
      const el = h('div');
      grid.append(el);
      tiles.set(card.id, { card, el, owned: null, n: 0 });
    }
    const sec = h(
      'section',
      { className: `album-sec ${catClass(cat)}` },
      h('div', { className: 'sec-head' }, h('h3', { textContent: GROUP[cat] }), count, bar),
      grid,
    );
    secs[cat] = { list, sec, count, fill };
    $('album').append(sec);
  }
  // Ukrainian players (ua: true) are a cross-category chip: their tiles stay in the common / futsal sections.
  const UA = KF.CARDS.filter((c) => c.ua);
  for (const key of ['all', ...Object.keys(secs), ...(UA.length ? ['ua'] : [])]) {
    const n = h('small'),
      [bar, fill] = meter();
    const cls = key === 'all' ? '' : key === 'ua' ? ' cat-ua' : ` ${catClass(key)}`;
    const b = h(
      'button',
      { type: 'button', className: `cat-chip${cls} kf-key` },
      h('b', { textContent: T.has(`chip.${key}`) ? T(`chip.${key}`) : GROUP[key] }),
      n,
      bar,
    );
    b.dataset.cat = key;
    b.addEventListener('click', () => {
      catFilter = key;
      applyFilter();
    });
    chips[key] = { b, n, fill };
    $('cat-filter').append(b);
  }
  chipKeys($('cat-filter'), () => Object.values(chips).map((c) => c.b));
  $('own-filter').addEventListener('click', (e) => {
    const b = e.target.closest('[data-own]');
    if (b) {
      ownFilter = b.dataset.own;
      applyFilter();
    }
  });

  function updateTile(t) {
    const n = have(t.card.id),
      owned = n > 0;
    if (owned !== t.owned) {
      let el;
      if (owned) {
        el = h('button', { type: 'button', className: 'tile', tabIndex: -1 }, face(t.card, { lazy: true }));
        el.dataset.id = t.card.id;
        if (built) el.classList.add('fresh');
      } else {
        el = h('div', { className: 'tile' }, face(t.card, { missing: true }));
        el.setAttribute('role', 'img');
        el.setAttribute('aria-label', t.card.cat === 'legend' ? T('tile.secret') : T('tile.missing', { name: t.card.name }));
      }
      el.hidden = t.el.hidden;
      t.el.replaceWith(el);
      Object.assign(t, { el, owned, n: 0 });
    }
    if (owned && n !== t.n) {
      t.n = n;
      t.el.querySelector('.dup')?.remove();
      if (n > 1) t.el.append(h('span', { className: 'dup', textContent: `×${n}` }));
      t.el.setAttribute('aria-label', T('tile.have', { name: t.card.name, cat: catLabel(t.card.cat).toLowerCase(), n }));
    }
  }

  // Sum of coins for every extra copy.
  const dupValue = () => KF.CARDS.reduce((sum, c) => sum + Math.max(0, have(c.id) - 1) * sellOf(c.cat), 0);

  function packButton(btn, hint) {
    btn.disabled = !KF.canBuyPack();
    hint.hidden = KF.canBuyPack();
    hint.textContent = T('pack.need', { n: KF.PACK_PRICE - KF.get().coins });
  }

  function renderAlbum() {
    let changed = !built;
    for (const t of tiles.values()) {
      const was = t.owned;
      updateTile(t);
      if (was !== t.owned) changed = true;
    }
    built = true;
    let total = 0;
    for (const [cat, s] of Object.entries(secs)) {
      const got = s.list.filter((c) => tiles.get(c.id).owned).length;
      total += got;
      chips[cat].fill.style.width = pct(got, s.list.length);
      chips[cat].n.textContent = `${got}/${s.list.length}`;
    }
    updateHeads();
    if (chips.ua) {
      const got = UA.filter((c) => tiles.get(c.id)?.owned).length;
      chips.ua.n.textContent = `${got}/${UA.length}`;
      chips.ua.fill.style.width = pct(got, UA.length);
    }
    const all = KF.CARDS.length;
    chips.all.n.textContent = `${total}/${all}`;
    chips.all.fill.style.width = $('album-bar').style.width = pct(total, all);
    $('album-count').textContent = total;
    $('album-of').textContent = T('album.of', { n: all });
    $('album-total').setAttribute('aria-label', T('album.total', { got: total, all }));
    packButton($('open-pack'), $('pack-hint'));
    const d = KF.duplicates();
    $('sell-all').hidden = !d;
    putText($('sell-all'), T('sell.all', { n: d, coins: dupValue() }));
    switchCount('football', total, all);
    if (changed) applyFilter();
  }

  // Section headers count the whole category, or only its Ukrainian players while «Україна» is on.
  function updateHeads() {
    for (const s of Object.values(secs)) {
      const list = catFilter === 'ua' ? s.list.filter((c) => c.ua) : s.list;
      const got = list.filter((c) => tiles.get(c.id).owned).length;
      s.count.textContent = `${got} / ${list.length}`;
      s.fill.style.width = pct(got, list.length);
    }
  }

  function applyFilter() {
    let shown = 0;
    for (const [cat, s] of Object.entries(secs)) {
      let any = 0;
      for (const c of s.list) {
        const t = tiles.get(c.id);
        const ok =
          (catFilter === 'all' || catFilter === cat || (catFilter === 'ua' && c.ua)) &&
          (ownFilter === 'all' || (ownFilter === 'mine') === t.owned);
        t.el.hidden = !ok;
        if (ok) any++;
      }
      s.sec.hidden = !any;
      shown += any;
    }
    for (const [key, c] of Object.entries(chips)) c.b.setAttribute('aria-pressed', key === catFilter);
    updateHeads();
    for (const b of $('own-filter').querySelectorAll('[data-own]')) b.setAttribute('aria-pressed', b.dataset.own === ownFilter);
    $('album-empty').hidden = !!shown;
    putText($('album-empty'), T(ownFilter === 'mine' ? 'empty.mine' : 'empty.done'));
    const list = shownOwned($('album'));
    rove($('album'), list.find((b) => b.tabIndex === 0) || list[0]);
  }

  // ---- Two-sided collections (creatures, Star Wars): one grid in number order, filters by group ----
  // One factory, one instance per collection: its own tiles, chips, filters and first-render flag. DOM ids use the
  // collection's prefix (cr-album, sw-album, ...), texts its i18n prefix with the creature text as the fallback.
  /** @param {{ key: 'creatures' | 'starwars', pre: string, items: any[], cats: Record<string, { label: string, weight: number, sell: number }>,
   *   name: (c: any) => string, img: (id: string, o?: { back?: boolean, thumb?: boolean }) => string, group: string,
   *   groups: Record<string, string[]>, groupT: string, back: () => HTMLElement, tease: Record<string, string> }} o */
  function makeTwoSided(o) {
    const { key, pre, items, cats, group, groups } = o;
    const byId = new Map(items.map((c) => [c.id, c]));
    const have = (id) => Math.max(0, Math.floor(Number(KF.get()[key]?.[id]) || 0));
    const info = (cat) => cats[cat] || cats.common || { label: '', weight: 0, sell: 0 };
    const cls = (cat) => `kf-${pre}-${cats[cat] ? cat : 'common'}`;
    const tx = (k, vars) => T(T.has(`${pre}.${k}`) ? `${pre}.${k}` : `cr.${k}`, vars);
    const no = (c) => T('cr.no', { n: String(c.n).padStart(3, '0') });
    const groupOf = (c) => groups[c[group]] || ['✦', '#9fecdf'];
    const groupText = (c) => `${groupOf(c)[0]} ${T.has(`${o.groupT}.${c[group]}`) ? T(`${o.groupT}.${c[group]}`) : c[group]}`;
    const root = $(`${pre}-album`);
    const tiles = new Map(); // id -> { c, el, owned, n }
    const chips = {};
    let gFilter = 'all',
      own = 'all',
      built = false;

    const x = {
      key,
      api: key,
      two: true,
      on: items.length > 0,
      cats,
      root,
      openBtn: $(`${pre}-open-pack`),
      byId,
      have,
      cls,
      label: (cat) => info(cat).label,
      sell: (cat) => info(cat).sell,
      name: o.name,
      img: o.img,
      no,
      groupOf,
      groupText,
      tx,
      face: (c, f) => crFace(x, c, { thumb: !f?.full }),
      back: o.back,
      preload: (c) => {
        new Image().src = o.img(c.id);
      },
      tease: o.tease,
      pos: T.has(`${pre}.pos`) ? `${pre}.pos` : 'cr.pos',
      dupValue: () => items.reduce((sum, c) => sum + Math.max(0, have(c.id) - 1) * info(c.cat).sell, 0),
      sellText: T.has(`${pre}.sellText`) ? `${pre}.sellText` : 'cr.sellText',
      render,
    };
    if (!x.on) return x;

    for (const c of items) {
      const el = h('div');
      root.append(el);
      tiles.set(c.id, { c, el, owned: null, n: 0 });
    }
    for (const g of ['all', ...Object.keys(groups).filter((k) => items.some((c) => c[group] === k))]) {
      const n = h('small'),
        [bar, fill] = meter();
      bar.setAttribute('aria-hidden', 'true');
      const b = h(
        'button',
        { type: 'button', className: 'cat-chip el-chip kf-key' },
        h(
          'b',
          {},
          h('span', { className: 'el-icon', textContent: g === 'all' ? '✦' : groups[g][0] }),
          h('span', { className: 'el-name', textContent: T(T.has(`${o.groupT}.${g}Chip`) ? `${o.groupT}.${g}Chip` : `${o.groupT}.${g}`) }),
        ),
        n,
        bar,
      );
      b.querySelector('.el-icon').setAttribute('aria-hidden', 'true');
      if (g !== 'all') b.style.setProperty('--el', groups[g][1]);
      b.dataset[group] = g;
      b.addEventListener('click', () => {
        gFilter = g;
        apply();
      });
      chips[g] = { b, n, fill, list: g === 'all' ? items : items.filter((c) => c[group] === g) };
      $(`${pre}-filter`).append(b);
    }
    chipKeys($(`${pre}-filter`), () => Object.values(chips).map((c) => c.b));
    $(`${pre}-own`).addEventListener('click', (e) => {
      const b = e.target.closest('[data-own]');
      if (b) {
        own = b.dataset.own;
        apply();
      }
    });
    $(`${pre}-pack-price`).textContent = KF.PACK_PRICE;
    bindOpenButton(x);
    $(`${pre}-sell-all`).addEventListener('click', () => sellAll(x, $(`${pre}-sell-all`)));

    function updateTile(t) {
      const n = have(t.c.id),
        owned = n > 0;
      if (owned !== t.owned) {
        let el;
        if (owned) {
          el = h(
            'button',
            { type: 'button', className: `tile ct ${cls(t.c.cat)}`, tabIndex: -1 },
            crFace(x, t.c, { thumb: true, lazy: true }),
          );
          el.dataset.id = t.c.id;
          if (built) el.classList.add('fresh');
        } else {
          el = h(
            'div',
            { className: 'tile ct ct-missing' },
            h('span', { className: 'ct-el', textContent: groupOf(t.c)[0] }),
            h('span', { className: 'ct-q', textContent: '?' }),
            h('span', { className: 'ct-no', textContent: no(t.c) }),
          );
          el.setAttribute('role', 'img');
          el.setAttribute('aria-label', tx('missing', { n: String(t.c.n).padStart(3, '0') }));
        }
        el.hidden = t.el.hidden;
        t.el.replaceWith(el);
        Object.assign(t, { el, owned, n: 0 });
      }
      if (owned && n !== t.n) {
        t.n = n;
        t.el.querySelector('.dup')?.remove();
        if (n > 1) t.el.append(h('span', { className: 'dup', textContent: `×${n}` }));
        t.el.setAttribute('aria-label', T('tile.have', { name: o.name(t.c), cat: info(t.c.cat).label.toLowerCase(), n }));
      }
    }

    function render() {
      if (!x.on) return;
      let changed = !built;
      for (const t of tiles.values()) {
        const was = t.owned;
        updateTile(t);
        if (was !== t.owned) changed = true;
      }
      built = true;
      for (const chip of Object.values(chips)) {
        const got = chip.list.filter((c) => tiles.get(c.id).owned).length;
        chip.n.textContent = `${got}/${chip.list.length}`;
        chip.fill.style.width = pct(got, chip.list.length);
      }
      const total = chips.all.list.filter((c) => tiles.get(c.id).owned).length,
        all = items.length;
      $(`${pre}-count`).textContent = total;
      $(`${pre}-of`).textContent = T('album.of', { n: all });
      $(`${pre}-bar`).style.width = pct(total, all);
      $(`${pre}-total`).setAttribute('aria-label', tx('total', { got: total, all }));
      packButton(x.openBtn, $(`${pre}-pack-hint`));
      const d = KF.duplicates(key);
      $(`${pre}-sell-all`).hidden = !d;
      putText($(`${pre}-sell-all`), T('sell.all', { n: d, coins: x.dupValue() }));
      switchCount(key, total, all);
      if (changed) apply();
    }

    function apply() {
      let shown = 0;
      for (const t of tiles.values()) {
        const ok = (gFilter === 'all' || t.c[group] === gFilter) && (own === 'all' || (own === 'mine') === t.owned);
        t.el.hidden = !ok;
        if (ok) shown++;
      }
      for (const [g, c] of Object.entries(chips)) c.b.setAttribute('aria-pressed', g === gFilter);
      for (const b of $(`${pre}-own`).querySelectorAll('[data-own]')) b.setAttribute('aria-pressed', b.dataset.own === own);
      $(`${pre}-empty`).hidden = !!shown;
      putText($(`${pre}-empty`), tx(own === 'mine' ? 'emptyMine' : 'emptyDone'));
      const list = shownOwned(root);
      rove(root, list.find((b) => b.tabIndex === 0) || list[0]);
    }
    return x;
  }

  // ---- Collections: how the shared views draw their cards ----
  /** @typedef {{ key: string, api: 'creatures' | 'starwars' | undefined, two?: boolean, on: boolean,
   *   cats: Record<string, { label: string, sell: number }>, root: any, openBtn: HTMLElement,
   *   byId: Map<string, any>, have: (id: string) => number, cls: (cat: string) => string, label: (cat: string) => string, sell: (cat: string) => number,
   *   name: (c: any) => string, face: (c: any, o?: { full?: boolean }) => HTMLElement, back: () => HTMLElement, preload: (c: any) => void,
   *   tease: Record<string, string>, pos: string, dupValue: () => number, sellText: string, render: () => void,
   *   img?: (id: string, o?: { back?: boolean, thumb?: boolean }) => string, no?: (c: any) => string, groupOf?: (c: any) => string[],
   *   groupText?: (c: any) => string, tx?: (k: string, vars?: Record<string, any>) => string }} Col */
  /** @type {Record<string, Col>} */
  const COLS = {
    football: {
      key: 'football',
      api: undefined,
      on: true,
      cats: CATS,
      root: $('album'),
      openBtn: $('open-pack'),
      byId: BY_ID,
      have,
      cls: catClass,
      label: catLabel,
      sell: sellOf,
      name: (c) => c.name,
      face: (c, o) => face(c, o),
      back: footballBack,
      preload: (c) => {
        new Image().src = KF.cardImg(c.id);
      },
      tease: { futsal: T('tease.futsal'), rare: T('tease.rare'), legend: T('tease.legend') },
      pos: 'card.pos',
      dupValue,
      sellText: 'sell.text',
      render: renderAlbum,
    },
    creatures: makeTwoSided({
      key: 'creatures',
      pre: 'cr',
      items: KF.CREATURES || [],
      cats: KF.CREATURE_CATS || /** @type {typeof KF.CREATURE_CATS} */ ({}),
      name: (c) => KF.creatureName(c),
      img: (id, o) => KF.creatureImg(id, o),
      group: 'el',
      groups: ELEMENTS,
      groupT: 'el',
      back: creatureBack,
      tease: { rare: T('tease.crRare'), legend: T('tease.legend') },
    }),
    starwars: makeTwoSided({
      key: 'starwars',
      pre: 'sw',
      items: KF.STARWARS || [],
      cats: KF.STARWARS_CATS || KF.CREATURE_CATS || /** @type {typeof KF.CREATURE_CATS} */ ({}),
      name: (c) => KF.starwarsName(c),
      img: (id, o) => KF.starwarsImg(id, o),
      group: 'fac',
      groups: FACTIONS,
      groupT: 'fac',
      back: starwarsBack,
      tease: { rare: T('tease.swRare'), legend: T('tease.swLegend') },
    }),
  };
  const COL_ORDER = ['football', 'creatures', 'starwars'];

  // ---- Collection switcher (remembered per browser; #football / #creatures / #starwars deep links) ----
  const COL_KEY = 'kf-album-col';
  const store = () => (KF.TEST_MODE ? sessionStorage : localStorage);
  let colNow = 'football';
  function switchCount(key, got, all) {
    $(`col-n-${key}`).textContent = `${got} / ${all}`;
    $(`col-bar-${key}`).style.width = pct(got, all);
    $(`col-btn-${key}`).setAttribute('aria-label', T('col.aria', { name: T(`col.${key}`), got, all }));
  }
  function setCol(key) {
    colNow = COLS[key]?.on ? key : 'football';
    for (const k of COL_ORDER) $(`col-${k}`).hidden = colNow !== k;
    for (const b of $('col-switch').querySelectorAll('[data-col]')) b.setAttribute('aria-pressed', b.dataset.col === colNow);
    try {
      store().setItem(COL_KEY, colNow);
    } catch {}
  }
  {
    const shown = COL_ORDER.filter((k) => COLS[k].on);
    for (const k of COL_ORDER) $(`col-btn-${k}`).hidden = !COLS[k].on;
    $('col-switch').hidden = shown.length < 2;
    $('col-switch').dataset.n = String(shown.length);
  }
  $('col-switch').addEventListener('click', (e) => {
    const b = e.target.closest('[data-col]');
    if (b) setCol(b.dataset.col);
  });
  chipKeys($('col-switch'), () => [...$('col-switch').querySelectorAll('[data-col]')].filter((b) => !b.hidden));
  function fromHash() {
    const key = location.hash.slice(1);
    if (!COL_ORDER.includes(key) && key !== 'album') return;
    if (key !== 'album') setCol(key);
    $('tab-album').click();
  }
  try {
    setCol(store().getItem(COL_KEY) || 'football');
  } catch {
    setCol('football');
  }
  addEventListener('hashchange', fromHash);

  // Keyboard: Tab enters a grid once, arrows move between your cards, Enter opens one.
  for (const c of Object.values(COLS)) {
    const root = c.root;
    root.addEventListener('keydown', (e) => {
      const cur = e.target.closest?.('button.tile');
      if (!cur) return;
      const list = shownOwned(root);
      let next;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') next = list[list.indexOf(cur) + (e.key === 'ArrowRight' ? 1 : -1)];
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const r = cur.getBoundingClientRect(),
          down = e.key === 'ArrowDown';
        let best = Infinity;
        for (const b of list) {
          const q = b.getBoundingClientRect(),
            dy = down ? q.top - r.top : r.top - q.top;
          if (dy < 8) continue;
          const score = dy * 10 + Math.abs(q.left - r.left); // nearest row first, then nearest column
          if (score < best) {
            best = score;
            next = b;
          }
        }
      } else if (e.key === 'Home') next = list[0];
      else if (e.key === 'End') next = list.at(-1);
      else return;
      e.preventDefault();
      if (next) {
        rove(root, next);
        next.focus();
      }
    });
    root.addEventListener('focusin', (e) => {
      const b = e.target.closest('button.tile');
      if (b && b.tabIndex !== 0) rove(root, b);
    });
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button.tile');
      if (!b) return;
      b.classList.remove('fresh');
      rove(root, b);
      openDetail(b.dataset.id, c);
    });
  }

  async function sellAll(c, btn) {
    const d = KF.duplicates(c.api),
      value = c.dupValue();
    if (!d) return;
    const choice = await askDialog({
      icon: '🔁',
      title: T('sell.title'),
      text: T(c.sellText, { n: d, coins: value }),
      primary: T('sell.yes', { coins: value }),
      secondary: T('no'),
    });
    if (choice === 'primary' && KF.sellAllDuplicates(c.api)) {
      (shownOwned(c.root)[0] || c.openBtn).focus();
      return;
    }
    btn.focus();
  }
  $('sell-all').addEventListener('click', () => sellAll(COLS.football, $('sell-all')));

  // ---- Big card view (two-sided collections: flip + magnifier for the back) ----
  const dd = $('card-dialog');
  let viewId = null,
    viewCol = COLS.football,
    viewList = null, // ids to step through instead of the album grid (cards of the pack summary)
    viewReturn = null, // where focus goes back when the view was opened from the pack summary
    side = 'front',
    gift = null, // the card of a gift from the map of the school: shown alone, with one big button
    ungift = () => {}, // stops its burst
    untilt = () => {}; // stops the tilt of the shown card
  const viewIds = () => viewList || shownOwned(viewCol.root).map((b) => b.dataset.id);
  const zoomOpen = () => !$('zoom-view').hidden;

  function crFlipCard(x, c) {
    const front = h('span', { className: 'cr-side cr-front' }, fx.foil(crFace(x, c), c.cat));
    const back = h('span', { className: 'cr-side cr-back-side' }, fx.foil(crFace(x, c, { back: true }), c.cat, { back: true })); // loads now: the flip is instant
    return h('button', { type: 'button', className: 'cr-flip' }, ...fx.layers(h('span', { className: 'cr-flip-inner' }, front, back)));
  }
  function setSide(s) {
    const b = $('detail-card').querySelector('.cr-flip'),
      c = viewCol.byId.get(viewId);
    if (!b || !c) return;
    side = s;
    b.classList.toggle('is-flipped', s === 'back');
    b.querySelector('.cr-front').classList.toggle('is-shown', s === 'front');
    b.querySelector('.cr-back-side').classList.toggle('is-shown', s === 'back');
    $('detail-card').dataset.side = s;
    b.setAttribute('aria-label', viewCol.tx(s === 'back' ? 'cardBack' : 'cardFront', { name: viewCol.name(c) }));
    $('detail-flip').setAttribute('aria-pressed', String(s === 'back'));
  }
  const flipDetail = () => {
    window.KFSfx?.play('flip');
    setSide(side === 'back' ? 'front' : 'back');
  };

  function drawDetail(dir) {
    const c = viewCol,
      card = c.byId.get(viewId);
    if (!card) return;
    const cr = !!c.two,
      n = c.have(card.id),
      list = viewIds(),
      at = list.indexOf(card.id);
    if (dir !== undefined) {
      dd.className = `stage detail-stage ${c.cls(card.cat)}`;
      dd.dataset.glow = card.cat;
      dd.dataset.col = c.key;
      dd.toggleAttribute('data-two', cr);
      const f = cr ? crFlipCard(c, card) : h('span', { className: 'fx-card' }, ...fx.layers(fx.foil(face(card, { full: true }), card.cat)));
      if (dir) f.classList.add(dir > 0 ? 'from-right' : 'from-left');
      untilt();
      $('detail-card').replaceChildren(f);
      untilt = fx.tilt(f, { rarity: card.cat, calm: () => cr && side === 'back' });
      if (cr) {
        $('detail-card').removeAttribute('aria-label');
        setSide('front');
        $('detail-el').textContent = `${c.groupText(card)} · ${c.no(card)}`;
      } else {
        $('detail-card').setAttribute('aria-label', card.name);
        delete $('detail-card').dataset.side;
      }
      $('detail-el').hidden = $('detail-actions').hidden = $('detail-keys').hidden = !cr;
      $('detail-name').textContent = c.name(card);
      $('detail-cat').className = `cat-tag ${c.cls(card.cat)}`;
      $('detail-cat').textContent = c.label(card.cat);
      deal.open = false; // another card: back to its two choices
      deal.done = null;
      deal.msg = '';
    }
    $('detail-count').textContent = n > 1 ? T('detail.dups', { n }) : T('detail.one');
    // a duplicate: sell it for coins or put it in the exchanger (the panel stays open to show the result)
    $('detail-deal').hidden = $('detail-note').hidden = n < 2 || deal.open || !!gift;
    $('deal-panel').hidden = !deal.open;
    if (deal.open) drawDeal();
    dd.classList.toggle('has-dups', cr && (n > 1 || deal.open) && !gift); // narrow screens: a smaller card leaves room for the buttons
    dd.classList.toggle('deal-on', deal.open); // narrow screens: smaller still while the exchanger panel is open
    putText($('detail-sell'), T('detail.sell', { coins: c.sell(card.cat) }));
    $('detail-pos').textContent = gift ? T('gift.title') : at >= 0 ? T(c.pos, { i: at + 1, n: list.length }) : '';
    $('detail-done').hidden = !gift;
    $('detail-new').hidden = !gift?.isNew;
    $('detail-count').hidden = !!gift?.isNew;
    $('detail-prev').disabled = $('detail-next').disabled = list.length < 2;
    // the focused sell button may have just been hidden: keep focus (and the arrow keys) inside the dialog
    if (dd.open && !dd.contains(document.activeElement)) detailFocus();
  }
  const detailFocus = () => ($('detail-card').querySelector('.cr-flip') || $('detail-card')).focus();
  function openDetail(id, c = COLS.football, list = null, from = null) {
    viewId = id;
    viewCol = c;
    viewList = list;
    viewReturn = from;
    drawDetail(0);
    if (!dd.open) dd.showModal();
    detailFocus();
  }
  // A gift was opened on the map of the school: its card comes out in the colours of its rarity.
  /** @param {Parameters<KFCatalogAPI['showGift']>[0]} got */
  function showGift({ collection, card }) {
    const c = collection === 'cards' ? COLS.football : COLS[collection];
    if (!c?.on || !c.byId.has(card.id) || dd.open) throw new Error(`no window for ${collection} ${card.id}`);
    gift = card;
    dd.dataset.gift = '';
    dd.dataset.card = card.id;
    openDetail(card.id, c, [card.id]);
    dd.classList.add('revealed'); // the rays, as in the pack
    $('detail-card').prepend(h('span', { className: 'rays', ariaHidden: 'true' }));
    $('detail-done').focus();
    fx.emit('reveal', { rarity: card.cat, col: c.key });
    const stop = fx.burst($('detail-card'), { rarity: card.cat });
    if (card.cat === 'legend') {
      fx.emit('legend-burst', { rarity: card.cat, col: c.key });
      dd.classList.add('flash');
    }
    const rain = setTimeout(() => {
      dd.classList.remove('flash');
      if (card.cat === 'legend' && dd.open) KFUI.confetti();
    }, 650);
    ungift = () => {
      stop();
      clearTimeout(rain);
    };
  }
  if (window.KFCatalog) KFCatalog.showGift = showGift;

  function step(d) {
    const list = viewIds();
    if (list.length < 2) return;
    viewId = list[(list.indexOf(viewId) + d + list.length) % list.length];
    const keep = dd.contains(document.activeElement) && document.activeElement.closest('.cr-flip');
    drawDetail(d);
    if (keep) detailFocus();
  }
  function openZoom() {
    const c = viewCol.byId.get(viewId);
    if (!viewCol.two || !c) return;
    setSide('back');
    $('zoom-pic').src = viewCol.img(c.id, { back: true });
    $('zoom-pic').alt = viewCol.tx('backAlt', { name: viewCol.name(c) });
    $('zoom-view').hidden = false;
    $('zoom-view').scrollTo(0, 0);
    $('zoom-view').focus();
  }
  function closeZoom() {
    $('zoom-view').hidden = true;
    $('detail-zoom').focus();
  }
  $('detail-keys').replaceChildren(document.createRange().createContextualFragment(T('cr.keys')));
  $('detail-prev').addEventListener('click', () => step(-1));
  $('detail-next').addEventListener('click', () => step(1));
  for (const id of ['detail-close', 'detail-done']) $(id).addEventListener('click', () => dd.close());
  $('detail-flip').addEventListener('click', flipDetail);
  $('detail-zoom').addEventListener('click', openZoom);
  $('zoom-close').addEventListener('click', closeZoom);
  $('zoom-img').addEventListener('click', closeZoom);
  $('detail-card').addEventListener('click', (e) => {
    if (e.target.closest('.cr-flip')) flipDetail();
  });
  $('detail-sell').addEventListener('click', () => {
    if (KF.sellDuplicate(viewId, viewCol.api)) drawDetail();
  });
  dd.addEventListener('keydown', (e) => {
    if (zoomOpen() || deal.open) return; // arrows scroll the magnified back; the exchanger panel keeps its own keys
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      step(e.key === 'ArrowRight' ? 1 : -1);
      return;
    }
    if (!viewCol.two || e.ctrlKey || e.metaKey || e.altKey) return;
    // F flips anywhere; Space flips unless a button has focus (the card itself is a button: Space clicks it)
    if (e.key === 'f' || e.key === 'F' || (e.key === ' ' && !e.target.closest?.('button'))) {
      e.preventDefault();
      flipDetail();
    }
  });
  // Esc: first close the magnifier, then the card view.
  dd.addEventListener('cancel', (e) => {
    if (zoomOpen()) {
      e.preventDefault();
      closeZoom();
    }
  });
  dd.addEventListener('close', () => {
    if (dd.open) return;
    untilt();
    $('zoom-view').hidden = true;
    if (gift) {
      // the browser gives the focus back to the school
      ungift();
      gift = viewList = null;
      delete dd.dataset.gift;
      delete dd.dataset.card;
      return;
    }
    if (viewReturn) {
      viewReturn.focus();
      viewList = viewReturn = null;
      return;
    }
    const root = viewCol.root,
      b = [...root.querySelectorAll('button.tile')].find((x) => x.dataset.id === viewId);
    if (b && !b.hidden) {
      rove(root, b);
      b.focus();
      b.scrollIntoView({ block: 'nearest' });
    }
  });

  // ---- Pack opening ----
  // sealed pack -> torn by a drag, a tap or a key, light of the best rarity comes out -> (special cards wait face down and glow)
  // -> flip -> next ... -> summary. A press while something plays jumps to its end (hurry).
  const pd = $('pack-dialog');
  const HINT = { common: 260, futsal: 480, rare: 620, legend: 1050 }; // light out of the torn pack before the cards, ms
  const CHARGE = { futsal: 350, rare: 700, legend: 1500 }; // build-up before the flip, ms
  const DOUBLE = 350; // the second press of a double click is not a skip, ms
  const special = (card) => card.cat !== 'common';
  let P = null,
    lastCol = COLS.football,
    packUntilt = () => {},
    stopBurst = () => {},
    closedAt = -DOUBLE, // when the stage was closed last
    press = null; // where the last pointer press on the stage was; null after a key
  const live = (p) => P === p && p.phase !== 'summary' && pd.open;

  // One sequence (tear, reveal, flip) = play() … hold() … rest(). hurry() cuts the current hold and every later one of it.
  function play(p) {
    p.busy = true;
    p.hurry = false;
    p.t0 = performance.now();
  }
  /** @param {any} p @param {number} ms @returns {Promise<void>} */
  const hold = (p, ms) =>
    new Promise((done) => {
      if (p.hurry) return done();
      const end = () => {
        clearTimeout(timer);
        p.cut = null;
        done();
      };
      const timer = setTimeout(end, reduced() ? Math.min(ms, 60) : ms);
      p.cut = end;
    });
  function rest(p) {
    if (p.hurry) toEnd();
    p.busy = p.hurry = false;
  }
  function hurry(p = P) {
    if (!p?.busy || p.hurry || performance.now() - p.t0 < DOUBLE) return;
    p.hurry = true;
    p.cut?.();
  }
  // Every running animation / transition of the stage at its last frame (the endless ones keep going).
  function toEnd() {
    stopBurst();
    for (const a of pd.getAnimations({ subtree: true })) if (Number.isFinite(a.effect?.getComputedTiming().endTime)) a.finish();
  }
  const bestOf = (c, got) => {
    const order = Object.keys(c.cats);
    return got.reduce((a, x) => (order.indexOf(x.cat) > order.indexOf(a) ? x.cat : a), 'common');
  };

  // Two-sided pack: once revealed, the card turns front <-> back (tap / F / Space), «Далі» (Enter / →) goes on.
  function crPackFlip(x, card) {
    const front = h('span', { className: 'cr-side cr-front is-shown' }, fx.foil(crFace(x, card), card.cat));
    const back = h('span', { className: 'cr-side cr-back-side' }, fx.foil(crFace(x, card, { back: true }), card.cat, { back: true })); // loads now: the flip is instant
    return h('span', { className: 'cr-flip pk-flip' }, h('span', { className: 'cr-flip-inner' }, front, back));
  }
  const turnable = (p = P) => !!p && !!p.col.two && p.phase === 'front';
  function setPackSide(s) {
    const p = P,
      f = $('pack-hit').querySelector('.pk-flip');
    if (!p || !f) return;
    p.side = s;
    f.classList.toggle('is-flipped', s === 'back');
    f.querySelector('.cr-front').classList.toggle('is-shown', s === 'front');
    f.querySelector('.cr-back-side').classList.toggle('is-shown', s === 'back');
    $('pack-hit').dataset.side = s;
    $('pack-flip').setAttribute('aria-pressed', String(s === 'back'));
    $('pack-zoom-btn').hidden = s !== 'back';
    hit(p.col.tx(s === 'back' ? 'cardBack' : 'cardFront', { name: p.col.name(p.got[p.i]) }));
  }
  function packTurn() {
    if (!turnable() || P.busy) return;
    if (document.activeElement === $('pack-zoom-btn')) $('pack-hit').focus(); // the button hides on the front
    window.KFSfx?.play('flip');
    setPackSide(P.side === 'back' ? 'front' : 'back');
  }
  // Leaves the shown card: the controls hide, so keep the focus (and the keys) on the stage.
  function packLeave() {
    packUntilt();
    stopBurst();
    if ($('pack-actions').contains(document.activeElement) || document.activeElement === $('pack-zoom-btn')) $('pack-hit').focus();
    $('pack-actions').classList.remove('on');
    $('pack-zoom-btn').hidden = true;
    $('pack-zoom').hidden = true;
    delete $('pack-hit').dataset.side;
  }
  const packZoomOpen = () => !$('pack-zoom').hidden;
  function openPackZoom() {
    if (!turnable()) return;
    const card = P.got[P.i];
    setPackSide('back');
    $('pack-zoom-pic').src = P.col.img(card.id, { back: true });
    $('pack-zoom-pic').alt = P.col.tx('backAlt', { name: P.col.name(card) });
    $('pack-zoom').hidden = false;
    $('pack-zoom').scrollTo(0, 0);
    $('pack-zoom').focus();
  }
  function closePackZoom() {
    $('pack-zoom').hidden = true;
    (P?.side === 'back' ? $('pack-zoom-btn') : $('pack-hit')).focus();
  }

  function setGlow(cat) {
    pd.dataset.glow = cat || '';
    pd.className = `stage${cat ? ` ${lastCol.cls(cat)}` : ''}`;
  }
  function tip(html) {
    $('pack-tip').replaceChildren(document.createRange().createContextualFragment(html));
  }
  function hit(label) {
    $('pack-hit').setAttribute('aria-label', label);
  }

  // A held Enter / Space must not run through the cards, the summary and the next purchase.
  function noRepeat(e) {
    if (!e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    e.stopPropagation();
  }
  // «Open» button of an album. The focus comes back to it when the stage closes: a second press of «done» must not buy.
  function bindOpenButton(c) {
    c.openBtn.addEventListener('keydown', noRepeat);
    c.openBtn.addEventListener('click', () => {
      if (performance.now() - closedAt > DOUBLE) buyPack(c);
    });
  }
  function buyPack(c = lastCol) {
    if (P && P.phase !== 'summary') return; // a pack is open: never charge for another one
    const got = c.api ? KF.openPack(c.api) : KF.openPack();
    if (!got) return;
    lastCol = c;
    // count shown on each card = final count minus copies that come later in this same pack
    const counts = got.map((x, i) => c.have(x.id) - got.slice(i + 1).filter((y) => y.id === x.id).length);
    got.forEach(c.preload);
    const best = bestOf(c, got);
    P = { col: c, got, counts, best, i: -1, phase: 'pack', busy: false, hurry: false, t0: 0, cut: null, tear: null };
    pd.dataset.col = c.key;
    pd.toggleAttribute('data-two', !!c.two);
    $('pack-actions').hidden = !c.two;
    packLeave();
    setGlow(null);
    $('pack-summary').hidden = true;
    $('pack-play').hidden = false;
    $('pack-skip').hidden = false;
    $('pack-step').textContent = T('pack.new');
    $('pack-tease').textContent = '';
    $('pack-info').classList.remove('show');
    $('pack-info').replaceChildren();
    $('pack-tray').replaceChildren(...got.map(() => h('i')));
    const art = packArt(c.key);
    art.classList.add(c.cls(best)); // the colour of the light inside
    art.dataset.hint = best;
    $('pack-hit').replaceChildren(art);
    P.tear = fx.tear($('pack-hit'), art, { onStart: () => fx.emit('tear-start', { col: c.key }), onTorn: openTorn });
    hit(T('hit.open'));
    tip(T(reduced() ? 'tip.open' : 'tip.tear'));
    if (!pd.open) pd.showModal();
    $('pack-hit').focus();
  }

  // Tears what is still closed, lets the light out (its colour and strength = the best card inside), then the first card.
  async function openTorn() {
    const p = P;
    if (!p || p.busy || p.phase !== 'pack') return;
    const art = $('pack-hit').querySelector('.pack');
    play(p);
    if (!reduced()) window.KFSfx?.play('tear');
    await hold(p, p.tear.run());
    p.tear.end();
    if (!live(p)) return;
    fx.emit('tear-done', { rarity: p.best, col: p.col.key });
    if (!p.hurry && !reduced()) {
      art.classList.add('torn');
      setGlow(p.best === 'common' ? null : p.best);
      await hold(p, HINT[p.best]);
      if (!live(p)) return;
      art.classList.add('opening');
      await hold(p, 300);
      if (!live(p)) return;
    }
    return show(0);
  }

  async function advance() {
    const p = P;
    if (!p) return;
    if (p.busy) return hurry(p);
    if (p.phase === 'pack') return openTorn();
    if (p.phase === 'back') return flip();
    if (p.phase === 'front') return turnable(p) ? packTurn() : next();
  }
  function next() {
    const p = P;
    if (!p || p.busy || p.phase !== 'front') return;
    return p.i < p.got.length - 1 ? show(p.i + 1) : summary();
  }

  async function show(i) {
    const p = P,
      c = p.col,
      card = p.got[i];
    p.i = i;
    if (!p.busy) play(p); // the first card belongs to the tear: one press skips both
    const flat = c.two ? null : fx.foil(c.face(card, { full: true }), card.cat);
    const el = h(
      'div',
      { className: `flip ${c.cls(card.cat)}${special(card) ? ' special' : ''}${c.two ? ' cr' : ''}` },
      ...fx.layers(
        h(
          'div',
          { className: 'flip-inner' },
          h('div', { className: 'face face-back' }, c.back()),
          h('div', { className: 'face face-front' }, flat || crPackFlip(c, card)),
        ),
      ),
    );
    packLeave();
    pd.classList.remove('revealed');
    setGlow(special(card) ? card.cat : null);
    $('pack-hit').replaceChildren(el);
    $('pack-step').textContent = T('card.pos', { i: i + 1, n: p.got.length });
    $('pack-tease').textContent = c.tease[card.cat] || '';
    $('pack-info').classList.remove('show');
    [...$('pack-tray').children].forEach((slot, k) => slot.classList.toggle('now', k === i));
    p.phase = 'back';
    if (special(card)) {
      el.classList.add('waiting');
      hit(T('hit.flip'));
      tip(T('tip.flip'));
      await hold(p, 300);
      if (live(p)) rest(p);
      return;
    }
    await hold(p, 260);
    if (!live(p)) return;
    return flip();
  }

  // The special card is turning to its face: sparks in its colours; a legend also gets a flash and confetti.
  function moment(p, cat) {
    const stop = fx.burst(pd.querySelector('.stage-center'), { rarity: cat });
    stopBurst = stop;
    if (cat !== 'legend') return;
    fx.emit('legend-burst', { rarity: cat, col: p.col.key });
    pd.classList.add('flash');
    const rain = setTimeout(() => live(p) && KFUI.confetti(), 650);
    stopBurst = () => {
      stop();
      clearTimeout(rain);
    };
  }

  async function flip() {
    const p = P,
      card = p.got[p.i],
      el = $('pack-hit').querySelector('.flip');
    if (!p.busy) play(p); // a common card turns by itself: still the same sequence
    el.classList.remove('waiting');
    if (CHARGE[card.cat] && !p.hurry) {
      // a legend first puts the lights out, then the card starts to shake
      pd.classList.add('charging');
      await hold(p, CHARGE[card.cat]);
      pd.classList.remove('charging');
      if (!live(p)) return;
    }
    el.classList.add('is-flipped');
    if (!p.hurry) window.KFSfx?.play('flip');
    await hold(p, 220); // card is edge-on: switch the scene
    if (!live(p)) return;
    setGlow(special(card) ? card.cat : null);
    pd.classList.add('revealed');
    fx.emit('reveal', { rarity: card.cat, col: p.col.key });
    if (special(card) && !p.hurry) moment(p, card.cat);
    await hold(p, card.cat === 'legend' ? 620 : 380);
    pd.classList.remove('flash');
    if (!live(p)) return;
    showInfo(p);
    p.phase = 'front';
    const intro = !p.hurry;
    rest(p);
    packUntilt = fx.tilt(el, { rarity: card.cat, hit: $('pack-hit'), calm: () => p.side === 'back', intro });
    const last = p.i === p.got.length - 1;
    if (turnable(p)) {
      $('pack-next').textContent = T(last ? 'pk.all' : 'pk.next');
      $('pack-actions').classList.add('on');
      setPackSide('front');
      tip(T('pk.tip') + T('pk.keys'));
      return;
    }
    hit(T(last ? 'hit.all' : 'card.next'));
    tip(T(last ? 'tip.all' : 'tip.next'));
  }

  function statusTag(c, card, n) {
    return card.isNew
      ? h('span', { className: 'new-tag', textContent: T('tag.new') })
      : h('span', { className: 'dup-tag' }, ...KFUI.icons(T('tag.dup', { n, coins: c.sell(card.cat) })));
  }
  function showInfo(p) {
    const c = p.col,
      card = p.got[p.i];
    $('pack-tease').textContent = '';
    const tags = h('div', { className: 'tags' }, h('span', { className: `cat-tag ${c.cls(card.cat)}`, textContent: c.label(card.cat) }));
    if (c.two) tags.append(h('span', { className: 'el-tag', textContent: c.groupText(card) }));
    tags.append(statusTag(c, card, p.counts[p.i]));
    $('pack-info').replaceChildren(h('h2', { textContent: c.name(card) }), tags);
    $('pack-info').classList.add('show');
    const slot = $('pack-tray').children[p.i];
    slot.className = 'done';
    slot.replaceChildren(c.face(card));
  }

  function summary() {
    const p = P;
    if (!p) return;
    const c = p.col;
    p.phase = 'summary';
    p.t0 = performance.now();
    p.busy = false;
    p.cut?.();
    p.tear.destroy();
    packLeave();
    pd.classList.remove('charging', 'flash', 'revealed');
    setGlow(p.best === 'common' ? null : p.best);
    $('pack-play').hidden = true;
    $('pack-skip').hidden = true;
    $('pack-summary').hidden = false;
    $('pack-step').textContent = T('pack.mine');
    // two-sided: each card opens the big two-sided view (prev / next stay inside this pack)
    const look = !!c.two,
      ids = [...new Set(p.got.map((x) => x.id))];
    $('sum-cards').replaceChildren(
      ...p.got.map((x, i) => {
        const el = h(
          look ? 'button' : 'div',
          { className: `sum-card ${c.cls(x.cat)}${special(x) ? ' special' : ''}` },
          c.face(x),
          statusTag(c, x, p.counts[i]),
        );
        el.style.setProperty('--i', i);
        const label = `${c.name(x)}, ${c.label(x.cat).toLowerCase()}, ${T(x.isNew ? 'sum.new' : 'sum.dup')}`;
        if (look) {
          Object.assign(el, { type: 'button' });
          el.setAttribute('aria-label', `${label}. ${T('pk.look')}`);
          el.addEventListener('click', () => openDetail(x.id, c, ids, el));
        } else {
          el.setAttribute('role', 'img');
          el.setAttribute('aria-label', label);
        }
        return el;
      }),
    );
    const fresh = p.got.filter((x) => x.isNew).length,
      dups = p.got.length - fresh;
    $('sum-title').textContent = fresh === p.got.length ? T('sum.allNew') : fresh ? T('sum.someNew', { n: fresh }) : T('sum.noNew');
    $('sum-text').textContent = T(dups ? 'sum.dupText' : 'sum.newText');
    drawAgain();
    $('pack-done').focus();
  }
  function drawAgain() {
    const can = KF.canBuyPack(),
      need = KF.PACK_PRICE - KF.get().coins;
    $('pack-again').disabled = !can;
    putText($('pack-again'), T('pack.again', { price: KF.PACK_PRICE }));
    $('again-hint').hidden = can;
    $('again-hint').textContent = T('pack.againNeed', { n: need });
  }

  // Sounds of the stage. A skipped or motionless pack has no light, so no hint either; a legend that bursts has one sound, the burst.
  document.addEventListener('kf-card-fx', (e) => {
    const { type, rarity } = /** @type {CustomEvent} */ (e).detail;
    const sfx = window.KFSfx;
    const skipped = !!P?.hurry;
    if (type === 'tear-start') sfx?.play('tearStart');
    else if (type === 'tear-done') skipped || reduced() || sfx?.play('hint', { rarity });
    else if (type === 'legend-burst') sfx?.play('legendBurst');
    else if (type === 'reveal' && (rarity !== 'legend' || skipped)) sfx?.play('reveal', { rarity });
  });

  $('pack-price').textContent = KF.PACK_PRICE;
  bindOpenButton(COLS.football);
  $('pack-again').addEventListener('click', () => buyPack(lastCol));
  $('pack-hit').addEventListener('click', advance);
  // while something plays, a press anywhere on the stage skips it too
  $('pack-play').addEventListener('click', (e) => {
    if (!e.target.closest('button')) hurry();
  });
  pd.addEventListener('keydown', noRepeat, true);
  pd.addEventListener(
    'keydown',
    () => {
      press = null; // a key goes on from here: an old press says nothing about the next one
    },
    true,
  );
  // The second press of a double press that opened the summary must not reach what has just appeared under it. «One more»
  // costs coins: right after the summary opens it takes no press at all.
  pd.addEventListener(
    'click',
    (e) => {
      const at = e.detail ? { x: e.clientX, y: e.clientY } : null;
      if (P?.phase === 'summary' && performance.now() - P.t0 < DOUBLE && e.target.closest('#pack-summary')) {
        const again = !at || (press && Math.hypot(at.x - press.x, at.y - press.y) < 48);
        if (again || e.target.closest('#pack-again')) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
      }
      press = at;
    },
    true,
  );
  $('pack-skip').addEventListener('click', summary);
  $('pack-done').addEventListener('click', () => {
    closedAt = performance.now();
    pd.close();
  });
  $('pack-flip').addEventListener('click', packTurn);
  $('pack-next').addEventListener('click', next);
  $('pack-zoom-btn').addEventListener('click', openPackZoom);
  $('pack-zoom-close').addEventListener('click', closePackZoom);
  $('pack-zoom-img').addEventListener('click', closePackZoom);
  // Two-sided card shown: F / Space turn it, Enter / → go on. A focused control button keeps its own Enter / Space.
  pd.addEventListener('keydown', (e) => {
    if (!turnable() || packZoomOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
    const other = !!e.target.closest?.('button') && e.target !== $('pack-hit');
    if (e.key === 'f' || e.key === 'F' || (e.key === ' ' && !other)) {
      e.preventDefault();
      packTurn();
    } else if (e.key === 'ArrowRight' || (e.key === 'Enter' && !other)) {
      e.preventDefault();
      next();
    }
  });
  // Esc: first close the magnifier, then show all three cards, then close.
  pd.addEventListener('cancel', (e) => {
    if (packZoomOpen()) {
      e.preventDefault();
      closePackZoom();
      return;
    }
    if (P && P.phase !== 'summary') {
      e.preventDefault();
      summary();
    }
  });
  pd.addEventListener('close', () => {
    closedAt = performance.now();
    if (pd.open) return; // reopened (Esc, then Enter quickly) before this queued event arrived
    packUntilt();
    stopBurst();
    P = null;
    pd.className = 'stage';
    (KF.canBuyPack() ? lastCol.openBtn : shownOwned(lastCol.root)[0] || $('tab-album')).focus();
  });

  // ---- Card exchanger (KF.trade; BACKEND.md «Card exchanger», plan .pi/plan-trade.md) ----
  // Ways in: the «🔁 Обмінник» button of both albums (badge = invitations + cards received since the last visit) and
  // «Покласти в обмінник» in the card view. The exchanger dialog has four views: home (tabs «Для всіх» / «З друзями»),
  // picker (whom to invite), room (one friend exchanger) and dups (which duplicate to put in). A small sheet inside it asks
  // before anything irreversible. Counts change only through KF (the server answer is reconciled there, then 'change').
  const TR = KF.trade;
  const tradeOn = !!TR;
  const GENERAL = 1;
  // Trade API collection <-> album: football is 'cards', the two-sided ones keep their key. Unknown = a neutral stub («?»).
  const apiOf = (c) => c.api || 'cards';
  /** @type {Col} */
  const NO_COL = { ...COLS.football, key: '', on: false, cats: {}, byId: new Map(), cls: () => '', label: () => '', name: () => '?' };
  const colOf = (api) => (api === 'cards' ? COLS.football : Object.hasOwn(COLS, api) && COLS[api].two ? COLS[api] : NO_COL);
  const me = () => KF.auth?.user || null;
  /** @type {KFTradeView | null} */
  let tv = null;
  let skew = 0; // server clock − this clock (serverTime of get()): countdowns follow the server (and the ?parent sandbox clock)
  const now = () => Date.now() + skew;
  // "через …": the upper bound, rounded up (71 h → 3 дні)
  const dur = (ms) => {
    const m = Math.max(1, Math.ceil(ms / 6e4));
    if (m > 1440) return T('t.days', { n: Math.ceil(m / 1440) });
    if (m > 60) return T('t.hours', { n: Math.ceil(m / 60) });
    return T('t.mins', { n: m });
  };
  // Why trading cannot even start: '' = it can (eligibility comes with the view).
  const gate = () => (!me() ? 'guest' : !KF.syncSafe ? 'unsafe' : navigator.onLine === false ? 'offline' : '');
  const stateOf = (err) =>
    err === 'auth' ? 'guest' : err === 'not_eligible' ? 'ineligible' : err === 'offline' || err === 'unsafe' ? err : 'fail';
  const once = async (fn) => {
    let r = await fn();
    if (!r.ok && r.error === 'conflict') r = await fn(); // progress changed meanwhile: KF has merged it, one retry
    return r;
  };

  const cardName = (api, id) => {
    const c = colOf(api),
      card = c.byId.get(id);
    return card ? c.name(card) : '?';
  };
  const rarityTag = (api, cat) => h('span', { className: `cat-tag ${colOf(api).cls(cat)}`, textContent: colOf(api).label(cat) });
  function art(api, id) {
    const c = colOf(api),
      card = c.byId.get(id),
      cr = !!c.two;
    const el = h(
      'span',
      { className: `t-art${cr ? ' t-art-cr' : ''}` },
      card ? (cr ? crFace(c, card, { thumb: true }) : face(card)) : h('span', { className: 't-art-q', textContent: '?' }),
    );
    el.setAttribute('aria-hidden', 'true');
    return el;
  }
  // Names and shirts come from the server: always text / KFKit.svg, never markup.
  function shirtOf(u) {
    const el = h('span', { className: 'kf-avatar' }, KFKit.svg(KFKit.parse(u?.avatar, u || {})));
    el.setAttribute('aria-hidden', 'true');
    return el;
  }
  function btn(cls, text, fn, key = '') {
    const b = h('button', { type: 'button', className: cls }, ...KFUI.icons(text));
    if (key) b.dataset.k = key;
    b.addEventListener('click', fn);
    return b;
  }
  const icon = (s, cls = 'ic') => {
    const el = h('span', { className: cls, textContent: s });
    el.setAttribute('aria-hidden', 'true');
    return el;
  };
  // Redraw a part without losing the keyboard focus (same data-k, else its first button).
  function repaint(root, fn) {
    const a = /** @type {HTMLElement} */ (document.activeElement);
    const key = root.contains(a) ? a.dataset.k || '' : null;
    fn();
    if (key === null) return;
    const to = (key && root.querySelector(`[data-k="${CSS.escape(key)}"]`)) || root.querySelector('button:not(:disabled)');
    if (to) /** @type {HTMLElement} */ (to).focus();
    else if (root.hasAttribute('tabindex')) root.focus();
  }
  function errText(r, name = '') {
    const left = dur(Math.max(60, Number(r.retryAfter) || 3600) * 1000);
    if (r.error === 'limit')
      return (
        {
          tokens: T('lim.tokens'),
          deposits: T('lim.deposits', { left }),
          exchangers: T('lim.exchangers'),
          invites: T('lim.invites', { left }),
          invite_same: T('lim.inviteSame', { name, left }),
          pair: T('lim.pair', { name }),
        }[r.limit] || T('lim.rate')
      );
    const map = {
      auth: T('tr.guest'),
      offline: T('tr.offline'),
      unsafe: T('tr.unsafe'),
      not_eligible: r.who === 'friend' ? T('lim.friend', { name }) : T('tr.notEligible'),
      no_duplicate: T('tr.noDup'),
      no_missing: T('tr.noMissing'),
      offer_unavailable: T('tr.stale'),
      token_done: T('tr.stale'),
      closed: T('tr.closed'),
      not_found: T('tr.gone'),
    };
    return map[r.error] || T('tr.fail');
  }
  const friendName = (exId) => tv?.exchangers.find((x) => x.id === exId)?.friend?.name || '';
  const activeRooms = () => (tv?.eligible ? tv.exchangers.filter((x) => x.status === 'active') : []);
  const invitesIn = () => (tv?.eligible && me() ? tv.exchangers.filter((x) => x.status === 'pending' && !x.invitedByMe) : []);

  // The trade view of the current player: loaded on demand, refreshed by every answer ('trade' event).
  let loading = null;
  function loadView() {
    if (!tradeOn || gate()) return Promise.resolve(null);
    const uid = me().id;
    loading ||= TR.load().then(
      (r) => {
        loading = null;
        if (r.ok && me()?.id === uid) setView(r);
        return r;
      },
      () => {
        loading = null;
        return { ok: false, error: 'offline' };
      },
    );
    return loading;
  }
  function setView(v) {
    if (!me() || !v) return;
    tv = v;
    if (td.open) {
      markSeen();
      if (S.state === 'ineligible' && v.eligible) S.state = '';
      paint();
    } else {
      badge();
      // something happened while the exchanger is closed (a lazy pass: closing ended, a fallback card): show its notice
      setTimeout(showNotes, 300);
    }
    if (dd.open && deal.open) drawDeal();
  }

  // Badge: invitations to answer + cards received since the exchanger was last opened (per player, per browser).
  const seenKey = () => `kf-trade-seen-${me()?.id}`;
  const seenAt = () => {
    try {
      return Number(store().getItem(seenKey())) || 0;
    } catch {
      return 0;
    }
  };
  function markSeen() {
    try {
      store().setItem(seenKey(), String(now()));
    } catch {}
    badge();
  }
  function badge() {
    const since = seenAt();
    const got =
      tv?.eligible && me() ? tv.entries.filter((e) => e.tokenStatus === 'redeemed' && e.receivedCard && (e.doneAt || 0) > since).length : 0;
    const inv = invitesIn().length;
    const n = got + inv;
    for (const b of document.querySelectorAll('[data-trade-open]')) {
      const el = /** @type {HTMLElement} */ (b.querySelector('.trade-badge'));
      el.hidden = !n;
      el.textContent = String(n);
      b.setAttribute('aria-label', T('tr.btnLabel', { n }));
    }
    $('tr-friends-n').hidden = !inv;
    $('tr-friends-n').textContent = String(inv);
    if (window.KFCatalog && KFCatalog.tradeCount !== n) {
      KFCatalog.tradeCount = n;
      KFCatalog.onTrade?.();
    }
  }

  // Deposit (card view and the dups view): what to tell the player.
  const deposit = (exId, api, id) => once(() => TR.deposit(exId, id, api));
  function depositDone(r, exId) {
    const e = r.entry;
    if (exId === GENERAL && e?.tokenStatus === 'redeemed' && e.receivedCard) {
      ackAward(e.id); // shown right here: no notice about it later
      return { won: { api: e.collection, id: e.receivedCard }, text: T('tr.putGot', { name: cardName(e.collection, e.receivedCard) }) };
    }
    return { won: null, text: exId === GENERAL ? T('tr.putDone') : T('tr.putDoneFriend', { name: friendName(exId) }) };
  }
  function ackAward(entryId) {
    const ids = (tv?.notifications || []).filter((n) => n.kind === 'award' && n.payload?.entryId === entryId).map((n) => n.id);
    for (const id of ids) shownNotes.add(id);
    if (ids.length) TR.ack(ids);
  }

  // ---- Card view: «Продати за монети» / «Покласти в обмінник» → where to (general or one of my active friend exchangers) ----
  const deal = { open: false, busy: false, msg: '', done: null };
  function openDeal() {
    deal.open = true;
    deal.msg = '';
    deal.done = null;
    drawDetail();
    $('deal-panel').querySelector('button')?.focus();
    if (!gate() && !tv)
      loadView().then(() => {
        if (dd.open && deal.open) drawDeal();
      });
  }
  function closeDeal(refocus = true) {
    if (!deal.open) return;
    deal.open = deal.busy = false;
    deal.done = null;
    deal.msg = '';
    drawDetail();
    if (refocus) $('detail-deal').hidden ? detailFocus() : $('detail-trade').focus();
  }
  function dealDest(ic, title, sub, fn, key) {
    const b = h(
      'button',
      { type: 'button', className: 'deal-dest kf-key', disabled: deal.busy },
      ic,
      h('span', {}, h('b', { textContent: title }), h('small', { textContent: sub })),
    );
    b.dataset.k = key;
    b.addEventListener('click', fn);
    return b;
  }
  function drawDeal() {
    const p = $('deal-panel');
    repaint(p, () => {
      const kids = [];
      const back = btn('btn btn-light', T('back'), () => closeDeal(), 'back');
      const d = deal.done;
      if (d) {
        const msg = h('p', { className: 'deal-msg', textContent: d.text });
        msg.dataset.kind = 'ok';
        msg.setAttribute('role', 'status');
        kids.push(d.won ? h('div', { className: 'deal-won' }, art(d.won.api, d.won.id), msg) : msg);
        const row = [btn('btn', T('deal.open'), () => openTrade({ roomId: d.room, col: viewCol.key }), 'open')];
        if (d.won)
          row.unshift(
            btn(
              'btn btn-gold',
              T('deal.see'),
              () => {
                const w = d.won;
                deal.open = false;
                deal.done = null;
                openDetail(w.id, colOf(w.api));
              },
              'see',
            ),
          );
        row.push(btn('btn btn-light', T('tr.ok'), () => closeDeal(), 'back'));
        kids.push(h('div', { className: 'deal-row' }, ...row));
      } else {
        const g = gate();
        const st = g || (!tv ? 'loading' : !tv.eligible ? 'ineligible' : '');
        if (st) {
          const text =
            { guest: T('tr.guest'), unsafe: T('tr.unsafe'), offline: T('tr.offline'), ineligible: T('tr.notEligible') }[st] ||
            T('tr.loading');
          kids.push(h('p', { textContent: text, role: 'status' }));
          const row = [];
          if (st === 'guest')
            row.push(
              btn(
                'btn',
                T('tr.login'),
                () => {
                  dd.close();
                  $('who-btn')?.click();
                },
                'login',
              ),
            );
          if (st === 'offline') row.push(btn('btn', T('tr.retry'), () => drawDetail(), 'retry'));
          kids.push(h('div', { className: 'deal-row' }, ...row, back));
        } else {
          kids.push(h('h3', { textContent: T('deal.where') }), h('p', { textContent: T('deal.whereText') }));
          if (deal.msg) kids.push(h('p', { className: 'deal-msg', textContent: deal.msg, role: 'status' }));
          if (deal.busy) kids.push(h('p', { textContent: T('tr.loading'), role: 'status' }));
          kids.push(dealDest(icon('🌍'), T('deal.general'), T('deal.generalSub'), () => dealPut(GENERAL), 'g'));
          for (const x of activeRooms())
            kids.push(
              dealDest(
                shirtOf(x.friend),
                T('tr.pair', { name: x.friend?.name || '' }),
                T('deal.friendSub'),
                () => dealPut(x.id),
                `r${x.id}`,
              ),
            );
          kids.push(h('div', { className: 'deal-row' }, back));
        }
      }
      p.replaceChildren(...kids);
    });
  }
  async function dealPut(exId) {
    if (deal.busy) return;
    const c = viewCol,
      id = viewId;
    deal.busy = true;
    deal.msg = '';
    drawDeal();
    const r = await deposit(exId, apiOf(c), id);
    deal.busy = false;
    if (!dd.open || viewId !== id || !deal.open) return;
    if (r.ok) {
      const res = depositDone(r, exId);
      deal.done = { ...res, room: exId === GENERAL ? 0 : exId };
      if (res.won) KFUI.confetti();
    } else deal.msg = errText(r);
    drawDetail();
  }
  $('detail-trade').hidden = !tradeOn;
  $('detail-trade').addEventListener('click', openDeal);
  dd.addEventListener('cancel', (e) => {
    if (!e.defaultPrevented && deal.open) {
      e.preventDefault();
      closeDeal();
    }
  });
  dd.addEventListener('close', () => {
    deal.open = deal.busy = false;
    deal.done = null;
  });

  // ---- The exchanger dialog ----
  const td = $('trade-dialog');
  const body = $('tr-body');
  const sheet = $('tr-sheet');
  const sheetCard = $('tr-sheet-card');
  /** view: home | picker | room | dups; state: '' | loading | guest | ineligible | offline | unsafe | fail */
  const S = {
    view: 'home',
    tab: 'general',
    col: 'football',
    roomId: 0,
    room: null,
    players: null,
    dupsTo: GENERAL,
    msg: /** @type {{ text: string, kind: string } | null} */ (null),
    state: '',
    busy: false,
  };
  let trReturn = null;
  let req = 0;

  function openTrade({ tab = 'general', roomId = 0, col = colNow } = {}) {
    if (!tradeOn) return;
    const from = /** @type {HTMLElement} */ (document.activeElement);
    if (dd.open) dd.close();
    trReturn = from && !dd.contains(from) && from !== document.body ? from : null;
    S.col = COLS[col]?.on ? col : 'football';
    S.tab = tab;
    S.msg = null;
    S.room = S.players = null;
    S.view = roomId ? 'room' : 'home';
    S.roomId = roomId;
    closeSheet(false);
    if (!td.open) td.showModal();
    refresh(true);
    focusStart();
  }
  function focusStart() {
    const tab = $(`tr-tab-${S.tab}`);
    if (S.view === 'home' && !$('tr-tabs').hidden) tab.focus();
    else (body.querySelector('button:not(:disabled)') || (S.view === 'home' ? $('tr-close') : $('tr-back'))).focus();
  }

  // Loads what the current view needs (the trade view + the room or, for the clock, the general exchanger).
  async function refresh(spin = false) {
    const g = gate();
    S.state = g;
    if (g) return paint();
    if (spin || !tv) {
      S.state = 'loading';
      paint();
    }
    const token = ++req;
    const room = S.view === 'room' ? S.roomId : 0;
    const [v, got] = await Promise.all([loadView(), TR.get(room || GENERAL)]);
    const x = /** @type {any} */ (got); // ok: the exchanger, else KFTradeFail
    if (token !== req || !td.open) return;
    if (x?.ok && Number.isFinite(x.serverTime)) skew = x.serverTime - Date.now();
    S.state = !v ? gate() || 'fail' : !v.ok ? stateOf(v.error) : !v.eligible ? 'ineligible' : '';
    if (room && !S.state) {
      if (x.ok) S.room = x;
      else if (x.error === 'not_found' || x.error === 'closed') {
        S.view = 'home';
        S.tab = 'friends';
        S.msg = { text: T('tr.gone'), kind: 'bad' };
      } else S.state = stateOf(x.error);
    }
    markSeen();
    paint();
  }
  async function refreshRoom() {
    const id = S.roomId;
    const x = await TR.get(id);
    if (!td.open || S.view !== 'room' || S.roomId !== id) return;
    if (x.ok) {
      S.room = x;
      if (Number.isFinite(x.serverTime)) skew = x.serverTime - Date.now();
    }
    paint();
  }

  // ---- Drawing ----
  function paint() {
    const v = S.view,
      home = v === 'home';
    const blocked = !!S.state && S.state !== 'loading';
    $('tr-back').hidden = home;
    $('tr-tabs').hidden = !home || blocked;
    for (const t of /** @type {NodeListOf<HTMLElement>} */ ($('tr-tabs').querySelectorAll('[role=tab]'))) {
      const on = t.dataset.tab === S.tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    }
    $('tr-cols').hidden = COL_ORDER.filter((k) => COLS[k].on).length < 2 || blocked || v === 'picker' || (home && S.tab === 'friends');
    for (const b of /** @type {NodeListOf<HTMLElement>} */ ($('tr-cols').querySelectorAll('[data-col]'))) {
      b.hidden = !COLS[b.dataset.col]?.on;
      b.setAttribute('aria-pressed', String(b.dataset.col === S.col));
      const n = colCount(COLS[b.dataset.col]);
      const el = /** @type {HTMLElement} */ (b.querySelector('.tr-n'));
      el.hidden = !n || b.dataset.col === S.col;
      el.textContent = String(n);
    }
    const title = $('tr-title');
    const x = S.room?.exchanger;
    if (v === 'room' && x?.friend && !blocked) {
      const vs = icon('🔁', 'tr-vs');
      title.replaceChildren(shirtOf(me()), vs, shirtOf(x.friend), h('span', { textContent: T('tr.pair', { name: x.friend.name }) }));
    } else title.textContent = T({ picker: 'tr.pickTitle', dups: 'tr.dupsTitle' }[v] || 'tr.title');
    repaint(body, () => body.replaceChildren(...content()));
  }
  // The little number on the other collection's chip: what is there for you.
  function colCount(c) {
    const api = apiOf(c);
    if (S.view === 'dups') return [...c.byId.values()].filter((card) => c.have(card.id) > 1).length;
    if (S.view === 'room' && S.room) {
      const toks = S.room.entries.filter((e) => e.exchangerId === S.roomId && e.tokenStatus === 'waiting' && e.collection === api);
      return S.room.offers.filter((o) => o.collection === api && !o.owned && toks.some((t) => t.rarity === o.rarity)).length;
    }
    return (tv?.entries || []).filter((e) => e.collection === api && e.exchangerId === GENERAL && e.tokenStatus === 'waiting').length;
  }
  function msgEl() {
    if (!S.msg) return null;
    const p = h('p', { className: 'tr-msg', textContent: S.msg.text, role: 'status' });
    p.dataset.kind = S.msg.kind;
    return p;
  }
  const empty = (text) => h('p', { className: 'tr-empty', textContent: text });
  function sec(title, n, ...kids) {
    const h3 = h('h3', { textContent: title });
    if (n) h3.append(h('small', { textContent: String(n) }));
    return h('section', { className: 'tr-sec' }, h3, ...kids.filter(Boolean));
  }
  function content() {
    if (S.state === 'loading')
      return [h('div', { className: 'tr-skel' }), h('div', { className: 'tr-skel' }), h('div', { className: 'tr-skel' })];
    if (S.state) return [statePanel(S.state)];
    const out = { home: () => (S.tab === 'friends' ? friendsView() : generalView()), picker: pickerView, room: roomView, dups: dupsView }[
      S.view
    ]();
    return [msgEl(), ...out].filter(Boolean);
  }
  function statePanel(st) {
    const map = {
      guest: ['👤', T('tr.guest'), T('tr.login'), () => (td.close(), $('who-btn')?.click())],
      ineligible: [
        '⚽',
        T('tr.notEligible'),
        T('tr.toGames'),
        () => {
          td.close();
          if (window.KFCatalog?.toSchool) return KFCatalog.toSchool();
          $('tab-games').click();
          $('tab-games').focus();
        },
      ],
      offline: ['☁️', T('tr.offline'), T('tr.retry'), () => refresh(true)],
      unsafe: ['🧭', T('tr.unsafe'), '', null],
      fail: ['🙈', T('tr.fail'), T('tr.retry'), () => refresh(true)],
    };
    const [ic, text, label, fn] = map[st] || map.fail;
    const p = h('p', { textContent: text });
    p.setAttribute('role', 'status');
    return h('div', { className: 'tr-state' }, icon(ic, 'tr-state-ic'), p, ...(fn ? [btn('btn', label, fn, 'state')] : []));
  }

  // A token as a paper ticket: the card you gave → «?» of its rarity (general: when the card comes at the latest).
  function ticket(e, here = false) {
    const label = colOf(e.collection).label(e.rarity);
    const gave = T('tr.gave', { name: cardName(e.collection, e.cardId) });
    const left = e.fallbackAt - now();
    const when = here ? gave : left > 0 ? T('tr.waitLeft', { left: dur(left) }) : T('tr.waitSoon');
    const head = here ? T('tr.ticketHere', { cat: label }) : T('tr.wait');
    const q = icon('?', 'tk-q');
    const el = h(
      'div',
      { className: `tk ${colOf(e.collection).cls(e.rarity)}` },
      art(e.collection, e.cardId),
      h(
        'span',
        { className: 'tk-mid' },
        rarityTag(e.collection, e.rarity),
        h('b', { textContent: head }),
        h('small', { textContent: when }),
      ),
      q,
    );
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', `${head}. ${label}. ${here ? gave : `${when}. ${gave}`}`);
    return el;
  }
  const tickets = (list, here = false) => h('div', { className: 'tks' }, ...list.map((e) => ticket(e, here)));

  function generalView() {
    const api = apiOf(COLS[S.col]);
    const mine = tv.entries.filter((e) => e.collection === api && e.exchangerId === GENERAL);
    const waiting = mine.filter((e) => e.tokenStatus === 'waiting').sort((a, b) => a.fallbackAt - b.fallbackAt);
    const got = mine.filter((e) => e.tokenStatus === 'redeemed' && e.receivedCard);
    const steps = h('ol', { className: 'tr-steps' }, ...['tr.how1', 'tr.how2', 'tr.how3'].map((k) => h('li', { textContent: T(k) })));
    const how = h(
      'section',
      { className: 'tr-how' },
      h('h3', { textContent: T('tr.how') }),
      steps,
      h('p', { textContent: T('tr.howGeneral') }),
      btn('btn', T('tr.add'), () => openDups(GENERAL), 'add'),
    );
    const grid = h(
      'div',
      { className: `tr-got${colOf(api).two ? ' cr' : ''}` },
      ...got.map((e) => {
        const el = h(
          'div',
          { className: 'got' },
          art(e.collection, e.receivedCard),
          h('b', { textContent: cardName(e.collection, e.receivedCard) }),
          h('span', {
            textContent: `${T(e.receivedSource === 'system' ? 'tr.fromSystem' : 'tr.fromPlayer')} · ${T('tr.gave', { name: cardName(e.collection, e.cardId) })}`,
          }),
        );
        return el;
      }),
    );
    const right = h(
      'div',
      {},
      sec(T('tr.waiting'), waiting.length, waiting.length ? tickets(waiting) : empty(T('tr.emptyGeneral'))),
      ...(got.length ? [sec(T('tr.received'), got.length, grid)] : []),
    );
    return [h('div', { className: 'tr-two' }, how, right)];
  }

  function friendsView() {
    const open = tv.exchangers.filter((x) => x.status === 'pending' || x.status === 'active' || x.status === 'closing');
    const rank = (x) => (x.status === 'pending' && !x.invitedByMe ? 0 : x.status === 'active' ? 1 : x.status === 'closing' ? 2 : 3);
    const rows = open.sort((a, b) => rank(a) - rank(b) || b.id - a.id).map(roomRow);
    const full = (tv.usage?.exchangers ?? open.length) >= tv.limits.exchangers;
    return [
      h('p', { className: 'tr-hint', textContent: T('tr.friendsText') }),
      rows.length ? h('div', { className: 'tr-rows' }, ...rows) : empty(T('tr.emptyFriends')),
      h(
        'div',
        { className: 'tr-actions' },
        full ? h('p', { className: 'tr-note', textContent: T('tr.inviteFull') }) : btn('btn', T('tr.invite'), openPicker, 'invite'),
      ),
    ];
  }
  function roomRow(x) {
    const name = x.friend?.name || '';
    const text = (pill, cls) =>
      h('span', { className: 'tr-row-text' }, h('b', { textContent: name }), h('span', { className: `pill ${cls}`, textContent: pill }));
    if (x.status === 'active' || x.status === 'closing') {
      const closing = x.status === 'closing';
      const b = h(
        'button',
        { type: 'button', className: 'tr-row kf-key' },
        shirtOf(x.friend),
        text(closing ? T('st.closing', { left: dur((x.closesAt || 0) - now()) }) : T('st.active'), closing ? 'gold' : ''),
        h('span', { className: 'tr-row-go', textContent: T('tr.go') }),
      );
      b.dataset.k = `x${x.id}`;
      b.addEventListener('click', () => openRoom(x.id));
      return b;
    }
    const acts = x.invitedByMe
      ? [btn('tr-link', T('tr.cancel'), () => act(() => TR.close(x.id), '', name), `c${x.id}`)]
      : [
          btn('btn btn-light', T('no'), () => act(() => TR.respond(x.id, false), T('iv.declined'), name), `n${x.id}`),
          btn('btn', T('tr.yes'), () => act(() => TR.respond(x.id, true), T('iv.done', { name }), name), `y${x.id}`),
        ];
    for (const a of acts) a.disabled = S.busy;
    return h(
      'div',
      { className: 'tr-row' },
      shirtOf(x.friend),
      text(x.invitedByMe ? T('st.sent') : T('st.invites'), x.invitedByMe ? 'grey' : 'hot'),
      h('span', { className: 'tr-row-acts' }, ...acts),
    );
  }
  // A friends-list action (answer / cancel an invitation): the fresh view comes with the 'trade' event.
  async function act(fn, okText, name = '') {
    if (S.busy) return;
    S.busy = true;
    paint();
    const r = await fn();
    S.busy = false;
    if (!td.open) return;
    S.msg = r.ok
      ? okText
        ? { text: okText, kind: 'ok' }
        : null
      : { text: r.error === 'closed' ? T('iv.gone') : errText(r, name), kind: 'bad' };
    paint();
  }

  // ---- Friend picker: like the login player cards ----
  async function openPicker() {
    S.view = 'picker';
    S.players = null;
    S.msg = null;
    S.state = gate() || 'loading';
    paint();
    if (S.state !== 'loading') return;
    const token = ++req;
    const r = /** @type {any} */ (await TR.players());
    if (token !== req || S.view !== 'picker' || !td.open) return;
    S.state = r.ok ? '' : stateOf(r.error);
    S.players = r.ok ? r.players : null;
    paint();
    (body.querySelector('.player') || $('tr-back')).focus();
  }
  function pickerView() {
    const list = S.players || [];
    if (!list.length) return [empty(T('tr.pickEmpty'))];
    const tiles = list.map((p, i) => {
      const kit = h('span', { className: 'kit' }, KFKit.svg(KFKit.parse(p.avatar, p)));
      kit.setAttribute('aria-hidden', 'true');
      const has = p.exchanger && p.exchanger.status !== 'closed';
      const b = h(
        'button',
        { type: 'button', className: `player kf-key${has ? ' is-has' : ''}`, disabled: S.busy },
        ...(i < 9 ? [h('kbd', { textContent: String(i + 1) })] : []),
        kit,
        h('b', { textContent: p.name }),
        ...(has ? [h('span', { className: 'tr-has', textContent: T('tr.pickHas') })] : []),
      );
      b.dataset.k = `p${p.id}`;
      b.addEventListener('click', () => pick(p));
      return b;
    });
    return [h('p', { className: 'tr-hint', textContent: T('tr.pickText') }), h('div', { className: 'players' }, ...tiles)];
  }
  async function pick(p) {
    if (S.busy) return;
    const ex = p.exchanger;
    if (ex && (ex.status === 'active' || ex.status === 'closing')) return openRoom(ex.id);
    if (ex) {
      S.msg = { text: T('lim.pair', { name: p.name }), kind: 'bad' };
      return paint();
    }
    S.busy = true;
    paint();
    const r = /** @type {any} */ (await TR.invite(p.id));
    S.busy = false;
    if (!td.open || S.view !== 'picker') return;
    if (r.ok) {
      S.view = 'home';
      S.tab = 'friends';
      S.msg = { text: T(r.outcome?.crossed ? 'tr.crossed' : 'tr.invited', { name: p.name }), kind: 'ok' };
      paint();
      return $('tr-tab-friends').focus();
    }
    if (r.error === 'limit' && r.limit === 'pair' && r.exchangerId) return openRoom(r.exchangerId);
    S.msg = { text: errText(r, p.name), kind: 'bad' };
    paint();
  }

  // ---- One friend exchanger ----
  async function openRoom(id) {
    S.view = 'room';
    S.roomId = id;
    S.room = null;
    S.msg = null;
    await refresh(true);
    focusStart();
  }
  function roomView() {
    const r = S.room;
    if (!r) return [h('div', { className: 'tr-skel' })];
    const x = r.exchanger;
    const name = x.friend?.name || '';
    const api = apiOf(COLS[S.col]);
    const cr = !!COLS[S.col].two;
    const toks = r.entries
      .filter((e) => e.exchangerId === x.id && e.tokenStatus === 'waiting' && e.collection === api)
      .sort((a, b) => a.depositedAt - b.depositedAt);
    const mine = r.entries.filter((e) => e.originId === x.id && e.collection === api && e.offerStatus !== 'returned');
    const offers = r.offers.filter((o) => o.collection === api);
    const live = x.status === 'active' || x.status === 'closing';
    const out = [];
    if (x.status === 'closing')
      out.push(h('p', { className: 'tr-note', textContent: T('tr.closing', { left: dur((x.closesAt || 0) - now()) }) }));
    else if (!live) out.push(h('p', { className: 'tr-note', textContent: T('tr.closed') }));
    const groups = Object.keys(colOf(api).cats)
      .map((cat) => {
        const list = offers.filter((o) => o.rarity === cat);
        if (!list.length) return null;
        const mineCat = toks.filter((t) => t.rarity === cat);
        const head = h(
          'div',
          { className: 'tr-group-h' },
          rarityTag(api, cat),
          h('span', { textContent: T('tr.tickets', { n: mineCat.length }) }),
        );
        return h(
          'div',
          { className: 'tr-group' },
          head,
          h('div', { className: `tr-cards${cr ? ' cr' : ''}` }, ...list.map((o) => offerTile(o, live ? mineCat[0] : null))),
        );
      })
      .filter(Boolean);
    out.push(
      sec(
        T('tr.offers', { name }),
        0,
        groups.length ? h('p', { textContent: T('tr.offersHint') }) : null,
        ...(groups.length ? groups : [empty(T('tr.offersEmpty', { name }))]),
      ),
    );
    out.push(sec(T('tr.myTickets'), toks.length, toks.length ? tickets(toks, true) : empty(T('tr.myTicketsEmpty'))));
    if (mine.length)
      out.push(
        sec(
          T('tr.myOffers'),
          mine.length,
          h(
            'div',
            { className: `tr-cards${cr ? ' cr' : ''}` },
            ...mine.map((e) => {
              const d = h(
                'div',
                { className: `tr-card${cr ? ' cr' : ''} is-mine` },
                art(e.collection, e.cardId),
                h('span', { className: 'cap', textContent: e.offerStatus === 'taken' ? T('tr.offerTaken') : T('tr.offerWait') }),
              );
              d.setAttribute('role', 'img');
              d.setAttribute(
                'aria-label',
                `${cardName(e.collection, e.cardId)}: ${e.offerStatus === 'taken' ? T('tr.offerTaken') : T('tr.offerWait')}`,
              );
              return d;
            }),
          ),
        ),
      );
    if (x.status === 'active')
      out.push(
        h(
          'div',
          { className: 'tr-actions' },
          btn('btn', T('tr.add'), () => openDups(x.id), 'add'),
          btn('tr-danger', T('tr.close'), askClose, 'close'),
        ),
      );
    return out;
  }
  function offerTile(o, tok) {
    const name = cardName(o.collection, o.cardId);
    const cr = colOf(o.collection).two ? ' cr' : '';
    if (!o.owned && tok) {
      const b = h(
        'button',
        { type: 'button', className: `tr-card${cr}` },
        art(o.collection, o.cardId),
        h('span', { className: 'cap', textContent: T('tr.take') }),
      );
      b.dataset.k = `o${o.id}`;
      b.setAttribute('aria-label', T('tr.takeLabel', { name }));
      b.addEventListener('click', () => askTake(o, tok));
      return b;
    }
    const d = h(
      'div',
      { className: `tr-card${cr}` },
      art(o.collection, o.cardId),
      h('span', { className: 'cap', textContent: o.owned ? T('tr.owned') : T('tr.needTicket') }),
    );
    d.setAttribute('role', 'img');
    d.setAttribute(
      'aria-label',
      o.owned ? T('tr.ownedLabel', { name }) : T('tr.needLabel', { name, cat: colOf(o.collection).label(o.rarity) }),
    );
    return d;
  }

  // ---- Which duplicate to put in (general or this friend exchanger) ----
  function openDups(to) {
    S.dupsTo = to;
    S.view = 'dups';
    S.msg = null;
    paint();
    focusStart();
  }
  function dupsView() {
    const c = COLS[S.col];
    const cr = !!c.two;
    const list = [...c.byId.values()].filter((card) => c.have(card.id) > 1);
    const where = S.dupsTo === GENERAL ? T('deal.general') : T('tr.pair', { name: S.room?.exchanger.friend?.name || friendName(S.dupsTo) });
    if (!list.length) return [empty(T('tr.noDups'))];
    const tiles = list.map((card) => {
      const b = h(
        'button',
        { type: 'button', className: `tr-card${cr ? ' cr' : ''}` },
        art(apiOf(c), card.id),
        h('span', { className: 'dup', textContent: `×${c.have(card.id)}` }),
        h('span', { className: 'who', textContent: c.name(card) }),
      );
      b.dataset.k = `d${card.id}`;
      b.setAttribute('aria-label', `${c.name(card)}, ${c.label(card.cat)}, ×${c.have(card.id)}`);
      b.addEventListener('click', () => askPut(c, card));
      return b;
    });
    return [
      h('p', { className: 'tr-hint', textContent: T('tr.dupsText', { where }) }),
      h('div', { className: `tr-cards${cr ? ' cr' : ''}` }, ...tiles),
    ];
  }

  // ---- The sheet: confirm / result inside the exchanger ----
  let sheetBack = null;
  const hideParts = (on) => {
    for (const el of td.querySelectorAll('.tr-top, .tr-head, .tr-tabs, .tr-body')) /** @type {HTMLElement} */ (el).inert = on;
  };
  function openSheet({ artOf = null, ic = '', title, texts = [], list = [], acts, won = false }) {
    if (sheet.hidden) sheetBack = /** @type {HTMLElement} */ (document.activeElement);
    sheetCard.className = `tr-sheet-card${won ? ' won' : ''}`;
    const kids = [];
    if (artOf) kids.push(art(artOf.api, artOf.id));
    else if (ic) kids.push(icon(ic, 'sheet-ic'));
    kids.push(h('h3', { id: 'tr-sheet-title', textContent: title }));
    for (const t of texts) kids.push(h('p', { textContent: t }));
    if (list.length) kids.push(h('ul', {}, ...list.map(([i, t]) => h('li', {}, icon(i), h('span', { textContent: t })))));
    kids.push(h('div', { className: 'sheet-acts' }, ...acts));
    sheetCard.replaceChildren(...kids);
    sheet.hidden = false;
    hideParts(true);
    /** @type {HTMLElement} */ (sheetCard.querySelector('.sheet-acts .btn:last-child') || sheetCard.querySelector('button'))?.focus();
  }
  function closeSheet(refocus = true) {
    if (sheet.hidden) return;
    sheet.hidden = true;
    hideParts(false);
    const back = sheetBack;
    sheetBack = null;
    if (!refocus) return;
    const same = back?.dataset?.k && body.querySelector(`[data-k="${CSS.escape(back.dataset.k)}"]`);
    /** @type {HTMLElement} */ ((back?.isConnected && back) || same || body.querySelector('button') || $('tr-close')).focus();
  }
  const sheetBusy = () => {
    for (const b of sheetCard.querySelectorAll('button')) /** @type {HTMLButtonElement} */ (b).disabled = true;
    const last = sheetCard.querySelector('.sheet-acts .btn:last-child');
    if (last) last.textContent = T('tr.loading');
  };
  const sheetError = (text) => openSheet({ ic: '🙈', title: text, acts: [btn('btn', T('tr.ok'), () => closeSheet(), 'ok')] });

  function askTake(o, tok) {
    const name = cardName(o.collection, o.cardId);
    const cat = colOf(o.collection).label(o.rarity);
    openSheet({
      artOf: { api: o.collection, id: o.cardId },
      title: T('tr.takeTitle', { name }),
      texts: [T('tr.takeText', { cat })],
      acts: [btn('btn btn-light', T('no'), () => closeSheet()), btn('btn', T('tr.takeYes'), () => take(o, tok))],
    });
  }
  async function take(o, tok) {
    const id = S.roomId;
    sheetBusy();
    const r = await once(() => TR.redeem(id, tok.id, o.id));
    if (!td.open) return;
    if (r.ok) {
      KFUI.confetti();
      openSheet({
        artOf: { api: o.collection, id: o.cardId },
        won: true,
        title: T('tr.took', { name: cardName(o.collection, o.cardId) }),
        acts: [btn('btn', T('tr.ok'), () => closeSheet())],
      });
    } else if (r.error === 'offer_unavailable' || r.error === 'token_done') {
      closeSheet(false);
      S.msg = { text: T('tr.stale'), kind: 'bad' };
      body.focus();
    } else sheetError(errText(r));
    refreshRoom();
  }

  function askPut(c, card) {
    const to = S.dupsTo;
    const name = S.room?.exchanger.friend?.name || friendName(to);
    openSheet({
      artOf: { api: apiOf(c), id: card.id },
      title: T('tr.putTitle', { name: c.name(card) }),
      texts: [to === GENERAL ? T('tr.putGeneral') : T('tr.putFriend', { name })],
      acts: [btn('btn btn-light', T('no'), () => closeSheet()), btn('btn', T('tr.putYes'), () => put(c, card, to))],
    });
  }
  async function put(c, card, to) {
    sheetBusy();
    const r = await deposit(to, apiOf(c), card.id);
    if (!td.open) return;
    if (!r.ok) return sheetError(errText(r));
    const res = depositDone(r, to);
    if (res.won) KFUI.confetti();
    const done = () => {
      closeSheet(false);
      if (to === GENERAL) {
        S.view = 'home';
        S.tab = 'general';
        paint();
      } else {
        S.view = 'room';
        refreshRoom();
      }
      focusStart();
    };
    openSheet({
      artOf: res.won ? { api: res.won.api, id: res.won.id } : null,
      ic: res.won ? '' : '🎟️',
      won: !!res.won,
      title: res.text,
      acts: [btn('btn', T('tr.ok'), done)],
    });
  }

  function askClose() {
    openSheet({
      ic: '🔒',
      title: T('tr.closeTitle'),
      list: [
        ['⏳', T('tr.close1')],
        ['↩️', T('tr.close2')],
        ['🎟️', T('tr.close3')],
      ],
      acts: [btn('btn btn-light', T('tr.closeNo'), () => closeSheet()), btn('btn btn-gold', T('tr.closeYes'), doClose)],
    });
  }
  async function doClose() {
    const id = S.roomId;
    sheetBusy();
    const r = await TR.close(id);
    if (!td.open) return;
    closeSheet(false);
    S.msg = r.ok ? { text: T('tr.closeDone'), kind: 'ok' } : { text: errText(r), kind: 'bad' };
    await refreshRoom();
    focusStart();
  }

  // ---- Navigation: ← / Esc = sheet, then one view back, then close ----
  function goBack() {
    if (!sheet.hidden) return closeSheet();
    req++;
    S.msg = null;
    S.busy = false;
    if (S.view === 'dups' && S.dupsTo !== GENERAL && S.room) {
      S.view = 'room';
      paint();
    } else if (S.view !== 'home') {
      if (S.view === 'room' || S.view === 'picker') S.tab = 'friends';
      S.view = 'home';
      S.state = gate();
      if (!S.state && !tv) return refresh(true);
      if (!S.state && !tv.eligible) S.state = 'ineligible';
      paint();
    } else return td.close();
    focusStart();
  }
  function setTab(tab, focus = false) {
    if (S.tab === tab && S.view === 'home') return;
    S.tab = tab;
    S.view = 'home';
    S.msg = null;
    paint();
    if (focus) $(`tr-tab-${tab}`).focus();
  }
  $('tr-tabs').addEventListener('click', (e) => {
    const t = /** @type {HTMLElement} */ (e.target).closest('[data-tab]');
    if (t) setTab(/** @type {HTMLElement} */ (t).dataset.tab);
  });
  $('tr-cols').addEventListener('click', (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest('[data-col]');
    if (!b || S.col === /** @type {HTMLElement} */ (b).dataset.col) return;
    S.col = /** @type {HTMLElement} */ (b).dataset.col;
    paint();
  });
  chipKeys($('tr-cols'), () => [...$('tr-cols').querySelectorAll('[data-col]')]);
  $('tr-back').addEventListener('click', goBack);
  $('tr-close').addEventListener('click', () => td.close());
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet && !sheetCard.querySelector('button:disabled')) closeSheet();
  });
  td.addEventListener('cancel', (e) => {
    e.preventDefault();
    goBack();
  });
  td.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      goBack();
      return;
    }
    if (!sheet.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = /** @type {HTMLElement} */ (e.target);
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (t.closest?.('#tr-tabs') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      setTab(S.tab === 'general' ? 'friends' : 'general', true);
      return;
    }
    if (S.view === 'picker' && /^[1-9]$/.test(e.key)) {
      const p = /** @type {HTMLElement} */ (body.querySelectorAll('.player')[Number(e.key) - 1]);
      if (p) {
        e.preventDefault();
        p.click();
      }
      return;
    }
    // arrows walk the card / player grids
    const grid = t.closest?.('.tr-cards, .players');
    if (step && grid) {
      const all = [...grid.querySelectorAll('button:not(:disabled)')];
      const i = all.indexOf(t);
      if (i < 0) return;
      e.preventDefault();
      /** @type {HTMLElement} */ (all[(i + step + all.length) % all.length]).focus();
    }
  });
  td.addEventListener('close', () => {
    if (td.open) return;
    req++;
    closeSheet(false);
    S.busy = false;
    const back = trReturn;
    trReturn = null;
    (back?.isConnected ? back : $('tab-album')).focus();
    badge();
    setTimeout(showNotes, 300); // anything new that came with the answers
  });
  for (const b of document.querySelectorAll('[data-trade-open]')) {
    /** @type {HTMLElement} */ (b).hidden = !tradeOn;
    b.addEventListener('click', () => openTrade({ tab: invitesIn().length ? 'friends' : 'general' }));
  }

  // ---- Load-time dialogs: an invitation (yes / no) or a notice of what happened; never on top of another dialog, before the news ----
  const tn = $('trade-note');
  const putOff = new Set(); // invitations put off with Esc in this tab (they wait in «З друзями»)
  const shownNotes = new Set();
  let noting = false;
  let introUid = /** @type {number | null} */ (null);
  const anyOpen = () => !!document.querySelector('dialog[open]');
  const whenFree = () =>
    new Promise((res) => {
      const t = () => (anyOpen() ? setTimeout(t, 300) : res(undefined));
      t();
    });
  function release() {
    if (!Intro.hold) return;
    Intro.hold = false;
    Intro.release();
  }
  function startIntro() {
    const u = me();
    introUid = u?.id ?? null;
    tv = null;
    skew = 0;
    putOff.clear();
    shownNotes.clear();
    badge();
    if (!tradeOn || !u || gate()) return release();
    Intro.hold = true;
    const uid = u.id;
    let loaded = false;
    const cap = setTimeout(() => loaded || release(), 6000); // a slow network never keeps «what's new» waiting
    loadView()
      .then(async () => {
        loaded = true;
        clearTimeout(cap);
        if (me()?.id === uid) await showNotes();
      })
      .finally(release);
  }
  async function showNotes() {
    if (noting || !tradeOn) return;
    noting = true;
    try {
      for (let guard = 0; guard < 8; guard++) {
        const uid = me()?.id;
        if (!tv?.eligible || !uid) break;
        const inv = tv.notifications.find(
          (n) => n.kind === 'invite' && !putOff.has(n.id) && invitesIn().some((x) => x.id === n.payload?.exchangerId),
        );
        const rest = tv.notifications.filter((n) => n.kind !== 'invite' && !shownNotes.has(n.id));
        if (!inv && !rest.length) break;
        await whenFree();
        if (me()?.id !== uid) break;
        if (inv) await inviteNote(inv);
        else await noticeNote(rest);
      }
    } finally {
      noting = false;
    }
  }
  function noteFrame(headKids, bodyKids, acts) {
    tn.replaceChildren(
      h('div', { className: 'tn-head kf-band' }, ...headKids),
      h('div', { className: 'tn-body' }, ...bodyKids),
      h('div', { className: 'tn-foot' }, ...acts),
    );
    tn.returnValue = '';
    tn.showModal();
    // keyboard + mouse: the main button, ready for Enter; touch: no focus ring
    if (matchMedia('(hover: hover) and (pointer: fine)').matches)
      /** @type {HTMLElement} */ (tn.querySelector('.tn-foot .btn:last-child')).focus();
    else tn.focus();
  }
  function inviteNote(n) {
    const from = n.payload?.from || {};
    const exId = n.payload?.exchangerId;
    const name = from.name || '';
    putOff.add(n.id); // answered or not, it is not asked again in this tab
    return new Promise((res) => {
      const answer = async (accept, b) => {
        for (const x of tn.querySelectorAll('button')) /** @type {HTMLButtonElement} */ (x).disabled = true;
        b.textContent = T('tr.loading');
        const r = /** @type {any} */ (await TR.respond(exId, accept));
        tn.close();
        KFUI.toast(r.ok ? T(accept ? 'iv.done' : 'iv.declined', { name }) : r.error === 'closed' ? T('iv.gone') : errText(r, name));
      };
      const avatar = shirtOf(from);
      avatar.classList.add('xl');
      const lines = [
        ['🃏', T('iv.1')],
        ['👀', T('iv.2')],
        ['💎', T('iv.3')],
      ].map(([i, t]) => h('li', {}, icon(i), h('span', { textContent: t })));
      const no = h('button', { type: 'button', className: 'btn btn-light', textContent: T('iv.no') });
      const yes = h('button', { type: 'button', className: 'btn', textContent: T('iv.yes') });
      no.addEventListener('click', () => answer(false, no));
      yes.addEventListener('click', () => answer(true, yes));
      tn.addEventListener('close', () => res(undefined), { once: true });
      noteFrame(
        [
          avatar,
          h('span', { className: 'eyebrow' }, ...KFUI.icons(T('tr.eyebrow'))),
          h('h2', { id: 'tn-title', textContent: T('iv.title', { name }) }),
        ],
        [h('ul', { className: 'tn-lines' }, ...lines)],
        [no, yes],
      );
    });
  }
  // One row of the notice: art / shirt / icon + what happened.
  function noteRows(n) {
    const p = n.payload || {};
    const row = (lead, title, text = '', big = false) =>
      h(
        'div',
        { className: `tn-item${big ? ' big' : ''}` },
        lead,
        h('div', {}, h('b', { textContent: title }), ...(text ? [h('p', { textContent: text })] : [])),
      );
    const card = (api, id) => cardName(api, id);
    const cat = (api, c) => colOf(api).label(c);
    switch (n.kind) {
      case 'award':
        return [
          row(
            art(p.collection, p.receivedCard),
            `«${card(p.collection, p.receivedCard)}»`,
            T(p.source === 'system' ? 'nt.awardSystem' : 'nt.awardPlayer', { gave: card(p.collection, p.cardId) }),
            true,
          ),
        ];
      case 'offer_taken':
        return [
          row(
            art(p.collection, p.cardId),
            T('nt.taken'),
            T('nt.takenText', { name: p.by?.name || '', card: card(p.collection, p.cardId) }),
          ),
        ];
      case 'closing':
        return [
          row(shirtOf(p.by), T('nt.closing', { name: p.by?.name || '' }), T('nt.closingText', { left: dur((p.closesAt || 0) - now()) })),
        ];
      case 'closed': {
        const name = friendName(p.exchangerId);
        const rows = [
          ...(p.returned || []).map((it) => row(art(it.collection, it.cardId), T('nt.returned'), `«${card(it.collection, it.cardId)}»`)),
          ...(p.movedToGeneral || []).map((it) =>
            row(art(it.collection, it.cardId), T('nt.moved'), T('nt.movedText', { cat: cat(it.collection, it.rarity) })),
          ),
        ];
        return [row(icon('🔒'), name ? T('nt.closedName', { name }) : T('nt.closed'), rows.length ? '' : T('nt.closedText')), ...rows];
      }
      case 'refund':
        return [row(art(p.collection, p.cardId), T('nt.refund'), T('nt.refundText', { card: card(p.collection, p.cardId) }))];
      case 'invite_accepted':
        return [row(shirtOf(p.by), T('nt.accepted', { name: p.by?.name || '' }), T('nt.acceptedText'))];
      case 'invite_declined':
        return [row(shirtOf(p.by), T('nt.declined', { name: p.by?.name || '' }), T('nt.declinedText'))];
      case 'invite_expired':
        return [row(icon('⌛'), T('nt.expired'), T('nt.expiredText'))];
      default:
        return [];
    }
  }
  function noticeNote(list) {
    for (const n of list) shownNotes.add(n.id);
    const ids = list.map((n) => n.id).filter((id) => Number.isInteger(id) && id > 0);
    const rows = list.flatMap(noteRows);
    const MAX = 5;
    rows.forEach((r, i) => r.style.setProperty('--i', String(i)));
    const awards = list.every((n) => n.kind === 'award');
    const closing = list.find((n) => n.kind === 'closing');
    return new Promise((res) => {
      if (!rows.length) {
        if (ids.length) TR.ack(ids.slice(0, 100));
        return res(undefined);
      }
      let go = null;
      const ok = h('button', { type: 'button', className: 'btn', textContent: T('nt.ok') });
      const open = h('button', { type: 'button', className: 'btn btn-light', textContent: T('nt.open') });
      ok.addEventListener('click', () => tn.close());
      open.addEventListener('click', () => {
        go = closing
          ? { tab: 'friends', roomId: closing.payload?.exchangerId || 0 }
          : { tab: list.some((n) => n.kind !== 'award') ? 'friends' : 'general' };
        tn.close();
      });
      tn.addEventListener(
        'close',
        () => {
          for (let i = 0; i < ids.length; i += 100) TR.ack(ids.slice(i, i + 100));
          if (go) openTrade(go);
          res(undefined);
        },
        { once: true },
      );
      const more = rows.length - MAX;
      noteFrame(
        [
          h('span', { className: 'eyebrow' }, ...KFUI.icons(T('tr.eyebrow'))),
          h('h2', { id: 'tn-title', textContent: T(awards ? 'nt.award' : 'nt.title') }),
        ],
        [
          h('div', { className: 'tn-items' }, ...rows.slice(0, MAX)),
          ...(more > 0 ? [h('p', { className: 'tn-more', textContent: T('nt.more', { n: more }) })] : []),
        ],
        [open, ok],
      );
      if (list.some((n) => n.kind === 'award')) KFUI.confetti();
    });
  }

  if (tradeOn) {
    KF.on('trade', setView);
    KF.on('auth', ({ user }) => {
      if ((user?.id ?? null) === introUid) return badge();
      if (td.open) td.close();
      startIntro();
    });
    // Back to the tab later: fresh view, new notices (at most every 30 s).
    let lastBack = Date.now();
    const onBack = () => {
      if (document.visibilityState !== 'visible' || !me() || Date.now() - lastBack < 30000) return;
      lastBack = Date.now();
      loadView().then(() => showNotes());
    };
    document.addEventListener('visibilitychange', onBack);
    addEventListener('focus', onBack);
    startIntro();
  }

  // Hundreds of tiles: behind the school they wait for the first look at the album or for an idle moment.
  let albumsBuilt = false;
  const renderAlbums = () => {
    albumsBuilt = true;
    for (const k of COL_ORDER) COLS[k].render();
  };
  KF.on('change', () => {
    if (albumsBuilt) renderAlbums();
    if (P?.phase === 'summary') drawAgain();
    if (dd.open) drawDetail();
    if (td.open && S.view === 'dups') paint();
  });
  if (window.KFCatalog) {
    KFCatalog.buildAlbums = () => {
      if (!albumsBuilt) renderAlbums();
    };
    $('tab-album').addEventListener('click', KFCatalog.buildAlbums);
  } else renderAlbums();
  fromHash();
  if (KF.TEST_MODE)
    window.__album = {
      buyPack: (key) => buyPack(COLS[key] || COLS.football),
      openDetail: (id, key) => openDetail(id, COLS[key] || COLS.football),
      openTrade,
      setCol,
      get side() {
        return side;
      },
      get pack() {
        return (
          P && {
            col: P.col.key,
            phase: P.phase,
            i: P.i,
            busy: P.busy,
            side: P.side,
            best: P.best,
            tear: P.tear.progress,
            ids: P.got.map((c) => c.id),
            cats: P.got.map((c) => c.cat),
          }
        );
      },
    };
})();

// Who is playing: header chip, login (player cards + PIN), guest progress merge, logout.
// Talks only to KF.auth (contract at the end of BACKEND.md). In test mode KF.auth is a per-tab sandbox (no network).
(() => {
  const auth = KF.auth;
  if (!auth) return;
  /** Elements are looked up by id and used as HTMLInputElement / HTMLDialogElement / ... as needed. @returns {any} */
  const $ = (id) => document.getElementById(id);
  const h = (tag, props = {}, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...kids);
    return el;
  };
  const count = (n) => (Number.isFinite(Number(n)) ? Math.max(0, Number(n)) : 0);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // Names and avatars come from the server: always set them as text, never as markup (KFKit.svg draws the mark as text).
  const shirt = (u) => KFKit.svg(KFKit.parse(u.avatar, u));
  function avatar(u, size = '') {
    const el = h('span', { className: `kf-avatar ${size}` }, shirt(u));
    el.setAttribute('aria-hidden', 'true');
    return el;
  }

  // ---- Header chip + menu ----
  const who = $('who');
  let shownId;
  function renderWho() {
    const user = auth.user;
    who.hidden = false;
    $('hero-eyebrow').textContent = user ? T('hero.eyebrowName', { name: user.name }) : T('hero.eyebrow');
    $('sync-text').textContent = user ? T('sync.user', { name: user.name }) : T('sync.guest');
    const id = user ? user.id : null;
    if (id !== shownId || !who.childElementCount) {
      shownId = id;
      $('code-box').open = !user; // logged in: progress syncs itself, the code is only a backup
      const btn = user
        ? h(
            'button',
            { type: 'button', className: 'who-btn kf-key', id: 'who-btn' },
            (() => {
              const a = avatar(user);
              a.append(h('i', { className: 'kf-sync-dot' }));
              a.lastChild.dataset.kfSync = 'dot';
              return a;
            })(),
            h(
              'span',
              { className: 'who-text' },
              h('b', { textContent: user.name }),
              (() => {
                const s = h('small');
                s.dataset.kfSync = '';
                return s;
              })(),
            ),
          )
        : h(
            'button',
            { type: 'button', className: 'who-btn who-login kf-key', id: 'who-btn' },
            h('span', { className: 'who-icon', textContent: '👤' }),
            T('who.login'),
          );
      btn.addEventListener('click', onWhoClick);
      who.replaceChildren(btn);
      if (user) {
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-controls', 'who-menu');
        const status = h('p');
        status.dataset.kfSync = 'long';
        const logout = h('button', {
          type: 'button',
          className: 'btn btn-light who-logout',
          id: 'logout-btn',
          textContent: T('who.logout'),
        });
        logout.addEventListener('click', doLogout);
        const profile = h('a', {
          className: 'btn btn-dark who-profile',
          id: 'profile-link',
          href: 'profile/',
          textContent: T('who.profile'),
        });
        who.append(
          h(
            'div',
            { className: 'who-menu', id: 'who-menu', hidden: true },
            h(
              'div',
              { className: 'who-menu-head' },
              avatar(user, 'lg'),
              h('div', {}, h('strong', { textContent: user.name }), h('span', { textContent: T('who.now') })),
            ),
            status,
            profile,
            logout,
          ),
        );
      }
    }
    KFUI.updateSync();
  }
  function onWhoClick(e) {
    if (!auth.user) openLogin();
    else if (auth.status === 'expired') openLogin(auth.user);
    else toggleMenu(!menuOpen(), true, e.detail === 0); // detail 0 = opened from the keyboard
  }
  const menuOpen = () => $('who-menu') && !$('who-menu').hidden;
  function toggleMenu(open, refocus = true, fromKeyboard = false) {
    const menu = $('who-menu');
    if (!menu || menu.hidden === !open) return;
    menu.hidden = !open;
    $('who-btn').setAttribute('aria-expanded', open);
    if (open && fromKeyboard) $('profile-link').focus();
    else if (refocus) $('who-btn').focus();
  }
  document.addEventListener('pointerdown', (e) => {
    if (menuOpen() && !who.contains(e.target)) toggleMenu(false, false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !menuOpen()) return;
    e.preventDefault(); // this Esc is spent: the album stays open
    toggleMenu(false);
  });
  who.addEventListener('focusout', (e) => {
    if (menuOpen() && e.relatedTarget && !who.contains(e.relatedTarget)) toggleMenu(false, false);
  });

  async function doLogout() {
    const btn = $('logout-btn');
    btn.disabled = true;
    btn.textContent = T('who.saving');
    let r;
    try {
      r = await auth.logout();
    } catch {
      r = { ok: false };
    }
    if (r && r.ok === false) {
      btn.disabled = false;
      btn.textContent = T('who.logout');
      toggleMenu(false, false);
      const choice = await ask({
        icon: '☁️',
        title: T('unsaved.title'),
        text: T('unsaved.text'),
        primary: T('unsaved.stay'),
        secondary: T('unsaved.leave'),
      });
      if (choice !== 'secondary') {
        $('who-btn').focus();
        return;
      }
      try {
        await auth.logout({ force: true });
      } catch {
        /* checked below */
      }
      if (auth.user) {
        KFUI.toast(T('logout.fail'));
        $('who-btn').focus();
        return;
      }
    }
    renderWho();
    if (!auth.user) KFUI.toast(T('logout.done'));
    $('who-btn').focus();
  }

  const ask = askDialog;

  // ---- Login dialog ----
  const dlg = $('login-dialog');
  const dots = $('pin-dots');
  const keys = [...$('keypad').querySelectorAll('button')];
  const lockedUntil = {};
  // mode: which PIN the keypad is for — 'login', or a new player's 'create' / 'confirm'
  let users = [],
    current = null,
    pin = '',
    busy = false,
    direct = false,
    lockTimer = 0,
    loadToken = 0,
    mode = 'login';
  const onPin = () => !$('step-pin').hidden;
  const onNew = () => !$('step-new').hidden;
  function showStep(id) {
    for (const s of ['step-pick', 'step-new', 'step-pin']) $(s).hidden = s !== id;
  }

  function openLogin(user) {
    toggleMenu(false, false);
    direct = !!user;
    draft.name = '';
    draft.mark = MARKS[0];
    draft.color = '';
    signupClosed = '';
    if (!dlg.open) dlg.showModal();
    if (user) showPin(user);
    else showPick();
  }
  function closeLogin() {
    stopLock();
    current = null;
    mode = 'login';
    regToken++;
    dlg.close();
    $('who-btn')?.focus();
  }
  function goBack() {
    if (onPin() && mode === 'confirm') {
      if (!busy) showNewPin(false);
    } // busy: the player is being created
    else if (onPin() && mode === 'create') showNew();
    else if (onNew() || (onPin() && !direct)) showPick();
    else closeLogin();
  }

  async function showPick(message = '') {
    stopLock();
    current = null;
    direct = false;
    mode = 'login';
    showStep('step-pick');
    dlg.setAttribute('aria-labelledby', 'pick-title');
    $('pick-retry').hidden = true;
    $('pick-test-hint').hidden = !KF.TEST_MODE;
    $('pick-text').textContent = T('pick.text');
    $('pick-msg').dataset.kind = message ? 'net' : '';
    $('pick-msg').textContent = message;
    $('players').replaceChildren(
      ...[0, 1].map(() => {
        const s = h('div', { className: 'player skeleton' }, h('i'), h('u'));
        s.setAttribute('aria-hidden', 'true');
        return s;
      }),
    );
    $('play-guest').focus();
    const token = ++loadToken;
    let list;
    try {
      list = await auth.users();
    } catch {
      list = null;
    }
    if (token !== loadToken || !dlg.open || $('step-pick').hidden) return;
    list = Array.isArray(list) ? list : list?.users;
    if (!Array.isArray(list)) {
      $('players').replaceChildren();
      $('pick-msg').dataset.kind = 'net';
      $('pick-msg').textContent = navigator.onLine === false ? T('pick.offline') : T('pick.fail');
      $('pick-retry').hidden = false;
      return;
    }
    users = list;
    if (!users.length && signupClosed) {
      $('players').replaceChildren();
      $('pick-text').textContent = T('pick.empty');
      return;
    }
    if (!users.length) $('pick-text').textContent = T('pick.emptyAdd');
    $('players').replaceChildren(
      ...users.map((u, i) => {
        const kit = h('span', { className: 'kit' }, shirt(u));
        const card = h(
          'button',
          { type: 'button', className: 'player kf-key' },
          ...(i < 9 ? [h('kbd', { textContent: i + 1 })] : []),
          kit,
          h('b', { textContent: u.name }),
        );
        kit.setAttribute('aria-hidden', 'true');
        card.addEventListener('click', () => showPin(u));
        return card;
      }),
      ...(signupClosed ? [] : [addTile()]),
    );
    $('players').firstElementChild.focus();
  }
  function addTile() {
    const plus = h('span', { className: 'add-plus', textContent: '+' });
    plus.setAttribute('aria-hidden', 'true');
    const tile = h(
      'button',
      { type: 'button', className: 'player player-add', id: 'add-player' },
      plus,
      h('b', { textContent: T('pick.add') }),
    );
    tile.addEventListener('click', () => showNew());
    return tile;
  }

  function showPin(u) {
    mode = 'login';
    current = u;
    pinStep(u, T('pin.hiName', { name: u.name }), T('pin.text'), T(direct ? 'pin.other' : 'back'));
    setMsg(direct ? T('pin.again') : '');
    if (lockLeft() > 0) startLock();
    else {
      stopLock();
      setKeys(true);
    }
  }
  // The PIN screen is shared by login and by a new player's "make up a PIN" / "repeat it".
  function pinStep(u, title, text, back, face = avatar(u, 'xl')) {
    pin = '';
    busy = false;
    showStep('step-pin');
    dlg.setAttribute('aria-labelledby', 'pin-title');
    $('pin-face').replaceChildren(face);
    $('pin-title').textContent = title;
    $('pin-text').textContent = text;
    $('pin-back').textContent = back;
    $('pin-steps').hidden = mode === 'login';
    $('pin-test-hint').hidden = !KF.TEST_MODE || mode !== 'login'; // the demo PIN helps only to log in
    drawSteps($('pin-steps'), mode === 'confirm' ? 3 : 2);
    dots.className = 'pin-dots';
    drawDots();
    dots.focus();
  }
  function setMsg(text, kind = '') {
    $('pin-msg').textContent = text;
    $('pin-msg').dataset.kind = kind;
  }
  function drawDots() {
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i < pin.length));
    dots.setAttribute('aria-label', T('pin.dots', { n: pin.length }));
  }
  function setKeys(on) {
    keys.forEach((k) => {
      k.disabled = !on;
    });
  }

  function press(d) {
    if (busy || lockLeft() || pin.length >= 4) return;
    if (dots.classList.contains('is-bad') || $('pin-msg').dataset.kind === 'net') {
      dots.classList.remove('is-bad');
      setMsg('');
    }
    pin += d;
    drawDots();
    if (pin.length === 4) setTimeout(submit, 160); // let the 4th dot show first
  }
  function erase() {
    if (busy || lockLeft()) return;
    pin = pin.slice(0, -1);
    drawDots();
  }

  async function submit() {
    if (mode !== 'login') return submitNew();
    if (busy || pin.length < 4 || lockLeft() || !current) return;
    const user = current;
    busy = true;
    setKeys(false);
    dots.classList.add('is-busy');
    setMsg(T('pin.checking'));
    let r;
    try {
      r = await auth.login(user.id, pin);
    } catch {
      r = { ok: false, error: 'network' };
    }
    if (current !== user) return; // dialog closed or another player chosen meanwhile
    busy = false;
    dots.classList.remove('is-busy');
    pin = '';
    if (r && !r.error && r.ok !== false) return loggedIn(r.user || auth.user || user, r.hasGuestProgress);
    setKeys(true);
    drawDots();
    const err = r?.error;
    if (err === 'bad_pin') {
      dots.classList.remove('is-bad');
      void dots.offsetWidth; // restart the shake
      dots.classList.add('is-bad');
      const left = Number(r.attemptsLeft);
      setMsg(T('pin.bad') + (left > 0 && left <= 2 ? T('pin.left', { n: left }) : ''), 'bad');
    } else if (err === 'locked') {
      lockedUntil[user.id] = Date.now() + (count(r.retryAfter) || 300) * 1000;
      startLock();
    } else if (err === 'no_user') {
      showPick(T('pin.noUser'));
    } else {
      setMsg(navigator.onLine === false ? T('pin.offline') : T('pin.fail'), 'net');
    }
  }

  const lockLeft = () => (current ? Math.max(0, Math.ceil(((lockedUntil[current.id] || 0) - Date.now()) / 1000)) : 0);
  function startLock() {
    stopLock();
    setKeys(false);
    pin = '';
    drawDots();
    const clock = $('pin-clock');
    clock.hidden = false;
    const tick = () => {
      const s = lockLeft();
      if (!s) {
        stopLock();
        setKeys(true);
        setMsg(T('pin.unlocked'));
        return;
      }
      clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      const text = T('pin.locked', { min: Math.ceil(s / 60) });
      if ($('pin-msg').textContent !== text) setMsg(text, 'wait'); // once a minute, so screen readers are not flooded
    };
    tick();
    lockTimer = setInterval(tick, 1000);
  }
  function stopLock() {
    clearInterval(lockTimer);
    $('pin-clock').hidden = true;
  }

  // ---- New player: name + shirt (colour + picture) → make up a PIN → repeat it → KF.auth.register ----
  // The full shirt editor is on the profile page; here a plain shirt in one colour.
  const MARKS = KFKit.MARKS;
  const COLORS = /** @type {KFKitColor[]} */ (Object.keys(KFKit.COLORS));
  const draft = { name: '', mark: MARKS[0], color: /** @type {KFKitColor | ''} */ ('') };
  const draftKit = () =>
    /** @type {KFKit} */ ({ pattern: 'plain', c1: draft.color || 'blue', c2: draft.color || 'blue', mark: draft.mark });
  const draftUser = () => ({ name: draft.name, avatar: KFKit.format(draftKit()) });
  let firstPin = '',
    regToken = 0,
    signupClosed = '';
  const TAKEN = T('new.taken');
  const BAD_NAME = T('new.badName');
  // Same rule as the server: letters, spaces, hyphens and apostrophes (Мар'яна), at least one letter.
  const cleanName = (s) => s.normalize('NFC').replace(/['’]/g, 'ʼ').replace(/\s+/g, ' ').trim(); // same as the server
  const nameOk = (s) => /^[\p{L} '’ʼ-]{1,30}$/u.test(s) && /\p{L}/u.test(s);
  const sameName = (a, b) => cleanName(String(a)).toLocaleLowerCase('uk') === b.toLocaleLowerCase('uk');
  // First colour = the one an old-style avatar of the next id would get (SQLite: max + 1), as before shirts.
  const firstColor = () => KFKit.legacyColor({ id: users.reduce((m, u) => Math.max(m, parseInt(u.id, 10) || 0), 0) + 1 });
  const nameInput = $('new-name');
  const avatarBtns = MARKS.map((a, i) => {
    const b = h('button', { type: 'button', className: 'kf-key', textContent: a });
    b.setAttribute('role', 'radio');
    b.addEventListener('click', () => pickAvatar(i));
    return b;
  });
  $('new-avatars').append(...avatarBtns);
  const colorBtns = COLORS.map((c, i) => {
    const b = h('button', { type: 'button', className: 'swatch' });
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', T(`color.${c}`));
    b.dataset.color = c;
    b.style.setProperty('--sw', KFKit.COLORS[c]);
    b.addEventListener('click', () => pickColor(i));
    return b;
  });
  $('new-colors').append(...colorBtns);

  function drawSteps(el, at) {
    el.replaceChildren(...[1, 2, 3].map((n) => h('i', { className: n <= at ? 'on' : '' })));
    el.setAttribute('aria-label', T('new.step', { n: at }));
  }
  function showNew(hint = '') {
    mode = 'login';
    current = null;
    firstPin = '';
    busy = false;
    stopLock();
    showStep('step-new');
    dlg.setAttribute('aria-labelledby', 'new-title');
    drawSteps($('step-new').querySelector('.new-steps'), 1);
    nameInput.value = draft.name;
    if (!draft.color) draft.color = firstColor();
    drawAvatars();
    drawPreview();
    setHint(hint);
    nameInput.focus();
    nameInput.setSelectionRange(nameInput.value.length, nameInput.value.length); // caret at the end: «додай першу літеру прізвища»
  }
  function setHint(text) {
    $('new-hint').textContent = text;
    nameInput.setAttribute('aria-invalid', String(!!text));
  }
  function drawPreview(pop = false) {
    const name = cleanName(nameInput.value);
    const card = $('new-card');
    $('new-kit').replaceChildren(KFKit.svg(draftKit()));
    $('new-card-name').textContent = name || T('new.placeholder');
    $('new-card-name').classList.toggle('empty', !name);
    if (pop) {
      card.classList.remove('pop');
      void card.offsetWidth;
      card.classList.add('pop');
    }
  }
  function drawAvatars() {
    const check = (b, on) => {
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    };
    avatarBtns.forEach((b) => check(b, b.textContent === draft.mark));
    colorBtns.forEach((b) => check(b, b.dataset.color === draft.color));
  }
  function pickAvatar(i, focus = false) {
    draft.mark = MARKS[i];
    drawAvatars();
    drawPreview(true);
    if (focus) avatarBtns[i].focus();
  }
  function pickColor(i, focus = false) {
    draft.color = COLORS[i];
    drawAvatars();
    drawPreview(true);
    if (focus) colorBtns[i].focus();
  }
  function nameNext() {
    const name = cleanName(nameInput.value);
    nameInput.value = draft.name = name;
    drawPreview();
    if (!name) return showNew(T('new.empty'));
    if (!nameOk(name)) return showNew(BAD_NAME);
    if (users.some((u) => sameName(u.name, name))) return showNew(TAKEN); // save typing two PINs for nothing
    showNewPin(false);
  }
  function showNewPin(confirm, msg = '') {
    mode = confirm ? 'confirm' : 'create';
    if (!confirm) firstPin = '';
    const face = avatar(draftUser(), 'xl');
    pinStep(draft, T(confirm ? 'new.repeat' : 'new.create'), T(confirm ? 'new.repeatText' : 'new.createText'), T('back'), face);
    stopLock();
    setKeys(true);
    setMsg(msg, msg ? 'bad' : '');
  }

  async function submitNew() {
    if (busy || pin.length < 4) return;
    if (mode === 'create') {
      firstPin = pin;
      return showNewPin(true);
    }
    if (pin !== firstPin) {
      showNewPin(false, T('new.mismatch'));
      dots.classList.add('is-bad');
      return;
    }
    busy = true;
    setKeys(false);
    dots.classList.add('is-busy');
    setMsg(T('new.busy'));
    const token = ++regToken;
    let r;
    try {
      r = typeof auth.register === 'function' ? await auth.register(draft.name, pin, draftUser().avatar) : { ok: false, error: 'network' };
    } catch {
      r = { ok: false, error: 'network' };
    }
    const ok = r && !r.error && r.ok !== false;
    if (token !== regToken) {
      if (ok) KFUI.toast(T('new.welcome', { name: draft.name }));
      return;
    } // dialog was closed meanwhile
    busy = false;
    dots.classList.remove('is-busy');
    pin = '';
    if (ok) return loggedIn(r.user || auth.user || draft, r.hasGuestProgress, true);
    const err = r?.error;
    if (err === 'name_taken') return showNew(TAKEN);
    if (err === 'bad_name') return showNew(BAD_NAME);
    const stop = {
      too_many: T('new.tooMany'),
      full: T('new.full'),
      test_mode: T('new.testMode'),
    }[err];
    if (stop) {
      signupClosed = err;
      return showPick(stop);
    }
    // Network: stay on "repeat the PIN" — typing it again is the retry.
    setKeys(true);
    drawDots();
    setMsg(navigator.onLine === false ? T('new.offline') : T('new.fail'), 'net');
  }

  async function loggedIn(user, guestHint, isNew = false) {
    dots.classList.add('is-ok');
    [...dots.children].forEach((d) => d.classList.add('on'));
    setMsg(T(isNew ? 'new.done' : 'login.done'), 'ok');
    await wait(isNew ? 700 : 500);
    current = null;
    mode = 'login';
    dlg.close();
    renderWho();
    $('who-btn').focus();
    if (isNew) {
      KFUI.toast(T('new.welcome', { name: user.name }));
      KFUI.confetti();
    } else KFUI.toast(T('login.hello', { name: user.name }));
    await offerGuestMerge(user, guestHint);
  }

  async function offerGuestMerge(user, guestHint) {
    let has = guestHint;
    if (has === undefined)
      try {
        has = await auth.hasGuestProgress();
      } catch {
        return;
      }
    if (!has) return;
    let g = typeof has === 'object' ? has : null;
    if (!g)
      try {
        g = JSON.parse(localStorage.getItem('kf-progress-v1'));
      } catch {
        g = null;
      }
    const coins = count(g?.coins);
    // older guest data may still carry emoji stickers (kf.js converts them to cards on load)
    const cards =
      Object.keys(g?.cards || {}).length || (typeof g?.stickers === 'number' ? count(g.stickers) : Object.keys(g?.stickers || {}).length);
    const parts = [coins && T('nCoins', { n: coins }), cards && T('nCards', { n: cards })].filter(Boolean);
    const choice = await ask({
      icon: '🎒',
      title: T('merge.title'),
      text: T('merge.text', { parts: parts.join(', '), name: user.name }),
      primary: T('merge.yes'),
      secondary: T('no'),
    });
    $('who-btn').focus();
    if (choice !== 'primary') return;
    try {
      if ((await auth.adoptGuest()) === false) throw new Error('not adopted');
      KFUI.toast(T('merge.done', { name: user.name }));
      KFUI.confetti();
    } catch {
      KFUI.toast(T('merge.fail'));
    }
  }

  keys.forEach((k) => k.addEventListener('click', () => (k.dataset.digit ? press(k.dataset.digit) : erase())));
  $('pin-back').addEventListener('click', () => (mode === 'login' ? showPick() : goBack()));
  $('pin-close').addEventListener('click', closeLogin);
  $('login-close').addEventListener('click', closeLogin);
  $('new-back').addEventListener('click', () => showPick());
  $('new-close').addEventListener('click', closeLogin);
  $('new-next').addEventListener('click', nameNext);
  nameInput.addEventListener('input', () => {
    const name = cleanName(nameInput.value);
    draft.name = name;
    setHint(name && !nameOk(name) ? BAD_NAME : '');
    drawPreview();
  });
  // Arrow keys in the two radio grids (pictures, colours).
  const gridKeys = (id, n, at, pick) =>
    $(id).addEventListener('keydown', (e) => {
      const cols = getComputedStyle($(id)).gridTemplateColumns.split(' ').length;
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
      if (!step) return;
      e.preventDefault();
      pick((at() + step + n) % n, true);
    });
  gridKeys('new-avatars', MARKS.length, () => MARKS.indexOf(draft.mark), pickAvatar);
  gridKeys('new-colors', COLORS.length, () => COLORS.indexOf(/** @type {KFKitColor} */ (draft.color)), pickColor);
  $('play-guest').addEventListener('click', closeLogin);
  $('retry-users').addEventListener('click', () => showPick());
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    goBack();
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      goBack();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (onPin()) {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        press(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        erase();
      } else if (e.key === 'Enter' && !e.target.matches('.login-top button')) {
        e.preventDefault();
        submit();
      }
      return;
    }
    if (onNew()) {
      if (e.key === 'Enter' && !e.target.matches('.login-top button')) {
        e.preventDefault();
        nameNext();
      }
      return;
    }
    const cards = [...$('players').querySelectorAll('.player:not(.skeleton)')];
    const players = cards.filter((c) => c.id !== 'add-player');
    if (/^[1-9]$/.test(e.key) && players[e.key - 1]) {
      e.preventDefault();
      players[e.key - 1].click();
      return;
    }
    if ((e.key === '+' || e.code === 'NumpadAdd' || e.code === 'KeyN') && $('add-player')) {
      e.preventDefault();
      showNew();
      return;
    }
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    const at = cards.indexOf(document.activeElement);
    if (step && cards.length) {
      e.preventDefault();
      cards[at < 0 ? 0 : (at + step + cards.length) % cards.length].focus();
    }
  });

  KF.on('auth', renderWho);
  renderWho();
  // The player button of the school: the same choices as the chip in the header, in one small dialog.
  if (window.KFCatalog)
    KFCatalog.player = async () => {
      if (!auth.user) return openLogin();
      if (auth.status === 'expired') return openLogin(auth.user);
      const choice = await ask({
        icon: '👕',
        title: auth.user.name,
        text: T('who.now'),
        primary: T('who.profile').replace(/^\S+ /, ''),
        secondary: T('who.other'),
      });
      if (choice === 'primary') location.href = 'profile/';
      if (choice !== 'secondary') return;
      await doLogout();
      if (!auth.user) openLogin();
    };
  // ../#login (the profile page's «sign in» button): open the login dialog once.
  if (location.hash === '#login') {
    history.replaceState(null, '', location.pathname + location.search);
    if (!auth.user) openLogin();
    else if (auth.status === 'expired') openLogin(auth.user);
  }
})();

// What's new (shared/news.js via KF.news()): shown once per player, never on top of another dialog.
// Waits for the first sync of a logged-in player (status 'pending', at most 4 s) so news seen on another device stay hidden.
(() => {
  const nd = /** @type {HTMLDialogElement} */ (document.getElementById('news-dialog'));
  const list = document.getElementById('news-list');
  const ok = document.getElementById('news-ok');
  if (!nd || !KF.news) return;
  const WAIT = 4000;
  let want = true; // this player's news still has to be decided
  let deadline = Date.now() + WAIT;
  let timer = 0;
  let who = KF.auth.user?.id ?? null;
  /** @type {string[]} */
  let shown = [];
  let lockY = 0;

  const otherOpen = () => [...document.querySelectorAll('dialog[open]')].some((d) => d !== nd);
  function check() {
    clearTimeout(timer);
    if (!want || nd.open || otherOpen() || Intro.hold) return; // a closing dialog (or the exchanger's release) calls check() again
    if (KF.auth.status === 'pending' && Date.now() < deadline) {
      timer = setTimeout(check, deadline - Date.now() + 20);
      return;
    }
    want = false;
    const items = KF.news();
    if (items.length) open(items);
  }

  /** @param {KFNewsItem[]} items */
  function open(items) {
    shown = items.map((n) => n.id);
    list.replaceChildren(
      ...items.map((n, i) => {
        const el = document.createElement(n.href ? 'a' : 'div');
        el.className = 'news-item';
        el.dataset.id = n.id;
        el.style.setProperty('--i', String(i));
        if (n.href) el.setAttribute('href', n.href);
        const icon = Object.assign(document.createElement('span'), { className: 'news-icon', textContent: n.icon });
        icon.setAttribute('aria-hidden', 'true');
        el.append(icon, Object.assign(document.createElement('b'), { textContent: n.title }));
        el.append(Object.assign(document.createElement('p'), { textContent: n.text }));
        if (n.href) {
          el.append(
            Object.assign(document.createElement('span'), { className: 'news-go', textContent: T(n.game ? 'news.play' : 'news.open') }),
          );
          const key = Object.assign(document.createElement('kbd'), { textContent: String(i + 1) });
          key.setAttribute('aria-hidden', 'true');
          el.append(key);
        }
        return el;
      }),
    );
    lock(true);
    nd.showModal();
    // keyboard + mouse: the button, ready for Enter; touch: no focus ring at all (Enter still works from the dialog)
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) ok.focus();
    else nd.focus();
  }

  // iOS Safari scrolls the page behind a modal dialog: pin the body while it is open.
  function lock(on) {
    const b = document.body.style;
    if (on) {
      lockY = scrollY;
      const gap = innerWidth - document.documentElement.clientWidth; // keep the width when the scrollbar goes away
      Object.assign(b, { position: 'fixed', top: `-${lockY}px`, left: '0', right: '0', paddingRight: gap > 0 ? `${gap}px` : '' });
      return;
    }
    if (b.position !== 'fixed') return;
    b.position = b.top = b.left = b.right = b.paddingRight = '';
    const html = document.documentElement.style;
    html.scrollBehavior = 'auto'; // no smooth scroll back to where the page was
    scrollTo(0, lockY);
    html.scrollBehavior = '';
  }

  // Every way out marks the shown news as seen first.
  function finish() {
    if (shown.length) KF.seeNews(shown);
    shown = [];
    lock(false);
    if (nd.open) nd.close();
  }

  ok.addEventListener('click', finish);
  list.addEventListener('click', (e) => {
    const a = /** @type {HTMLAnchorElement | null} */ (/** @type {Element} */ (e.target).closest('a.news-item'));
    if (!a) return;
    const href = a.getAttribute('href');
    finish();
    if (!href.startsWith('#')) return; // a game: the link navigates
    e.preventDefault();
    if (location.hash === href)
      dispatchEvent(new Event('hashchange')); // the album listens to hashchange
    else location.hash = href;
  });
  nd.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = /** @type {Element} */ (e.target);
    if (e.key === 'Escape') {
      e.preventDefault();
      finish();
    } else if (e.key === 'Enter' && !target.closest?.('a')) {
      e.preventDefault();
      ok.click();
    } else if (/^[1-4]$/.test(e.key)) {
      const item = list.children[Number(e.key) - 1];
      if (item instanceof HTMLAnchorElement) {
        e.preventDefault();
        item.click();
      }
    }
  });
  nd.addEventListener('cancel', finish); // Esc / the system back gesture
  nd.addEventListener('close', finish);

  Intro.release = check;
  for (const d of document.querySelectorAll('dialog')) if (d !== nd) d.addEventListener('close', () => setTimeout(check, 120)); // a login can be followed by the merge question
  KF.on('auth', ({ user }) => {
    const id = user?.id ?? null;
    if (id !== who) {
      who = id;
      want = true;
      deadline = Date.now() + WAIT;
    }
    if (want) check();
  });
  check();
})();

// No old version in an app or a tab that stays open for days: back after a while, the page asks the Worker for the version (shared/site.js) and starts again when a newer one is out. Only this page: never in a game.
(() => {
  const AWAY = 10 * 60 * 1000;
  const version = window.KF_SITE?.version;
  let left = 0;
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) {
      left = Date.now();
      return;
    }
    if (!version || !left || Date.now() - left < AWAY) return;
    try {
      const site = await (await fetch('shared/site.js', { cache: 'no-store' })).text();
      const newer = site.match(/version: '([\w-]+)'/)?.[1];
      if (newer && newer !== version && !document.hidden && !document.querySelector('dialog[open]')) location.reload();
    } catch {} // offline: the next time
  });
})();

// The school takes over as the first view. Any trouble on the way (a module that does not load, an error, 6 s of silence): the list.
if (KF.HOME_ON) {
  const page = document.documentElement;
  page.dataset.home ||= 'wait';
  let decided = false;
  const showList = (/** @type {unknown} */ reason) => {
    if (decided) return;
    decided = true;
    console.warn('The school did not open, here is the list:', reason);
    document.getElementById('school')?.remove();
    delete page.dataset.home;
    KFCatalog.buildAlbums();
  };
  const slow = setTimeout(() => showList('too slow'), 6000);
  import('./home/main.js')
    .then((home) => home.start(() => !decided))
    .then(() => {
      decided = true;
    }, showList)
    .finally(() => clearTimeout(slow));
}
