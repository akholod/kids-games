'use strict';
// Player profile: FIFA-style card with stats, the pupil's look (KF.setLook), shirt editor and shop of club shirts (KFKit, KF.acquireClub),
// rename and PIN change (KF.auth). Guests try everything on; saving and shopping lead to «sign in» (../#login = the catalog's login dialog).
// #look in the address opens the look first. The pupil is drawn by the module look.js; without it only the pictures of the pupil are missing.
(() => {
  const plural = (n, one, few, many) =>
    n % 10 === 1 && n % 100 !== 11 ? one : [2, 3, 4].includes(n % 10) && !(n % 100 >= 12 && n % 100 <= 14) ? few : many;
  const es2 = (n, one, many) => (n === 1 ? one : many);
  const T = KF.i18n({
    uk: {
      title: 'Мій профіль — Keeper Fun Games',
      coins: 'Монети',
      h1: 'Мій профіль',
      pos: 'ВОР',
      'tier.bronze': 'Бронза',
      'tier.silver': 'Срібло',
      'tier.gold': 'Золото',
      guest: 'Гість',
      card: ({ name, ovr }) => `Картка гравця ${name}, рейтинг ${ovr}`,
      'abbr.math': 'МАТ',
      'abbr.english': 'АНГ',
      'abbr.fun': 'ФУТ',
      'abbr.sociales': 'СВІТ',
      'abbr.ukrainian': 'УКР',
      'abbr.lengua': 'ІСП',
      'stat.games': 'Матчі',
      'stat.goals': 'Голи',
      'stat.best': 'Найкраща серія',
      'stat.days': 'Днів поспіль',
      'stat.coins': 'Монети',
      'stat.album': 'Альбом',
      'stat.awards': 'Досягнення',
      tip: 'Рейтинг росте з кожним матчем 📈',
      'test.unlock': '🔓 Тест: відкрити всі особливі та призові футболки',
      tabs: 'Що змінити',
      'tab.look': 'Вигляд',
      'tab.kit': 'Футболка',
      'tab.name': 'Імʼя',
      'look.mirror': 'Дзеркало: твій вигляд',
      'look.hair': 'Зачіска',
      'look.color': 'Колір волосся',
      'look.skin': 'Колір шкіри',
      'look.glasses': 'Окуляри',
      'look.undo': 'Як було',
      'look.saved': '✓ Збережено. Такий вигляд і в школі!',
      'look.guest': 'Гарно! Щоб зберегти, увійди або створи гравця.',
      'hair.short': 'Коротка',
      'hair.spiky': 'Їжачок',
      'hair.curly': 'Кучері',
      'hair.buzz': 'Дуже коротка',
      'hair.bob': 'Каре',
      'hair.long': 'Довга',
      'hair.tail': 'Хвостик',
      'hair.braids': 'Кіски',
      'hc.black': 'Чорний',
      'hc.brown': 'Темно-каштановий',
      'hc.chestnut': 'Каштановий',
      'hc.blond': 'Золотавий',
      'hc.ginger': 'Рудий',
      'hc.fair': 'Білявий',
      'hc.blue': 'Синій',
      'hc.pink': 'Рожевий',
      'skin.tone': 'Тон {n}',
      'glasses.no': 'Без окулярів',
      'glasses.yes': 'В окулярах',
      shelves: 'Де шукати футболку',
      'shelf.own': 'Свій дизайн',
      'shelf.laliga': 'Ла Ліга',
      'shelf.segunda': 'Сегунда',
      'shelf.premier': 'Прем’єр-ліга',
      'shelf.count': '{n} з {total}',
      'club.free1': 'Одна футболка в подарунок!',
      'club.free2': 'Приміряй різні й обери ту саму.',
      'tag.on': '✓ На тобі',
      'tag.mine': 'Моя',
      'tag.free': '🎁 На вибір',
      'tag.buy': '{price} 🪙',
      'tag.prize': '🏆 {n} / {total}',
      'say.on': 'зараз на тобі',
      'say.mine': 'твоя',
      'say.free': 'можна взяти в подарунок',
      'say.buy': 'коштує {price} монет',
      'say.prize': 'приз',
      'bar.design': 'Свій дизайн',
      'bar.free': 'Можна взяти в подарунок. Звичайна ціна: {price} 🪙',
      'bar.buy': 'Ціна: {price} 🪙. У тебе {coins} 🪙',
      'bar.poor': 'Ціна: {price} 🪙. Не вистачає {n} 🪙',
      'bar.price': 'Ціна: {price} 🪙',
      'bar.guest': 'Щоб зберегти, увійди або створи гравця.',
      'go.free': 'Обрати безкоштовно',
      'go.buy': 'Купити за {price} 🪙',
      'go.earn': 'Заробити монети',
      'go.login': 'Увійти',
      'goal.days-3': ({ n, now }) => (now ? `Приз: грай ще ${n} ${plural(n, 'день', 'дні', 'днів')} поспіль` : 'Приз: грай 3 дні поспіль'),
      'goal.answers': ({ n }) => `Приз: ще ${n} ${plural(n, 'правильна відповідь', 'правильні відповіді', 'правильних відповідей')}`,
      'goal.games-10': ({ n }) => `Приз: ще ${n} ${plural(n, 'матч', 'матчі', 'матчів')}`,
      'goal.streak-15': ({ now }) => `Приз: 15 правильних відповідей поспіль. Твій рекорд: ${now}`,
      'goal.album-50': ({ n }) =>
        `Приз: ще ${n} ${plural(n, 'різна картка футболіста', 'різні картки футболістів', 'різних карток футболістів')}`,
      'goal.other': 'Приз за досягнення «{title}»',
      'shop.free.title': '{name}: беремо в подарунок?',
      'shop.free.text': 'Подарунок лише один, і поміняти його потім не можна. Футболка буде твоя назавжди.',
      'shop.free.yes': 'Так, беру цю!',
      'shop.buy.title': 'Купити футболку {name}?',
      'shop.buy.text': 'Вона буде твоя назавжди.',
      'shop.no': 'Ще подумаю',
      'shop.now': 'Зараз',
      'shop.price': 'Ціна',
      'shop.left': 'Залишиться',
      'shop.busy': 'Хвилинку…',
      'shop.won': 'Ура! {name}: футболка твоя!',
      'shop.won.free': 'Це твій подарунок. Одягнемо?',
      'shop.won.buy': 'У тебе залишилося {coins} 🪙. Одягнемо?',
      'shop.had': 'Ця футболка вже твоя. Монети не витрачено.',
      'shop.wear': 'Одягнути зараз',
      'shop.later': 'Потім',
      'shop.wearBad': 'Футболка твоя, але одягнути її не вийшло.',
      'shop.ok': 'Зрозуміло',
      'shop.retry': 'Спробувати ще',
      'shop.reload': 'Оновити сторінку',
      'shop.oops': 'Ой, не вийшло',
      'shop.e.auth': 'Щоб узяти футболку, увійди ще раз.',
      'shop.e.offline': '📶 Потрібен інтернет. Твої монети на місці. Спробуй ще раз.',
      'shop.e.unsafe': 'У цьому браузері магазин не працює. Відкрий гру в іншому або онови цей.',
      'shop.e.conflict': 'Прогрес щойно оновився. Перевір і натисни ще раз.',
      'shop.e.insufficient_coins': 'Не вистачає {n} 🪙. Зіграй матч і повертайся!',
      'shop.e.free_used': 'Подарунок уже обрано. Цю футболку можна купити за монети.',
      'shop.e.price_changed': 'Ціна змінилася. Подивись на нову.',
      'shop.e.price_old': 'Ціна змінилася. Онови сторінку, щоб побачити нову.',
      'shop.e.other': 'Щось пішло не так. Твої монети на місці. Спробуй трохи згодом.',
      'ed.pattern': 'Візерунок',
      'ed.specials': 'Особливі футболки',
      'ed.specialsCount': 'відкрито {n} з {total}',
      'ed.c1': 'Основний колір',
      'ed.c2': 'Другий колір',
      'ed.c2.plain': 'Комір і рукави',
      'ed.c2.stripes': 'Колір смуг',
      'ed.c2.hoops': 'Колір смуг',
      'ed.c2.halves': 'Друга половина',
      'ed.c2.sash': 'Колір стрічки',
      'ed.c2.checker': 'Колір клітинок',
      'ed.c2.retro': 'Комір і смужки',
      'ed.fixed': 'У цієї футболки свої кольори ✨',
      'ed.chest': 'На грудях',
      'ed.picture': 'Картинка',
      'ed.number': 'Номер',
      'ed.numLabel': 'Номер на футболці',
      'ed.less': 'Менше',
      'ed.more': 'Більше',
      'ed.numTip': 'Набери 1 або 2 цифри: від 1 до 99',
      'ed.save': 'Зберегти футболку',
      'ed.wear': 'Одягнути',
      'ed.undo': 'Скасувати',
      'ed.saving': 'Зберігаю…',
      'ed.saved': 'Готово! Нова футболка вже на тобі ⚽',
      'ed.unsaved': 'Футболку ще не збережено. Натисни «Зберегти футболку» або Esc ще раз, щоб вийти.',
      'pat.plain': 'Однотонна',
      'pat.stripes': 'Смуги',
      'pat.hoops': 'Поперечні смуги',
      'pat.halves': 'Половинки',
      'pat.sash': 'Стрічка',
      'pat.checker': 'Шахівниця',
      'pat.fire': 'Вогонь',
      'pat.retro': 'Ретро',
      'pat.keeper': 'Стіна',
      'pat.lightning': 'Блискавка',
      'pat.abc': 'ABC',
      'pat.math': 'Математик',
      'pat.world': 'Планета',
      'pat.galaxy': 'Галактика',
      'pat.champion': 'Чемпіон',
      'pat.new': 'Нова футболка',
      'lock.soon': 'Скоро',
      'lock.aria': '{name}: закрито. Відкриє досягнення «{title}»',
      'lock.ariaSoon': '{name}: закрито',
      'lock.text': '🔒 «{name}»: отримай досягнення {icon} «{title}» ({desc}).',
      'lock.unknown': '🔒 «{name}» відкриється за нове досягнення. Скоро!',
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
      'name.title': 'Змінити імʼя',
      'name.now': 'Зараз тебе звати {name}.',
      'name.label': 'Нове імʼя',
      'name.placeholder': 'Твоє нове імʼя',
      'name.rules': 'Тільки літери, пробіл, дефіс або апостроф, до 30 знаків.',
      'name.pin': 'Твій PIN',
      'name.save': 'Змінити імʼя',
      'name.empty': 'Напиши нове імʼя 🙂',
      'name.bad': 'Тільки літери, пробіл, дефіс або апостроф, до 30 знаків.',
      'name.same': 'Це вже твоє імʼя 🙂',
      'name.taken': 'Таке імʼя вже є. Додай першу літеру прізвища або обери інше.',
      'name.done': 'Готово! Тепер тебе звати {name} ⚽',
      'pin.title': 'Змінити PIN',
      'pin.text': 'Інші пристрої залишаться в грі.',
      'pin.old': 'Старий PIN',
      'pin.new': 'Новий PIN',
      'pin.again': 'Новий ще раз',
      'pin.save': 'Змінити PIN',
      'pin.erase': 'Стерти',
      'pin.box': '{label}: введено {n} з 4',
      'pin.needOld': 'Спершу введи старий PIN: 4 цифри 🙂',
      'pin.needNew': 'Придумай новий PIN: 4 цифри 🙂',
      'pin.needAgain': 'Набери новий PIN ще раз 🙂',
      'pin.mismatch': 'Новий PIN і повтор не збігаються. Набери ще раз 🙂',
      'pin.sameAsOld': 'Новий PIN такий самий, як старий. Придумай інший 🙂',
      'pin.done': 'PIN змінено! Запамʼятай новий 🔑 На інших пристроях ти й далі в грі.',
      busy: 'Зберігаю…',
      'err.badPin': 'Не той PIN, спробуй ще 🙂',
      'err.left': ' Залишилось спроб: {n}.',
      'err.locked': 'Багато спроб підряд. Зачекай {min} хв і спробуй ще ⏳',
      'err.pinFormat': 'PIN — це 4 цифри.',
      'err.auth': 'Щоб зберегти, треба знову ввести PIN.',
      'err.authLink': 'Увійти',
      'err.offline': '📶 Немає інтернету. Перевір Wi‑Fi і спробуй ще раз.',
      'err.net': '📶 Не вдалося зʼєднатися. Спробуй ще раз трохи згодом.',
      'err.shirt': 'Ця футболка ще не твоя. Обери її на полиці або одягни іншу 🙂',
      'err.avatar': 'Таку футболку не вдалося зберегти. Обери іншу 🙂',
      'err.test': 'У тест-режимі це не зберігається.',
      'guest.title': 'Приміряй усе!',
      'guest.text': 'Міряй футболки й зачіски просто зараз. Щоб зберегти, увійди.',
      'guest.btn': '⚽ Увійди або створи гравця',
      nGames: ({ n }) => `${n} ${plural(n, 'матч', 'матчі', 'матчів')}`,
    },
    es: {
      title: 'Mi perfil — Keeper Fun Games',
      coins: 'Monedas',
      h1: 'Mi perfil',
      pos: 'POR',
      'tier.bronze': 'Bronce',
      'tier.silver': 'Plata',
      'tier.gold': 'Oro',
      guest: 'Invitado',
      card: ({ name, ovr }) => `Carta de ${name}, media ${ovr}`,
      'abbr.math': 'MAT',
      'abbr.english': 'ING',
      'abbr.fun': 'FÚT',
      'abbr.sociales': 'CIE',
      'abbr.ukrainian': 'UCR',
      'abbr.lengua': 'LEN',
      'stat.games': 'Partidos',
      'stat.goals': 'Goles',
      'stat.best': 'Mejor racha',
      'stat.days': 'Días seguidos',
      'stat.coins': 'Monedas',
      'stat.album': 'Álbum',
      'stat.awards': 'Logros',
      tip: 'Tu media sube con cada partido 📈',
      'test.unlock': '🔓 Prueba: desbloquear las camisetas especiales y los premios',
      tabs: 'Qué cambiar',
      'tab.look': 'Aspecto',
      'tab.kit': 'Camiseta',
      'tab.name': 'Nombre',
      'look.mirror': 'Espejo: así te ves',
      'look.hair': 'Peinado',
      'look.color': 'Color del pelo',
      'look.skin': 'Color de piel',
      'look.glasses': 'Gafas',
      'look.undo': 'Como antes',
      'look.saved': '✓ Guardado. ¡Así te ves también en el cole!',
      'look.guest': '¡Qué bien! Para guardarlo, entra o crea tu jugador.',
      'hair.short': 'Corto',
      'hair.spiky': 'De punta',
      'hair.curly': 'Rizado',
      'hair.buzz': 'Muy corto',
      'hair.bob': 'Media melena',
      'hair.long': 'Largo',
      'hair.tail': 'Coleta',
      'hair.braids': 'Trenzas',
      'hc.black': 'Negro',
      'hc.brown': 'Castaño oscuro',
      'hc.chestnut': 'Castaño',
      'hc.blond': 'Dorado',
      'hc.ginger': 'Pelirrojo',
      'hc.fair': 'Rubio claro',
      'hc.blue': 'Azul',
      'hc.pink': 'Rosa',
      'skin.tone': 'Tono {n}',
      'glasses.no': 'Sin gafas',
      'glasses.yes': 'Con gafas',
      shelves: 'Dónde buscar la camiseta',
      'shelf.own': 'Mi diseño',
      'shelf.laliga': 'La Liga',
      'shelf.segunda': 'Segunda',
      'shelf.premier': 'Premier League',
      'shelf.count': '{n} de {total}',
      'club.free1': '¡Una camiseta de regalo!',
      'club.free2': 'Pruébate varias y elige la tuya.',
      'tag.on': '✓ Puesta',
      'tag.mine': 'Mía',
      'tag.free': '🎁 A elegir',
      'tag.buy': '{price} 🪙',
      'tag.prize': '🏆 {n} / {total}',
      'say.on': 'la llevas puesta',
      'say.mine': 'es tuya',
      'say.free': 'puede ser tu regalo',
      'say.buy': 'cuesta {price} monedas',
      'say.prize': 'premio',
      'bar.design': 'Mi diseño',
      'bar.free': 'Puede ser tu regalo. Precio normal: {price} 🪙',
      'bar.buy': 'Precio: {price} 🪙. Tienes {coins} 🪙',
      'bar.poor': 'Precio: {price} 🪙. Te faltan {n} 🪙',
      'bar.price': 'Precio: {price} 🪙',
      'bar.guest': 'Para guardarla, entra o crea tu jugador.',
      'go.free': 'Elegir gratis',
      'go.buy': 'Comprar por {price} 🪙',
      'go.earn': 'Ganar monedas',
      'go.login': 'Entrar',
      'goal.days-3': ({ n, now }) => (now ? `Premio: juega ${n} ${es2(n, 'día', 'días')} seguidos más` : 'Premio: juega 3 días seguidos'),
      'goal.answers': ({ n }) => `Premio: ${n} ${es2(n, 'respuesta correcta', 'respuestas correctas')} más`,
      'goal.games-10': ({ n }) => `Premio: ${n} ${es2(n, 'partido', 'partidos')} más`,
      'goal.streak-15': ({ now }) => `Premio: 15 respuestas correctas seguidas. Tu récord: ${now}`,
      'goal.album-50': ({ n }) => `Premio: ${n} ${es2(n, 'carta distinta', 'cartas distintas')} de futbolistas más`,
      'goal.other': 'Premio por el logro «{title}»',
      'shop.free.title': '{name}: ¿la eliges de regalo?',
      'shop.free.text': 'Solo hay un regalo y después no se puede cambiar. La camiseta será tuya para siempre.',
      'shop.free.yes': '¡Sí, quiero esta!',
      'shop.buy.title': '¿Comprar la camiseta {name}?',
      'shop.buy.text': 'Será tuya para siempre.',
      'shop.no': 'Me lo pienso',
      'shop.now': 'Ahora',
      'shop.price': 'Precio',
      'shop.left': 'Te quedan',
      'shop.busy': 'Un momento…',
      'shop.won': '¡Bien! {name}: ¡la camiseta es tuya!',
      'shop.won.free': 'Es tu regalo. ¿Te la pones?',
      'shop.won.buy': 'Te quedan {coins} 🪙. ¿Te la pones?',
      'shop.had': 'Esta camiseta ya es tuya. No has gastado monedas.',
      'shop.wear': 'Ponérmela ahora',
      'shop.later': 'Después',
      'shop.wearBad': 'La camiseta es tuya, pero no te la has podido poner.',
      'shop.ok': 'Vale',
      'shop.retry': 'Probar otra vez',
      'shop.reload': 'Recargar la página',
      'shop.oops': 'Vaya, no ha salido',
      'shop.e.auth': 'Para llevarte la camiseta, entra otra vez.',
      'shop.e.offline': '📶 Hace falta internet. Tus monedas siguen ahí. Prueba otra vez.',
      'shop.e.unsafe': 'La tienda no funciona en este navegador. Usa otro o actualiza este.',
      'shop.e.conflict': 'Tu progreso se acaba de actualizar. Míralo y pulsa otra vez.',
      'shop.e.insufficient_coins': 'Te faltan {n} 🪙. ¡Juega un partido y vuelve!',
      'shop.e.free_used': 'Ya has elegido tu regalo. Esta camiseta se compra con monedas.',
      'shop.e.price_changed': 'El precio ha cambiado. Mira el nuevo.',
      'shop.e.price_old': 'El precio ha cambiado. Recarga la página para ver el nuevo.',
      'shop.e.other': 'Algo ha ido mal. Tus monedas siguen ahí. Prueba dentro de un rato.',
      'ed.pattern': 'Diseño',
      'ed.specials': 'Camisetas especiales',
      'ed.specialsCount': 'tienes {n} de {total}',
      'ed.c1': 'Color principal',
      'ed.c2': 'Segundo color',
      'ed.c2.plain': 'Cuello y mangas',
      'ed.c2.stripes': 'Color de las rayas',
      'ed.c2.hoops': 'Color de las franjas',
      'ed.c2.halves': 'La otra mitad',
      'ed.c2.sash': 'Color de la banda',
      'ed.c2.checker': 'Color de los cuadros',
      'ed.c2.retro': 'Cuello y rayitas',
      'ed.fixed': 'Esta camiseta tiene sus propios colores ✨',
      'ed.chest': 'En el pecho',
      'ed.picture': 'Dibujo',
      'ed.number': 'Número',
      'ed.numLabel': 'Número de la camiseta',
      'ed.less': 'Menos',
      'ed.more': 'Más',
      'ed.numTip': 'Escribe 1 o 2 cifras: del 1 al 99',
      'ed.save': 'Guardar camiseta',
      'ed.wear': 'Ponérmela',
      'ed.undo': 'Cancelar',
      'ed.saving': 'Guardando…',
      'ed.saved': '¡Listo! Ya llevas tu camiseta nueva ⚽',
      'ed.unsaved': 'La camiseta aún no está guardada. Pulsa «Guardar camiseta» o Esc otra vez para salir.',
      'pat.plain': 'Lisa',
      'pat.stripes': 'Rayas',
      'pat.hoops': 'Franjas',
      'pat.halves': 'Mitades',
      'pat.sash': 'Banda',
      'pat.checker': 'Cuadros',
      'pat.fire': 'Fuego',
      'pat.retro': 'Retro',
      'pat.keeper': 'Muro',
      'pat.lightning': 'Rayo',
      'pat.abc': 'ABC',
      'pat.math': 'Mates',
      'pat.world': 'Planeta',
      'pat.galaxy': 'Galaxia',
      'pat.champion': 'Campeón',
      'pat.new': 'Camiseta nueva',
      'lock.soon': 'Pronto',
      'lock.aria': '{name}: cerrada. Se abre con el logro «{title}»',
      'lock.ariaSoon': '{name}: cerrada',
      'lock.text': '🔒 «{name}»: consigue el logro {icon} «{title}» ({desc}).',
      'lock.unknown': '🔒 «{name}» se abrirá con un logro nuevo. ¡Pronto!',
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
      'name.title': 'Cambiar el nombre',
      'name.now': 'Ahora te llamas {name}.',
      'name.label': 'Nombre nuevo',
      'name.placeholder': 'Tu nombre nuevo',
      'name.rules': 'Solo letras, espacios, guiones o apóstrofos, hasta 30.',
      'name.pin': 'Tu PIN',
      'name.save': 'Cambiar el nombre',
      'name.empty': 'Escribe tu nombre nuevo 🙂',
      'name.bad': 'Solo letras, espacios, guiones o apóstrofos, hasta 30.',
      'name.same': 'Ya te llamas así 🙂',
      'name.taken': 'Ese nombre ya existe. Añade la primera letra de tu apellido o elige otro.',
      'name.done': '¡Listo! Ahora te llamas {name} ⚽',
      'pin.title': 'Cambiar el PIN',
      'pin.text': 'En tus otros dispositivos seguirás dentro.',
      'pin.old': 'PIN actual',
      'pin.new': 'PIN nuevo',
      'pin.again': 'PIN nuevo otra vez',
      'pin.save': 'Cambiar el PIN',
      'pin.erase': 'Borrar',
      'pin.box': '{label}: {n} de 4',
      'pin.needOld': 'Primero escribe tu PIN actual: 4 números 🙂',
      'pin.needNew': 'Inventa un PIN nuevo: 4 números 🙂',
      'pin.needAgain': 'Escribe el PIN nuevo otra vez 🙂',
      'pin.mismatch': 'El PIN nuevo y la repetición no son iguales. Escríbelos otra vez 🙂',
      'pin.sameAsOld': 'El PIN nuevo es igual que el actual. Inventa otro 🙂',
      'pin.done': '¡PIN cambiado! Apréndete el nuevo 🔑 En tus otros dispositivos sigues dentro.',
      busy: 'Guardando…',
      'err.badPin': 'Ese PIN no es, prueba otra vez 🙂',
      'err.left': ({ n }) => ` ${es2(n, 'Te queda 1 intento', `Te quedan ${n} intentos`)}.`,
      'err.locked': 'Muchos intentos seguidos. Espera {min} min y prueba otra vez ⏳',
      'err.pinFormat': 'El PIN son 4 números.',
      'err.auth': 'Para guardar, tienes que escribir tu PIN otra vez.',
      'err.authLink': 'Entrar',
      'err.offline': '📶 No hay internet. Mira el wifi y prueba otra vez.',
      'err.net': '📶 No se ha podido conectar. Prueba otra vez dentro de un rato.',
      'err.shirt': 'Esta camiseta todavía no es tuya. Consíguela en la tienda o ponte otra 🙂',
      'err.avatar': 'Esta camiseta no se ha podido guardar. Elige otra 🙂',
      'err.test': 'En el modo de prueba esto no se guarda.',
      'guest.title': '¡Pruébatelo todo!',
      'guest.text': 'Pruébate camisetas y peinados ahora mismo. Para guardarlos, entra.',
      'guest.btn': '⚽ Entra o crea tu jugador',
      nGames: ({ n }) => `${n} ${es2(n, 'partido', 'partidos')}`,
    },
  });
  document.title = T('title');
  T.apply();

  /** @returns {any} */
  const $ = (id) => document.getElementById(id);
  const h = (tag, props = {}, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...kids);
    return el;
  };
  const auth = KF.auth;
  const MARKS = KFKit.MARKS;
  const COLORS = /** @type {KFKitColor[]} */ (Object.keys(KFKit.COLORS));
  const PATTERNS = [...KFKit.PATTERNS, ...KFKit.SPECIALS.map((x) => x.id)];
  const isNumber = (m) => /^[1-9][0-9]?$/.test(String(m));
  const patName = (p) => (T.has(`pat.${p}`) ? T(`pat.${p}`) : T('pat.new'));
  const achievement = (pattern) => {
    const id = KFKit.need(pattern);
    return id ? KF.ACHIEVEMENTS.find((a) => a.id === id) || null : null;
  };
  // Test mode only: a parent switch opens every special (per tab, like the sandbox).
  const UNLOCK_KEY = 'kf-test-unlock';
  let unlockAll = false;
  try {
    unlockAll = KF.TEST_MODE && sessionStorage.getItem(UNLOCK_KEY) === '1';
  } catch {
    // storage disabled: the switch works for this page only
  }
  const isUnlocked = (p) => unlockAll || KFKit.unlocked(p, KF.get().achievements);
  const netError = () => T(navigator.onLine === false ? 'err.offline' : 'err.net');

  // ---- The pupil (module look.js: the drawing of the school) ----
  /** @type {typeof import('./look.js') | null} */
  let art = null;
  /** The look of a pupil whose player has not chosen one (DEFAULT_LOOK of home/pupil.js). @type {SchoolLook} */
  const FIRST_LOOK = { hair: 'short', color: 'brown', skin: 's2', glasses: false };
  /** A guest's look lives on this page only. @type {SchoolLook | null} */
  let guestLook = null;
  const lookNow = () => (auth?.user ? KFKit.parseLook(KF.look) : guestLook) || FIRST_LOOK;
  import('./look.js').then(
    (module) => {
      art = module;
      drawLook();
      drawPupils();
    },
    () => {}, // offline or an old browser: words instead of pictures
  );
  let pupilsKey = '';
  /** The pupil in the shirt that is being tried on: the card, the bar, the mirror. */
  function drawPupils() {
    if (!art) return;
    const k = kit;
    const key = `${KFKit.format(k)} ${KFKit.formatLook(lookNow())}`;
    if (key === pupilsKey) return;
    pupilsKey = key;
    $('pc-face').replaceChildren(art.portrait(k, lookNow()));
    $('bar-pupil').replaceChildren(art.pupil(k, lookNow()));
    $('look-front').replaceChildren(art.pupil(k, lookNow()));
    $('look-face').replaceChildren(art.portrait(k, lookNow()));
    $('look-mirror').hidden = false;
    walk();
  }
  /** A few steps in the mirror after every change, then the pupil stands again. */
  let walking = 0;
  function walk() {
    clearInterval(walking);
    const steps = [0, 1, 2, 3, 4].map((step) => art.pupil(kit, lookNow(), step));
    const stand = () => $('look-walk').replaceChildren(steps[0]);
    stand();
    if (tab !== 'look' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let n = 0;
    walking = setInterval(() => {
      n++;
      if (n <= 16 && !document.hidden) return $('look-walk').replaceChildren(steps[1 + (n % 4)]);
      clearInterval(walking);
      stand();
    }, 130);
  }

  // ---- Player card + stats ----
  /** Category attributes of this site's games: 40 + 3 per match played, up to 99. */
  function attributes() {
    const games = KF.get().games || {};
    const cats = [];
    for (const g of KF.siteGames()) if (!cats.includes(g.category)) cats.push(g.category);
    const order = Object.keys(KF.CATEGORIES);
    cats.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    return cats.map((cat) => {
      const plays = KF.siteGames()
        .filter((g) => g.category === cat)
        .reduce((sum, g) => sum + (Number(games[g.slug]?.plays) || 0), 0);
      return { cat, value: Math.min(99, 40 + 3 * plays) };
    });
  }

  let cardKitKey = '';
  function drawCard() {
    const user = auth?.user;
    const name = user ? String(user.name) : T('guest');
    const attrs = attributes();
    const ovr = attrs.length ? Math.round(attrs.reduce((s, a) => s + a.value, 0) / attrs.length) : 40;
    const tier = ovr >= 80 ? 'gold' : ovr >= 60 ? 'silver' : 'bronze';
    const card = $('player-card');
    card.dataset.tier = tier;
    card.setAttribute('aria-label', T('card', { name, ovr }));
    $('pc-ovr').textContent = String(ovr);
    $('pc-tier').textContent = T(`tier.${tier}`);
    $('pc-name').textContent = name;
    $('pc-attrs').replaceChildren(
      ...attrs.map((a) => {
        const row = h('div', {}, h('dd', { textContent: String(a.value) }), h('dt', { textContent: T(`abbr.${a.cat}`) }));
        row.title = KF.CATEGORIES[a.cat]?.title || '';
        return row;
      }),
    );
    drawCardKit();
    const s = KF.get();
    const owned = KF.CARDS.filter((c) => (s.cards[c.id] || 0) > 0).length;
    const awards = KF.ACHIEVEMENTS.filter((a) => s.achievements[a.id]).length;
    const stat = (icon, key, value, wide = false) =>
      h(
        'div',
        { className: wide ? 'wide' : '' },
        h('i', { ariaHidden: 'true' }, ...KFUI.icons(icon)),
        h('dt', { textContent: T(key) }),
        h('dd', { textContent: String(value) }),
      );
    $('pf-stats').replaceChildren(
      stat('⚽', 'stat.games', s.stats.games),
      stat('🥅', 'stat.goals', s.stats.correct),
      stat('🔥', 'stat.best', s.stats.bestStreak),
      stat('📅', 'stat.days', s.stats.dayStreak),
      stat('🪙', 'stat.coins', s.coins),
      stat('📒', 'stat.album', `${owned} / ${KF.CARDS.length}`),
      stat('🏅', 'stat.awards', `${awards} / ${KF.ACHIEVEMENTS.length}`, true),
    );
  }
  /** The big shirt: the one being edited (live preview), else the saved one. */
  function drawCardKit(pop = false) {
    const key = KFKit.format(kit);
    if (key !== cardKitKey) {
      cardKitKey = key;
      $('pc-kit').replaceChildren(KFKit.svg(kit, { animate: true }));
    }
    drawPupils();
    if (pop) {
      $('pc-kit').classList.remove('pop');
      void $('pc-kit').offsetWidth;
      $('pc-kit').classList.add('pop');
    }
  }
  const savedKit = () => {
    const user = auth?.user;
    return KFKit.parse(user?.avatar, user || { name: T('guest') });
  };

  // ---- Shirt editor ----
  let tab = 'kit';
  /** @type {KFKit} */
  let kit = savedKit();
  let saving = false;
  let lastPicture = MARKS[0];
  let lastNumber = '1';
  let escArmed = 0;
  const changedKit = () => KFKit.format(kit) !== KFKit.format(savedKit());
  /** May this player wear it: a club shirt has to be theirs; a locked special cannot be chosen, only stay on. */
  const allowed = (k) => k.pattern !== 'club' || ['on', 'mine'].includes(clubState(KFKit.club(k.club)).state);
  /** Something to save (a shirt that is only tried on is not). */
  const dirty = () => !!auth?.user && changedKit() && allowed(kit);

  /** A roving-tabindex radio group: arrows move (Up/Down by grid rows when cols > 1), Home/End. */
  function radioKeys(container, items, choose, { grid = false } = {}) {
    container.addEventListener('keydown', (e) => {
      const list = items();
      const at = list.indexOf(document.activeElement);
      if (at < 0) return;
      const cols = grid ? getComputedStyle(e.target.parentElement).gridTemplateColumns.split(' ').length : 1;
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: grid ? cols : 1, ArrowUp: grid ? -cols : -1 }[e.key];
      let to = -1;
      if (step) to = Math.min(list.length - 1, Math.max(0, at + step));
      if (e.key === 'Home') to = 0;
      if (e.key === 'End') to = list.length - 1;
      if (to < 0) return;
      e.preventDefault();
      choose(list[to], true);
    });
  }
  const setChecked = (btn, on) => {
    btn.setAttribute('aria-checked', String(on));
    btn.tabIndex = on ? 0 : -1;
  };

  // patterns
  const patternBtns = PATTERNS.map((p) => {
    const special = !KFKit.PATTERNS.some((x) => x === p);
    const b = h('button', { type: 'button', className: 'pt kf-key' });
    b.setAttribute('role', 'radio');
    b.dataset.pattern = p;
    b.dataset.key = '';
    b.addEventListener('click', () => choosePattern(b, false));
    (special ? $('kit-specials') : $('kit-basic')).append(b);
    return b;
  });
  function drawPatterns() {
    const opened = KFKit.SPECIALS.filter((x) => isUnlocked(x.id)).length;
    $('spec-count').textContent = T('ed.specialsCount', { n: opened, total: KFKit.SPECIALS.length });
    for (const b of patternBtns) {
      const p = b.dataset.pattern;
      const locked = !isUnlocked(p);
      const a = achievement(p);
      b.classList.toggle('is-locked', locked);
      b.setAttribute('aria-disabled', String(locked));
      setChecked(b, kit.pattern === p);
      const name = patName(p);
      const uses = KFKit.uses(p);
      const key = `${uses.c1 ? design.c1 : ''} ${uses.c2 ? design.c2 : ''} ${locked}`;
      if (b.dataset.key === key) continue; // the picture is the same: a number or another shirt changes nothing here
      b.dataset.key = key;
      const kids = [
        KFKit.svg({ pattern: /** @type {KFKit['pattern']} */ (p), c1: design.c1, c2: design.c2, mark: '' }),
        h('b', { textContent: name }),
      ];
      if (locked) kids.push(h('small', { textContent: a ? `${a.icon} ${a.title}` : T('lock.soon') }));
      b.replaceChildren(...kids);
      if (locked) b.setAttribute('aria-label', a ? T('lock.aria', { name, title: a.title }) : T('lock.ariaSoon', { name }));
      else b.removeAttribute('aria-label');
    }
    if (!patternBtns.some((b) => b.tabIndex === 0)) patternBtns[0].tabIndex = 0;
  }
  function choosePattern(b, focus) {
    if (focus) b.focus();
    const p = b.dataset.pattern;
    if (!isUnlocked(p)) {
      tellLock(b);
      return;
    }
    tellLock(null);
    if (kit.pattern === p) return;
    kit = { ...design, pattern: p, mark: kit.mark };
    // a second colour that differs, so stripes & co. show at once
    if (p !== 'plain' && KFKit.uses(p).c2 && kit.c2 === kit.c1) kit.c2 = kit.c1 === 'white' ? 'navy' : 'white';
    changed();
  }
  function tellLock(b) {
    for (const x of patternBtns) x.classList.toggle('is-told', x === b);
    const box = $('kit-lock');
    box.classList.toggle('on', !!b);
    if (!b) {
      box.textContent = '';
      return;
    }
    const p = b.dataset.pattern;
    const a = achievement(p);
    const name = patName(p);
    box.textContent = a ? T('lock.text', { name, icon: a.icon, title: a.title, desc: a.desc }) : T('lock.unknown', { name });
  }
  radioKeys(
    $('kit-patterns'),
    () => patternBtns,
    (b) => {
      b.focus();
      choosePattern(b, false);
    },
  );

  const unlockBtn = $('pf-unlock-all');
  unlockBtn.hidden = !KF.TEST_MODE;
  unlockBtn.setAttribute('aria-pressed', String(unlockAll));
  unlockBtn.addEventListener('click', () => {
    unlockAll = !unlockAll;
    try {
      if (unlockAll) sessionStorage.setItem(UNLOCK_KEY, '1');
      else sessionStorage.removeItem(UNLOCK_KEY);
    } catch {
      // memory only
    }
    unlockBtn.setAttribute('aria-pressed', String(unlockAll));
    tellLock(null);
    // switched off on an unsaved special that is locked again: back to the saved pattern
    const saved = savedKit();
    if (kit.pattern !== 'club' && !isUnlocked(kit.pattern) && kit.pattern !== saved.pattern) {
      kit = { ...saved, mark: kit.mark };
      changed();
    } else drawEditor();
  });

  // colours
  const colorBtns = { c1: [], c2: [] };
  for (const slot of /** @type {('c1' | 'c2')[]} */ (['c1', 'c2'])) {
    colorBtns[slot] = COLORS.map((c) => {
      const b = h('button', { type: 'button', className: 'swatch' });
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', T(`color.${c}`));
      b.dataset.color = c;
      b.style.setProperty('--sw', KFKit.COLORS[c]);
      b.addEventListener('click', () => chooseColor(slot, c));
      return b;
    });
    $(`kit-${slot}`).append(...colorBtns[slot]);
    radioKeys(
      $(`kit-${slot}`),
      () => colorBtns[slot],
      (b) => {
        b.focus();
        chooseColor(slot, b.dataset.color);
      },
      { grid: true },
    );
  }
  /** Colours of the last own design: they come back after a club shirt. @type {{ c1: KFKitColor, c2: KFKitColor }} */
  let design = { c1: kit.c1, c2: kit.c2 };
  function chooseColor(slot, c) {
    if (kit[slot] === c) return;
    kit = { ...kit, [slot]: c };
    changed();
  }
  function drawColors() {
    const uses = KFKit.uses(kit.pattern);
    const own = shelf === 'own';
    $('sec-c1').hidden = !own || !uses.c1;
    $('sec-c2').hidden = !own || !uses.c2;
    $('kit-fixed').hidden = !own || uses.c1 || uses.c2 || kit.pattern === 'club';
    $('c2-label').textContent = T.has(`ed.c2.${kit.pattern}`) ? T(`ed.c2.${kit.pattern}`) : T('ed.c2');
    for (const slot of /** @type {('c1' | 'c2')[]} */ (['c1', 'c2']))
      for (const b of colorBtns[slot]) setChecked(b, b.dataset.color === kit[slot]);
  }

  // chest: picture or number
  const kindBtns = [...$('mark-kind').querySelectorAll('button')];
  kindBtns.forEach((b) =>
    b.addEventListener('click', () => {
      const number = b.dataset.kind === 'number';
      if (number === isNumber(kit.mark)) return;
      kit = { ...kit, mark: number ? lastNumber : lastPicture };
      changed();
    }),
  );
  const markBtns = MARKS.map((m) => {
    const b = h('button', { type: 'button', className: 'kf-key', textContent: m });
    b.setAttribute('role', 'radio');
    b.dataset.mark = m;
    b.addEventListener('click', () => chooseMark(m));
    return b;
  });
  $('kit-marks').append(...markBtns);
  radioKeys(
    $('kit-marks'),
    () => markBtns,
    (b) => {
      b.focus();
      chooseMark(b.dataset.mark);
    },
    { grid: true },
  );
  function chooseMark(m) {
    if (kit.mark === m) return;
    if (isNumber(m)) lastNumber = m;
    else lastPicture = m;
    kit = { ...kit, mark: m };
    changed();
  }
  function drawChest() {
    const number = isNumber(kit.mark);
    kindBtns.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.kind === 'number') === number)));
    $('kit-marks').hidden = number;
    $('kit-number').hidden = !number;
    for (const b of markBtns) setChecked(b, b.dataset.mark === kit.mark);
    const n = number ? Number(kit.mark) : Number(lastNumber);
    $('num-val').textContent = String(n);
    $('num-val').setAttribute('aria-valuenow', String(n));
    $('num-minus').disabled = n <= 1;
    $('num-plus').disabled = n >= 99;
  }
  // number: −/+ (hold to repeat), arrows on the spinbutton, digits typed like a scoreboard (1 → 1, then 0 → 10)
  let typed = '';
  let typedAt = 0;
  const setNumber = (n) => chooseMark(String(Math.min(99, Math.max(1, n))));
  function typeDigit(d) {
    if (Date.now() - typedAt > 2000) typed = '';
    typedAt = Date.now();
    let next = typed + d;
    if (Number(next) > 99) next = d;
    if (Number(next) < 1) {
      typed = '';
      return;
    }
    typed = next.length >= 2 ? '' : next;
    setNumber(Number(next));
  }
  $('num-pad').append(
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((d) => {
      const b = h('button', { type: 'button', className: 'kf-key', textContent: String(d) });
      b.addEventListener('click', () => typeDigit(String(d)));
      return b;
    }),
  );
  for (const [id, delta] of /** @type {[string, number][]} */ ([
    ['num-minus', -1],
    ['num-plus', 1],
  ])) {
    const b = $(id);
    let hold = 0;
    let repeated = false;
    const stop = () => {
      clearTimeout(hold);
      clearInterval(hold);
    };
    b.addEventListener('pointerdown', () => {
      repeated = false;
      stop();
      hold = setTimeout(() => {
        repeated = true;
        hold = setInterval(() => setNumber(Number(lastNumber) + delta), 90);
      }, 450);
    });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop);
    b.addEventListener('click', () => {
      typed = '';
      if (!repeated) setNumber(Number(lastNumber) + delta);
      repeated = false;
    });
  }
  $('num-val').addEventListener('keydown', (e) => {
    const n = Number(lastNumber);
    const to = {
      ArrowUp: n + 1,
      ArrowRight: n + 1,
      ArrowDown: n - 1,
      ArrowLeft: n - 1,
      PageUp: n + 10,
      PageDown: n - 10,
      Home: 1,
      End: 99,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    typed = '';
    setNumber(to);
  });

  // save / undo
  function changed() {
    $('kit-msg').textContent = '';
    escArmed = 0;
    drawEditor();
    drawCardKit(true);
  }
  function drawEditor() {
    if (kit.pattern !== 'club') design = { c1: kit.c1, c2: kit.c2 };
    drawShelves();
    drawPatterns();
    drawClubs();
    drawColors();
    drawChest();
    $('sec-own').hidden = shelf !== 'own';
    $('sec-chest').hidden = shelf !== 'own' && kit.pattern !== 'club';
    drawBar();
  }

  // ---- Club shirts: a shelf per league ----
  const SHELVES = ['own', ...new Set(KFKit.CLUBS.map((c) => c.league))];
  const clubName = (c) => c[KF.lang] || c.es;
  const homeShelf = () => (kit.pattern === 'club' && KFKit.club(kit.club)?.league) || 'own';
  let shelf = homeShelf();
  /** What a shirt says about itself: exactly one state. */
  function clubState(c) {
    const st = KF.clubStatus(c.id);
    const saved = savedKit();
    const worn = !!auth?.user && saved.pattern === 'club' && saved.club === c.id;
    const state = worn ? 'on' : st.owned ? 'mine' : c.tier === 'prize' ? 'prize' : st.canFree ? 'free' : 'buy';
    return { ...st, state };
  }
  /** «12 more answers»: the way to a prize. */
  function goalText(st) {
    const key = { 'goals-50': 'goal.answers', 'goals-200': 'goal.answers' }[st.need] || `goal.${st.need}`;
    if (T.has(key)) return T(key, { n: st.target - st.current, now: st.current });
    return T('goal.other', { title: KF.ACHIEVEMENTS.find((a) => a.id === st.need)?.title || '' });
  }

  const shelfBtns = SHELVES.map((id) => {
    const b = h('button', { type: 'button', className: 'shelf kf-key', id: `shelf-${id}` });
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-controls', 'shelf-panel');
    b.dataset.shelf = id;
    b.append(h('span', {}, h('b', { textContent: T(`shelf.${id}`) }), h('small')));
    b.addEventListener('click', () => showShelf(id));
    return b;
  });
  $('kit-shelves').append(...shelfBtns);
  $('kit-shelves').addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    showShelf(SHELVES[(SHELVES.indexOf(shelf) + step + SHELVES.length) % SHELVES.length]);
    $(`shelf-${shelf}`).focus();
  });
  function showShelf(id) {
    shelf = id;
    tellLock(null);
    drawEditor();
  }
  /** The picture of a shelf: the own design, a club everybody knows. */
  const SHELF_CLUB = { laliga: 'barcelona', segunda: 'gijon', premier: 'liverpool-red' };
  function drawShelves() {
    for (const b of shelfBtns) {
      const id = b.dataset.shelf;
      b.setAttribute('aria-selected', String(id === shelf));
      b.tabIndex = id === shelf ? 0 : -1;
      const clubs = KFKit.CLUBS.filter((c) => c.league === id);
      const own = id === 'own';
      const n = own
        ? KFKit.PATTERNS.length + KFKit.SPECIALS.filter((x) => isUnlocked(x.id)).length
        : clubs.filter((c) => KF.clubStatus(c.id).owned).length;
      b.querySelector('small').textContent = T('shelf.count', { n, total: own ? PATTERNS.length : clubs.length });
      const face = own ? `k:sash:${design.c1}:${design.c2}:` : `k:club:${SHELF_CLUB[id] || clubs[0].id}::`;
      if (b.dataset.face === face) continue;
      b.dataset.face = face;
      b.querySelector('svg')?.remove();
      b.prepend(KFKit.svg(own ? { pattern: 'sash', ...design, mark: '' } : { ...KFKit.parse(`${face}1`), mark: '' }));
    }
    $('shelf-panel').setAttribute('aria-labelledby', `shelf-${shelf}`);
  }

  /** Tiles by league, made when the shelf is opened first (own shirts in front) and only relabelled later. @type {Record<string, HTMLButtonElement[]>} */
  const clubTiles = {};
  let shownLeague = '';
  function drawClubs() {
    const league = shelf === 'own' ? '' : shelf;
    $('sec-clubs').hidden = !league;
    if (!league) return;
    clubTiles[league] ||= KFKit.CLUBS.filter((c) => c.league === league)
      .sort((a, b) => Number(KF.clubStatus(b.id).owned) - Number(KF.clubStatus(a.id).owned))
      .map((c) => {
        const b = h(
          'button',
          { type: 'button', className: 'club kf-key' },
          KFKit.svg({ ...KFKit.parse(`k:club:${c.id}::1`), mark: '' }),
          h('b', { textContent: clubName(c) }),
          h('span', { className: 'tag' }),
        );
        b.setAttribute('role', 'radio');
        b.dataset.club = c.id;
        b.addEventListener('click', () => chooseClub(c.id));
        return b;
      });
    if (shownLeague !== league) {
      shownLeague = league;
      $('kit-clubs').replaceChildren(...clubTiles[league]);
      $('kit-clubs').setAttribute('aria-label', T(`shelf.${league}`));
    }
    let free = false;
    for (const b of clubTiles[league]) {
      const c = KFKit.club(b.dataset.club);
      const st = clubState(c);
      free ||= st.state === 'free';
      setChecked(b, kit.pattern === 'club' && kit.club === c.id);
      const key = `${st.state} ${st.price} ${st.current}`;
      if (b.dataset.key === key) continue;
      b.dataset.key = key;
      b.dataset.state = st.state;
      const text = T(`tag.${st.state}`, { price: st.price, n: st.current, total: st.target });
      const tag = /** @type {HTMLElement} */ (b.querySelector('.tag'));
      tag.replaceChildren(...(st.state === 'prize' ? [h('i'), h('span', {}, ...KFUI.icons(text))] : KFUI.icons(text)));
      tag.style.setProperty('--part', String(st.target ? st.current / st.target : 0));
      b.setAttribute(
        'aria-label',
        `${clubName(c)}: ${T(`say.${st.state}`, { price: st.price })}${st.state === 'prize' ? `. ${goalText(st)}` : ''}`,
      );
    }
    if (!clubTiles[league].some((b) => b.tabIndex === 0)) clubTiles[league][0].tabIndex = 0;
    $('free-note').hidden = !free;
  }
  radioKeys(
    $('kit-clubs'),
    () => clubTiles[shelf] || [],
    (b) => {
      b.focus();
      chooseClub(b.dataset.club);
    },
    { grid: true },
  );
  /** Trying on is always free: the shirt is on the player at once. */
  function chooseClub(id) {
    if (kit.pattern === 'club' && kit.club === id) return;
    kit = KFKit.parse(`k:club:${id}::${kit.mark}`);
    window.KFSfx?.play('flip');
    changed();
  }

  // ---- The bar under the shelves: save an own shirt, or what to do to get the one that is tried on ----
  function drawBar() {
    const player = !!auth?.user;
    const club = kit.pattern === 'club' ? KFKit.club(kit.club) : null;
    const st = club ? clubState(club) : null;
    const { coins } = KF.get();
    const poor = st?.state === 'buy' && player && coins < st.price;
    const mode = allowed(kit)
      ? player
        ? 'save'
        : 'guest'
      : st?.state === 'prize'
        ? 'prize'
        : !player
          ? 'guest'
          : poor
            ? 'poor'
            : st.state;
    const bar = $('kit-bar');
    bar.hidden = !saving && !changedKit();
    if (bar.hidden) return;
    bar.dataset.mode = mode;
    const face = KFKit.format(kit);
    if (bar.dataset.face !== face) {
      bar.dataset.face = face;
      $('bar-kit').replaceChildren(KFKit.svg(kit));
    }
    $('kit-save').hidden = mode !== 'save';
    if (!saving) $('kit-save').textContent = T(st?.state === 'mine' ? 'ed.wear' : 'ed.save');
    $('club-go').hidden = mode !== 'free' && mode !== 'buy';
    if (mode === 'free' || mode === 'buy') $('club-go').replaceChildren(...KFUI.icons(T(`go.${mode}`, { price: st.price })));
    const link = $('bar-link');
    link.hidden = mode !== 'guest' && mode !== 'poor';
    link.href = mode === 'poor' ? '../' : '../#login';
    link.textContent = T(mode === 'poor' ? 'go.earn' : 'go.login');
    $('bar-name').textContent = club ? clubName(club) : T('bar.design');
    const prize = st?.state === 'prize';
    let line = '';
    if (prize) line = goalText(st);
    else if (mode === 'poor') line = T('bar.poor', { price: st.price, n: st.price - coins });
    else if (mode === 'guest') line = st ? T('bar.price', { price: st.price }) : T('bar.guest');
    else if (mode !== 'save') line = T(`bar.${mode}`, { price: st.price, coins });
    $('bar-line').replaceChildren(...KFUI.icons(line));
    $('bar-meter').hidden = !prize;
    if (prize) $('bar-meter').style.setProperty('--part', String(st.target ? st.current / st.target : 0));
  }

  // ---- Shop dialog: ask → wait → «it is yours, put it on?», or what went wrong ----
  // One request at a time; nothing here takes coins by itself: KF.acquireClub does, and it is safe to repeat.
  const HOLD = 350; // ms: a double press on «buy» must not reach the button that appears under the finger
  /** @typedef {{ id: string, mode: 'free' | 'buy', price: number, uid: number | string, avatar: string, view: 'ask' | 'busy' | 'won' | 'error',
   *   note: string, error: string, since: number, had: boolean, act: '' | 'acquire' | 'equip' | 'reload' }} Shop */
  /** @type {Shop | null} */
  let shop = null;
  const dialog = $('club-dialog');

  $('club-go').addEventListener('click', () => {
    if (shop || kit.pattern !== 'club' || !auth?.user) return;
    const st = clubState(KFKit.club(kit.club));
    if (st.state !== 'free' && st.state !== 'buy') return;
    shop = {
      id: kit.club,
      mode: st.state,
      price: st.price,
      uid: auth.user.id,
      avatar: KFKit.format(kit),
      view: 'ask',
      note: '',
      error: '',
      since: 0,
      had: false,
      act: 'acquire',
    };
    const picture = [KFKit.svg(kit)];
    $('club-show').replaceChildren(...picture, ...(art ? [art.pupil(kit, lookNow())] : []));
    dialog.showModal();
    showShop('ask');
  });
  /** @param {Shop['view']} view @param {Partial<Shop>} [more] */
  function showShop(view, more = {}) {
    Object.assign(shop, { view, note: '', error: '', since: performance.now() }, more);
    drawShop();
    // «not now» first: Enter pressed twice never buys
    if (view !== 'busy') $(view === 'won' ? 'club-yes' : 'club-no').focus();
  }
  function drawShop() {
    const { id, mode, price, view, note, error, had, act } = shop;
    const name = clubName(KFKit.club(id));
    const { coins } = KF.get();
    const yes = $('club-yes');
    const no = $('club-no');
    const link = $('club-link');
    dialog.classList.toggle('is-won', view === 'won' && !note);
    dialog.setAttribute('aria-busy', String(view === 'busy'));
    const asking = view === 'ask' || (view === 'busy' && act === 'acquire');
    $('club-title').textContent = asking ? T(`shop.${mode}.title`, { name }) : view === 'error' ? T('shop.oops') : T('shop.won', { name });
    const text = asking ? T(`shop.${mode}.text`) : view === 'error' ? '' : had ? T('shop.had') : T(`shop.won.${mode}`, { coins });
    $('club-text').replaceChildren(...KFUI.icons(text));
    $('club-err').replaceChildren(...KFUI.icons(error || note));
    const sum = $('club-sum');
    sum.hidden = !asking || mode !== 'buy';
    if (!sum.hidden)
      sum.replaceChildren(
        ...[
          ['shop.now', coins],
          ['shop.price', price],
          ['shop.left', coins - price],
        ].map(([key, n]) => h('div', {}, h('dt', { textContent: T(String(key)) }), h('dd', {}, ...KFUI.icons(`${n} 🪙`)))),
      );
    const busy = view === 'busy';
    const words = {
      acquire: view === 'error' ? 'shop.retry' : `shop.${mode}.yes`,
      equip: note ? 'shop.retry' : 'shop.wear',
      reload: 'shop.reload',
    };
    yes.hidden = !act;
    yes.disabled = no.disabled = busy;
    if (act)
      yes.replaceChildren(...KFUI.icons(busy ? T('shop.busy') : words[act] === 'shop.buy.yes' ? T('go.buy', { price }) : T(words[act])));
    no.textContent = T(view === 'won' || (busy && act === 'equip') ? 'shop.later' : view === 'error' ? 'shop.ok' : 'shop.no');
    link.hidden = !(view === 'error' && error === T('shop.e.auth'));
    link.textContent = T('go.login');
  }
  function closeShop() {
    if (!shop) return;
    shop = null;
    dialog.close();
  }
  dialog.addEventListener('close', () => {
    shop = null;
    drawEditor();
    const next = [$('club-go'), $('kit-save'), $('bar-link')].find((el) => el.getClientRects().length);
    (next || clubTiles[shelf]?.find((b) => b.tabIndex === 0))?.focus({ preventScroll: true });
  });
  // Esc cannot stop a purchase half way. Chrome closes a dialog at the second refused «cancel» in a row, so the key itself is refused.
  // On the document: with both buttons disabled the focus is no longer in the dialog.
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && shop?.view === 'busy') e.preventDefault();
    },
    true,
  );
  dialog.addEventListener('cancel', (e) => {
    if (shop?.view === 'busy') e.preventDefault();
  });
  // a held Enter / Space presses once
  for (const el of [dialog, $('kit-bar')])
    el.addEventListener(
      'keydown',
      (e) => {
        if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
      },
      true,
    );
  $('club-no').addEventListener('click', () => {
    if (shop?.view !== 'busy' && performance.now() - (shop?.since || 0) > HOLD) closeShop();
  });
  $('club-yes').addEventListener('click', () => {
    if (!shop || shop.view === 'busy' || performance.now() - shop.since < HOLD) return;
    if (shop.act === 'acquire') acquire();
    else if (shop.act === 'equip') equip();
    else if (shop.act === 'reload') location.reload();
  });
  /** KF has the fresh progress already: the same question with the new numbers, and the child presses again. Nothing is repeated by itself,
   * and a gift never turns into a purchase. */
  function askAgain(note) {
    const st = clubState(KFKit.club(shop.id));
    const missing = st.price - KF.get().coins;
    if (st.owned) return showShop('won', { act: 'equip', had: true });
    if (shop.mode === 'free' && !st.canFree) return showShop('error', { act: '', error: T('shop.e.free_used') });
    if (shop.mode === 'buy' && missing > 0) return showShop('error', { act: '', error: T('shop.e.insufficient_coins', { n: missing }) });
    showShop('ask', { price: st.price, act: 'acquire', note });
  }
  /** Still the same dialog of the same player. @param {Shop} job */
  const current = (job) => shop === job && auth?.user?.id === job.uid;
  async function acquire() {
    const job = shop;
    showShop('busy');
    let res;
    try {
      res = await KF.acquireClub(job.id, { mode: job.mode, expectedPrice: job.price });
    } catch {
      res = { ok: false, error: 'other' };
    }
    if (!current(job)) return shop === job ? closeShop() : undefined;
    if (res?.ok) {
      showShop('won', { act: 'equip', had: res.alreadyOwned });
      if (res.alreadyOwned) return;
      window.KFSfx?.play('unlock');
      KFUI.confetti();
      return;
    }
    shopError(res?.error || 'other');
  }
  function shopError(code) {
    const st = KF.clubStatus(shop.id);
    const fail = (key, act = /** @type {Shop['act']} */ ('')) => showShop('error', { act, error: T(`shop.e.${key}`) });
    if (code === 'guest' || code === 'auth') return fail('auth');
    if (code === 'offline') return fail('offline', 'acquire');
    if (code === 'unsafe') return fail('unsafe');
    if (code === 'conflict' || code === 'insufficient_coins' || code === 'free_used') return askAgain(T('shop.e.conflict'));
    if (code === 'price_changed') {
      if (st.price === shop.price) return fail('price_old', 'reload'); // this page still has the old catalogue
      return askAgain(T('shop.e.price_changed'));
    }
    if (code === 'locked' && st.need) return showShop('error', { act: '', error: goalText(st) });
    fail('other');
  }
  async function equip() {
    const job = shop;
    showShop('busy');
    let res;
    try {
      res = await auth.setAvatar(job.avatar);
    } catch {
      res = { ok: false, error: 'network' };
    }
    if (!current(job)) return shop === job ? closeShop() : undefined;
    if (!res?.ok) {
      const why = res?.error === 'auth' ? T('err.auth') : errorText(res);
      return showShop('won', { act: 'equip', note: `${T('shop.wearBad')} ${why}` });
    }
    kit = savedKit();
    closeShop();
    setMsg('kit-msg', T('ed.saved'), 'ok');
    drawCardKit(true);
  }

  function setMsg(id, text, kind = '', link = null) {
    const el = $(id);
    el.dataset.kind = kind;
    el.replaceChildren(text);
    if (link) el.append(' ', h('a', { href: link.href, textContent: link.text }));
  }
  /** KFAuthResult error → kind words for a message area. */
  function errorText(r) {
    const err = r?.error;
    if (err === 'bad_pin') {
      const left = Number(r.attemptsLeft);
      return T('err.badPin') + (left > 0 && left <= 3 ? T('err.left', { n: left }) : '');
    }
    // the avatar route knows «locked» too: the shirt is not theirs (a PIN lockout always says how long)
    if (err === 'locked' && !r.retryAfter && r.attemptsLeft === undefined) return T('err.shirt');
    if (err === 'locked') return T('err.locked', { min: Math.max(1, Math.ceil((Number(r.retryAfter) || 300) / 60)) });
    if (err === 'bad_pin_format') return T('err.pinFormat');
    if (err === 'bad_avatar') return T('err.avatar');
    if (err === 'test_mode') return T('err.test');
    return netError();
  }
  const authLink = () => ({ href: '../#login', text: T('err.authLink') });

  async function saveKit() {
    if (saving || !dirty()) return;
    const value = KFKit.format(kit);
    saving = true;
    $('kit-save').disabled = true;
    $('kit-save').textContent = T('ed.saving');
    let r;
    try {
      r = await auth.setAvatar(value);
    } catch {
      r = { ok: false, error: 'network' };
    }
    saving = false;
    $('kit-save').disabled = false;
    if (r?.ok) {
      kit = savedKit();
      setMsg('kit-msg', T('ed.saved'), 'ok');
      drawEditor();
      drawCardKit(true);
      KFUI.confetti();
      return;
    }
    if (r?.error === 'auth') setMsg('kit-msg', T('err.auth'), 'bad', authLink());
    else setMsg('kit-msg', errorText(r), r?.error === 'bad_avatar' ? 'bad' : 'net');
    drawEditor();
  }
  $('kit-save').addEventListener('click', saveKit);
  $('kit-undo').addEventListener('click', () => {
    kit = savedKit();
    syncMarkMemory();
    tellLock(null);
    changed();
    $(`shelf-${shelf}`).focus({ preventScroll: true });
  });
  function syncMarkMemory() {
    if (isNumber(kit.mark)) lastNumber = kit.mark;
    else lastPicture = kit.mark;
  }

  // ---- The pupil's look: every press is saved at once (offline too), «as it was» brings the look of the start back ----
  /** @type {SchoolLook} */
  let lookStart = lookNow();
  let lookKey = '';
  /** @param {string} box @param {string} cls @param {[string, Partial<SchoolLook>, string][]} list id, what it changes, its name */
  const lookGroup = (box, cls, list, grid = false) => {
    const buttons = list.map(([id, part, name]) => {
      const b = h('button', { type: 'button', className: cls === 'swatch' ? cls : `${cls} kf-key`, title: name });
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', name);
      b.dataset.id = id;
      b.addEventListener('click', () => chooseLook(part));
      return { b, part, name };
    });
    $(box).append(...buttons.map((x) => x.b));
    radioKeys(
      $(box),
      () => buttons.map((x) => x.b),
      (b) => {
        b.focus();
        b.click();
      },
      { grid },
    );
    return buttons;
  };
  const { LOOK } = KFKit;
  const hairTiles = lookGroup(
    'look-hair',
    'lk-tile',
    LOOK.hair.map((hair) => [hair, { hair }, T(`hair.${hair}`)]),
    true,
  );
  const colorSwatches = lookGroup(
    'look-color',
    'swatch',
    LOOK.color.map((color) => [color, { color }, T(`hc.${color}`)]),
  );
  const skinSwatches = lookGroup(
    'look-skin',
    'swatch',
    LOOK.skin.map((skin, i) => [skin, { skin }, T('skin.tone', { n: i + 1 })]),
  );
  const glassesTiles = lookGroup(
    'look-glasses',
    'lk-tile',
    [false, true].map((on) => [String(on), { glasses: on }, T(on ? 'glasses.yes' : 'glasses.no')]),
  );
  function chooseLook(part) {
    const next = { ...lookNow(), ...part };
    if (KFKit.formatLook(next) === KFKit.formatLook(lookNow())) return;
    if (!auth?.user) {
      guestLook = next;
      setMsg('look-msg', T('look.guest'), 'net', authLink());
    } else if (KF.setLook(KFKit.formatLook(next))) setMsg('look-msg', T('look.saved'), 'ok');
    else setMsg('look-msg', T('err.auth'), 'bad', authLink());
    drawLook();
    drawPupils();
  }
  /** Marks the choice; the heads are drawn again only while the look is on the screen and something about them changed. */
  function drawLook() {
    const look = lookNow();
    for (const { b, part } of [...hairTiles, ...colorSwatches, ...skinSwatches, ...glassesTiles])
      setChecked(
        b,
        Object.entries(part).every(([k, v]) => look[k] === v),
      );
    $('look-undo').hidden = KFKit.formatLook(look) === KFKit.formatLook(lookStart);
    const key = `${KFKit.formatLook(look)} ${KFKit.format(kit)} ${!!art}`;
    if (tab !== 'look' || key === lookKey) return;
    lookKey = key;
    for (const { b, part, name } of [...hairTiles, ...glassesTiles]) {
      b.classList.toggle('no-pic', !art);
      b.replaceChildren(art ? art.head(kit, { ...look, ...part }) : name);
    }
    for (const { b, part, name } of [...colorSwatches, ...skinSwatches]) {
      const hex = part.color ? art?.hairHex(part.color) : art?.skinHex(part.skin);
      b.classList.toggle('no-pic', !hex);
      b.classList.toggle('is-light', ['fair', 'blond', 's1', 's2', 's3'].includes(part.color || part.skin));
      if (hex) b.style.setProperty('--sw', hex);
      b.textContent = hex ? '' : name;
    }
  }
  $('look-undo').addEventListener('click', () => {
    chooseLook(lookStart);
    $('tab-look').focus({ preventScroll: true });
  });

  // ---- PIN boxes + keypads (shared by the rename and PIN forms) ----
  /** @typedef {{ el: HTMLButtonElement, label: string, value: string }} PinBox */
  function pinForm(boxesId, keypadId, labels) {
    /** @type {PinBox[]} */
    const boxes = labels.map((label) => {
      const el = /** @type {HTMLButtonElement} */ (
        h('button', { type: 'button', className: 'pin-box kf-key' }, h('span', { textContent: label }), h('i'), h('i'), h('i'), h('i'))
      );
      return { el, label, value: '' };
    });
    let active = 0;
    const draw = () =>
      boxes.forEach((b, i) => {
        [...b.el.querySelectorAll('i')].forEach((dot, j) => dot.classList.toggle('on', j < b.value.length));
        b.el.setAttribute('aria-current', String(i === active));
        b.el.setAttribute('aria-label', T('pin.box', { label: b.label, n: b.value.length }));
      });
    boxes.forEach((b, i) =>
      b.el.addEventListener('click', () => {
        active = i;
        b.el.classList.remove('is-bad');
        draw();
      }),
    );
    $(boxesId).append(...boxes.map((b) => b.el));
    const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map((d) => {
      if (d === '') return h('span');
      const k = h('button', { type: 'button', className: 'kf-key', textContent: String(d) });
      if (d === '⌫') {
        k.className = 'key-erase kf-key';
        k.setAttribute('aria-label', T('pin.erase'));
        k.addEventListener('click', () => api.erase());
      } else k.addEventListener('click', () => api.digit(String(d)));
      return k;
    });
    $(keypadId).append(...keys);
    const api = {
      boxes,
      get active() {
        return active;
      },
      focus(i) {
        active = i;
        draw();
      },
      digit(d) {
        if (api.disabled) return;
        const b = boxes[active];
        b.el.classList.remove('is-bad');
        if (b.value.length >= 4) return;
        b.value += d;
        if (b.value.length === 4 && active < boxes.length - 1) active++;
        draw();
        api.onInput?.();
      },
      erase() {
        if (api.disabled) return;
        let b = boxes[active];
        if (!b.value && active > 0) b = boxes[--active];
        b.value = b.value.slice(0, -1);
        draw();
        api.onInput?.();
      },
      clear(i) {
        boxes[i].value = '';
        draw();
      },
      bad(i) {
        const el = boxes[i].el;
        el.classList.remove('is-bad');
        void el.offsetWidth;
        el.classList.add('is-bad');
      },
      disabled: false,
      setDisabled(on) {
        api.disabled = on;
        for (const k of keys) if (k instanceof HTMLButtonElement) k.disabled = on;
      },
      /** @type {(() => void) | null} */
      onInput: null,
    };
    draw();
    return api;
  }

  // Lockout after too many wrong PINs (both forms; the server counts them with the logins).
  let lockUntil = 0;
  let lockTimer = 0;
  function startLock(seconds, forms) {
    lockUntil = Date.now() + (Number(seconds) || 300) * 1000;
    clearInterval(lockTimer);
    const tick = () => {
      const left = Math.ceil((lockUntil - Date.now()) / 1000);
      for (const f of forms) {
        f.pins.setDisabled(left > 0);
        $(f.submit).disabled = left > 0;
      }
      if (left <= 0) {
        clearInterval(lockTimer);
        for (const f of forms) if ($(f.msg).dataset.kind === 'wait') setMsg(f.msg, '');
        return;
      }
      const text = T('err.locked', { min: Math.ceil(left / 60) });
      for (const f of forms) if ($(f.msg).textContent !== text) setMsg(f.msg, text, 'wait');
    };
    tick();
    lockTimer = setInterval(tick, 1000);
  }

  // rename
  const namePins = pinForm('name-boxes', 'name-keypad', [T('name.pin')]);
  const pinPins = pinForm('pin-boxes', 'pin-keypad', [T('pin.old'), T('pin.new'), T('pin.again')]);
  const FORMS = [
    { pins: namePins, submit: 'name-save', msg: 'name-msg' },
    { pins: pinPins, submit: 'pin-save', msg: 'pin-msg' },
  ];
  // Same rule as the server and the sign-up step: letters, spaces, hyphens, apostrophes; at least one letter; ≤ 30.
  const cleanName = (s) => s.normalize('NFC').replace(/['’]/g, 'ʼ').replace(/\s+/g, ' ').trim();
  const nameOk = (s) => /^[\p{L} '’ʼ-]{1,30}$/u.test(s) && /\p{L}/u.test(s);
  const nameInput = $('name-new');
  nameInput.addEventListener('input', () => {
    const name = cleanName(nameInput.value);
    const bad = !!name && !nameOk(name);
    nameInput.setAttribute('aria-invalid', String(bad));
    if (bad) setMsg('name-msg', T('name.bad'), 'bad');
    else if ($('name-msg').dataset.kind === 'bad') setMsg('name-msg', '');
  });
  namePins.onInput = () => {
    if ($('name-msg').dataset.kind === 'bad' && !nameInput.getAttribute('aria-invalid')) setMsg('name-msg', '');
  };
  let busy = false;
  $('name-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy || Date.now() < lockUntil) return;
    const name = cleanName(nameInput.value);
    const pin = namePins.boxes[0].value;
    if (!name) return setMsg('name-msg', T('name.empty'), 'bad'), nameInput.focus();
    if (!nameOk(name)) return setMsg('name-msg', T('name.bad'), 'bad'), nameInput.focus();
    if (cleanName(String(auth.user?.name || '')).toLocaleLowerCase(KF.lang) === name.toLocaleLowerCase(KF.lang))
      return setMsg('name-msg', T('name.same'), 'bad');
    if (pin.length < 4) {
      namePins.focus(0);
      namePins.bad(0);
      return setMsg('name-msg', T('pin.needOld'), 'bad');
    }
    busy = true;
    $('name-save').disabled = true;
    setMsg('name-msg', T('busy'));
    let r;
    try {
      r = await auth.rename(name, pin);
    } catch {
      r = { ok: false, error: 'network' };
    }
    busy = false;
    $('name-save').disabled = false;
    namePins.clear(0);
    namePins.focus(0);
    if (r?.ok) {
      nameInput.value = '';
      setMsg('name-msg', T('name.done', { name: auth.user?.name || name }), 'ok');
      KFUI.confetti();
      return;
    }
    const err = r?.error;
    if (err === 'name_taken') return setMsg('name-msg', T('name.taken'), 'bad'), nameInput.focus();
    if (err === 'bad_name') return setMsg('name-msg', T('name.bad'), 'bad'), nameInput.focus();
    if (err === 'auth') return setMsg('name-msg', T('err.auth'), 'bad', authLink());
    if (err === 'locked') return startLock(r.retryAfter, FORMS);
    if (err === 'bad_pin') namePins.bad(0);
    setMsg('name-msg', errorText(r), err === 'bad_pin' || err === 'bad_pin_format' ? 'bad' : 'net');
  });

  // PIN change
  pinPins.onInput = () => {
    if ($('pin-msg').dataset.kind === 'bad') setMsg('pin-msg', '');
  };
  $('pin-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy || Date.now() < lockUntil) return;
    const [old, next, again] = pinPins.boxes.map((b) => b.value);
    const need = (i, key) => {
      pinPins.focus(i);
      pinPins.bad(i);
      setMsg('pin-msg', T(key), 'bad');
    };
    if (old.length < 4) return need(0, 'pin.needOld');
    if (next.length < 4) return need(1, 'pin.needNew');
    if (again.length < 4) return need(2, 'pin.needAgain');
    if (next !== again) {
      pinPins.clear(1);
      pinPins.clear(2);
      return need(1, 'pin.mismatch');
    }
    if (next === old) {
      pinPins.clear(1);
      pinPins.clear(2);
      return need(1, 'pin.sameAsOld');
    }
    busy = true;
    $('pin-save').disabled = true;
    setMsg('pin-msg', T('busy'));
    let r;
    try {
      r = await auth.changePin(old, next);
    } catch {
      r = { ok: false, error: 'network' };
    }
    busy = false;
    $('pin-save').disabled = false;
    if (r?.ok) {
      [0, 1, 2].forEach((i) => pinPins.clear(i));
      pinPins.focus(0);
      setMsg('pin-msg', T('pin.done'), 'ok');
      return;
    }
    const err = r?.error;
    if (err === 'auth') return setMsg('pin-msg', T('err.auth'), 'bad', authLink());
    if (err === 'locked') {
      pinPins.clear(0);
      return startLock(r.retryAfter, FORMS);
    }
    if (err === 'bad_pin') {
      pinPins.clear(0);
      pinPins.focus(0);
      pinPins.bad(0);
    } else if (err === 'bad_pin_format') {
      pinPins.clear(1);
      pinPins.clear(2);
      pinPins.focus(1);
    }
    setMsg('pin-msg', errorText(r), err === 'bad_pin' || err === 'bad_pin_format' ? 'bad' : 'net');
  });

  // ---- Tabs ----
  const allTabs = ['look', 'kit', 'name', 'pin'];
  /** A guest has no name and no PIN to change. */
  const openTabs = () => (auth?.user ? allTabs : allTabs.slice(0, 2));
  function showTab(id, focus = false) {
    tab = id;
    for (const t of allTabs) {
      const btn = $(`tab-${t}`);
      btn.setAttribute('aria-selected', String(t === id));
      btn.tabIndex = t === id ? 0 : -1;
      $(`panel-${t}`).hidden = t !== id;
    }
    if (id === 'look') {
      drawLook();
      if (art) walk();
    }
    if (focus) $(`tab-${id}`).focus();
  }
  for (const t of allTabs) $(`tab-${t}`).addEventListener('click', () => showTab(t));
  $('pf-account')
    .querySelector('[role=tablist]')
    .addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const tabs = openTabs();
      showTab(tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length], true);
    });

  // ---- Keyboard: Esc = back to the school; digits/Backspace go to the PIN pad or the number ----
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.querySelector('dialog[open]')) return; // the shop has its own keys
    const target = /** @type {HTMLElement} */ (e.target);
    const typing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (dirty() && Date.now() - escArmed > 4000) {
        escArmed = Date.now();
        showTab('kit');
        setMsg('kit-msg', T('ed.unsaved'), 'net');
        $('kit-save').focus();
        return;
      }
      location.href = '../';
      return;
    }
    if (typing) return;
    const pins = tab === 'name' ? namePins : tab === 'pin' ? pinPins : null;
    if (/^[0-9]$/.test(e.key)) {
      if (pins) pins.digit(e.key);
      else if (tab === 'kit' && isNumber(kit.mark) && !$('sec-chest').hidden) typeDigit(e.key);
      else return;
      e.preventDefault();
    } else if (e.key === 'Backspace' && pins) {
      e.preventDefault();
      pins.erase();
    } else if (e.key === 'Enter' && pins && !target.closest('a, [type=submit]')) {
      // Enter = submit, also with the focus on a tab, a PIN box or a keypad key (typed PINs end with Enter)
      e.preventDefault();
      $(tab === 'name' ? 'name-form' : 'pin-form').requestSubmit();
    }
  });

  // ---- Who is here: player (editor + account forms) or guest (card + sign-in button) ----
  /** @type {number | string | null | undefined} */
  let shownUser;
  function render() {
    const user = auth?.user;
    const other = shownUser !== (user?.id ?? null);
    shownUser = user?.id ?? null;
    $('pf-guest').hidden = !!user;
    for (const t of allTabs) $(`tab-${t}`).hidden = !openTabs().includes(t);
    if (!openTabs().includes(tab)) showTab('kit');
    if (other) {
      closeShop();
      lookStart = lookNow();
    }
    // a change saved on another device: take it unless the player is in the middle of editing or trying on
    if (other || !changedKit() || savedKey === KFKit.format(kit)) {
      kit = savedKit();
      shelf = other ? homeShelf() : shelf;
      syncMarkMemory();
    }
    savedKey = KFKit.format(savedKit());
    if (user) $('name-now').textContent = T('name.now', { name: user.name });
    else
      $('guest-kits').replaceChildren(
        KFKit.svg({ pattern: 'stripes', c1: 'red', c2: 'white', mark: '7' }),
        KFKit.svg({ pattern: 'sash', c1: 'white', c2: 'green', mark: '1' }),
        KFKit.svg({ pattern: 'hoops', c1: 'navy', c2: 'sky', mark: '⚽' }),
      );
    drawEditor();
    drawLook();
    drawCard();
  }
  /** The shirt that was on the player at the last look: `kit` equal to it = nothing has been changed here. */
  let savedKey = '';
  KF.on('auth', render);
  KF.on('change', () => {
    drawCard();
    drawEditor();
    drawLook();
    if (shop?.view === 'ask') {
      const st = clubState(KFKit.club(shop.id));
      if (st.state !== shop.mode || (shop.mode === 'buy' && KF.get().coins < shop.price)) closeShop();
      else drawShop();
    }
  });
  render();
  if (location.hash === '#look') showTab('look');
})();
