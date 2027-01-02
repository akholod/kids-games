// What's new: one entry per piece of new content, shown once to every player in a dialog on the catalog
// (KF.news(); loaded on the catalog only, before kf.js). Add an entry whenever a game, a feature or a
// big content update is released to the kids; `date` = release day (YYYY-MM-DD; a future date waits).
// Entries older than KF.NEWS_DAYS are not shown any more and can be removed.
// Fields: id (unique, never reused), date, sites ('uk' | 'es'), icon (emoji), optional game (slug: the item
// opens it; hidden while that game is not listed on the site) or link (a catalog hash, e.g. '#creatures'),
// and { title, text } per site language (es: Spain Spanish, «tú», no Cyrillic).
window.KF_NEWS = [
  {
    id: 'workshop',
    date: '2027-01-02',
    sites: ['uk', 'es'],
    icon: '🔦',
    game: 'workshop',
    uk: {
      title: 'Майстерня! 🔦',
      text: 'У лабораторії зʼявився справжній ліхтарик. Розбери його, знайди, чому не світить, і збери знову!',
    },
    es: {
      title: '¡El taller! 🔦',
      text: 'En el laboratorio hay una linterna de verdad. Desmóntala, averigua por qué no se enciende ¡y vuelve a montarla!',
    },
  },
  {
    id: 'school-alive',
    date: '2026-12-29',
    sites: ['uk', 'es'],
    icon: '🐸',
    uk: {
      title: 'Школа ожила! 🐸',
      text: 'У школі тепер живуть друзі: жаба, прибулець, цар Мідас. А за дверима великий двір: гойдалки, ставок і море. Загубишся, відкрий карту!',
    },
    es: {
      title: '¡El cole cobra vida! 🐸',
      text: 'Ahora en el cole viven amigos: la rana, el extraterrestre y el rey Midas. Y fuera hay un patio enorme: columpios, un estanque y el mar. ¿Te pierdes? ¡Abre el mapa!',
    },
  },
  {
    id: 'school-coins',
    date: '2026-12-29',
    sites: ['uk', 'es'],
    icon: '🪙',
    uk: {
      title: 'Монетки у школі! 🪙',
      text: 'Щодня у школі та у дворі зʼявляються монетки. Знайди їх усі! А інколи там чекає подарунок із карткою.',
    },
    es: {
      title: '¡Monedas en el cole! 🪙',
      text: 'Cada día aparecen monedas en el cole y en el patio. ¡Encuéntralas todas! Y a veces te espera un regalo con una carta.',
    },
  },
  {
    id: 'school',
    date: '2026-12-28',
    sites: ['uk', 'es'],
    icon: '🏫',
    uk: {
      title: 'Моя школа! 🏫',
      text: 'Тепер ігри живуть у справжній школі! Ходи по класах, зазирни на стадіон і в ковчег. А надворі — сніг і ялинка!',
    },
    es: {
      title: '¡Mi cole! 🏫',
      text: '¡Ahora los juegos viven en un cole de verdad! Pasea por las clases, visita el estadio y el arca. ¡Y fuera hay nieve y un árbol de Navidad!',
    },
  },
  {
    id: 'island',
    date: '2026-12-28',
    sites: ['uk', 'es'],
    icon: '🏝️',
    game: 'island',
    uk: {
      title: 'Острів знань! 🏝️',
      text: 'Побудуй своє місто! Відповідай на питання й отримуй будинки, магазини і навіть стадіон. Жителі вже чекають на тебе!',
    },
    es: {
      title: '¡La isla del saber! 🏝️',
      text: '¡Construye tu propia ciudad! Responde preguntas y gana casas, tiendas y hasta un estadio. ¡Los vecinos ya te esperan!',
    },
  },
  {
    id: 'club-shirts',
    date: '2026-12-28',
    sites: ['uk', 'es'],
    icon: '👕',
    uk: {
      title: 'Футболки клубів! 👕',
      text: 'Одягни футболку улюбленого клубу: перша — безкоштовно! А ще обери собі зачіску й колір волосся.',
    },
    es: {
      title: '¡Camisetas de clubes! 👕',
      text: 'Ponte la camiseta de tu club favorito: ¡la primera es gratis! Y elige tu peinado y tu color de pelo.',
    },
  },
  {
    id: 'magic-cards',
    date: '2026-12-28',
    sites: ['uk', 'es'],
    icon: '✨',
    uk: {
      title: 'Чарівні картки ✨',
      text: 'Нахиляй картку — легендарні сяють веселкою! Пакунок можна розірвати пальцем. А ще в іграх з’явилися звуки: вимкнути їх можна кнопкою 🔊.',
    },
    es: {
      title: 'Cartas mágicas ✨',
      text: 'Inclina la carta: ¡las legendarias brillan como un arcoíris! Rasga el sobre con el dedo. Y ahora los juegos tienen sonido: puedes quitarlo con el botón 🔊.',
    },
  },
  {
    id: 'starwars',
    date: '2026-12-24',
    sites: ['uk', 'es'],
    icon: '🚀',
    link: '#starwars',
    uk: {
      title: 'Нові картки: Зоряні війни! 🚀',
      text: 'Збери 200 героїв галактики! Відкривай пакунки, перевертай картки — там досьє героя — і обмінюйся повторками з друзями.',
    },
    es: {
      title: '¡Nuevas cartas: Star Wars! 🚀',
      text: '¡Colecciona 200 héroes de la galaxia! Abre sobres, da la vuelta a las cartas para ver su ficha e intercambia las repetidas con tus amigos.',
    },
  },
  {
    id: 'english-bedroom',
    date: '2026-12-07',
    sites: ['uk', 'es'],
    icon: '🛏️',
    game: 'english-bedroom',
    uk: {
      title: 'Нова гра: Bedroom 🛏️',
      text: 'Готуйся до іспиту з англійської: речі в кімнаті, This is / These are, Is there…? і справжня розмова — говори в мікрофон!',
    },
    es: {
      title: 'Juego nuevo: Bedroom 🛏️',
      text: 'Prepara el examen de inglés: las cosas de tu habitación, This is / These are, Is there…? y una conversación de verdad, ¡habla al micrófono!',
    },
  },
  {
    id: 'column-math',
    date: '2026-12-07',
    sites: ['uk', 'es'],
    icon: '🧮',
    game: 'column-math',
    uk: {
      title: 'Нова гра: Стовпчиком! 🧮',
      text: 'Множ, додавай і віднімай у стовпчик, тренуй ×10, 100, 1000 і розв’язуй задачі — як на іспиті!',
    },
    es: {
      title: 'Juego nuevo: ¡En columna! 🧮',
      text: 'Multiplica, suma y resta en columna, practica ×10, 100 y 1000 y resuelve problemas, ¡como en el examen!',
    },
  },
  {
    id: 'round-purse',
    date: '2026-12-04',
    sites: ['uk', 'es'],
    icon: '🪙',
    uk: {
      title: 'Монети — після матчу!',
      text: 'Під час гри монети збираються в гаманці матчу. Дограй до результату — і вони стануть твоїми. Якщо вийдеш раніше, ці монети не зарахуються.',
    },
    es: {
      title: '¡Monedas al terminar el partido!',
      text: 'Mientras juegas, las monedas se guardan para este partido. Llega al resultado para recibirlas. Si sales antes, perderás esas monedas.',
    },
  },
  {
    id: 'trade',
    date: '2026-11-27',
    sites: ['uk', 'es'],
    icon: '🔁',
    link: '#album',
    uk: {
      title: 'Міняй повторки!',
      text: 'Віддай повторку й отримай картку, якої ще немає в альбомі. Міняйся з усіма або з другом!',
    },
    es: {
      title: '¡Cambia tus repetidas!',
      text: 'Da una carta repetida y consigue una que te falte. ¡Intercambia con todos o con un amigo!',
    },
  },
  {
    id: 'religion',
    date: '2026-11-27',
    sites: ['uk', 'es'],
    icon: '🕊️',
    game: 'religion',
    uk: {
      title: 'Ноїв ковчег',
      text: 'Нова гра до контрольної з релігії! Пройди вісім станцій про Ноя, покликання, Мойсея, Адвент і Різдво. За кожну станцію на ковчег піднімається пара звірів. А на останній станції є всі 12 питань контрольної.',
    },
    es: {
      title: 'El arca de Noé',
      text: '¡Nuevo juego para la prueba de Religión! Pasa las ocho estaciones sobre Noé, la vocación, Moisés, el Adviento y la Navidad. Por cada estación sube al arca una pareja de animales. Y en la última están las 12 preguntas de la prueba.',
    },
  },
  {
    id: 'math-review',
    date: '2026-11-27',
    sites: ['uk', 'es'],
    icon: '🔁',
    game: 'math-exam',
    uk: {
      title: 'Повторення в Examen de mates',
      text: 'В Examen de mates теж можна потренувати помилки! На екрані «📋 Мої помилки» натисни «🔁 Потренувати помилки» — і отримаєш нові приклади з тем, які були важкими.',
    },
    es: {
      title: 'Repaso en Examen de mates',
      text: '¡Ahora también puedes repasar tus fallos en Examen de mates! En «📋 Mis fallos» pulsa «🔁 Repasar mis fallos» y te saldrán ejercicios nuevos de los temas más difíciles.',
    },
  },
  {
    id: 'review-reminder',
    date: '2026-11-26',
    sites: ['uk', 'es'],
    icon: '🔁',
    uk: {
      title: 'Питання повертаються',
      text: 'Виправлене питання повернеться через 1, 3 і 7 днів — так його краще запам’ятаєш. Скільки питань чекає на повторення, показує значок 🔁 на картці гри.',
    },
    es: {
      title: 'Las preguntas vuelven',
      text: 'Una pregunta corregida vuelve después de 1, 3 y 7 días: así la recuerdas mejor. El icono 🔁 en la tarjeta del juego te dice cuántas preguntas esperan un repaso.',
    },
  },
  {
    id: 'exam-review',
    date: '2026-11-26',
    sites: ['uk', 'es'],
    icon: '🔁',
    uk: {
      title: 'Потренуй свої помилки',
      text: 'На екрані «📋 Мої помилки» з’явилася кнопка «🔁 Потренувати помилки». Вона збирає раунд із питань, які були важкими. Відповіси правильно без підказки — і з’явиться позначка ✓ Виправлено!',
    },
    es: {
      title: 'Repasa tus fallos',
      text: 'En la pantalla «📋 Mis fallos» hay un botón nuevo: «🔁 Repasar mis fallos». Te prepara una ronda con las preguntas que fallaste. Acierta sin ayuda y verás la marca ✓ Corregido.',
    },
  },
  {
    id: 'exam-mistakes',
    date: '2026-11-25',
    sites: ['uk', 'es'],
    icon: '📋',
    uk: {
      title: 'Мої помилки',
      text: 'В іграх для підготовки до іспитів з’явилася кнопка «📋 Мої помилки». Там видно, які питання варто повторити. І нове правило на станціях: 3 помилки — і раунд закінчується без монет. Не поспішай, подумай!',
    },
    es: {
      title: 'Mis fallos',
      text: 'En los juegos para preparar los exámenes hay un botón nuevo: «📋 Mis fallos». Ahí ves qué preguntas te conviene repasar. Y una regla nueva en las estaciones: con 3 fallos la ronda termina sin monedas. ¡Sin prisa, piénsalo bien!',
    },
  },
  {
    id: 'naturales-animales',
    date: '2026-11-19',
    sites: ['uk', 'es'],
    icon: '🦁',
    game: 'naturales-animales',
    uk: {
      title: 'Нова гра: Expedición safari',
      text: 'Вирушай на сафарі на джипі та готуйся до іспиту з Naturales: що їдять тварини, як рухаються, як народжуються і до якої групи належать.',
    },
    es: {
      title: 'Nuevo juego: Expedición safari',
      text: 'Sal de safari en jeep y prepara el examen de Naturales: qué comen los animales, cómo se mueven, cómo nacen y a qué grupo pertenecen.',
    },
  },
  {
    id: 'sociales-clima',
    date: '2026-11-18',
    sites: ['uk', 'es'],
    icon: '🎈',
    game: 'sociales-clima',
    uk: {
      title: 'Нова гра: La vuelta al mundo en globo',
      text: 'Літай на повітряній кулі та готуйся до іспиту з Sociales: погода, клімат і краєвиди. Обминай грозу!',
    },
    es: {
      title: 'Nuevo juego: La vuelta al mundo en globo',
      text: 'Vuela en globo y prepara el examen de Sociales: el tiempo, el clima y los paisajes. ¡Esquiva la tormenta!',
    },
  },
  {
    id: 'lengua-poemas',
    date: '2026-11-16',
    sites: ['uk', 'es'],
    icon: '📝',
    game: 'lengua-poemas',
    uk: {
      title: 'Нова гра: La liga de las palabras',
      text: 'Готуйся до іспиту з Lengua: суфікси, B і V, займенники та скоромовки. Стань воротарем!',
    },
    es: {
      title: 'Nuevo juego: La liga de las palabras',
      text: 'Prepara el examen de Lengua: sufijos, b y v, pronombres y trabalenguas. ¡Haz grandes paradas!',
    },
  },
  {
    id: 'cultura-asturiana',
    date: '2026-11-08',
    sites: ['uk', 'es'],
    icon: '🐄',
    game: 'cultura-asturiana',
    uk: {
      title: 'Нова гра: Cultura asturiana',
      text: 'Нагодуй гочу, приготуй качопо, знайди слова — і будь готовий до іспиту.',
    },
    es: {
      title: 'Nuevo juego: Cultura asturiana',
      text: 'Dale de comer al gochu, cocina un cachopo, busca palabras… ¡y prepara el examen!',
    },
  },
  {
    id: 'creatures',
    date: '2026-11-08',
    sites: ['uk', 'es'],
    icon: '🐲',
    link: '#creatures',
    uk: {
      title: 'Нова колекція: істоти',
      text: '300 карток з двома сторонами. Купи пакунок за монети й переверни картку!',
    },
    es: {
      title: 'Nueva colección: criaturas',
      text: '300 cartas con dos caras. ¡Compra un sobre con monedas y dale la vuelta!',
    },
  },
];
