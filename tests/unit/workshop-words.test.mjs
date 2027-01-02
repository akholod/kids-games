// The words of the workshop, games/workshop/texts.js: both languages complete, the approved words of the parts unchanged.
// PLAN is copied from the owner's table of KG-25 (name, what it is, how it works), not from the module: change it only together with the owner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { boot } from './kf-boot.mjs';

// WORKSHOP_ROOT = a directory with a scratch (broken) copy of games/workshop/
const root = process.env.WORKSHOP_ROOT ? pathToFileURL(`${process.env.WORKSHOP_ROOT}/`) : new URL('../../', import.meta.url);

const PLAN = {
  uk: {
    ring: [
      'Переднє кільце',
      'Накручується спереду й тримає скло та відбивач.',
      'Різьба перетворює обертання на рух уперед, тому кільце притискає деталі дуже міцно.',
    ],
    glass: [
      'Скло',
      'Захищає середину від пилу, води й ударів.',
      'На склі є тонке покриття: воно зменшує відблиски, і назовні виходить більше світла.',
    ],
    oring: [
      'Ущільнювальне кільце',
      'Гумове кільце, яке не пускає воду всередину.',
      'Коли кільце закручують, гума стискається й закриває всі щілини.',
    ],
    reflector: [
      'Відбивач',
      'Дзеркало, яке збирає світло в промінь.',
      'Його форма називається параболоїд. Світло з однієї точки він відбиває рівними променями вперед.',
    ],
    insulator: [
      'Ізолятор',
      'Пластикова прокладка між відбивачем і платою.',
      'Пластик не проводить струм. Без нього металевий відбивач торкнувся б контактів, і сталося б коротке замикання.',
    ],
    led: [
      'Світлодіод на платі',
      'Перетворює струм на світло.',
      'Крихітний кристал світить синім, а жовтий шар на ньому робить світло білим.',
    ],
    heatsink: [
      'Радіатор',
      'Латунна деталь, яка забирає тепло від світлодіода.',
      'Світлодіод нагрівається. Метал швидко передає тепло корпусу, а корпус віддає його повітрю. Через радіатор іде і струм.',
    ],
    driver: [
      'Драйвер',
      'Маленька плата, яка керує струмом.',
      'Батарейки поступово слабнуть, а драйвер стежить, щоб світлодіод отримував рівно стільки струму, скільки треба.',
    ],
    body: [
      'Корпус',
      'Алюмінієва трубка, у якій стоять батарейки.',
      'Корпус є частиною кола: струм повертається по ньому. Чорне покриття струм не проводить, тому на краях трубки метал відкритий.',
    ],
    battery1: [
      'Батарейка AA',
      'Дає 1,5 вольта. Дві поспіль дають 3 вольти.',
      'Усередині йде хімічна реакція, яка штовхає струм. Плюс має дивитися на світлодіод.',
    ],
    spring: ['Пружина', 'Притискає батарейки й проводить струм.', 'Навіть коли ліхтарик трусять, пружина не дає контакту розірватися.'],
    switch: [
      'Вимикач',
      'Замикає й розмикає коло.',
      'Усередині механізм, як у кульковій ручці: одне натискання замикає контакти, наступне розмикає.',
    ],
    boot: [
      'Гумовий ковпачок',
      'М’яка кнопка, на яку натискає палець.',
      'Гума гнеться й передає натискання вимикачу, але не пропускає воду.',
    ],
    cap: [
      'Задня кришка',
      'Накручується ззаду й тримає вимикач із пружиною.',
      'Через її різьбу струм переходить із корпусу до вимикача. Якщо кришку трохи відкрутити, ліхтарик не ввімкнеться.',
    ],
  },
  es: {
    ring: [
      'El anillo delantero',
      'Se enrosca delante y sujeta el cristal y el reflector.',
      'La rosca convierte el giro en avance, por eso el anillo aprieta las piezas con mucha fuerza.',
    ],
    glass: [
      'El cristal',
      'Protege el interior del polvo, el agua y los golpes.',
      'Lleva una capa muy fina que quita reflejos, así sale más luz.',
    ],
    oring: [
      'La junta de goma',
      'Un aro de goma que no deja entrar el agua.',
      'Al enroscar el anillo, la goma se aplasta y tapa todas las rendijas.',
    ],
    reflector: [
      'El reflector',
      'Un espejo que junta la luz en un rayo.',
      'Su forma se llama paraboloide. La luz que sale de un punto la refleja en rayos rectos hacia delante.',
    ],
    insulator: [
      'El aislante',
      'Una pieza de plástico entre el reflector y la placa.',
      'El plástico no conduce la electricidad. Sin él, el reflector de metal tocaría los contactos y habría un cortocircuito.',
    ],
    led: [
      'El LED en su placa',
      'Convierte la electricidad en luz.',
      'Un cristal diminuto da luz azul y la capa amarilla que lo cubre la vuelve blanca.',
    ],
    heatsink: [
      'El disipador',
      'Una pieza de latón que le quita el calor al LED.',
      'El LED se calienta. El metal pasa el calor al cuerpo y el cuerpo, al aire. Por el disipador también pasa la corriente.',
    ],
    driver: [
      'El controlador',
      'Una placa pequeña que controla la corriente.',
      'Las pilas se van gastando y el controlador se encarga de que el LED reciba justo la corriente que necesita.',
    ],
    body: [
      'El cuerpo',
      'Un tubo de aluminio donde van las pilas.',
      'El cuerpo es parte del circuito: la corriente vuelve por él. La capa negra no conduce, por eso el metal está al descubierto en los bordes.',
    ],
    battery1: [
      'La pila AA',
      'Da 1,5 voltios. Dos seguidas dan 3 voltios.',
      'Dentro hay una reacción química que empuja la corriente. El polo positivo tiene que mirar al LED.',
    ],
    spring: [
      'El muelle',
      'Aprieta las pilas y conduce la corriente.',
      'Aunque agites la linterna, el muelle no deja que se corte el contacto.',
    ],
    switch: [
      'El interruptor',
      'Cierra y abre el circuito.',
      'Dentro tiene un mecanismo como el de un boli: una pulsación junta los contactos y la siguiente los separa.',
    ],
    boot: [
      'El capuchón de goma',
      'El botón blando que aprieta el dedo.',
      'La goma se dobla y pasa la pulsación al interruptor, pero no deja entrar el agua.',
    ],
    cap: [
      'La tapa trasera',
      'Se enrosca detrás y sujeta el interruptor y el muelle.',
      'Por su rosca la corriente pasa del cuerpo al interruptor. Si la aflojas un poco, la linterna no se enciende.',
    ],
  },
};

// The discoveries in the journal: title, what was learned, what to try. Approved by the owner on 2027-01-01: change them only together.
const FINDS = {
  uk: {
    current: ['Шлях струму', 'Струм іде тільки замкнутим колом.', 'Подивися на струм, коли ліхтарик світить.'],
    apart: ['Усе по деталях', 'У ліхтарику 15 деталей, і кожна має свою роботу.', 'Розбери ліхтарик повністю.'],
    build: ['Складено й працює', 'Порядок важливий: спершу те, що всередині.', 'Розбери ліхтарик, склади його й увімкни.'],
    wide: ['Світло без дзеркала', 'Без відбивача світло розлітається на всі боки.', 'Увімкни ліхтарик без відбивача.'],
    loose: ['Хитра кришка', 'Корпус і кришка теж проводять струм.', 'Трохи відкрути задню кришку, увімкни й знайди причину.'],
    flipped: ['Плюс і мінус', 'Плюс батарейки має дивитися на світлодіод.', 'Постав батарейку навпаки, увімкни й знайди причину.'],
    short: [
      'Коротке замикання',
      'Ізолятор не пускає струм коротким шляхом.',
      'Склади ліхтарик без білого ізолятора, увімкни й знайди причину.',
    ],
    water: [
      'Без захисту від води',
      'Без гуми ліхтарик світить, але вода може його зіпсувати.',
      'Увімкни ліхтарик без гумового кільця або ковпачка.',
    ],
  },
  es: {
    current: [
      'El camino de la corriente',
      'La corriente solo pasa si el circuito está cerrado.',
      'Mira la corriente con la linterna encendida.',
    ],
    apart: ['Todo en piezas', 'La linterna tiene 15 piezas y cada una hace su trabajo.', 'Desmonta la linterna entera.'],
    build: ['Montada y en marcha', 'El orden importa: primero va lo de dentro.', 'Desmonta la linterna, vuelve a montarla y enciéndela.'],
    wide: ['Luz sin espejo', 'Sin el reflector, la luz se va hacia todos los lados.', 'Enciende la linterna sin el reflector.'],
    loose: [
      'La tapa floja',
      'El cuerpo y la tapa también llevan la corriente.',
      'Afloja un poco la tapa trasera, enciende y busca la causa.',
    ],
    flipped: [
      'Positivo y negativo',
      'El polo positivo de la pila tiene que mirar al LED.',
      'Pon una pila al revés, enciende y busca la causa.',
    ],
    short: [
      'Cortocircuito',
      'El aislante no deja que la corriente tome el camino corto.',
      'Monta la linterna sin el aislante blanco, enciende y busca la causa.',
    ],
    water: [
      'Sin protección contra el agua',
      'Sin las gomas también da luz, pero el agua puede estropearla.',
      'Enciende la linterna sin la junta o sin el capuchón.',
    ],
  },
};

/** The module as a page in this language loads it, and the dictionaries it gave to KF.i18n. */
const load = async (lang) => {
  const { KF } = boot({ search: `?lang=${lang}` });
  let words;
  globalThis.KF = {
    lang: KF.lang,
    i18n: (dicts) => {
      words = dicts;
      return KF.i18n(dicts);
    },
  };
  try {
    const url = new URL('games/workshop/texts.js', root);
    url.search = `lang=${lang}`;
    return { ...(await import(url.href)), words };
  } finally {
    delete globalThis.KF;
  }
};
const pages = { uk: await load('uk'), es: await load('es') };
const { words } = pages.uk;
const CYRILLIC = /\p{Script=Cyrillic}/u;

for (const lang of ['uk', 'es']) {
  const { findText, partText, T } = pages[lang];

  test(`${lang}: the name, «what it is» and «how it works» of every part are the approved ones`, () => {
    const parts = Object.keys(PLAN[lang]);
    assert.equal(parts.length, 14);
    for (const id of parts) {
      const { name, what, how } = partText(id);
      assert.deepEqual([name, what, how], PLAN[lang][id], id);
    }
    assert.deepEqual(partText('battery2'), partText('battery1'), 'two batteries, one text');
  });

  test(`${lang}: every part has its two forms for the middle of a sentence`, () => {
    for (const id of Object.keys(PLAN[lang])) {
      const { it, object } = partText(id);
      for (const form of [it, object]) {
        assert.equal(typeof form, 'string', id);
        assert.match(form, /^\p{Ll}[^.]*$/u, `${id}: a small letter first, no full stop`);
      }
    }
  });

  test(`${lang}: the title, what was learned and what to try of the eight discoveries are the approved ones`, () => {
    assert.equal(Object.keys(FINDS[lang]).length, 8);
    for (const [id, [title, learned, toTry]] of Object.entries(FINDS[lang])) {
      assert.deepEqual(findText(id), { title, learned, toTry }, id);
      for (const text of [title, learned, toTry]) {
        assert.ok(text.trim(), id);
        assert.equal(CYRILLIC.test(text), lang === 'uk', `${id}: ${text}`);
      }
    }
  });

  test(`${lang}: T gives the words of this language`, () => {
    assert.equal(T('hint'), lang === 'es' ? 'Pista' : 'Підказка');
    assert.equal(
      T('why.where'),
      lang === 'es' ? 'No se enciende. ¿Por qué? ¡Busca la causa!' : 'Не світить. Чому? Спробуй знайти причину!',
    );
  });
}

test('uk: what is taken off or put stands in the accusative', () => {
  const object = (id) => pages.uk.partText(id).object;
  assert.deepEqual([object('battery1'), object('spring'), object('cap')], ['батарейку', 'пружину', 'задню кришку']);
});

test('both dictionaries have the same keys, no text is empty', () => {
  assert.deepEqual(Object.keys(words.es).sort(), Object.keys(words.uk).sort());
  for (const lang of ['uk', 'es'])
    for (const [key, text] of Object.entries(words[lang])) assert.ok(typeof text === 'string' && text.trim(), `${lang} ${key}`);
});

test('both dictionaries have the same placeholders', () => {
  // here the page passes all forms of the part, each language takes the one its sentence needs
  const FORMS = { 'why.missing': ['name', 'what', 'how', 'it', 'object'] };
  const holes = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const key of Object.keys(words.uk)) {
    const [uk, es] = [holes(words.uk[key]), holes(words.es[key])];
    if (!FORMS[key]) assert.deepEqual(es, uk, key);
    else for (const list of [uk, es]) assert.ok(list.length === 1 && FORMS[key].includes(list[0]), `${key}: ${list}`);
  }
});

test('every reason of the dark has its words in both languages', () => {
  for (const why of ['missing', 'loose', 'flipped', 'short', 'apart'])
    for (const lang of ['uk', 'es']) assert.ok(words[lang][`why.${why}`], `${lang} why.${why}`);
});

test('es: no Cyrillic', () => {
  for (const [key, text] of Object.entries(words.es)) assert.doesNotMatch(text, CYRILLIC, key);
  for (const id of Object.keys(PLAN.es)) for (const text of Object.values(pages.es.partText(id))) assert.doesNotMatch(text, CYRILLIC, id);
});
