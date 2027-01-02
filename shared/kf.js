// Keeper Fun Games — shared progress core (coins, football cards, achievements).
// Storage: localStorage (same origin for all games => shared progress).
// Usage in a game:  <script src="../../shared/kf.js"></script>
//   KF.answer('penalty-multiply', true)          // per answer (+1 coin, or { coin: 0.5 } etc.)
//   KF.roundStart('penalty-multiply')            // a round's coins wait in the round purse (memory only)
//   KF.finishGame('penalty-multiply', { score: 4, max: 5 })  // end of round: purse + perfect bonus (+5, or { bonus }) reach the wallet
// Game coins pass a daily budget per game: DAY_CAP in full, then a third (see earn).
//   KF.on('achievement', (a) => ...)  KF.on('coins', (delta) => ...)  KF.on('purse'|'settle', ...)
// Test mode (for parents): open any page with ?parent — progress goes to a
// per-tab sandbox (sessionStorage) and never touches the real one.
// ?parent=off leaves test mode. Mode sticks across pages of the same tab.
'use strict';

(() => {
  const REAL_KEY = 'kf-progress-v1';
  const TEST_KEY = 'kf-progress-test';
  const TEST_FLAG = 'kf-test-mode';
  const TEST_COINS = 100;
  const PACK_PRICE = 10;
  const DAY_CAP = 40;
  const AVATARS = ['⚽', '🧤', '🥅', '🏆', '⭐', '🔥', '🦁', '🐯', '🦊', '🐼', '🚀', '⚡'];
  const PACK_SIZE = 3;
  const USER_KEY = 'kf-user';
  const slotKey = (id) => `kf-sync-u${id}`;
  const PUSH_DELAY = 1500;

  const detectTestMode = () => {
    try {
      const param = new URLSearchParams(location.search).get('parent');
      if (param === 'off' || param === '0') sessionStorage.removeItem(TEST_FLAG);
      else if (param !== null) sessionStorage.setItem(TEST_FLAG, '1');
      return sessionStorage.getItem(TEST_FLAG) === '1';
    } catch {
      return false;
    }
  };

  const TEST_MODE = detectTestMode();

  // ?home=list keeps the old list of games in this tab instead of the school (?home=school drops it).
  // The gate in index.html must come to the same answer: it loads the styles of the school.
  const HOME_LIST = (() => {
    const param = new URLSearchParams(location.search).get('home');
    try {
      if (param === 'list') sessionStorage.setItem('kf-home-list', '1');
      else if (param !== null) sessionStorage.removeItem('kf-home-list');
      return sessionStorage.getItem('kf-home-list') === '1';
    } catch {
      return param === 'list'; // storage disabled
    }
  })();

  // Site language: 'uk' (main site) or 'es' (Spanish site), from shared/site.js.
  // ?lang=es / ?lang=uk overrides it for this tab (for testing), ?lang=off drops the override.
  const LANGS = ['uk', 'es'];
  const LANG_FLAG = 'kf-lang';
  const detectLang = () => {
    const site = LANGS.includes(window.KF_SITE?.lang) ? window.KF_SITE.lang : 'uk';
    try {
      const param = new URLSearchParams(location.search).get('lang');
      if (param === 'off') sessionStorage.removeItem(LANG_FLAG);
      else if (LANGS.includes(param)) sessionStorage.setItem(LANG_FLAG, param);
      const forced = sessionStorage.getItem(LANG_FLAG);
      return LANGS.includes(forced) ? forced : site;
    } catch {
      return site;
    }
  };
  const LANG = /** @type {KFLang} */ (detectLang());
  if (typeof document !== 'undefined' && document.documentElement) document.documentElement.lang = LANG;

  // T = i18n({ uk: {...}, es: {...} }); T('key', { n: 3 }) — missing keys fall back to uk, then to the key.
  // Values are strings with {var} placeholders or functions (vars) => string (plurals).
  // T.apply(root) fills [data-i18n] text and [data-i18n-placeholder|-aria-label|-title] attributes.
  const i18n = (dicts) => {
    const dict = { ...dicts.uk, ...dicts[LANG] };
    const T = (key, vars = {}) => {
      const v = dict[key];
      if (typeof v === 'function') return v(vars);
      if (typeof v !== 'string') return key;
      return v.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
    };
    T.has = (key) => key in dict;
    T.apply = (root = document) => {
      for (const el of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll('[data-i18n]'))) el.textContent = T(el.dataset.i18n);
      for (const attr of ['placeholder', 'aria-label', 'title']) {
        for (const el of root.querySelectorAll(`[data-i18n-${attr}]`)) el.setAttribute(attr, T(el.getAttribute(`data-i18n-${attr}`)));
      }
    };
    return T;
  };
  const KEY = TEST_MODE ? TEST_KEY : REAL_KEY;
  const store = TEST_MODE ? sessionStorage : localStorage;

  // Texts of the core (catalog titles, achievements, card categories). Games have their own dictionaries.
  const T = i18n({
    uk: {
      'cat.math': 'Математика',
      'cat.english': 'Англійська',
      'cat.fun': 'Футбол-розваги',
      'cat.sociales': 'Світ навколо нас',
      'cat.ukrainian': 'Українська мова',
      'cat.lengua': 'Іспанська мова',
      'card.common': 'Звичайна',
      'card.futsal': 'Футзал',
      'card.rare': 'Рідкісна',
      'card.legend': 'Легенда',
      'creature.common': 'Звичайна',
      'creature.rare': 'Рідкісна',
      'creature.legend': 'Легендарна',
      'first-game.title': 'Перший матч',
      'first-game.desc': 'Зіграй першу гру',
      'goals-10.title': '10 голів',
      'goals-10.desc': 'Дай 10 правильних відповідей',
      'goals-50.title': 'Бомбардир',
      'goals-50.desc': '50 правильних відповідей',
      'goals-200.title': 'Золота бутса',
      'goals-200.desc': '200 правильних відповідей',
      'perfect.title': 'Сухий матч',
      'perfect.desc': 'Пройди гру без жодної помилки',
      'streak-5.title': 'Серія 5',
      'streak-5.desc': '5 правильних відповідей поспіль',
      'streak-15.title': 'Нестримний',
      'streak-15.desc': '15 правильних відповідей поспіль',
      'games-10.title': 'Сезон',
      'games-10.desc': 'Зіграй 10 ігор',
      'days-3.title': 'Тренування 3 дні',
      'days-3.desc': 'Грай 3 дні поспіль',
      'first-pack.title': 'Перший пакунок',
      'first-pack.desc': 'Відкрий пакунок карток',
      'album-10.title': 'Колекціонер',
      'album-10.desc': 'Збери 10 різних карток',
      'album-50.title': 'Великий колекціонер',
      'album-50.desc': 'Збери 50 різних карток',
      'album-full.title': 'Повний альбом',
      'album-full.desc': 'Збери всі картки',
      'legend.title': 'Легенда!',
      'legend.desc': 'Знайди легенду',
      'rare.title': 'Зірка',
      'rare.desc': 'Знайди рідкісну картку',
      'futsal.title': 'Футзаліст',
      'futsal.desc': 'Збери 5 футзалістів',
      'ukraine-5.title': 'Синьо-жовті',
      'ukraine-5.desc': 'Збери 5 українців',
      'ukraine.title': 'Збірна України',
      'ukraine.desc': 'Збери всіх українців',
      'keeper-wall.title': 'Стіна',
      'keeper-wall.desc': 'Зроби 25 сейвів у грі «Воротар»',
      'keeper-gloves.title': 'Нові рукавиці',
      'keeper-gloves.desc': 'Купи нові рукавиці у грі «Воротар»',
      'words-30.title': 'Збірна слів',
      'words-30.desc': '30 слів у команді гри «Команда слів»',
      'math-exam.title': 'Іспит з математики',
      'math-exam.desc': 'Склади «Examen de mates»: пройди матч-іспит',
      'planet-notable.title': 'Знавець планети',
      'planet-notable.desc': 'Іспит «El planeta donde vivimos» на Notable або краще',
      'creatures-10.title': 'Друзі з казки',
      'creatures-10.desc': 'Збери 10 різних істот',
      'creatures-50.title': 'Знавець істот',
      'creatures-50.desc': 'Збери 50 різних істот',
      'creatures-full.title': 'Усі істоти',
      'creatures-full.desc': 'Збери всіх істот',
      'creature-legend.title': 'Легендарна істота',
      'creature-legend.desc': 'Знайди легендарну істоту',
      'starwars-10.title': 'Юний падаван',
      'starwars-10.desc': 'Збери 10 різних карток Зоряних війн',
      'starwars-50.title': 'Лицар-джедай',
      'starwars-50.desc': 'Збери 50 різних карток Зоряних війн',
      'starwars-full.title': 'Уся галактика',
      'starwars-full.desc': 'Збери всі картки Зоряних війн',
      'starwars-legend.title': 'Легенда галактики',
      'starwars-legend.desc': 'Знайди легендарну картку Зоряних війн',
    },
    es: {
      'cat.math': 'Matemáticas',
      'cat.english': 'Inglés',
      'cat.fun': 'Fútbol y diversión',
      'cat.sociales': 'Ciencias',
      'cat.ukrainian': 'Ucraniano',
      'cat.lengua': 'Lengua',
      'card.common': 'Común',
      'card.futsal': 'Fútbol sala',
      'card.rare': 'Rara',
      'card.legend': 'Leyenda',
      'creature.common': 'Común',
      'creature.rare': 'Rara',
      'creature.legend': 'Legendaria',
      'first-game.title': 'Primer partido',
      'first-game.desc': 'Juega tu primera partida',
      'goals-10.title': '10 goles',
      'goals-10.desc': 'Da 10 respuestas correctas',
      'goals-50.title': 'Goleador',
      'goals-50.desc': '50 respuestas correctas',
      'goals-200.title': 'Bota de Oro',
      'goals-200.desc': '200 respuestas correctas',
      'perfect.title': 'Portería a cero',
      'perfect.desc': 'Termina una partida sin ningún fallo',
      'streak-5.title': 'Racha de 5',
      'streak-5.desc': '5 respuestas correctas seguidas',
      'streak-15.title': 'Imparable',
      'streak-15.desc': '15 respuestas correctas seguidas',
      'games-10.title': 'Temporada',
      'games-10.desc': 'Juega 10 partidas',
      'days-3.title': 'Entrenamiento de 3 días',
      'days-3.desc': 'Juega 3 días seguidos',
      'first-pack.title': 'Primer sobre',
      'first-pack.desc': 'Abre un sobre de cartas',
      'album-10.title': 'Coleccionista',
      'album-10.desc': 'Consigue 10 cartas distintas',
      'album-50.title': 'Gran coleccionista',
      'album-50.desc': 'Consigue 50 cartas distintas',
      'album-full.title': 'Álbum completo',
      'album-full.desc': 'Consigue todas las cartas',
      'legend.title': '¡Leyenda!',
      'legend.desc': 'Encuentra una leyenda',
      'rare.title': 'Estrella',
      'rare.desc': 'Encuentra una carta rara',
      'futsal.title': 'Jugador de sala',
      'futsal.desc': 'Consigue 5 jugadores de fútbol sala',
      'ukraine-5.title': 'Azul y amarillo',
      'ukraine-5.desc': 'Consigue 5 ucranianos',
      'ukraine.title': 'Selección de Ucrania',
      'ukraine.desc': 'Consigue a todos los ucranianos',
      'keeper-wall.title': 'El muro',
      'keeper-wall.desc': 'Haz 25 paradas en el juego «Portero»',
      'keeper-gloves.title': 'Guantes nuevos',
      'keeper-gloves.desc': 'Compra guantes nuevos en el juego «Portero»',
      'words-30.title': 'Selección de palabras',
      'words-30.desc': '30 palabras en el equipo de «Equipo de palabras»',
      'math-exam.title': 'Examen de mates',
      'math-exam.desc': 'Aprueba el «Examen de mates»: termina el partido-examen',
      'planet-notable.title': 'Experto del planeta',
      'planet-notable.desc': 'Saca Notable o más en el examen «El planeta donde vivimos»',
      'creatures-10.title': 'Amigos mágicos',
      'creatures-10.desc': 'Consigue 10 criaturas distintas',
      'creatures-50.title': 'Experto en criaturas',
      'creatures-50.desc': 'Consigue 50 criaturas distintas',
      'creatures-full.title': 'Todas las criaturas',
      'creatures-full.desc': 'Consigue todas las criaturas',
      'creature-legend.title': 'Criatura legendaria',
      'creature-legend.desc': 'Encuentra una criatura legendaria',
      'starwars-10.title': 'Joven padawan',
      'starwars-10.desc': 'Consigue 10 cartas distintas de Star Wars',
      'starwars-50.title': 'Caballero Jedi',
      'starwars-50.desc': 'Consigue 50 cartas distintas de Star Wars',
      'starwars-full.title': 'Toda la galaxia',
      'starwars-full.desc': 'Consigue todas las cartas de Star Wars',
      'starwars-legend.title': 'Leyenda galáctica',
      'starwars-legend.desc': 'Encuentra una carta legendaria de Star Wars',
    },
  });

  // Catalog registry. status: 'ready' | 'beta' (visible only in test mode) | 'soon'
  // place: its room on the home screen «Моя школа» (home/places.js).
  // sites: where the game is shown ('uk' = main site, 'es' = Spanish site). title/desc are the Ukrainian texts
  // (kept for compatibility); es: { title, desc } are the Spanish ones. KF.siteGames() resolves both.
  /** @type {KFGame[]} */
  const GAMES = [
    {
      slug: 'goalkeeper',
      title: 'Воротар',
      emoji: '🧤',
      category: 'fun',
      place: 'stadium',
      desc: 'Відбивай удари і віддавай точний пас. Футзал 5×5!',
      status: 'ready',
      sites: ['uk'],
      es: { title: 'Portero', desc: 'Para los tiros y da un pase preciso. ¡Fútbol sala 5×5!' },
    },
    {
      slug: 'math-exam',
      reviewRound: true,
      mixedRounds: true,
      title: 'Examen de mates',
      emoji: '📝',
      category: 'math',
      place: 'math',
      desc: 'Готуємось до іспиту: llevadas, redondeo, valor.',
      status: 'ready',
      sites: ['uk', 'es'],
      es: { title: 'Examen de mates', desc: 'Prepárate para el examen: llevadas, redondeo y valor posicional.' },
    },
    {
      slug: 'penalty-multiply',
      title: 'Пенальті-множення',
      emoji: '⚽',
      category: 'math',
      place: 'stadium',
      desc: 'Розв’яжи приклад і забий гол!',
      status: 'ready',
      sites: ['uk', 'es'],
      es: { title: 'Penaltis de multiplicar', desc: 'Resuelve la operación y ¡marca gol!' },
    },
    {
      slug: 'column-math',
      mixedRounds: true,
      title: 'Стовпчиком!',
      emoji: '🧮',
      category: 'math',
      place: 'math',
      desc: 'Стовпчик, ×10, 100, 1000 і задачі — готуємось до іспиту!',
      status: 'ready',
      sites: ['uk', 'es'],
      es: { title: '¡En columna!', desc: 'Columnas, ×10, 100 y 1000 y problemas: ¡prepárate para el examen!' },
    },
    {
      slug: 'word-match',
      title: 'Команда слів',
      emoji: '🗣️',
      category: 'english',
      place: 'english',
      desc: 'Англійські слова: футбол, школа, планета. Кожне вивчене слово — новий гравець у команді!',
      status: 'ready',
      sites: ['uk', 'es'],
      es: { title: 'Equipo de palabras', desc: 'Palabras en inglés del fútbol, el cole y el planeta. ¡Cada palabra es un fichaje!' },
    },
    {
      slug: 'football-quiz',
      title: 'Футбольний квіз',
      emoji: '🏆',
      category: 'fun',
      place: 'stadium',
      desc: 'Чемпіонати, клуби, зірки й правила. Українською, español, English.',
      status: 'ready',
      sites: ['uk', 'es'],
      es: { title: 'Quiz de fútbol', desc: 'Campeonatos, clubes, estrellas y reglas. ¡A ver cuánto sabes!' },
    },
    {
      slug: 'sociales-planeta',
      reviewRound: true,
      title: 'El planeta donde vivimos',
      emoji: '🌍',
      category: 'sociales',
      place: 'globe',
      desc: 'Готуємось до іспиту з Ciencias Sociales: Unidad 1 — шари Землі, карти, сторони світу.',
      status: 'ready',
      sites: ['uk', 'es'],
      es: { title: 'El planeta donde vivimos', desc: 'Prepárate para el examen de la Unidad 1: capas de la Tierra, mapas y orientación.' },
    },
    {
      slug: 'naturales-entorno',
      reviewRound: true,
      title: 'Conozco mi entorno',
      emoji: '🌿',
      category: 'sociales',
      place: 'lab',
      desc: 'Готуємось до іспиту з Ciencias de la Naturaleza: Unidad 1 — екосистеми, рельєф і скелі, п’ять царств, бережемо довкілля.',
      status: 'ready',
      sites: ['uk', 'es'],
      es: {
        title: 'Conozco mi entorno',
        desc: 'Prepárate para el examen de Naturales, Unidad 1: ecosistemas, relieve y rocas, los cinco reinos y el cuidado del entorno.',
      },
    },
    {
      slug: 'lengua-mundo',
      reviewRound: true,
      title: 'Lenguas por el mundo',
      emoji: '✈️',
      category: 'lengua',
      place: 'library',
      desc: 'Готуємось до іспиту з Lengua Castellana: Unidad 1 — легенди, синоніми й антоніми, крапка і велика літера, іменник, розмова, записка й оголошення.',
      status: 'ready',
      sites: ['uk', 'es'],
      es: {
        title: 'Lenguas por el mundo',
        desc: 'Prepárate para el examen de Lengua, Unidad 1: leyendas, sinónimos y antónimos, el punto y la mayúscula, el nombre, la conversación, la nota y el aviso.',
      },
    },
    {
      slug: 'lengua-poemas',
      reviewRound: true,
      title: 'La liga de las palabras',
      emoji: '📝',
      category: 'lengua',
      place: 'library',
      desc: 'Готуємось до іспиту з Lengua Castellana: Tema 3 — похідні слова й суфікси, b чи v, займенники, проза і вірш, скоромовки, c/z/s, крапка і велика літера.',
      status: 'ready',
      sites: ['uk', 'es'],
      es: {
        title: 'La liga de las palabras',
        desc: 'Prepárate para el examen de Lengua, Tema 3: palabras derivadas, b o v, los pronombres, prosa y verso, trabalenguas, c, z y s, el punto y la mayúscula.',
      },
    },
    {
      slug: 'english-animals',
      reviewRound: true,
      title: 'Animals',
      emoji: '🦜',
      category: 'english',
      place: 'english',
      desc: 'Готуємось до іспиту з англійської: Unit 1 «Animals» — тварини, прикметники, It’s / They’re, Is it…? / Are they…?, It’s got…, історія й аудіювання.',
      status: 'ready',
      sites: ['uk', 'es'],
      es: {
        title: 'Animals',
        desc: 'Prepárate para el examen de inglés, Unit 1 «Animals»: animales, adjetivos, It’s / They’re, Is it…? / Are they…?, It’s got…, la historia y listening.',
      },
    },
    {
      slug: 'english-bedroom',
      reviewRound: true,
      title: 'Bedroom',
      emoji: '🛏️',
      category: 'english',
      place: 'english',
      desc: 'Готуємось до іспиту з англійської: Unit 2 «Bedroom» — речі в кімнаті, This is / These are, my / our, above · behind · between, Is there…?, де ми спимо, історія про інопланетянина і speaking (відгадай кімнату, вибач).',
      status: 'ready',
      sites: ['uk', 'es'],
      es: {
        title: 'Bedroom',
        desc: 'Prepárate para el examen de inglés, Unit 2 «Bedroom»: las cosas del dormitorio, This is / These are, my / our, above · behind · between, Is there…?, dónde dormimos, la historia del alien y el speaking (adivina la habitación y pide perdón).',
      },
    },
    {
      slug: 'cultura-asturiana',
      reviewRound: true,
      title: 'Cultura asturiana',
      emoji: '🐄',
      category: 'sociales',
      place: 'horreo',
      desc: 'Готуємось до іспиту з Cultura Asturiana за 1-й триместр: казка про вакейру й принцесу, касерія і прислів’я, корови, гочу й ковбаси, Самартін, Сан-Хуан, волинка і Данса Прима, класики-каскаю.',
      status: 'ready',
      sites: ['uk', 'es'],
      es: {
        title: 'Cultura asturiana',
        desc: 'Prepárate para el examen del 1.er trimestre: la vaqueira y la princesa, la casería y los refranes, vacas, gochu y embutidos, el Samartín, el San Xuan, la gaita y el cascayu.',
      },
    },
    {
      slug: 'religion',
      reviewRound: true,
      title: 'Ноїв ковчег',
      emoji: '🕊️',
      category: 'sociales',
      place: 'ark',
      desc: 'Готуємось до контрольної з релігії (Religión, 3 клас), теми 1–3: Ной, покликання, обов’язок і довіра, Мойсей і завіт, Адвент, Різдво.',
      status: 'ready',
      sites: ['uk', 'es'],
      es: {
        title: 'El arca de Noé',
        desc: 'Prepárate para la prueba de Religión (temas 1–3): Noé, la vocación, el compromiso, Moisés y la alianza, el Adviento y la Navidad.',
      },
    },
    {
      slug: 'sociales-clima',
      reviewRound: true,
      title: 'La vuelta al mundo en globo',
      emoji: '🎈',
      category: 'sociales',
      place: 'globe',
      desc: 'Готуємось до іспиту з Ciencias Sociales: Tema 2 — погода і клімат, прогноз на карті Іспанії, кліматичні зони й ландшафти, кліматограма, рельєф, клімати Іспанії.',
      status: 'ready',
      sites: ['uk', 'es'],
      es: {
        title: 'La vuelta al mundo en globo',
        desc: 'Prepárate para la prueba de Sociales, Tema 2: tiempo y clima, el mapa del tiempo, zonas climáticas y paisajes, el climograma, el relieve y los climas de España.',
      },
    },
    {
      slug: 'naturales-animales',
      reviewRound: true,
      title: 'Сафарі-експедиція',
      emoji: '🦁',
      category: 'sociales',
      place: 'lab',
      desc: 'Готуємось до іспиту з Ciencias de la Naturaleza: Unidad 2 — що їдять тварини, зуби, як рухаються й народжуються, хребетні й безхребетні.',
      status: 'ready',
      sites: ['uk', 'es'],
      es: {
        title: 'Expedición safari',
        desc: 'Prepárate para el examen de Naturales, Unidad 2: qué comen los animales, sus dientes, cómo se mueven y nacen, vertebrados e invertebrados.',
      },
    },
    {
      slug: 'coach-simon',
      title: 'Тренер-Саймон',
      emoji: '🚦',
      category: 'fun',
      place: 'stadium',
      desc: 'Запам’ятай вогники у воротах і лови команди тренера: ¡Arriba! Top left!',
      status: 'ready',
      sites: ['uk', 'es'],
      es: { title: 'Simón dice', desc: 'Recuerda las luces de la portería y reacciona a las órdenes: ¡Arriba! Top left!' },
    },
    {
      slug: 'chytanka',
      title: 'Читанка-мандрівка',
      emoji: '🧭',
      category: 'ukrainian',
      place: 'library',
      desc: 'Мандруй Україною і читай по складах: за кожне місто — печатка в паспорті!',
      status: 'ready',
      sites: ['uk'],
      es: { title: 'Lectura en ucraniano', desc: 'Lee palabras en ucraniano por sílabas viajando por Ucrania.' },
    },
    {
      slug: 'dictado',
      title: 'Dictado del míster',
      emoji: '📝',
      category: 'lengua',
      place: 'library',
      desc: 'Іспанський диктант від тренера: b чи v, h, ll чи y, тильда, ¿? і ¡!',
      status: 'ready',
      sites: ['uk', 'es'],
      es: { title: 'Dictado del míster', desc: 'El míster dicta y tú escribes: b o v, h, ll o y, la tilde, ¿? y ¡!' },
    },
    {
      slug: 'island',
      noRecord: true,
      title: 'Острів знань',
      emoji: '🏝️',
      category: 'fun',
      place: 'pier',
      desc: 'Відповідай на питання і будуй своє місто: дім, школу, парк і навіть стадіон!',
      status: 'ready',
      sites: ['uk', 'es'],
      es: { title: 'La isla del saber', desc: 'Responde preguntas y construye tu ciudad: casas, un cole, un parque ¡y hasta un estadio!' },
    },
    {
      slug: 'workshop',
      title: 'Майстерня',
      emoji: '🔦',
      category: 'fun',
      place: 'lab',
      desc: 'Розбери справжній ліхтарик, знайди, де розірвано коло, і збери його знову!',
      status: 'ready',
      sites: ['uk', 'es'],
      es: { title: 'El taller', desc: 'Desmonta una linterna de verdad, busca dónde se corta el circuito y vuelve a montarla.' },
    },
  ];

  const CATEGORIES = {
    math: { title: T('cat.math'), emoji: '🔢' },
    english: { title: T('cat.english'), emoji: '🇬🇧' },
    fun: { title: T('cat.fun'), emoji: '🎉' },
    sociales: { title: T('cat.sociales'), emoji: '🌍' },
    ukrainian: { title: T('cat.ukrainian'), emoji: '🇺🇦' },
    lengua: { title: T('cat.lengua'), emoji: '🇪🇸' },
  };

  // Football cards. Manifest comes from shared/cards.js (window.KF_CARDS), loaded before kf.js;
  // without it the collection is simply empty. cat: common | futsal | rare | legend.
  const CARDS = Array.isArray(window.KF_CARDS) ? window.KF_CARDS : [];
  const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]));
  // weight = chance (%) that a pack card is from this category; the card is then uniform within it.
  // sell = coins for selling one duplicate.
  const CARD_CATS = {
    common: { label: T('card.common'), weight: 75, sell: 2 },
    futsal: { label: T('card.futsal'), weight: 13, sell: 3 },
    rare: { label: T('card.rare'), weight: 10, sell: 5 },
    legend: { label: T('card.legend'), weight: 2, sell: 15 },
  };

  // Creatures: the second collection (shared/creatures.js, window.KF_CREATURES, loaded on the catalog only; empty without it).
  // cat: common | rare | legend. Same pack rules as the cards.
  // 'beta' = only in test mode (?parent): no collection, no creature achievements for the kids; 'ready' = for everyone.
  const CREATURES_STATUS = /** @type {'beta' | 'ready'} */ ('ready');
  const CREATURES_ON = CREATURES_STATUS === 'ready' || TEST_MODE;
  // Star Wars: the third collection (shared/starwars.js, window.KF_STARWARS, loaded on the catalog only; empty without it).
  // The flag controls availability only, never persistence: saved state.starwars counts are kept whatever the flag says.
  const STARWARS_STATUS = /** @type {'beta' | 'ready'} */ ('ready');
  const STARWARS_ON = STARWARS_STATUS === 'ready' || TEST_MODE;
  // What's new dialog (shared/news.js): 'beta' = only in test mode.
  const NEWS_STATUS = /** @type {'beta' | 'ready'} */ ('ready');
  const NEWS_ON = NEWS_STATUS === 'ready' || TEST_MODE;
  // Home screen «Моя школа» (home/): 'beta' = only in test mode, the kids keep the list; 'ready' = for everyone.
  // The gate in the head of index.html hides the list before this file runs: change it together with this flag.
  const HOME_STATUS = /** @type {'beta' | 'ready'} */ ('ready');
  const HOME_ON = (HOME_STATUS === 'ready' || TEST_MODE) && !HOME_LIST;
  const NEWS_DAYS = 21;
  const NEWS_MAX = 4;

  const CREATURES = CREATURES_ON && Array.isArray(window.KF_CREATURES) ? window.KF_CREATURES : [];
  const CREATURE_BY_ID = new Map(CREATURES.map((c) => [c.id, c]));
  const CREATURE_CATS = {
    common: { label: T('creature.common'), weight: 80, sell: 2 },
    rare: { label: T('creature.rare'), weight: 16, sell: 5 },
    legend: { label: T('creature.legend'), weight: 4, sell: 15 },
  };

  const STARWARS = STARWARS_ON && Array.isArray(window.KF_STARWARS) ? window.KF_STARWARS : [];
  const STARWARS_BY_ID = new Map(STARWARS.map((c) => [c.id, c]));
  // Same economy as the creatures (labels are the creature ones).
  const STARWARS_CATS = {
    common: { label: T('creature.common'), weight: 80, sell: 2 },
    rare: { label: T('creature.rare'), weight: 16, sell: 5 },
    legend: { label: T('creature.legend'), weight: 4, sell: 15 },
  };

  // Collections by name = the key in the state where the owned counts live.
  // gated: unavailable (no public duplicates/deposit) while its manifest is empty (flag off, page without the manifest).
  const COLLECTIONS = {
    cards: { key: 'cards', items: CARDS, byId: CARD_BY_ID, cats: CARD_CATS },
    creatures: { key: 'creatures', items: CREATURES, byId: CREATURE_BY_ID, cats: CREATURE_CATS },
    starwars: { key: 'starwars', items: STARWARS, byId: STARWARS_BY_ID, cats: STARWARS_CATS, gated: true },
  };
  // Keys of every inventory in the state, independent of availability (sync merge, normalization).
  const INVENTORY_KEYS = ['cards', 'creatures', 'starwars'];
  const collectionOf = (col) => (typeof col === 'string' && Object.hasOwn(COLLECTIONS, col) ? COLLECTIONS[col] : null);
  const usableCollection = (col) => {
    const coll = collectionOf(col);
    return coll && (!coll.gated || coll.items.length > 0) ? coll : null;
  };
  const catOf = (coll, c) => (c && coll.cats[c.cat]) || coll.cats.common;

  const SCRIPT_SRC =
    (typeof document !== 'undefined' && document.currentScript && /** @type {HTMLScriptElement} */ (document.currentScript).src) || '';
  const assetUrl = (rel) => {
    try {
      return SCRIPT_SRC ? new URL(rel, SCRIPT_SRC).href : rel.slice(1);
    } catch {
      return rel.slice(1);
    }
  };
  const cardImg = (id, thumb) => assetUrl(`../images/cards/${thumb ? 'thumb/' : ''}${id}.webp`);
  // Two-sided per-language collections: images/<dir>/<LANG>/[thumb/]<id>[-b].webp
  const twoSidedImg = (dir, id, { back = false, thumb = false } = {}) =>
    assetUrl(`../images/${dir}/${LANG}/${thumb ? 'thumb/' : ''}${id}${back ? '-b' : ''}.webp`);
  const creatureImg = (id, opts) => twoSidedImg('creatures', id, opts);
  const starwarsImg = (id, opts) => twoSidedImg('starwars', id, opts);
  // Name in the site language, Ukrainian as the fallback.
  const localName = (c) => c[LANG] || c.uk || '';

  // Old emoji stickers -> cards (by player, first existing id wins). Others are refunded in coins.
  const STICKER_CARDS = {
    messi: ['lionel-messi'],
    ronaldo: ['cristiano-ronaldo'],
    yamal: ['lamine-yamal'],
    mbappe: ['kylian-mbappe'],
    haaland: ['erling-haaland'],
    vinicius: ['vinicius-junior', 'vinicius-jr', 'vinicius'],
    bellingham: ['jude-bellingham'],
    pedri: ['pedri'],
    courtois: ['thibaut-courtois'],
    'courtois-gold': ['thibaut-courtois'],
    terstegen: ['marc-andre-ter-stegen', 'ter-stegen'],
    kane: ['harry-kane'],
    salah: ['mohamed-salah'],
    lewandowski: ['robert-lewandowski'],
    debruyne: ['kevin-de-bruyne'],
    modric: ['luka-modric'],
    rodri: ['rodri'],
    vandijk: ['virgil-van-dijk'],
    gavi: ['gavi'],
  };
  const STICKER_REFUND = {
    messi: 10,
    ronaldo: 10,
    shevchenko: 10,
    'courtois-gold': 10,
    yamal: 5,
    mbappe: 5,
    haaland: 5,
    mudryk: 5,
    vinicius: 5,
    bellingham: 5,
  };
  const REFUND_DEFAULT = 3;

  // Convert state.stickers once (idempotent: the key is deleted). Skipped while the manifest is missing.
  const migrateStickers = (s) => {
    const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
    if (!CARDS.length || !isMap(s.stickers)) return s;
    s.cards = { ...(isMap(s.cards) ? s.cards : {}) };
    let refund = 0;
    for (const [id, n] of Object.entries(s.stickers)) {
      const count = Number(n) || 0;
      const card = (STICKER_CARDS[id] || []).find((c) => CARD_BY_ID.has(c));
      if (card) s.cards[card] = (s.cards[card] || 0) + count;
      else refund += count * (STICKER_REFUND[id] || REFUND_DEFAULT);
    }
    s.coins = (s.coins || 0) + refund;
    delete s.stickers;
    return s;
  };

  const uniqueCards = (s) => Object.keys(s.cards).filter((id) => s.cards[id] > 0).length;
  const ownedOfCat = (s, cat) => CARDS.filter((c) => c.cat === cat && s.cards[c.id] > 0).length;
  const uniqueOwned = (s, key) => Object.keys(s[key]).filter((id) => s[key][id] > 0).length;
  const totalCorrect = (s) => s.stats.correct;
  const playedGames = (s) => s.stats.games;

  const MATH_ROUND = 8; // tasks in a «Examen de mates» training round (the exam has 12)
  const NOTABLE_NOTA = 7;

  const ACHIEVEMENTS = [
    { id: 'first-game', icon: '🎽', title: T('first-game.title'), desc: T('first-game.desc'), check: (s) => playedGames(s) >= 1 },
    { id: 'goals-10', icon: '⚽', title: T('goals-10.title'), desc: T('goals-10.desc'), check: (s) => totalCorrect(s) >= 10 },
    { id: 'goals-50', icon: '🥅', title: T('goals-50.title'), desc: T('goals-50.desc'), check: (s) => totalCorrect(s) >= 50 },
    { id: 'goals-200', icon: '👟', title: T('goals-200.title'), desc: T('goals-200.desc'), check: (s) => totalCorrect(s) >= 200 },
    { id: 'perfect', icon: '💯', title: T('perfect.title'), desc: T('perfect.desc'), check: (s) => s.stats.perfect >= 1 },
    { id: 'streak-5', icon: '🔥', title: T('streak-5.title'), desc: T('streak-5.desc'), check: (s) => s.stats.bestStreak >= 5 },
    { id: 'streak-15', icon: '⚡', title: T('streak-15.title'), desc: T('streak-15.desc'), check: (s) => s.stats.bestStreak >= 15 },
    { id: 'games-10', icon: '📅', title: T('games-10.title'), desc: T('games-10.desc'), check: (s) => playedGames(s) >= 10 },
    { id: 'days-3', icon: '🗓️', title: T('days-3.title'), desc: T('days-3.desc'), check: (s) => s.stats.dayStreak >= 3 },
    { id: 'first-pack', icon: '🎁', title: T('first-pack.title'), desc: T('first-pack.desc'), check: (s) => s.stats.packs >= 1 },
    { id: 'album-10', icon: '📒', title: T('album-10.title'), desc: T('album-10.desc'), check: (s) => uniqueCards(s) >= 10 },
    { id: 'album-50', icon: '📚', title: T('album-50.title'), desc: T('album-50.desc'), check: (s) => uniqueCards(s) >= 50 },
    {
      id: 'album-full',
      icon: '🏆',
      title: T('album-full.title'),
      desc: T('album-full.desc'),
      check: (s) => CARDS.length > 0 && CARDS.every((c) => s.cards[c.id] > 0),
    },
    { id: 'legend', icon: '🌟', title: T('legend.title'), desc: T('legend.desc'), check: (s) => ownedOfCat(s, 'legend') >= 1 },
    { id: 'rare', icon: '💎', title: T('rare.title'), desc: T('rare.desc'), check: (s) => ownedOfCat(s, 'rare') >= 1 },
    { id: 'futsal', icon: '🥅', title: T('futsal.title'), desc: T('futsal.desc'), check: (s) => ownedOfCat(s, 'futsal') >= 5 },
    {
      id: 'ukraine-5',
      icon: '🟦',
      title: T('ukraine-5.title'),
      desc: T('ukraine-5.desc'),
      check: (s) => CARDS.filter((c) => c.ua && s.cards[c.id] > 0).length >= 5,
    },
    {
      id: 'ukraine',
      icon: '🇺🇦',
      title: T('ukraine.title'),
      desc: T('ukraine.desc'),
      check: (s) => CARDS.some((c) => c.ua) && CARDS.filter((c) => c.ua).every((c) => s.cards[c.id] > 0),
    },
    {
      id: 'keeper-wall',
      icon: '🧱',
      title: T('keeper-wall.title'),
      desc: T('keeper-wall.desc'),
      check: (s) => (s.gameData?.goalkeeper?.saves || 0) >= 25,
    },
    {
      id: 'keeper-gloves',
      icon: '🧤',
      title: T('keeper-gloves.title'),
      desc: T('keeper-gloves.desc'),
      check: (s) => (s.gameData?.goalkeeper?.gloves?.owned?.length || 0) >= 2,
    },
    {
      // «Команда слів»: a word joins the squad (`team`) after 2 right answers in a row and never leaves.
      id: 'words-30',
      icon: '🔤',
      title: T('words-30.title'),
      desc: T('words-30.desc'),
      check: (s) => Object.values(s.gameData?.['word-match-words']?.w || {}).filter((w) => w?.team).length >= 30,
    },
    {
      // The exam match ends (finishGame) only without a red card: 12 tasks, at most one mistake, so ≥ 11/12.
      // A training round has 8 tasks, so a best score above 8 can only come from a finished exam.
      id: 'math-exam',
      icon: '🧮',
      title: T('math-exam.title'),
      desc: T('math-exam.desc'),
      check: (s) => (s.games?.['math-exam']?.best || 0) > MATH_ROUND,
    },
    {
      // Exam records: gameData.exam = { n: nota out of 10, … }; Notable is the 4th grade (nota ≥ 7, see exam.js gradeFor).
      id: 'planet-notable',
      icon: '🌍',
      title: T('planet-notable.title'),
      desc: T('planet-notable.desc'),
      check: (s) => (s.gameData?.['sociales-planeta']?.exam?.n || 0) >= NOTABLE_NOTA,
    },
    ...(CREATURES_ON
      ? twoSidedAchievements('creatures', ['creatures-10', 'creatures-50', 'creatures-full', 'creature-legend'], ['🐾', '🔮', '🐉', '✨'])
      : []),
    ...(STARWARS_ON
      ? twoSidedAchievements('starwars', ['starwars-10', 'starwars-50', 'starwars-full', 'starwars-legend'], ['⚔️', '🚀', '🌌', '👑'])
      : []),
  ];

  // The 4 achievements of a two-sided collection: 10 / 50 different, all, a legend. Manifest read at check time.
  function twoSidedAchievements(/** @type {'creatures' | 'starwars'} */ key, /** @type {string[]} */ ids, /** @type {string[]} */ icons) {
    const items = () => COLLECTIONS[key].items;
    const checks = [
      (s) => uniqueOwned(s, key) >= 10,
      (s) => uniqueOwned(s, key) >= 50,
      (s) => items().length > 0 && items().every((c) => s[key][c.id] > 0),
      (s) => items().some((c) => c.cat === 'legend' && s[key][c.id] > 0),
    ];
    return ids.map((id, i) => ({ id, icon: icons[i], title: T(`${id}.title`), desc: T(`${id}.desc`), check: checks[i] }));
  }

  const fresh = () => ({
    v: 1,
    coins: 0,
    cards: {}, // card id -> count
    creatures: {}, // creature id -> count
    starwars: {}, // Star Wars card id -> count (kept whatever the availability flag says)
    achievements: {}, // id -> timestamp
    games: {}, // slug -> { plays, best, max, lastPlayed }
    gameData: {}, // slug -> game-specific saved data (KF.gameData)
    earned: {}, // day -> slug -> coin units a game gave that day, before the cap (only today is kept)
    mistakes: {}, // slug -> { days: { utcDay: { key: { r, s, w } } }, ex: { key: json } } (KF.mistake, last 30 days)
    finds: {}, // utcDay -> { set, got, ready? }: coins and gifts on the map of the school (KF.finds), the last FIND_DAYS days
    newsSeen: [], // ids of the shared/news.js entries this player has seen
    clubShirts: [], // club shirts bought or taken free (KFKit.CLUBS ids); written by the server only
    freeClub: null, // the one shirt taken free; written by the server only
    look: null, // the pupil's hair, skin and glasses (`l:…`, KFKit.formatLook); null = the default
    stats: { correct: 0, wrong: 0, games: 0, perfect: 0, streak: 0, bestStreak: 0, packs: 0, dayStreak: 0, lastDay: '' },
  });

  const merge = (base, data) => {
    const s = { ...base, ...data };
    s.stats = { ...base.stats, ...(data.stats || {}) };
    if (!plain(s.starwars)) s.starwars = {};
    s.finds = tidyFinds(s.finds);
    s.clubShirts = Array.isArray(s.clubShirts) ? [...new Set(s.clubShirts.filter((id) => typeof id === 'string'))] : [];
    if (typeof s.freeClub !== 'string') s.freeClub = null;
    if (typeof s.look !== 'string') s.look = null;
    return migrateStickers(s);
  };

  const initial = () => {
    const s = fresh();
    if (TEST_MODE) s.coins = TEST_COINS;
    return s;
  };

  const today = () => new Date().toISOString().slice(0, 10);

  const MISTAKE_DAYS = 30;
  const MISTAKE_BYTES = 65536;
  const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

  // UTF-8 length from char codes (no TextEncoder in the unit-test sandbox); a surrogate pair is 4 bytes.
  const utf8Len = (str) => {
    let n = 0;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c < 0x80) n += 1;
      else if (c < 0x800) n += 2;
      else if (c >= 0xd800 && c < 0xdc00 && (str.charCodeAt(i + 1) & 0xfc00) === 0xdc00) {
        n += 4;
        i++;
      } else n += 3;
    }
    return n;
  };

  // Keeps state.mistakes tidy: last 30 UTC days, valid shapes, at most MISTAKE_BYTES (oldest days go first).
  // An example is kept only while a remaining day still has its task.
  const dropOrphans = (g) => {
    const used = new Set(Object.values(g.days).flatMap((es) => Object.keys(es)));
    for (const k of Object.keys(g.ex)) if (!used.has(k)) delete g.ex[k];
  };
  const pruneMistakes = (st, day) => {
    const at = (d) => new Date(Date.parse(`${day}T00:00:00Z`) + d * 864e5).toISOString().slice(0, 10);
    const [min, max] = [at(1 - MISTAKE_DAYS), at(1)];
    const out = {};
    for (const [slug, g] of Object.entries(plain(st.mistakes) ? st.mistakes : {})) {
      if (!plain(g) || slug === '__proto__') continue;
      const days = {};
      for (const [d, es] of Object.entries(plain(g.days) ? g.days : {})) {
        if (!plain(es) || !/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d)) || d < min || d > max) continue;
        const kept = {};
        for (const [k, e] of Object.entries(es)) if (plain(e) && k !== '__proto__') kept[k] = e;
        if (Object.keys(kept).length) days[d] = kept;
      }
      out[slug] = { days, ex: plain(g.ex) ? { ...g.ex } : {} };
      dropOrphans(out[slug]);
    }
    while (utf8Len(JSON.stringify(out)) > MISTAKE_BYTES) {
      let oldest = null;
      for (const [slug, g] of Object.entries(out)) {
        for (const d of Object.keys(g.days)) if (!oldest || d < oldest[1]) oldest = [slug, d];
      }
      if (!oldest) {
        for (const g of Object.values(out)) g.ex = {};
        break;
      }
      delete out[oldest[0]].days[oldest[1]];
      // examples of the dropped day's tasks no longer count towards the budget
      dropOrphans(out[oldest[0]]);
    }
    for (const [slug, g] of Object.entries(out)) {
      if (!Object.keys(g.days).length && !Object.keys(g.ex).length) delete out[slug];
    }
    st.mistakes = out;
    return st;
  };

  // ---- Coins and gifts on the map of the school (.pi/plan-finds.md) ----

  /** A gift that is ready waits this long; what was taken is remembered longer, for a device that was offline. */
  const GIFT_DAYS = 7;
  const FIND_DAYS = 30;
  /** The gift in `got`; coins have their numbers there. The two never mix, whatever another device had in its set. */
  const GIFT = 'g';
  const FIND_COLLECTIONS = ['cards', 'creatures', 'starwars'];
  /** Places of the yard without games. */
  const MEADOWS = ['swings', 'pond'];
  const dayBefore = (/** @type {string} */ day, /** @type {number} */ n) =>
    new Date(Date.parse(`${day}T00:00:00Z`) - n * 864e5).toISOString().slice(0, 10);

  /** Only whole days of the right shape and not of the future, the newest FIND_DAYS of them. */
  function tidyFinds(/** @type {unknown} */ finds) {
    const days = Object.entries(plain(finds) ? finds : {}).filter(
      ([day, f]) =>
        /^\d{4}-\d{2}-\d{2}$/.test(day) && Date.parse(day) <= Date.now() + 864e5 && plain(f) && typeof f.set === 'string' && plain(f.got),
    );
    const whole = days.map(([day, { set, got, ready }]) => {
      const taken = Object.fromEntries(Object.entries(got).filter(([, what]) => typeof what === 'string'));
      return [day, { set, got: taken, ...(typeof ready === 'string' ? { ready } : {}) }];
    });
    return Object.fromEntries(whole.sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, FIND_DAYS));
  }

  /** The same numbers 0–1 for the same words, on every device (FNV-1a, then mulberry32). */
  const seeded = (/** @type {string} */ words) => {
    let h = 2166136261;
    for (let i = 0; i < words.length; i++) h = Math.imul(h ^ words.charCodeAt(i), 16777619);
    return () => {
      h = (h + 0x6d2b79f5) | 0;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const seedOf = (/** @type {string} */ day) => `${day} ${user ? user.id : 'guest'}`;

  /** What a day hides: 'c@globe c@pond g@lab@naturales-animales'. Made from the day, the player and his records only. */
  const makeFinds = (/** @type {string} */ day) => {
    const rnd = seeded(seedOf(day));
    const midnight = Date.parse(`${day}T00:00:00Z`);
    /** Days since the last round; Infinity = never played. */
    const rest = (/** @type {{ slug: string }} */ { slug }) => {
      const at = Number(state.games[slug]?.lastPlayed);
      return at > 0 ? Math.max(0, (midnight - at) / 864e5) : Number.POSITIVE_INFINITY;
    };
    const games = KF.siteGames().filter((game) => KF.isPlayable(game) && game.place);
    /** @type {Record<string, number>} */
    const weights = Object.fromEntries(MEADOWS.map((id) => [id, 1]));
    for (const game of games) {
      const days = rest(game);
      const weight = days === Number.POSITIVE_INFINITY ? 5 : days >= 14 ? 3 : days >= 7 ? 2 : 1;
      weights[game.place] = Math.max(weights[game.place] || 0, weight);
    }
    const count = 3 + Math.floor(rnd() * 3);
    const wantsGift = rnd() < 1 / 3 || TEST_MODE;
    const luck = rnd();
    const never = games.filter((game) => rest(game) === Number.POSITIVE_INFINITY);
    const waiting = never.length ? never : games.filter((game) => rest(game) >= 14);
    const gift = wantsGift && waiting.length ? waiting[Math.floor(luck * waiting.length)] : null;
    const set = gift ? [`g@${gift.place}@${gift.slug}`] : [];
    if (gift) delete weights[gift.place];
    while (set.length < count && Object.keys(weights).length) {
      let left = rnd() * Object.values(weights).reduce((sum, weight) => sum + weight, 0);
      const ids = Object.keys(weights).sort();
      const id = ids.find((place) => (left -= weights[place]) < 0) ?? ids[ids.length - 1];
      set.push(`c@${id}`);
      delete weights[id];
    }
    return set.join(' ');
  };
  const findsOf = (/** @type {string} */ day) => state.finds[day] || { set: makeFinds(day), got: {} };
  /** From now on the finds of today stay where they are, whatever is played. */
  const keepFinds = (day = today()) => {
    const finds = findsOf(day);
    state.finds = tidyFinds({ ...state.finds, [day]: finds });
    state.finds[day] ||= finds;
    return state.finds[day];
  };
  const partsOf = (/** @type {{ set: string }} */ { set }) =>
    set
      .split(' ')
      .filter(Boolean)
      .map((part, i) => {
        const [kind, place, slug = ''] = part.split('@');
        return {
          slot: kind === 'g' ? GIFT : String(i),
          kind: kind === 'g' ? /** @type {const} */ ('gift') : /** @type {const} */ ('coin'),
          place,
          slug,
        };
      });
  /** The round of its game is over: the gift of today can be opened. True = now. */
  const openGift = (/** @type {string} */ slug) => {
    const finds = keepFinds();
    if (finds.ready || finds.got[GIFT] || !partsOf(finds).some((part) => part.kind === 'gift' && part.slug === slug)) return false;
    finds.ready = slug;
    return true;
  };

  /**
   * Two devices of one player, before they met: what both have taken is paid once. The server says where things are, unless the gift is
   * open only here: nobody loses what he has played for.
   */
  const mergeFinds = (b, l, s, /** @type {any} */ out) => {
    /** @type {Record<string, KFDayFinds>} */
    const days = {};
    for (const day of new Set([...Object.keys(l.finds), ...Object.keys(s.finds)])) {
      const [mine, theirs] = [l.finds[day], s.finds[day]];
      const from = !theirs || (mine?.ready && !theirs.ready) ? mine : theirs;
      days[day] = { ...from, got: { ...mine?.got, ...theirs?.got } };
      for (const [slot, what] of Object.entries(mine?.got || {})) {
        if (!theirs?.got[slot] || b.finds[day]?.got[slot]) continue;
        const [collection, id] = what.split(':');
        if (slot !== GIFT) out.coins -= 1;
        else if (FIND_COLLECTIONS.includes(collection) && what === theirs.got[slot] && out[collection][id] > 1) out[collection][id] -= 1;
      }
    }
    out.finds = tidyFinds(days);
  };

  const readJSON = (key) => {
    try {
      const raw = store.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  // Logged-in user (never in test mode) and its sync slot { base, baseRev, dirty, outbox, pending, tradeOp }.
  // `pending` = the PUT that was (or is about to be) sent and whose outcome is not known yet:
  // { writerId, seq, baseRev, state (the submitted snapshot), results } — persisted BEFORE the request, so any tab or a
  // reload can resolve it (resend the same snapshot + seq; the server answers an already-accepted seq without applying it).
  let user = TEST_MODE ? null : readJSON(USER_KEY);
  let sync = null;
  /** @type {KFAuthStatus} */
  let authStatus = user ? 'pending' : 'guest';
  // Generations checked on every async completion: `gen` = account (login/logout/another tab switched the user),
  // `slotGen` = the sync slot object was replaced (load(): this tab re-read it, e.g. after a storage event).
  let gen = 0;
  let slotGen = 0;
  // The slot JSON as last written/read by this tab, and whether the last write failed (then storage is not the truth).
  let lastRaw = null;
  let persistFailed = false;

  const validPending = (p) => {
    const ok =
      p &&
      typeof p === 'object' &&
      typeof p.writerId === 'string' &&
      p.writerId.length > 0 &&
      p.writerId.length <= 40 &&
      Number.isInteger(p.seq) &&
      p.seq > 0 &&
      Number.isInteger(p.baseRev) &&
      p.state &&
      typeof p.state === 'object' &&
      Array.isArray(p.results);
    return ok ? { writerId: p.writerId, seq: p.seq, baseRev: p.baseRev, state: merge(fresh(), p.state), results: p.results } : null;
  };

  // The trade action sent (or about to be) whose answer was not seen: { operationId, path, payload, inventory }.
  // Persisted before sending; kept on an uncertain failure and resent with the same operationId (the server replays it).
  const OP_RE = /^[A-Za-z0-9_-]{8,64}$/;
  const validOp = (o) =>
    o &&
    typeof o === 'object' &&
    typeof o.operationId === 'string' &&
    OP_RE.test(o.operationId) &&
    typeof o.path === 'string' &&
    o.path.startsWith('/trade') &&
    o.payload &&
    typeof o.payload === 'object' &&
    !Array.isArray(o.payload) &&
    typeof o.inventory === 'boolean'
      ? { operationId: o.operationId, path: o.path, payload: o.payload, inventory: o.inventory }
      : null;

  const load = () => {
    slotGen++;
    if (user) {
      let raw = null;
      try {
        raw = store.getItem(slotKey(user.id));
      } catch {
        // unreadable storage: start empty
      }
      lastRaw = raw;
      let slot = {};
      try {
        slot = (raw && JSON.parse(raw)) || {};
      } catch {
        // damaged slot: start empty
      }
      sync = {
        base: merge(fresh(), slot.base || {}),
        baseRev: slot.baseRev || 0,
        dirty: !!slot.dirty,
        outbox: slot.outbox || [],
        pending: validPending(slot.pending),
        tradeOp: validOp(slot.tradeOp),
      };
      return pruneMistakes(merge(fresh(), slot.state || {}), today());
    }
    sync = null;
    const data = readJSON(KEY);
    return pruneMistakes(data ? merge(fresh(), data) : initial(), today());
  };

  let state = load();
  /** @type {Record<string, ((payload?: any) => void)[]>} */
  const listeners = {};

  const emit = (type, payload) => {
    for (const fn of listeners[type] || []) fn(payload);
  };

  const persist = () => {
    try {
      if (sync) {
        const raw = JSON.stringify({ state, ...sync });
        store.setItem(slotKey(user.id), raw);
        lastRaw = raw;
      } else store.setItem(KEY, JSON.stringify(state));
      persistFailed = false;
    } catch {
      // storage full or disabled — progress lives only in memory
      persistFailed = true;
    }
  };

  const save = () => {
    if (sync) {
      sync.dirty = true;
      if (authStatus !== 'expired') {
        setStatus('pending');
        schedulePush();
      }
    }
    persist();
    emit('change', state);
  };

  // Returns true if new achievements were added.
  const checkAchievements = () => {
    let added = false;
    for (const a of ACHIEVEMENTS) {
      if (state.achievements[a.id] || !a.check(state)) continue;
      state.achievements[a.id] = Date.now();
      added = true;
      emit('achievement', a);
    }
    return added;
  };

  const commit = () => {
    checkAchievements();
    save();
  };

  const touchDay = () => {
    const day = today();
    const st = state.stats;
    if (st.lastDay === day) return;
    const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    st.dayStreak = st.lastDay === yesterday ? st.dayStreak + 1 : 1;
    st.lastDay = day;
  };

  const addCoins = (n) => {
    if (!n) return;
    state.coins = Math.max(0, state.coins + n);
    emit('coins', n);
  };

  // Coins from games: the first DAY_CAP units of a game a day are paid in full, the rest at a third,
  // so farming one easy game slows down. Raw units per day are stored: two devices' counts add up on sync.
  const paidFor = (u) => Math.floor(Math.min(u, DAY_CAP) + Math.max(0, u - DAY_CAP) / 3);
  // Consumes the budget: `n` raw units of `slug` into today's ledger. Returns the coins they are worth (not paid anywhere yet).
  const budget = (slug, n) => {
    if (!(n > 0)) return 0;
    const day = today();
    if (!state.earned?.[day]) state.earned = { [day]: {} };
    const games = state.earned[day];
    const u = games[slug] || 0;
    games[slug] = u + n;
    if (u < DAY_CAP && u + n >= DAY_CAP) emit('earn-cap', slug);
    return paidFor(u + n) - paidFor(u);
  };
  const ledger = (slug) => state.earned?.[today()]?.[slug] || 0;

  // ---- Round purse: coins of a round wait here (memory only: never in state, exports, sync or storage) and move
  // into the wallet once, at the paying finish (finishGame). One active round per page.
  //   ordinary round:   `gain` = coins already budgeted at answer time (the ledger is consumed then, as before);
  //   budgetAtFinish:   `units` = raw units, budgeted together with the bonus at the paying finish (nothing consumed before).
  /** @type {{ id: number, slug: string, late: boolean, gain: number, units: number } | null} */
  let purse = null;
  /** @type {{ slug: string, receipt: KFRoundReceipt } | null} The last settled round: a repeated finishGame of it changes nothing. Any new activity clears it. */
  let lastSettled = null;
  let roundSeq = 0;
  const newRound = (/** @type {string} */ slug, /** @type {boolean} */ late) => ({ id: ++roundSeq, slug, late, gain: 0, units: 0 });
  const payable = (/** @type {NonNullable<typeof purse>} */ r) =>
    r.late ? paidFor(ledger(r.slug) + r.units) - paidFor(ledger(r.slug)) : r.gain;
  const roundView = (/** @type {NonNullable<typeof purse>} */ r) => ({
    id: r.id,
    slug: r.slug,
    coins: payable(r),
    status: /** @type {const} */ ('open'),
  });
  const dropRound = () => {
    lastSettled = null;
    if (!purse) return;
    purse = null;
    emit('purse', null);
  };
  const openRound = (/** @type {string} */ slug, /** @type {boolean} */ late) => {
    lastSettled = null;
    purse = newRound(slug, late);
    emit('purse', roundView(purse));
    return purse;
  };
  // Coins by a game's rule: into the purse of the round of `slug` (opened here if there is none). Returns the pending gain.
  const earn = (slug, n) => {
    if (!(n > 0)) return 0;
    lastSettled = null;
    const r = purse && purse.slug === slug ? purse : openRound(slug, false);
    let gain;
    if (r.late) {
      const before = payable(r);
      r.units += n;
      gain = payable(r) - before;
    } else {
      gain = budget(slug, n);
      r.gain += gain;
    }
    if (gain) emit('purse', roundView(r));
    return gain;
  };

  // Pack draw from a collection: category by weight, then uniform inside it.
  const pickItem = (coll, rnd = Math.random) => {
    const byCat = {};
    for (const c of coll.items) (byCat[c.cat] ||= []).push(c);
    const cats = Object.keys(coll.cats).filter((k) => byCat[k]?.length);
    if (!cats.length) return null;
    let r = rnd() * cats.reduce((sum, k) => sum + coll.cats[k].weight, 0);
    let cat = cats[cats.length - 1];
    for (const k of cats) {
      r -= coll.cats[k].weight;
      if (r < 0) {
        cat = k;
        break;
      }
    }
    const list = byCat[cat];
    return list[Math.floor(rnd() * list.length)];
  };

  const addItem = (coll, c) => {
    const owned = state[coll.key];
    const isNew = !owned[c.id];
    owned[c.id] = (owned[c.id] || 0) + 1;
    return { ...c, isNew };
  };

  const sellOne = (coll, c) => {
    const owned = state[coll.key];
    if ((owned[c.id] || 0) < 2) return 0;
    owned[c.id]--;
    const gain = catOf(coll, c).sell;
    addCoins(gain);
    return gain;
  };

  // ---- Server sync (logged-in users only; all network work is in the background) ----

  const clone = (x) => JSON.parse(JSON.stringify(x));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

  const uuid = () =>
    globalThis.crypto?.randomUUID?.() ||
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

  const isMaxPath = (p) =>
    (p[0] === 'stats' && p.length === 2 && p[1] === 'bestStreak') ||
    (p[0] === 'games' && p.length === 3 && ['best', 'max', 'lastPlayed'].includes(p[2])) ||
    (p[0] === 'mistakes' && p.length === 6 && p[2] === 'days' && (p[5] === 'lr' || p[5] === 'lw'));

  // Three-way merge of two states that diverged from `base` (see BACKEND.md).
  const mergeVal = (b, l, s, path) => {
    if (typeof l === 'number' && typeof s === 'number') {
      return isMaxPath(path) ? Math.max(l, s) : s + (l - (typeof b === 'number' ? b : 0));
    }
    if (Array.isArray(l) && Array.isArray(s)) {
      const seen = new Set();
      return [...l, ...s].filter((x) => {
        const k = JSON.stringify(x);
        return seen.has(k) ? false : seen.add(k);
      });
    }
    if (isObj(l) && isObj(s)) {
      const bb = isObj(b) ? b : {};
      const out = {};
      for (const k of new Set([...Object.keys(l), ...Object.keys(s)])) {
        const inL = k in l;
        const inS = k in s;
        const sub = [...path, k];
        if (path.length === 0 && k === 'achievements') {
          // earliest timestamp wins, never lose one
          out[k] = { ...s[k], ...l[k] };
          for (const id of Object.keys(out[k])) {
            if (s[k]?.[id] && l[k]?.[id]) out[k][id] = Math.min(s[k][id], l[k][id]);
          }
        } else if (inL && inS) out[k] = mergeVal(bb[k], l[k], s[k], sub);
        else if (inL) {
          // gone on the server: drop only if local did not touch it
          if (!(k in bb && same(l[k], bb[k]))) out[k] = l[k];
        } else if (!(k in bb && same(s[k], bb[k]))) out[k] = s[k];
      }
      return out;
    }
    return same(l, b) ? s : l;
  };

  const merge3 = (base, local, server) => {
    const b = merge(fresh(), base || {});
    const l = merge(fresh(), local || {});
    const s = merge(fresh(), server || {});
    const out = mergeVal(b, l, s, []);
    // streaks belong together: take them from the side that played last
    const ld = l.stats.lastDay || '';
    const sd = s.stats.lastDay || '';
    const pick = ld > sd || (ld === sd && l.stats.streak >= s.stats.streak) ? l.stats : s.stats;
    for (const k of ['streak', 'dayStreak', 'lastDay']) out.stats[k] = pick[k];
    mergeFinds(b, l, s, out);
    out.coins = Math.max(0, out.coins);
    // bought shirts and the free choice are the server's: a local copy never adds or drops one
    out.clubShirts = s.clubShirts;
    out.freeClub = s.freeClub;
    // a card, creature or Star Wars card owned on any side is never lost (two devices may sell the same duplicate)
    for (const key of INVENTORY_KEYS) {
      for (const id of new Set([...Object.keys(b[key]), ...Object.keys(l[key]), ...Object.keys(s[key])])) {
        if ((b[key][id] >= 1 || l[key][id] >= 1 || s[key][id] >= 1) && !(out[key][id] >= 1)) out[key][id] = 1;
      }
    }
    return out;
  };

  let pushTimer = 0;
  let retryTimer = 0;
  let failures = 0;
  let inflight = null;
  let syncing = null;
  let syncingGen = -1;
  let lastPull = 0;
  // The highest write seq the server confirmed for this browser (GET ?writer=): new seqs always start above it.
  let knownAck = 0;

  // Web Locks: one account-scoped lock around pull/push reconciliation, shared by all tabs of the browser.
  // Without them (old browsers) sync behaves as before and `KF.syncSafe` is false (trade actions must stay disabled).
  const LOCKS =
    !TEST_MODE && typeof navigator !== 'undefined' && navigator.locks && typeof navigator.locks.request === 'function'
      ? navigator.locks
      : null;
  const REQUEST_TIMEOUT = 30000; // a hung request must not hold the account lock for ever

  // Stable per-browser writer id (localStorage; every tab and every account of the browser share it).
  const WRITER_KEY = 'kf-writer';
  const seqKey = (id) => `kf-wseq-u${id}`;
  let memWriter = '';
  const getWriter = () => {
    let id = '';
    try {
      id = store.getItem(WRITER_KEY) || '';
    } catch {
      // memory only
    }
    if (/^[\w-]{8,40}$/.test(id)) return id;
    id = memWriter || uuid().slice(0, 40);
    memWriter = id;
    try {
      store.setItem(WRITER_KEY, id);
    } catch {
      // memory only
    }
    return id;
  };
  // The next write seq of the account: a counter kept outside the sync slot (a dropped slot must never restart it),
  // never below what the server confirmed.
  const nextSeq = (uid) => {
    let n = 0;
    try {
      n = Number.parseInt(store.getItem(seqKey(uid)) || '0', 10) || 0;
    } catch {
      // memory only
    }
    n = Math.max(n, knownAck, memSeq[uid] || 0) + 1;
    memSeq[uid] = n;
    try {
      store.setItem(seqKey(uid), String(n));
    } catch {
      // memory only
    }
    return n;
  };
  /** @type {Record<number, number>} */
  const memSeq = {};

  const setStatus = (status) => {
    if (status === authStatus) return;
    authStatus = status;
    emit('auth', { user, status });
  };

  // What the rounds are played on, to know what to optimise for: the kind only, no model or browser (+ the size of the window).
  // iPads, and Android tablets that ask for the desktop site, call themselves a Mac / a Linux computer: the finger gives them away.
  const device = () => {
    const nav = window.navigator;
    const ua = nav?.userAgent || '';
    if (/iPhone|iPod/.test(ua)) return 'iphone';
    if (/iPad/.test(ua)) return 'ipad';
    if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'android-phone' : 'android-tablet';
    const isPhone = () => Math.min(window.screen.width, window.screen.height) < 600;
    // no Mac has a touch screen; laptops with Linux may have one, but their main pointer is not the finger
    if (/Macintosh/.test(ua) && nav.maxTouchPoints > 1) return isPhone() ? 'iphone' : 'ipad';
    if (/X11; Linux/.test(ua) && window.matchMedia('(pointer: coarse)').matches) return isPhone() ? 'android-phone' : 'android-tablet';
    return 'computer';
  };

  const needsPush = () => !!sync && (sync.dirty || sync.outbox.length > 0 || !!sync.pending);

  const api = async (method, path, body, keepalive) => {
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctl && !keepalive ? setTimeout(() => ctl.abort(), REQUEST_TIMEOUT) : 0;
    try {
      const res = await fetch(`/api${path}`, {
        method,
        credentials: 'same-origin',
        // whose progress this tab holds: with the cookie of another player (signed in in another tab) the Worker answers 401
        headers: { 'Content-Type': 'application/json', ...(user ? { 'X-KF-User': String(user.id) } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
        keepalive: keepalive || undefined,
        signal: ctl && !keepalive ? ctl.signal : undefined,
      });
      let data = null;
      try {
        data = await res.json();
      } catch {
        // empty body (204) or not JSON
      }
      return { status: res.status, data: data || {} };
    } catch {
      return { status: 0, data: {} };
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  // Network/auth failure: 401 => ask for the PIN again, otherwise retry later with backoff.
  const fail = (status) => {
    if (status === 401) {
      setStatus('expired');
      return;
    }
    failures++;
    setStatus('offline');
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => syncNow(), Math.min(300000, 5000 * 2 ** (failures - 1)));
  };

  // Is `p` still the pending write of the current slot (this tab may have re-read the slot after a storage event)?
  const isPending = (p) => !!sync?.pending && sync.pending.seq === p.seq && sync.pending.writerId === p.writerId;

  // Another tab may have written the shared slot since this tab last looked: re-read it (called with the account lock held).
  const reread = () => {
    if (!user || persistFailed) return;
    let raw = null;
    try {
      raw = store.getItem(slotKey(user.id));
    } catch {
      return;
    }
    if (raw === null || raw === lastRaw) return;
    state = load();
    emit('change', state);
  };

  // Run `fn` under the account's lock (one tab at a time does pull/push reconciliation). Not re-entrant:
  // `fn` must call doPush/pull directly, never flush()/syncNow(). Without Web Locks it just runs.
  const locked = (fn) => {
    const uid = user?.id;
    if (!LOCKS || uid === undefined) return fn();
    return LOCKS.request(`kf-sync-${uid}`, async () => {
      if (user?.id !== uid || !sync) return false;
      reread();
      return fn();
    });
  };

  // May a snapshot at `rev` replace the base? The slot object was not replaced meanwhile (`sg` = slotGen when the
  // request started): as before (the server is the truth, also after a rollback). Replaced: never older than the base now.
  const installable = (rev, sg) => Number.isInteger(rev) && (slotGen === sg || rev > sync.baseRev);

  // Take the server state (at `rev`) into the local copy, merging unsent local changes.
  const absorb = (remoteState, rev) => {
    const remote = merge(fresh(), remoteState || {});
    // Copies: `state` is mutated in place by games, `sync.base` must stay as the server had it.
    if (needsPush()) {
      state = clone(merge3(sync.base, state, remote));
      sync.dirty = true;
    } else {
      state = clone(remote);
    }
    pruneMistakes(state, today());
    sync.base = remote;
    sync.baseRev = rev;
    if (checkAchievements()) sync.dirty = true;
    persist();
    emit('change', state);
  };

  const dropResults = (sent) => {
    const ids = new Set(sent.map((r) => r.id));
    sync.outbox = sync.outbox.filter((r) => !ids.has(r.id));
  };

  // The pending write `p` was accepted by the server. Later local changes are reconciled with the SUBMITTED snapshot
  // as base. `remoteState` = the server's current state (answer to an already-accepted seq), else only `rev` of our write.
  const settle = (p, remoteState, rev, sg) => {
    sync.pending = null;
    dropResults(p.results);
    const ok = installable(rev, sg);
    if (ok) {
      sync.base = clone(p.state);
      sync.baseRev = rev;
    }
    sync.dirty = !same(state, p.state);
    if (ok && remoteState) absorb(remoteState, rev);
    else persist();
  };

  const doPush = async (keepalive) => {
    clearTimeout(pushTimer);
    const uid = user?.id;
    const g = gen;
    for (let i = 0; i < 4 && gen === g && user?.id === uid && authStatus !== 'expired'; i++) {
      if (!sync.pending) {
        if (!needsPush()) break;
        // persisted BEFORE sending: whoever finds it (another tab, a reload) resolves it instead of re-submitting
        sync.pending = {
          writerId: getWriter(),
          seq: nextSeq(uid),
          baseRev: sync.baseRev,
          state: clone(state),
          results: sync.outbox.slice(0, 100),
        };
        persist();
      }
      const p = sync.pending;
      const sg = slotGen;
      const body = {
        baseRev: p.baseRev,
        state: p.state,
        results: p.results,
        writerId: p.writerId,
        writeSeq: p.seq,
        device: device(),
        screen: `${window.innerWidth}x${window.innerHeight}`,
      };
      const r = await api('PUT', '/progress', body, keepalive && i === 0);
      if (gen !== g || user?.id !== uid || !sync) return false;
      // slot replaced by another tab while waiting: only a response for the very same pending write still counts
      if (!isPending(p)) break;
      if (r.status === 200) {
        failures = 0;
        settle(p, r.data.state, r.data.rev, sg);
      } else if (r.status === 409) {
        // not accepted (an accepted seq would have answered 200): the snapshot was not applied
        sync.pending = null;
        dropResults(p.results);
        if (installable(r.data.rev, sg)) absorb(r.data.state, r.data.rev);
        else persist();
      } else {
        fail(r.status);
        return false;
      }
    }
    if (user && sync && !needsPush()) {
      setStatus('synced');
      return true;
    }
    if (user && authStatus === 'pending') schedulePush();
    return false;
  };

  const flush = (keepalive) => {
    if (!user || !sync) return Promise.resolve(false);
    inflight ||= Promise.resolve(locked(() => doPush(keepalive)))
      .catch(() => false)
      .finally(() => {
        inflight = null;
      });
    return inflight;
  };

  const schedulePush = () => {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => flush(), PUSH_DELAY);
  };

  const pull = async () => {
    const uid = user?.id;
    const g = gen;
    const sg = slotGen;
    const w = getWriter();
    const r = await api('GET', `/progress?writer=${encodeURIComponent(w)}`);
    if (!user || user.id !== uid || gen !== g || !sync) return;
    if (r.status !== 200) return fail(r.status);
    if (!LOCKS && inflight) return; // a push started meanwhile; it will reconcile
    failures = 0;
    const ack = Number.isInteger(r.data.writeAck) ? r.data.writeAck : null;
    if (ack !== null) knownAck = Math.max(knownAck, ack);
    const p = sync.pending;
    if (p && ack !== null && p.writerId === w && p.seq <= ack) {
      // the lost PUT was applied: base = the submitted snapshot, then merge the server state
      settle(p, r.data.state, r.data.rev, sg);
    } else if (r.data.state && r.data.rev !== sync.baseRev && installable(r.data.rev, sg)) {
      absorb(r.data.state, r.data.rev);
    }
    adoptServerUser(r.data.user);
    lastPull = Date.now();
    setStatus(needsPush() ? 'pending' : 'synced');
  };

  // The server's copy of { id, name, avatar } (a rename/new shirt made on another device) replaces the stored one.
  const adoptServerUser = (u) => {
    if (!user || !u || u.id !== user.id) return false;
    if (u.name === user.name && u.avatar === user.avatar) return false;
    user = { id: user.id, name: u.name, avatar: u.avatar };
    try {
      store.setItem(USER_KEY, JSON.stringify(user));
    } catch {
      // memory only
    }
    emit('auth', { user, status: authStatus });
    return true;
  };

  // Pull, then push whatever is left (an unresolved pending write is resent first: same snapshot, same seq).
  // Safe to call any time.
  // A run started for another account (`syncingGen`) is never reused: its pull/push stop when the account changes,
  // so the new account starts its own run at once (the old run just finishes on its own).
  const syncNow = () => {
    if (syncing && syncingGen === gen) return syncing;
    syncingGen = gen;
    const run = (async () => {
      if (inflight) await inflight;
      if (!user) return;
      await locked(async () => {
        await pull();
        if (user && sync && needsPush() && authStatus !== 'expired') await (LOCKS ? doPush(false) : flush());
      });
    })()
      .catch(() => {})
      .finally(() => {
        if (syncing === run) syncing = null;
      });
    syncing = run;
    return run;
  };

  // Why a server action (exchanger, shirt shop) must not even try (no network used): not logged in / session lost,
  // no Web Locks, offline.
  const onlineGate = () => {
    if (!user || authStatus === 'expired') return 'auth';
    if (!LOCKS) return 'unsafe';
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline';
    return '';
  };

  // Before a server action on the progress (account lock held): resolve any pending PUT, pull + flush until nothing is
  // dirty or pending. Returns null when clean, else the failure.
  const preflight = async (g) => {
    for (let i = 0; i < 3; i++) {
      await pull();
      if (needsPush() && user && sync && authStatus !== 'expired' && authStatus !== 'offline') await doPush(false);
      if (gen !== g || !user || !sync || authStatus === 'expired') return { ok: false, error: 'auth' };
      if (authStatus === 'offline') return { ok: false, error: 'offline' };
      if (!needsPush()) return null;
    }
    return { ok: false, error: 'conflict' }; // the player keeps changing the progress: try again
  };

  const guestState = () => {
    const data = TEST_MODE ? null : readJSON(REAL_KEY);
    return data ? merge(fresh(), data) : fresh();
  };

  // Shared by login() and register(): the server session is already set.
  const startSession = async (u, hasGuestProgress) => {
    dropRound();
    gen++;
    user = u;
    try {
      store.setItem(USER_KEY, JSON.stringify(user));
    } catch {
      // memory only
    }
    state = load();
    persist();
    failures = 0;
    authStatus = 'pending';
    emit('change', state);
    emit('auth', { user, status: authStatus });
    await syncNow();
    return { ok: true, user, hasGuestProgress };
  };

  // POST of an account change → KFAuthResult. On success the stored user takes the server's { id, name, avatar }.
  const account = async (path, body) => {
    if (!user) return { ok: false, error: 'auth' };
    const r = await api('POST', path, body);
    if (r.status === 401 && r.data.error !== 'bad_pin') {
      setStatus('expired');
      return { ok: false, error: 'auth' };
    }
    if (r.status !== 200) {
      const { error, attemptsLeft, retryAfter } = r.data;
      return { ok: false, error: error || 'network', attemptsLeft, retryAfter };
    }
    if (r.data.user && !adoptServerUser(r.data.user)) emit('auth', { user, status: authStatus });
    return { ok: true, user: user ?? undefined };
  };

  const auth = {
    get user() {
      return user;
    },
    get status() {
      return authStatus;
    },

    async users() {
      const r = await api('GET', '/users');
      return r.status === 200 ? { ok: true, users: r.data.users || [] } : { ok: false, error: r.data.error || 'network' };
    },

    async login(userId, pin) {
      const hasGuestProgress = auth.hasGuestProgress();
      const r = await api('POST', '/login', { userId, pin });
      if (r.status !== 200) {
        const { error, attemptsLeft, retryAfter } = r.data;
        return { ok: false, error: error || 'network', attemptsLeft, retryAfter, hasGuestProgress };
      }
      return startSession(r.data.user, hasGuestProgress);
    },

    // Self-registration: creates the account and logs in.
    async register(name, pin, avatar) {
      const hasGuestProgress = auth.hasGuestProgress();
      const r = await api('POST', '/register', { name, pin, avatar });
      if (r.status !== 201) {
        const { error, retryAfter } = r.data;
        return { ok: false, error: error || 'network', retryAfter, hasGuestProgress };
      }
      return startSession(r.data.user, hasGuestProgress);
    },

    // Account changes of the logged-in user (profile page). Online only; a wrong PIN (401 bad_pin) is not a lost session.
    async setAvatar(avatar) {
      // the Worker checks a club shirt against the stored progress (a new achievement may not be there yet): send it first
      if (user && avatarClub(avatar)) {
        const uid = user.id;
        const g = gen;
        await locked(() => preflight(g));
        if (user?.id !== uid) return { ok: false, error: 'auth' };
      }
      return account('/me/avatar', { avatar });
    },

    async rename(name, pin) {
      return account('/me/name', { name, pin });
    },

    async changePin(pin, newPin) {
      return account('/me/pin', { pin, newPin });
    },

    // Guest state differs from a fresh one.
    hasGuestProgress: () => !TEST_MODE && !same(guestState(), fresh()),

    // Add the guest progress to the logged-in user and clear the guest copy.
    adoptGuest() {
      if (!user) return false;
      const { look } = state;
      state = merge3(fresh(), guestState(), state);
      state.look = look; // the account's own, never a guest's
      try {
        store.removeItem(REAL_KEY);
      } catch {
        // ignore
      }
      commit();
      return true;
    },

    // force: push once (max ~3 s), then log out even if changes could not be sent.
    async logout({ force = false } = {}) {
      if (!user) return { ok: true, lost: false };
      if (needsPush() && authStatus !== 'expired') {
        await (force ? Promise.race([flush(), new Promise((r) => setTimeout(r, 3000))]) : flush());
      }
      const lost = needsPush();
      if (lost && !force) return { ok: false };
      const id = user.id;
      await (force ? Promise.race([api('POST', '/logout', {}), new Promise((r) => setTimeout(r, 3000))]) : api('POST', '/logout', {}));
      clearTimeout(pushTimer);
      clearTimeout(retryTimer);
      try {
        store.removeItem(USER_KEY);
        if (force) store.removeItem(slotKey(id));
      } catch {
        // ignore
      }
      dropRound();
      gen++;
      user = null;
      state = load();
      authStatus = 'guest';
      emit('change', state);
      emit('auth', { user, status: authStatus });
      return { ok: true, lost };
    },
  };

  // ---- Test mode: a per-tab sandbox instead of the server (sessionStorage, never the network) ----
  const SANDBOX_KEY = 'kf-test-auth';
  const MAX_FAILS = 5;
  const LOCK_MS = 5 * 60 * 1000;

  // Same name rule as the Worker (worker/index.js normName): NFC, every apostrophe → ʼ, spaces collapsed.
  const normName = (raw) => {
    const name = typeof raw === 'string' ? raw.normalize('NFC').replace(/['’]/g, 'ʼ').replace(/\s+/g, ' ').trim() : '';
    return /^[\p{L} '’ʼ-]{1,30}$/u.test(name) && /\p{L}/u.test(name) ? name : '';
  };
  const validAvatar = (a) => (globalThis.KFKit?.valid ? globalThis.KFKit.valid(a) : true);

  const makeSandboxAuth = () => {
    /** @typedef {{ id: number, name: string, avatar: string, pin: string, failed: number, lockedUntil: number }} SandboxUser */
    const seed = () => ({
      users: [
        {
          id: 1,
          name: LANG === 'es' ? 'Jugador de prueba' : 'Тестовий гравець',
          avatar: 'k:stripes:blue:yellow:1',
          pin: '1234',
          failed: 0,
          lockedUntil: 0,
        },
      ],
      current: /** @type {number | null} */ (null),
    });
    /** @type {{ users: SandboxUser[], current: number | null }} */
    let box = readJSON(SANDBOX_KEY);
    if (!box || !Array.isArray(box.users)) box = seed();
    const saveBox = () => {
      try {
        store.setItem(SANDBOX_KEY, JSON.stringify(box));
      } catch {
        // memory only
      }
    };
    const pub = (/** @type {SandboxUser} */ u) => ({ id: u.id, name: u.name, avatar: u.avatar });
    const me = () => box.users.find((u) => u.id === box.current) || null;
    const status = () => (me() ? 'synced' : 'guest');
    const changed = () => {
      saveBox();
      emit('auth', { user: me() && pub(/** @type {SandboxUser} */ (me())), status: status() });
    };
    // The Worker's PIN gate: 5 wrong PINs → locked for 5 min, success resets.
    const checkPin = (/** @type {SandboxUser} */ u, /** @type {unknown} */ pin) => {
      const now = Date.now();
      if (u.lockedUntil > now) return { ok: false, error: 'locked', retryAfter: Math.ceil((u.lockedUntil - now) / 1000) };
      if (typeof pin === 'string' && /^\d{4}$/.test(pin) && pin === u.pin) {
        if (u.failed || u.lockedUntil) {
          u.failed = 0;
          u.lockedUntil = 0;
          saveBox();
        }
        return null;
      }
      u.failed++;
      if (u.failed >= MAX_FAILS) {
        u.failed = 0;
        u.lockedUntil = now + LOCK_MS;
        saveBox();
        return { ok: false, error: 'locked', retryAfter: LOCK_MS / 1000 };
      }
      saveBox();
      return { ok: false, error: 'bad_pin', attemptsLeft: MAX_FAILS - u.failed };
    };
    const taken = (/** @type {string} */ name, /** @type {number} */ exceptId) =>
      box.users.some((u) => u.id !== exceptId && u.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    const pinOk = (/** @type {unknown} */ p) => typeof p === 'string' && /^\d{4}$/.test(p);

    return {
      get user() {
        const u = me();
        return u ? pub(u) : null;
      },
      get status() {
        return status();
      },
      async users() {
        const users = box.users.map(pub).sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
        return { ok: true, users };
      },
      async login(userId, pin) {
        const u = box.users.find((x) => x.id === userId);
        if (!u) return { ok: false, error: 'no_user', hasGuestProgress: false };
        const denied = checkPin(u, pin);
        if (denied) return { ...denied, hasGuestProgress: false };
        dropRound();
        box.current = u.id;
        changed();
        return { ok: true, user: pub(u), hasGuestProgress: false };
      },
      async register(name, pin, avatar) {
        const fail = (/** @type {string} */ error) => ({ ok: false, error, hasGuestProgress: false });
        const n = normName(name);
        if (!n) return fail('bad_name');
        if (!pinOk(pin)) return fail('bad_pin_format');
        const av = avatar == null || avatar === '' ? '⚽' : avatar;
        if (!validAvatar(av) || avatarClub(av)) return fail('bad_avatar');
        if (taken(n, 0)) return fail('name_taken');
        const u = { id: Math.max(0, ...box.users.map((x) => x.id)) + 1, name: n, avatar: av, pin, failed: 0, lockedUntil: 0 };
        box.users.push(u);
        dropRound();
        box.current = u.id;
        changed();
        return { ok: true, user: pub(u), hasGuestProgress: false };
      },
      async setAvatar(avatar) {
        const u = me();
        if (!u) return { ok: false, error: 'auth' };
        if (!validAvatar(avatar)) return { ok: false, error: 'bad_avatar' };
        const shirt = avatarClub(avatar);
        if (shirt && !clubStatus(shirt.id)?.owned) return { ok: false, error: 'locked' };
        u.avatar = avatar;
        changed();
        return { ok: true, user: pub(u) };
      },
      async rename(name, pin) {
        const u = me();
        if (!u) return { ok: false, error: 'auth' };
        const denied = checkPin(u, pin);
        if (denied) return denied;
        const n = normName(name);
        if (!n) return { ok: false, error: 'bad_name' };
        if (taken(n, u.id)) return { ok: false, error: 'name_taken' };
        u.name = n;
        changed();
        return { ok: true, user: pub(u) };
      },
      async changePin(pin, newPin) {
        const u = me();
        if (!u) return { ok: false, error: 'auth' };
        if (!pinOk(newPin)) return { ok: false, error: 'bad_pin_format' };
        const denied = checkPin(u, pin);
        if (denied) return denied;
        u.pin = newPin;
        changed();
        return { ok: true, user: pub(u) };
      },
      hasGuestProgress: () => false,
      adoptGuest: () => true,
      async logout() {
        dropRound();
        box.current = null;
        changed();
        return { ok: true, lost: false };
      },
    };
  };

  /** @type {KFAuth} */
  const authApi = TEST_MODE ? makeSandboxAuth() : auth;

  // ---- Card exchanger (/api/trade*, BACKEND.md): the server owns the inventory change; this side only sends, reconciles and reports ----

  // Operation ids: unique per user action, kept (in the account slot) until the server's answer is known.
  const newOpId = () =>
    uuid()
      .replace(/[^\w-]/g, '-')
      .slice(0, 64);
  let tradeSig = { uid: 0, sig: '' };

  // A definite server refusal → { ok: false, error, retryAfter?, limit?, who?, exchangerId? }.
  const tradeRefusal = (data) => {
    const out = { ok: false, error: typeof data.error === 'string' ? data.error : 'offline' };
    for (const k of ['retryAfter', 'limit', 'who', 'exchangerId']) if (data[k] !== undefined) out[k] = data[k];
    return out;
  };

  // The server awarded cards while the player was away (general match, fallback, closing returns): pull them in.
  const catchUp = async (rev) => {
    for (let i = 0; i < 2 && user && sync && Number.isInteger(rev) && rev > sync.baseRev; i++) await syncNow();
  };

  // A trade answer carried a progress snapshot: normal reconciliation (merges local changes made meanwhile, runs achievements).
  const installProgress = (progress, sg) => {
    if (!sync || !progress || !Number.isInteger(progress.rev) || !progress.state) return;
    reread(); // another tab may have earned coins while the answer was on its way
    if (progress.rev !== sync.baseRev && installable(progress.rev, sg)) absorb(progress.state, progress.rev);
    if (needsPush()) {
      if (authStatus !== 'expired') setStatus('pending');
      schedulePush();
    }
  };

  const tradeRead = async (path) => {
    const bad = onlineGate();
    if (bad) return { ok: false, error: bad };
    const uid = user.id;
    const g = gen;
    const r = await api('GET', path);
    if (!user || user.id !== uid || gen !== g) return { ok: false, error: 'auth' };
    if (r.status === 0 || r.status === 401 || r.status >= 500) {
      fail(r.status);
      return { ok: false, error: r.status === 401 ? 'auth' : 'offline' };
    }
    if (r.status !== 200) return tradeRefusal(r.data);
    failures = 0;
    await catchUp(r.data.progressRev);
    return { ok: true, ...r.data };
  };

  // Send one stored operation (account lock held).
  const runTradeOp = async (op) => {
    const uid = user.id;
    const g = gen;
    if (op.inventory) {
      const stop = await preflight(g);
      if (stop) return stop;
    }
    const sg = slotGen;
    sync.tradeOp = op;
    persist(); // BEFORE sending
    const body = { operationId: op.operationId, ...op.payload };
    if (op.inventory) body.baseRev = sync.baseRev;
    const r = await api('POST', op.path, body);
    if (gen !== g || user?.id !== uid || !sync) return { ok: false, error: 'auth' };
    if (r.status === 0 || r.status >= 500) {
      // the answer was not seen: the operation stays stored and is resent with the same id
      fail(r.status);
      return { ok: false, error: 'offline' };
    }
    if (sync.tradeOp?.operationId === op.operationId) sync.tradeOp = null; // a definite answer
    persist();
    if (r.status === 401) {
      fail(401);
      return { ok: false, error: 'auth' };
    }
    failures = 0;
    if (r.status === 200) {
      if (r.data.progress) installProgress(r.data.progress, sg);
      return { ok: true, ...r.data };
    }
    if (r.data.error === 'conflict') {
      installProgress(r.data.progress, sg);
      return { ok: false, error: 'conflict' };
    }
    return tradeRefusal(r.data);
  };

  const tradeEmit = (view) => {
    if (view && user) {
      tradeSig = { uid: user.id, sig: JSON.stringify([view.eligible, view.entries, view.exchangers, view.notifications]) };
      emit('trade', view);
    }
  };

  const tradeMutate = async (path, payload, inventory) => {
    const bad = onlineGate();
    if (bad) return { ok: false, error: bad };
    const uid = user.id;
    const g = gen;
    const res = await locked(async () => {
      if (gen !== g || user?.id !== uid || !sync) return { ok: false, error: 'auth' };
      const old = sync.tradeOp;
      if (old && !(old.path === path && same(old.payload, payload) && old.inventory === inventory)) {
        // an earlier action whose answer was never seen: finish it first (the server replays it by operationId)
        const prev = await runTradeOp(old);
        if (prev.ok) tradeEmit(prev.trade);
        if (sync?.tradeOp) return { ok: false, error: 'offline' };
      }
      const op = sync?.tradeOp || { operationId: newOpId(), path, payload, inventory };
      return runTradeOp(op);
    });
    const out = res || { ok: false, error: 'auth' };
    if (out.ok) {
      tradeEmit(out.trade);
      await catchUp(out.trade?.progressRev);
    }
    return out;
  };

  const tradeId = (id) => Number.isInteger(id) && id > 0;
  const BAD = { ok: false, error: 'bad_request' };

  const tradeApi = {
    async load() {
      if (!onlineGate() && sync?.tradeOp) {
        const op = sync.tradeOp;
        const done = await locked(() => (sync?.tradeOp?.operationId === op.operationId ? runTradeOp(op) : null));
        if (done?.ok) tradeEmit(done.trade);
      }
      const out = await tradeRead('/trade');
      if (out.ok && user) {
        const sig = JSON.stringify([out.eligible, out.entries, out.exchangers, out.notifications]);
        if (tradeSig.uid !== user.id || tradeSig.sig !== sig) tradeEmit(out);
      }
      return out;
    },
    players: () => tradeRead('/trade/players'),
    get: (id) => (tradeId(id) ? tradeRead(`/trade/${id}`) : Promise.resolve(BAD)),
    invite: (friendId) => (tradeId(friendId) ? tradeMutate('/trade/friends', { friendId }, false) : Promise.resolve(BAD)),
    respond: (id, accept) => (tradeId(id) ? tradeMutate(`/trade/${id}/respond`, { accept: !!accept }, false) : Promise.resolve(BAD)),
    deposit: (id, cardId, collection = 'cards') =>
      tradeId(id) && typeof cardId === 'string' && usableCollection(collection)
        ? tradeMutate(`/trade/${id}/deposit`, { collection, cardId }, true)
        : Promise.resolve(BAD),
    redeem: (id, tokenId, offerId) =>
      tradeId(id) && tradeId(tokenId) && tradeId(offerId)
        ? tradeMutate(`/trade/${id}/redeem`, { tokenId, offerId }, true)
        : Promise.resolve(BAD),
    close: (id) => (tradeId(id) ? tradeMutate(`/trade/${id}/close`, {}, false) : Promise.resolve(BAD)),
    ack: (ids) =>
      Array.isArray(ids) && ids.length <= 100 && ids.every(tradeId)
        ? tradeMutate('/trade/notifications/ack', { ids }, false)
        : Promise.resolve(BAD),
  };

  // ---- Test mode: the same KF.trade API on fake data in sessionStorage 'kf-test-trade' (never the network) ----
  // Fixtures (seeded once per tab; ids: friends 101–104, exchangers 2–3, entries/notifications from 1):
  //  - friends 101–103 eligible with shirts, 104 not eligible (hidden from players(); inviting him → not_eligible who:'friend');
  //  - general pool: offers of football commons (2) and a rare creature from friends; my waiting token for a football rare
  //    (nothing suitable: waits) and an OVERDUE one (80 h) for a common creature → resolved by the system fallback on the first call;
  //  - when the Star Wars collection is available: 2 more offers of it in the general pool and 2 in exchanger 3 (appended last);
  //  - exchanger 2: an incoming invitation from 101 (pending); exchanger 3: active with 102, with 102's offers of both collections
  //    and one of my own waiting tokens (football common).
  // The sandbox player's own cards/creatures change through the normal state (album updates, achievements run).
  // KF.trade._sandboxAdvance(hours) moves the clock (72 h closing / fallback, 7-day invitation expiry) and runs the lazy passes.
  const makeSandboxTrade = () => {
    const TKEY = 'kf-test-trade';
    const HOUR = 36e5;
    const DAY = 24 * HOUR;
    const GENERAL = 1;
    const FALLBACK = 72 * HOUR;
    const CLOSING = 72 * HOUR;
    const INVITE = 7 * DAY;
    const LIMITS = {
      openTokens: 10,
      depositsPerDay: 10,
      exchangers: 2,
      invitesPerDay: 5,
      inviteExpiryDays: 7,
      requestsPerMinute: 30,
      closingHours: 72,
      fallbackHours: 72,
    };
    const NAMES = LANG === 'es' ? ['Marco', 'Sofía', 'Daniel', 'Olga'] : ['Марко', 'Софія', 'Данило', 'Оля'];
    const SHIRTS = ['k:stripes:red:white:7', 'k:hoops:blue:yellow:10', 'k:sash:green:white:9', 'k:halves:purple:white:1'];
    /** @typedef {{ id: number, owner: number, ex: number, origin: number, col: string, cardId: string, rarity: string, at: number, offer: string, token: string, got: string|null, src: string|null, done: number|null }} SbxEntry */
    /** @typedef {{ id: number, status: string, inviter: number, friend: number, createdAt: number, expiresAt: number, closingAt: number|null, closedAt: number|null, closer: number|null, rev: number }} SbxEx */
    /** @typedef {{ id: number, kind: string, ref: string, payload: any, createdAt: number, acked: boolean }} SbxNote */
    /** @type {{ v: number, shift: number, rev: number, eligible: boolean, next: { ex: number, entry: number, note: number }, entries: SbxEntry[], exchangers: SbxEx[], notes: SbxNote[], invites: { friend: number, at: number }[] }} */
    let box;

    const pickCard = (/** @type {string} */ col, /** @type {string} */ cat, /** @type {number} */ i) => {
      const list = COLLECTIONS[col].items.filter((c) => c.cat === cat);
      return list.length ? list[i % list.length].id : null;
    };
    const seed = () => {
      const t = Date.now();
      const b = {
        v: 1,
        shift: 0,
        rev: 1,
        eligible: false,
        next: { ex: 4, entry: 1, note: 1 },
        entries: /** @type {SbxEntry[]} */ ([]),
        exchangers: /** @type {SbxEx[]} */ ([]),
        notes: /** @type {SbxNote[]} */ ([]),
        invites: [],
      };
      const entry = (owner, ex, col, cat, i, ageH) => {
        const cardId = pickCard(col, cat, i);
        if (cardId) {
          b.entries.push({
            id: b.next.entry++,
            owner,
            ex,
            origin: ex,
            col,
            cardId,
            rarity: cat,
            at: t - ageH * HOUR,
            offer: 'available',
            token: 'waiting',
            got: null,
            src: null,
            done: null,
          });
        }
      };
      // general: my overdue token (creature common), my waiting token (football rare), the pool of friends' offers
      entry(0, GENERAL, 'creatures', 'common', 0, 80);
      entry(0, GENERAL, 'cards', 'rare', 0, 1);
      entry(101, GENERAL, 'cards', 'common', 1, 30);
      entry(102, GENERAL, 'cards', 'common', 2, 10);
      entry(103, GENERAL, 'creatures', 'rare', 1, 5);
      // the friends' offers have no token of their own that matters here
      for (const e of b.entries) if (e.owner) e.token = 'cancelled';
      // incoming invitation (exchanger 2) and an active exchanger with 102 (exchanger 3)
      b.exchangers.push({
        id: 2,
        status: 'pending',
        inviter: 101,
        friend: 101,
        createdAt: t - HOUR,
        expiresAt: t - HOUR + INVITE,
        closingAt: null,
        closedAt: null,
        closer: null,
        rev: 0,
      });
      b.exchangers.push({
        id: 3,
        status: 'active',
        inviter: 0,
        friend: 102,
        createdAt: t - 2 * DAY,
        expiresAt: t - 2 * DAY + INVITE,
        closingAt: null,
        closedAt: null,
        closer: null,
        rev: 1,
      });
      b.notes.push({
        id: b.next.note++,
        kind: 'invite',
        ref: 'invite:2',
        payload: { exchangerId: 2, from: { id: 101, name: NAMES[0], avatar: SHIRTS[0] }, expiresAt: t - HOUR + INVITE },
        createdAt: t - HOUR,
        acked: false,
      });
      const n0 = b.entries.length;
      entry(102, 3, 'cards', 'common', 3, 20);
      entry(102, 3, 'cards', 'rare', 1, 18);
      entry(102, 3, 'creatures', 'common', 1, 12);
      entry(102, 3, 'creatures', 'common', 2, 6);
      for (const e of b.entries.slice(n0)) e.token = 'cancelled';
      entry(0, 3, 'cards', 'common', 4, 2);
      // Star Wars offers (only when the collection is available), after the older fixtures so their ids stay put
      const n1 = b.entries.length;
      entry(101, GENERAL, 'starwars', 'common', 0, 8);
      entry(103, GENERAL, 'starwars', 'rare', 1, 4);
      entry(102, 3, 'starwars', 'common', 1, 9);
      entry(102, 3, 'starwars', 'rare', 2, 3);
      for (const e of b.entries.slice(n1)) e.token = 'cancelled';
      return b;
    };
    const read = () => {
      const raw = readJSON(TKEY);
      box = raw && raw.v === 1 && Array.isArray(raw.entries) ? raw : seed();
    };
    const write = () => {
      try {
        store.setItem(TKEY, JSON.stringify(box));
      } catch {
        // memory only
      }
    };
    read();

    const now = () => Date.now() + box.shift;
    const meId = () => authApi.user?.id ?? 0;
    const friendOf = (/** @type {number} */ id) => {
      const i = id - 101;
      return i >= 0 && i < NAMES.length ? { id, name: NAMES[i], avatar: SHIRTS[i] } : null;
    };
    const own = (/** @type {string} */ col, /** @type {string} */ id) => state[COLLECTIONS[col].key][id] || 0;
    const missing = (/** @type {string} */ col, /** @type {string} */ cat) =>
      COLLECTIONS[col].items.filter((c) => c.cat === cat && !own(col, c.id)).map((c) => c.id);
    const give = (/** @type {string} */ col, /** @type {string} */ id, /** @type {number} */ n) => {
      const bag = state[COLLECTIONS[col].key];
      bag[id] = Math.max(0, (bag[id] || 0) + n);
    };
    const note = (kind, ref, payload) => {
      if (box.notes.some((n) => n.kind === kind && n.ref === ref)) return;
      box.notes.push({ id: box.next.note++, kind, ref, payload, createdAt: now(), acked: false });
    };
    const item = (/** @type {SbxEntry} */ e) => ({ entryId: e.id, collection: e.col, cardId: e.cardId, rarity: e.rarity });
    const ackInvite = (/** @type {number} */ exId) => {
      for (const n of box.notes) if (n.kind === 'invite' && n.ref === `invite:${exId}`) n.acked = true;
    };
    const openCount = () => box.exchangers.filter((x) => ['pending', 'active', 'closing'].includes(x.status)).length;
    const dayStart = () => Math.floor(now() / DAY) * DAY;

    const entryView = (/** @type {SbxEntry} */ e) => ({
      id: e.id,
      exchangerId: e.ex,
      originId: e.origin,
      collection: e.col,
      cardId: e.cardId,
      rarity: e.rarity,
      depositedAt: e.at,
      fallbackAt: e.at + FALLBACK,
      offerStatus: e.offer,
      tokenStatus: e.token,
      receivedCard: e.got,
      receivedSource: e.src,
      doneAt: e.done,
    });
    const exView = (/** @type {SbxEx} */ x) => ({
      id: x.id,
      kind: 'friend',
      status: x.status,
      rev: x.rev,
      friend: friendOf(x.friend),
      inviterId: x.inviter === 0 ? meId() : x.inviter,
      invitedByMe: x.inviter === 0,
      createdAt: x.createdAt,
      expiresAt: x.expiresAt,
      closingAt: x.closingAt,
      closesAt: x.closingAt == null ? null : x.closingAt + CLOSING,
      closedAt: x.closedAt,
      closedBy: x.closer == null ? null : x.closer === 0 ? meId() : x.closer,
    });
    const generalView = () => ({
      id: GENERAL,
      kind: 'general',
      status: 'active',
      rev: 0,
      friend: null,
      inviterId: null,
      invitedByMe: false,
      createdAt: 0,
      expiresAt: null,
      closingAt: null,
      closesAt: null,
      closedAt: null,
      closedBy: null,
    });
    const mine = () => box.entries.filter((e) => e.owner === 0);
    const tradeView = () => {
      const t = now();
      const recent = (/** @type {number | null} */ at) => at == null || t - at < 7 * DAY;
      const m = mine();
      return {
        eligible: box.eligible,
        generalId: GENERAL,
        limits: { ...LIMITS },
        usage: box.eligible
          ? {
              openTokens: m.filter((e) => e.token === 'waiting').length,
              depositsToday: m.filter((e) => e.at >= dayStart()).length,
              exchangers: openCount(),
              invitesToday: box.exchangers.filter((x) => x.inviter === 0 && x.createdAt >= dayStart()).length,
            }
          : null,
        progressRev: box.rev,
        entries: (box.eligible ? m : [])
          .filter((e) => recent(e.done))
          .sort((a, b) => b.id - a.id)
          .map(entryView),
        exchangers: (box.eligible ? box.exchangers : [])
          .filter((x) => recent(x.closedAt))
          .sort((a, b) => b.id - a.id)
          .map(exView),
        notifications: box.notes
          .filter((n) => !n.acked)
          .map(({ id, kind, ref, payload, createdAt }) => ({ id, kind, ref, payload, createdAt })),
      };
    };

    // The lazy passes of the server (every read and mutation): invitation expiry, finalize of closed exchangers, general matching.
    const finalize = (/** @type {SbxEx} */ x) => {
      const sum = { returned: [], cancelled: [], movedToGeneral: [] };
      for (const e of box.entries.filter((en) => en.origin === x.id)) {
        if (e.offer === 'available') {
          e.offer = 'returned';
          if (e.owner === 0) {
            give(e.col, e.cardId, 1);
            sum.returned.push(item(e));
          }
          if (e.token === 'waiting' && e.ex === x.id) {
            e.token = 'cancelled';
            e.done = now();
            if (e.owner === 0) sum.cancelled.push(item(e));
          }
        } else if (e.offer === 'taken' && e.token === 'waiting' && e.ex === x.id) {
          e.ex = GENERAL;
          if (e.owner === 0) sum.movedToGeneral.push(item(e));
        }
      }
      x.status = 'closed';
      x.closedAt = (x.closingAt ?? now()) + CLOSING;
      x.rev++;
      note('closed', `closed:${x.id}`, { exchangerId: x.id, ...sum });
      return sum.returned.length > 0;
    };
    const lazy = () => {
      let inv = false;
      const t = now();
      for (const x of box.exchangers) {
        if (x.status === 'pending' && x.expiresAt <= t) {
          x.status = 'expired';
          x.closedAt = t;
          x.rev++;
          ackInvite(x.id);
          if (x.inviter === 0) note('invite_expired', `invite_expired:${x.id}`, { exchangerId: x.id });
        } else if (x.status === 'closing' && (x.closingAt ?? 0) + CLOSING <= t) inv = finalize(x) || inv;
      }
      // my waiting general tokens, oldest first
      const waiting = box.entries
        .filter((e) => e.owner === 0 && e.ex === GENERAL && e.token === 'waiting')
        .sort((a, b) => a.at - b.at || a.id - b.id);
      for (const e of waiting) {
        // a deposit was a duplicate, so its own card is never "missing" (the fixtures do not own it)
        const miss = missing(e.col, e.rarity).filter((id) => id !== e.cardId);
        if (!miss.length) {
          // packs completed the rarity: the deposited copy comes back, never a replacement
          give(e.col, e.cardId, 1);
          note('refund', `refund:${e.id}`, { ...item(e), reason: 'complete', offer: e.offer === 'available' ? 'removed' : 'system' });
          if (e.offer === 'available') e.offer = 'returned';
          e.token = 'cancelled';
          e.done = t;
          inv = true;
          continue;
        }
        const pool = box.entries
          .filter(
            (o) =>
              o.origin === GENERAL &&
              o.offer === 'available' &&
              o.owner !== 0 &&
              o.col === e.col &&
              o.rarity === e.rarity &&
              miss.includes(o.cardId),
          )
          .sort((a, b) => a.at - b.at || a.id - b.id)[0];
        let card = null;
        let src = null;
        if (pool) {
          pool.offer = 'taken';
          card = pool.cardId;
          src = 'player';
        } else if (t >= e.at + FALLBACK) {
          card = miss[0];
          src = 'system';
        }
        if (!card) continue;
        give(e.col, card, 1);
        e.token = 'redeemed';
        e.got = card;
        e.src = src;
        e.done = t;
        note('award', `award:${e.id}`, { ...item(e), receivedCard: card, source: src });
        inv = true;
      }
      if (inv) box.rev++;
      return inv;
    };

    /** Run the passes, persist, report an inventory change. */
    const pass = () => {
      if (!box.eligible && (state.stats.correct + state.stats.wrong > 0 || state.stats.packs > 0)) box.eligible = true;
      const before = JSON.stringify([box.entries, box.exchangers, box.notes]);
      const inv = lazy();
      write();
      if (inv) commit();
      return before !== JSON.stringify([box.entries, box.exchangers, box.notes]);
    };
    const gate = () => (authApi.user ? null : { ok: false, error: 'auth' });
    const fail = (/** @type {string} */ error, /** @type {object} */ extra = {}) => ({ ok: false, error, ...extra });
    const progress = () => ({ rev: box.rev, state: clone(state) });

    const done = (/** @type {any} */ body, withProgress) => {
      box.rev += withProgress ? 1 : 0;
      write();
      const out = { ok: true, ...body, trade: tradeView() };
      if (withProgress) out.progress = progress();
      emit('trade', out.trade);
      return out;
    };
    const memberEx = (/** @type {number} */ id) => box.exchangers.find((x) => x.id === id) || null;

    return {
      async load() {
        const bad = gate();
        if (bad) return bad;
        const changed = pass();
        const view = tradeView();
        if (changed) emit('trade', view);
        return { ok: true, ...view };
      },
      async players() {
        const bad = gate();
        if (bad) return bad;
        pass();
        if (!box.eligible) return fail('not_eligible');
        const players = NAMES.map((_, i) => friendOf(101 + i))
          .filter((f) => f && f.id !== 104)
          .map((f) => {
            const x = box.exchangers.find((y) => y.friend === f?.id && ['pending', 'active', 'closing'].includes(y.status));
            return { ...f, exchanger: x ? { id: x.id, status: x.status } : null };
          });
        return { ok: true, players };
      },
      async get(id) {
        const bad = gate();
        if (bad) return bad;
        pass();
        if (id === GENERAL) {
          const entries = mine()
            .filter((e) => e.ex === id || e.origin === id)
            .sort((a, b) => b.id - a.id)
            .map(entryView);
          return { ok: true, exchanger: generalView(), entries, offers: [], progressRev: box.rev, serverTime: now() };
        }
        const x = memberEx(id);
        if (!x) return fail('not_found');
        const entries = mine()
          .filter((e) => e.ex === id || e.origin === id)
          .sort((a, b) => b.id - a.id)
          .map(entryView);
        const offers =
          x.status === 'active' || x.status === 'closing'
            ? box.entries
                .filter((e) => e.origin === id && e.offer === 'available' && e.owner !== 0)
                .sort((a, b) => a.at - b.at || a.id - b.id)
                .map((o) => ({
                  id: o.id,
                  collection: o.col,
                  cardId: o.cardId,
                  rarity: o.rarity,
                  depositedAt: o.at,
                  owned: own(o.col, o.cardId) > 0,
                }))
            : [];
        return { ok: true, exchanger: exView(x), entries, offers, progressRev: box.rev, serverTime: now() };
      },
      async invite(friendId) {
        const bad = gate();
        if (bad) return bad;
        if (!Number.isInteger(friendId) || friendId <= 0 || friendId === meId()) return fail('bad_request');
        pass();
        if (!box.eligible) return fail('not_eligible');
        const f = friendOf(friendId);
        if (!f) return fail('not_found');
        if (friendId === 104) return fail('not_eligible', { who: 'friend' });
        const t = now();
        const existing = box.exchangers.find((x) => x.friend === friendId && ['pending', 'active', 'closing'].includes(x.status));
        if (existing) {
          if (existing.status === 'pending' && existing.inviter === friendId) {
            if (openCount() > LIMITS.exchangers) return fail('limit', { limit: 'exchangers' });
            existing.status = 'active';
            existing.rev++;
            ackInvite(existing.id);
            return done(
              { outcome: { kind: 'invite', exchangerId: existing.id, status: 'active', crossed: true }, exchanger: exView(existing) },
              false,
            );
          }
          return fail('limit', { limit: 'pair', exchangerId: existing.id });
        }
        if (openCount() >= LIMITS.exchangers) return fail('limit', { limit: 'exchangers' });
        if (box.exchangers.filter((x) => x.inviter === 0 && x.createdAt >= dayStart()).length >= LIMITS.invitesPerDay)
          return fail('limit', { limit: 'invites', retryAfter: Math.ceil((dayStart() + DAY - t) / 1000) });
        const same = box.invites.filter((i) => i.friend === friendId && i.at > t - DAY).sort((a, b) => b.at - a.at)[0];
        if (same) return fail('limit', { limit: 'invite_same', retryAfter: Math.ceil((same.at + DAY - t) / 1000) });
        const x = {
          id: box.next.ex++,
          status: 'pending',
          inviter: 0,
          friend: friendId,
          createdAt: t,
          expiresAt: t + INVITE,
          closingAt: null,
          closedAt: null,
          closer: null,
          rev: 0,
        };
        box.exchangers.push(x);
        box.invites.push({ friend: friendId, at: t });
        return done({ outcome: { kind: 'invite', exchangerId: x.id, status: 'pending' }, exchanger: exView(x) }, false);
      },
      async respond(id, accept) {
        const bad = gate();
        if (bad) return bad;
        if (typeof accept !== 'boolean') return fail('bad_request');
        pass();
        if (!box.eligible) return fail('not_eligible');
        const x = memberEx(id);
        if (!x || x.inviter === 0) return fail('not_found');
        if (x.status !== 'pending' || x.expiresAt <= now()) return fail('closed');
        if (accept && openCount() > LIMITS.exchangers) return fail('limit', { limit: 'exchangers' });
        x.status = accept ? 'active' : 'declined';
        if (!accept) x.closedAt = now();
        x.rev++;
        ackInvite(x.id);
        return done({ outcome: { kind: 'respond', exchangerId: x.id, status: x.status }, exchanger: exView(x) }, false);
      },
      async deposit(id, cardId, collection = 'cards') {
        const bad = gate();
        if (bad) return bad;
        const coll = collectionOf(collection);
        const card = coll && typeof cardId === 'string' ? coll.byId.get(cardId) : null;
        if (!coll || !card || !Number.isInteger(id) || id <= 0) return fail('bad_request');
        pass();
        if (!box.eligible) return fail('not_eligible');
        let origin = GENERAL;
        if (id !== GENERAL) {
          const x = memberEx(id);
          if (!x) return fail('not_found');
          if (x.status !== 'active') return fail('closed');
          origin = x.id;
        }
        if (own(collection, cardId) < 2) return fail('no_duplicate');
        const m = mine();
        if (m.filter((e) => e.token === 'waiting').length >= LIMITS.openTokens) return fail('limit', { limit: 'tokens' });
        if (m.filter((e) => e.at >= dayStart()).length >= LIMITS.depositsPerDay)
          return fail('limit', { limit: 'deposits', retryAfter: Math.ceil((dayStart() + DAY - now()) / 1000) });
        const covered = m.filter((e) => e.token === 'waiting' && e.col === collection && e.rarity === card.cat).length;
        if (missing(collection, card.cat).length - covered <= 0) return fail('no_missing');
        give(collection, cardId, -1);
        const e = {
          id: box.next.entry++,
          owner: 0,
          ex: origin,
          origin,
          col: collection,
          cardId,
          rarity: card.cat,
          at: now(),
          offer: 'available',
          token: 'waiting',
          got: null,
          src: null,
          done: null,
        };
        box.entries.push(e);
        const x = memberEx(origin);
        if (x) x.rev++;
        lazy(); // the new token may be served at once (general)
        commit();
        return done(
          {
            outcome: { kind: 'deposit', exchangerId: origin, collection, cardId, rarity: card.cat, entryId: e.id },
            entry: entryView(e),
            ...(x ? { exchanger: exView(x) } : {}),
          },
          true,
        );
      },
      async redeem(id, tokenId, offerId) {
        const bad = gate();
        if (bad) return bad;
        if (![id, tokenId, offerId].every((n) => Number.isInteger(n) && n > 0) || id === GENERAL) return fail('bad_request');
        pass();
        if (!box.eligible) return fail('not_eligible');
        const x = memberEx(id);
        if (!x) return fail('not_found');
        if (x.status !== 'active' && x.status !== 'closing') return fail('closed');
        if (x.status === 'closing' && (x.closingAt ?? 0) + CLOSING <= now()) return fail('closed');
        const token = box.entries.find((e) => e.id === tokenId);
        if (token?.owner !== 0 || token.ex !== id) return fail('not_found');
        if (token.token !== 'waiting') return fail('token_done');
        const offer = box.entries.find((e) => e.id === offerId);
        if (
          !offer ||
          offer.origin !== id ||
          offer.offer !== 'available' ||
          offer.owner === 0 ||
          offer.col !== token.col ||
          offer.rarity !== token.rarity ||
          own(offer.col, offer.cardId) > 0
        )
          return fail('offer_unavailable');
        give(offer.col, offer.cardId, 1);
        token.token = 'redeemed';
        token.got = offer.cardId;
        token.src = 'player';
        token.done = now();
        offer.offer = 'taken';
        x.rev++;
        commit();
        return done(
          {
            outcome: {
              kind: 'redeem',
              exchangerId: id,
              tokenId,
              offerId,
              collection: offer.col,
              cardId: offer.cardId,
              rarity: offer.rarity,
              source: 'player',
              entryId: tokenId,
            },
            exchanger: exView(x),
            entry: entryView(token),
          },
          true,
        );
      },
      async close(id) {
        const bad = gate();
        if (bad) return bad;
        if (!Number.isInteger(id) || id <= 0 || id === GENERAL) return fail('bad_request');
        pass();
        const x = memberEx(id);
        if (!x) return fail('not_found');
        const t = now();
        if (x.status === 'pending') {
          x.status = x.inviter === 0 ? 'closed' : 'declined';
          x.closer = 0;
          x.closedAt = t;
          x.rev++;
          ackInvite(x.id);
          return done({ outcome: { kind: 'close', exchangerId: id, status: x.status }, exchanger: exView(x) }, false);
        }
        if (x.status !== 'active') return fail('closed');
        x.status = 'closing';
        x.closer = 0;
        x.closingAt = t;
        x.rev++;
        return done(
          { outcome: { kind: 'close', exchangerId: id, status: 'closing', closingAt: t, closesAt: t + CLOSING }, exchanger: exView(x) },
          false,
        );
      },
      async ack(ids) {
        const bad = gate();
        if (bad) return bad;
        if (!Array.isArray(ids) || ids.length > 100 || !ids.every((n) => Number.isInteger(n))) return fail('bad_request');
        pass();
        let acked = 0;
        for (const n of box.notes) {
          if (!n.acked && ids.includes(n.id)) {
            n.acked = true;
            acked++;
          }
        }
        return done({ outcome: { kind: 'ack', acked } }, false);
      },
      _sandboxAdvance(/** @type {number} */ hours) {
        box.shift += Number(hours) * HOUR;
        if (pass()) emit('trade', tradeView());
      },
      _sandboxReset() {
        try {
          store.removeItem(TKEY);
        } catch {
          // ignore
        }
        box = seed();
        write();
      },
    };
  };

  /** @type {KFTradeAPI} */
  const tradeImpl = TEST_MODE ? makeSandboxTrade() : tradeApi;

  // ---- Club shirts (POST /api/me/club-shirt, BACKEND.md): the server takes the coins and records the shirt ----

  // shared/kit.js is on the catalog and the profile only
  const clubOf = (id) => globalThis.KFKit?.club?.(id) ?? null;
  const avatarClub = (avatar) => (globalThis.KFKit?.valid?.(avatar) ? clubOf(globalThis.KFKit.parse(avatar).club) : null);

  // A broken run of days starts again with the next game, so it shows as 0.
  const dayRun = (s) =>
    s.stats.lastDay && s.stats.lastDay < new Date(Date.now() - 864e5).toISOString().slice(0, 10) ? 0 : s.stats.dayStreak;
  // Progress towards a prize shirt, by achievement id: [target, the number its check looks at].
  const PRIZE_GOALS = {
    'days-3': [3, dayRun],
    'goals-50': [50, totalCorrect],
    'goals-200': [200, totalCorrect],
    'games-10': [10, playedGames],
    'streak-15': [15, (s) => s.stats.bestStreak],
    'album-50': [50, uniqueCards],
  };

  // The profile's test switch «open every special shirt».
  const testUnlock = () => {
    try {
      return TEST_MODE && store.getItem('kf-test-unlock') === '1';
    } catch {
      return false;
    }
  };

  const clubStatus = (id) => {
    const club = clubOf(id);
    if (!club) return null;
    const player = !!authApi.user;
    const owned = club.tier === 'prize' ? !!state.achievements[club.need] || testUnlock() : player && state.clubShirts.includes(club.id);
    const [target, count] = (club.need && PRIZE_GOALS[club.need]) || [0, () => 0];
    return {
      owned,
      canFree: player && club.tier !== 'prize' && !owned && !state.freeClub,
      price: club.price,
      need: club.need,
      current: owned ? target : Math.min(target, count(state)),
      target,
    };
  };

  // ?parent: the Worker's rules (worker/wardrobe.js) on the sandbox progress.
  const sandboxAcquire = (club, mode, expectedPrice) => {
    const no = (error) => ({ ok: false, error });
    const yes = (charged, alreadyOwned) => ({ ok: true, id: club.id, charged, alreadyOwned, coins: state.coins });
    if (club.tier === 'prize') return no('locked');
    if (state.clubShirts.includes(club.id)) return yes(0, true);
    if (mode === 'free') {
      if (state.freeClub) return no('free_used');
    } else if (expectedPrice !== club.price) return no('price_changed');
    else if (state.coins < club.price) return no('insufficient_coins');
    const charged = mode === 'free' ? 0 : club.price;
    state.clubShirts = [...state.clubShirts, club.id];
    if (!charged) state.freeClub = club.id;
    addCoins(-charged);
    commit();
    return yes(charged, false);
  };

  const acquireClub = async (id, { mode, expectedPrice }) => {
    if (!authApi.user) return { ok: false, error: 'guest' };
    const club = clubOf(id);
    if (!club || (mode !== 'free' && mode !== 'buy') || !Number.isInteger(expectedPrice)) return { ok: false, error: 'bad_request' };
    if (TEST_MODE) return sandboxAcquire(club, mode, expectedPrice);
    const bad = onlineGate();
    if (bad) return { ok: false, error: bad };
    const uid = user.id;
    const g = gen;
    const res = await locked(async () => {
      if (gen !== g || user?.id !== uid || !sync) return { ok: false, error: 'auth' };
      const stop = await preflight(g);
      if (stop) return stop;
      const sg = slotGen;
      // no stored operation: a lost answer is safe to repeat, an owned shirt costs nothing
      const r = await api('POST', '/me/club-shirt', { id, mode, expectedPrice, baseRev: sync.baseRev });
      if (gen !== g || user?.id !== uid || !sync) return { ok: false, error: 'auth' };
      if (r.status === 0 || r.status === 401 || r.status >= 500) {
        fail(r.status);
        return { ok: false, error: r.status === 401 ? 'auth' : 'offline' };
      }
      failures = 0;
      if (r.data.state) installProgress(r.data, sg);
      if (r.status !== 200) return { ok: false, error: r.data.error || 'offline' };
      const { charged, alreadyOwned } = r.data;
      if (charged) emit('coins', -charged);
      return { ok: true, id, charged, alreadyOwned, coins: state.coins };
    });
    return res || { ok: false, error: 'auth' };
  };

  /** @type {KFAPI} */
  const KF = {
    lang: LANG,
    i18n,
    GAMES,
    CATEGORIES,
    CARDS,
    CARD_CATS,
    CREATURES,
    CREATURE_CATS,
    STARWARS,
    STARWARS_CATS,
    ACHIEVEMENTS,
    PACK_PRICE,
    PACK_SIZE,
    TEST_MODE,
    HOME_ON,
    // false without Web Locks: tabs are not coordinated, so trade actions must stay disabled (the ?parent sandbox is always safe)
    syncSafe: TEST_MODE || !!LOCKS,
    AVATARS,
    auth: authApi,
    trade: tradeImpl,
    clubStatus,
    acquireClub,
    get look() {
      return state.look;
    },
    // The pupil's look of a logged-in player; works offline, synced with the rest of the progress.
    setLook(look) {
      if (!authApi.user || !globalThis.KFKit?.validLook?.(look)) return false;
      if (state.look !== look) {
        state.look = look;
        save();
      }
      return true;
    },
    _merge3: merge3,

    get: () => state,

    // 'ready' games for everyone, 'beta' only in test mode.
    isPlayable: (game) => game.status === 'ready' || (TEST_MODE && game.status === 'beta'),
    isListed: (game) => game.status !== 'beta' || TEST_MODE,

    // Games of the current site (KF.lang) that are listed, with title/desc in the site language.
    siteGames: () =>
      GAMES.filter((g) => g.sites.includes(LANG) && (g.status !== 'beta' || TEST_MODE)).map((g) => ({
        ...g,
        title: g.es && LANG === 'es' ? g.es.title : g.title,
        desc: g.es && LANG === 'es' ? g.es.desc : g.desc,
      })),

    NEWS_DAYS,

    // What's new (shared/news.js, catalog only): unseen entries of this site from the last NEWS_DAYS days
    // (a future date waits), newest first. A game entry needs that game listed on the site.
    news() {
      if (!NEWS_ON || !Array.isArray(window.KF_NEWS)) return [];
      const seen = new Set(state.newsSeen || []);
      const day = today();
      const from = new Date(Date.now() - NEWS_DAYS * 864e5).toISOString().slice(0, 10);
      const games = new Map(KF.siteGames().map((g) => [g.slug, g]));
      // an entry about a collection is hidden while that collection is unavailable (before the NEWS_MAX limit)
      const hidden = (n) => n.link === '#starwars' && !STARWARS.length;
      return window.KF_NEWS.filter(
        (n) => n.sites.includes(LANG) && n.date >= from && n.date <= day && !seen.has(n.id) && (!n.game || games.has(n.game)) && !hidden(n),
      )
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, NEWS_MAX)
        .map((n) => {
          const t = (LANG === 'es' && n.es) || n.uk;
          const game = n.game ? games.get(n.game) || null : null;
          return {
            id: n.id,
            date: n.date,
            icon: n.icon,
            title: t.title,
            text: t.text,
            game,
            href: game ? `games/${game.slug}/` : n.link || null,
          };
        });
    },

    seeNews(ids) {
      const add = [...new Set(ids)].filter((id) => !state.newsSeen.includes(id));
      if (!add.length) return;
      state.newsSeen = [...state.newsSeen, ...add];
      save();
    },

    on(type, fn) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(fn);
      return () => {
        listeners[type] = listeners[type].filter((f) => f !== fn);
      };
    },

    // Call on every answer. Correct answer = +1 coin; { coin: 0.5 } pays every 2nd, { coin: false } nothing
    // (games with their own coin rule, e.g. the quiz: KF.earn 1 coin per 5 correct).
    answer(slug, correct, { coin = /** @type {number | boolean} */ (1) } = {}) {
      lastSettled = null;
      const st = state.stats;
      if (correct) {
        st.correct++;
        st.streak++;
        st.bestStreak = Math.max(st.bestStreak, st.streak);
        earn(slug, coin === true ? 1 : Number(coin) || 0);
      } else {
        st.wrong++;
        st.streak = 0;
      }
      commit();
      emit('answer', { slug, correct: !!correct });
    },

    // Round purse: coins earned between roundStart and finishGame wait in memory and reach the wallet at the paying finish.
    // budgetAtFinish: the round's raw coin units are budgeted (daily cap) at the paying finish, not as they come.
    roundStart(slug, { budgetAtFinish = false } = {}) {
      return roundView(openRound(slug, !!budgetAtFinish));
    },

    round: () => (purse ? roundView(purse) : null),

    // Discards the purse (the coins are lost; budget already consumed by answers stays consumed). Safe when no round is open.
    roundAbandon() {
      dropRound();
    },

    // Call at the end of a round. Perfect round = `bonus` coins (default 5; a game may lower it for easy rounds).
    // The round purse of `slug` (plus the bonus, budgeted into it) is credited once (`credit: false` discards it instead).
    // A repeated finish of the same settled round returns its receipt and changes nothing.
    // Receipt: bonus = the bonus really paid (after the daily cap), credited = coins moved into the wallet,
    // walletBefore / coins = the wallet before / after, roundId = the round (null when no coins were involved).
    finishGame(slug, { score = 0, max = 0, bonus = 5, credit = true } = {}) {
      if (!purse && lastSettled && lastSettled.slug === slug) return { ...lastSettled.receipt };
      const giftOpens = openGift(slug); // before the record changes: today's finds depend on it
      const st = state.stats;
      if (!state.games[slug]) state.games[slug] = { plays: 0, best: 0, max, lastPlayed: 0 };
      const g = state.games[slug];
      g.plays++;
      g.best = Math.max(g.best, score);
      g.max = max;
      g.lastPlayed = Date.now();
      if (sync) sync.outbox.push({ id: uuid(), slug, score, max, at: Date.now() });
      st.games++;
      touchDay();
      const perfect = max > 0 && score === max;
      if (perfect) st.perfect++;
      const active = purse && purse.slug === slug ? purse : null;
      // another game's purse is never touched; a bonus without a round settles in a round of its own
      const r = active || (perfect && credit && bonus > 0 ? newRound(slug, false) : null);
      const walletBefore = state.coins;
      let paid = 0;
      let credited = 0;
      if (r && credit) {
        const base = r.late ? budget(slug, r.units) : r.gain;
        paid = perfect ? budget(slug, bonus) : 0;
        credited = base + paid;
        state.coins += credited;
      }
      if (active) purse = null;
      commit();
      /** @type {KFRoundReceipt} */
      const receipt = { perfect, bonus: paid, coins: state.coins, credited, walletBefore, roundId: r ? r.id : null };
      if (r) {
        if (active) {
          lastSettled = { slug, receipt: { ...receipt } };
          emit('purse', null);
        }
        emit('settle', receipt);
      }
      if (giftOpens) emit('gift-ready', { slug });
      return receipt;
    },

    // Coins a game gives by its own rule (counted in the game's daily budget). Returns coins paid.
    earn(slug, n) {
      const gain = earn(slug, n);
      commit();
      return gain;
    },

    addCoins(n) {
      addCoins(n);
      commit();
    },

    // Spend coins in a game shop. Returns false (and changes nothing) if not enough.
    spendCoins(n) {
      if (n <= 0 || state.coins < n) return false;
      addCoins(-n);
      commit();
      return true;
    },

    // Coins and gifts that lie on the map of the school today, not taken yet; a gift that is ready waits for some days.
    finds() {
      const day = today();
      const shown = new Set(
        KF.siteGames()
          .filter(KF.isPlayable)
          .map(({ slug }) => slug),
      );
      const days = [day, ...Object.keys(state.finds).filter((d) => d < day && d > dayBefore(day, GIFT_DAYS) && state.finds[d].ready)];
      return days.flatMap((d) => {
        const { got, ready, ...finds } = findsOf(d);
        return partsOf(finds)
          .filter(({ slot, kind, slug }) => !got[slot] && (kind === 'coin' ? d === day : shown.has(slug)))
          .map(({ slot, ...find }) => ({ id: `${d}/${slot}`, ...find, ready: find.kind === 'gift' && ready === find.slug }));
      });
    },

    // Takes a find: a coin, or the card of a gift that is ready. null = nothing to take (taken already, also in another tab).
    takeFind(id) {
      const find = KF.finds().find((one) => one.id === id);
      if (!find || (find.kind === 'gift' && !find.ready)) return null;
      const [day, slot] = id.split('/');
      keepFinds(day);
      const { got } = state.finds[day];
      /** @type {KFFindTaken} */
      let taken;
      if (find.kind === 'coin') {
        got[slot] = 'c';
        state.coins += 1;
        taken = { id, kind: 'coin', coins: 1 };
      } else {
        // the same card on every device; one he does not have, as long as there is one
        const rnd = seeded(`${seedOf(day)} gift`);
        const open = FIND_COLLECTIONS.map(usableCollection).filter((coll) => coll?.items.length);
        const unfinished = open.filter((coll) => coll.items.some((c) => !state[coll.key][c.id]));
        const from = unfinished.length ? unfinished : open;
        const coll = from[Math.floor(rnd() * from.length)];
        if (!coll) return null; // no cards on this page
        const missing = coll.items.filter((c) => !state[coll.key][c.id]);
        const card = addItem(coll, pickItem({ ...coll, items: missing.length ? missing : coll.items }, rnd));
        got[slot] = `${coll.key}:${card.id}`;
        taken = { id, kind: 'gift', collection: /** @type {KFCollection} */ (coll.key), card };
      }
      commit();
      emit('find', taken);
      return taken;
    },

    // Give a specific card (e.g. a game reward). Returns { ...card, isNew } or null for an unknown id.
    // Emits 'card' with the same object.
    giveCard(id) {
      const c = CARD_BY_ID.get(id);
      if (!c) return null;
      const got = addItem(COLLECTIONS.cards, c);
      emit('card', got);
      commit();
      return got;
    },

    cardImg,
    creatureImg,
    starwarsImg,

    // Creature / Star Wars card name in the site language (Ukrainian fallback).
    creatureName: localName,
    starwarsName: localName,

    // Game-specific persistent data (plain JSON). Respects test mode.
    //   const d = KF.gameData('math-exam');  KF.gameData('math-exam', { ...d, x: 1 });
    gameData(slug, value) {
      if (value === undefined) return state.gameData[slug] || {};
      state.gameData[slug] = value;
      commit();
      return value;
    },

    // Mistake log: one resolved task. outcome 'r' right at once, 's' right with retries/help, 'w' wrong.
    // example { q, a, code? } is kept only for 'w' (one per key). No coins, no stats.
    mistake(slug, key, outcome, example) {
      const ok = (s) => typeof s === 'string' && s !== '' && s.length <= 64 && s !== '__proto__';
      if (!ok(slug) || !ok(key) || !['r', 's', 'w'].includes(outcome)) return;
      const day = today();
      pruneMistakes(state, day);
      const own = (o, k) => Object.hasOwn(o, k) && plain(o[k]);
      if (!own(state.mistakes, slug)) state.mistakes[slug] = { days: {}, ex: {} };
      const g = state.mistakes[slug];
      if (!plain(g.days[day])) g.days[day] = {};
      if (!own(g.days[day], key)) g.days[day][key] = {};
      const e = g.days[day][key];
      for (const o of ['r', 's', 'w']) if (!Number.isFinite(e[o])) e[o] = 0;
      e[outcome] += 1;
      // order inside the day: seconds since UTC midnight of the last clean right (lr) / not clean (lw) answer
      const now = new Date();
      const sec = Math.min(86399, Math.floor((now.getTime() % 864e5) / 1000));
      const stamp = outcome === 'r' ? 'lr' : 'lw';
      e[stamp] = Math.max(Number.isFinite(e[stamp]) ? e[stamp] : 0, sec);
      const text = (s) => typeof s === 'string' && s !== '';
      if (outcome === 'w' && plain(example) && text(example.q) && text(example.a)) {
        const x = { q: example.q.slice(0, 120), a: example.a.slice(0, 60) };
        if (text(example.code)) x.code = example.code.slice(0, 24);
        g.ex[key] = JSON.stringify(x);
      }
      pruneMistakes(state, day);
      save();
    },

    // A display copy of a game's mistake log: { days: { day: { key: { r, s, w, lr?, lw? } } }, ex: { key: { q, a, code? } } }.
    mistakes(slug) {
      const out = { days: {}, ex: {} };
      const g = typeof slug === 'string' && Object.hasOwn(state.mistakes || {}, slug) ? state.mistakes[slug] : null;
      if (!plain(g)) return out;
      const n = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
      for (const [d, es] of Object.entries(plain(g.days) ? g.days : {})) {
        if (!plain(es)) continue;
        out.days[d] = {};
        for (const [k, e] of Object.entries(es)) {
          if (!plain(e)) continue;
          const c = { r: n(e.r), s: n(e.s), w: n(e.w) };
          if (Number.isFinite(e.lr) && e.lr >= 0) c.lr = Math.floor(e.lr);
          if (Number.isFinite(e.lw) && e.lw >= 0) c.lw = Math.floor(e.lw);
          out.days[d][k] = c;
        }
      }
      for (const [k, v] of Object.entries(plain(g.ex) ? g.ex : {})) {
        try {
          const x = JSON.parse(v);
          if (!plain(x) || typeof x.q !== 'string' || !x.q || typeof x.a !== 'string' || !x.a) continue;
          out.ex[k] = typeof x.code === 'string' ? { q: x.q, a: x.a, code: x.code } : { q: x.q, a: x.a };
        } catch {
          // malformed example: dropped
        }
      }
      return out;
    },

    canBuyPack: () => state.coins >= PACK_PRICE,

    // col: 'cards' (football, default), 'creatures' or 'starwars' (null while unavailable: no charge).
    // Returns [{ ...item, isNew }] (PACK_SIZE items) or null if not enough coins / empty or unknown collection.
    // Emits one 'pack' event with that array (no per-item 'card' events).
    openPack(col = 'cards') {
      const coll = collectionOf(col);
      if (!coll || state.coins < PACK_PRICE || !coll.items.length) return null;
      addCoins(-PACK_PRICE);
      const got = [];
      for (let i = 0; i < PACK_SIZE; i++) got.push(addItem(coll, /** @type {any} */ (pickItem(coll))));
      state.stats.packs++;
      emit('pack', got);
      commit();
      return got;
    },

    // Total extra copies (count - 1 for every owned item) of a collection.
    duplicates(col = 'cards') {
      const coll = usableCollection(col);
      return coll ? Object.values(state[coll.key]).reduce((sum, n) => sum + Math.max(0, n - 1), 0) : 0;
    },

    // Sell ONE extra copy (never the last one). Returns coins gained (0 if no duplicate).
    sellDuplicate(id, col = 'cards') {
      const coll = collectionOf(col);
      const c = coll?.byId.get(id);
      const gain = coll && c ? sellOne(coll, c) : 0;
      if (gain) commit();
      return gain;
    },

    // Sell all extra copies of a collection. Returns total coins gained.
    sellAllDuplicates(col = 'cards') {
      const coll = collectionOf(col);
      if (!coll) return 0;
      let total = 0;
      for (const c of coll.items) while ((state[coll.key][c.id] || 0) > 1) total += sellOne(coll, c);
      if (total) commit();
      return total;
    },

    // Progress transfer between devices: short base64 code.
    exportCode: () => btoa(unescape(encodeURIComponent(JSON.stringify(state)))),

    // Real logged-in accounts: the progress belongs to the server too, so import/reset are refused (false);
    // guests and the ?parent sandbox keep them. Ask `parentToolsAllowed()` to explain the refusal.
    parentToolsAllowed: () => !user,

    importCode(code) {
      if (user) return false;
      try {
        const data = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
        if (data?.v !== 1) return false;
        dropRound();
        state = merge(fresh(), data);
        commit();
        return true;
      } catch {
        return false;
      }
    },

    reset() {
      if (user) return false;
      dropRound();
      state = initial();
      save();
      return true;
    },
  };

  // A purse never outlives its page (a bfcache restore must not revive it); blur / visibilitychange do not clear it.
  window.addEventListener('pagehide', dropRound);

  // Sync between open tabs (real progress only; the test sandbox is per-tab).
  window.addEventListener('storage', (e) => {
    if (TEST_MODE) return;
    if (e.key === USER_KEY || e.key === null) {
      dropRound();
      gen++;
      user = readJSON(USER_KEY);
      state = load();
      if (!user) authStatus = 'guest';
      else if (authStatus === 'guest') authStatus = 'pending';
      emit('change', state);
      emit('auth', { user, status: authStatus });
    } else if (e.key === (user ? slotKey(user.id) : KEY)) {
      state = load();
      emit('change', state);
    }
  });

  if (!TEST_MODE) {
    // Pull on load/focus/online, push when the page is hidden.
    const refresh = () => {
      if (Date.now() - lastPull > 3000) syncNow();
    };
    window.addEventListener('online', () => {
      failures = 0;
      syncNow();
    });
    window.addEventListener('focus', refresh);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          if (needsPush() && authStatus !== 'expired') flush(true);
        } else refresh();
      });
    }
    if (user) syncNow();
  }

  // The page scripts (classic, at the end of <body>) have translated the static HTML by DOMContentLoaded: show the page
  // (kf.css hides a Spanish page until then — html[data-site=es]:not(.kf-ready)).
  if (typeof document !== 'undefined') {
    const ready = () => document.documentElement?.classList.add('kf-ready');
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, { once: true });
    else ready();
  }

  window.KF = KF;
})();
