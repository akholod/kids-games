// Who lives in the school and what they say: characters the player knows from the games, one at a place. Pure: no DOM, no globals.
// The words were approved by the owner (KG-20): never a reproach for mistakes or missed days.
// A new resident = an entry in RESIDENTS + his lines in LINES + a drawing (home/residents-art.js).
import { PLACES } from './places.js';

/** Who lives at a place. Nobody at the pier (the boat is there) and in the hall (the pupil himself). @type {Record<string, SchoolResident>} */
export const RESIDENTS = {
  stadium: 'coach',
  english: 'frog',
  math: 'alien',
  lab: 'lion',
  library: 'midas',
  globe: 'penguin',
  horreo: 'cow',
  ark: 'dove',
};

/** The frog speaks English on both sites. */
const ENGLISH = new Set(['frog']);

/** Greetings and jokes: the same number in both languages. @type {Record<string, Partial<Record<SchoolLang | 'en', string[]>>>} */
export const LINES = {
  coach: {
    uk: [
      'Підстрибни! Ага, я не сказав «Simón dice»!',
      'Simón dice: усміхнись!',
      'М’яч круглий, а ми — команда!',
      'Розминка готова. Хто сьогодні на воротах?',
    ],
    es: [
      '¡Salta! ¡Ajá, no he dicho «Simón dice»!',
      'Simón dice: ¡sonríe!',
      'El balón es redondo, ¡y somos un equipo!',
      'Calentamiento listo. ¿Quién se pone de portero?',
    ],
  },
  frog: {
    en: ["Hello! I'm a green goalkeeper!", 'I can jump. Can you jump?', "Ribbit! I'm a noisy frog!", 'Look! My gloves are big!'],
  },
  alien: {
    uk: [
      'Біп-буп! Так у космосі кажуть «привіт».',
      'На моїй планеті теж рахують зірки!',
      'Десять пальців? Дуже зручно для математики!',
      'Сім на вісім — п’ятдесят шість. Перевірено в космосі!',
    ],
    es: [
      '¡Bip, bup! Así decimos «hola» en el espacio.',
      '¡En mi planeta también contamos estrellas!',
      '¿Diez dedos? ¡Qué práctico para las mates!',
      'Siete por ocho, cincuenta y seis. ¡Comprobado en el espacio!',
    ],
  },
  lion: {
    uk: [
      'Р-р-р! Не бійся, це я так вітаюся.',
      'Я тут нічого не їм. Тільки досліджую!',
      'Хто вилуплюється з яйця? Точно не я!',
      'Розчісуюся раз на рік. Помітно?',
    ],
    es: [
      '¡Grrr! Tranqui, es mi forma de saludar.',
      'Aquí no como nada. ¡Solo investigo!',
      '¿Quién nace de un huevo? ¡Yo no!',
      'Me peino una vez al año. ¿Se nota?',
    ],
  },
  midas: {
    uk: [
      'Книжок не торкаюся: стануть золотими!',
      'Золоті бутерброди несмачні. Повір мені!',
      'Гарна історія дорожча за золото.',
      'Тс-с-с! Тут читають.',
    ],
    es: [
      'No toco los libros: ¡se vuelven de oro!',
      'Los bocatas de oro no están ricos. ¡Créeme!',
      'Un buen cuento vale más que el oro.',
      '¡Chsss! Aquí hay gente leyendo.',
    ],
  },
  penguin: {
    uk: [
      'У мене вдома сніг цілий рік!',
      'Мій дім — далеко на півдні.',
      'Хочу політати. Де моя повітряна куля?',
      'Білих ведмедів не бачив: вони на півночі.',
    ],
    es: [
      '¡En mi casa hay nieve todo el año!',
      'Mi casa está muy al sur.',
      'Quiero volar. ¿Dónde está mi globo?',
      'No conozco osos polares: viven en el norte.',
    ],
  },
  cow: {
    uk: [
      'Му-у-у! Це означає «добрий день».',
      'Комора високо, щоб миші не залізли!',
      'Молоко — моя робота. І сир теж!',
      'Жую і думаю. Думаю і жую.',
    ],
    es: [
      '¡Muuu! Significa «buenos días».',
      'El hórreo es alto: ¡los ratones no llegan!',
      'La leche es cosa mía. ¡Y el queso también!',
      'Mastico y pienso. Pienso y mastico.',
    ],
  },
  dove: {
    uk: [
      'Гу-гу! Несу гілочку оливи. Гарна новина!',
      'Жирафи знову зайняли найкращі місця.',
      'Тут усі парами. А ти з ким?',
      'Згори видно всю школу. Краса!',
    ],
    es: [
      '¡Curru! Traigo una ramita de olivo. ¡Buenas noticias!',
      'Las jirafas han cogido los mejores sitios.',
      'Aquí van de dos en dos. ¿Y tú?',
      'Desde arriba se ve todo el cole. ¡Qué bonito!',
    ],
  },
};

/** Where to go: `due` = 🔁 is waiting, `fresh` = a game not played yet; at this place or at another one, whose name is on the button. */
export const HINTS = {
  uk: {
    due: { here: 'Тут є що повторити 🔁. Зайдеш?', there: 'Там на тебе чекає повторення 🔁' },
    fresh: { here: 'Тут є нова для тебе гра!', there: 'Там є нова для тебе гра!' },
  },
  es: {
    due: { here: 'Aquí hay algo que repasar 🔁. ¿Entras?', there: 'Allí te espera un repaso 🔁' },
    fresh: { here: '¡Aquí hay un juego nuevo para ti!', there: '¡Allí hay un juego nuevo para ti!' },
  },
  en: {
    due: { here: "Let's practise here! 🔁", there: "Let's practise there! 🔁" },
    fresh: { here: "There's a new game here!", there: "There's a new game there!" },
  },
};

/**
 * Places worth a visit. due: something to repeat, the most first; fresh: a game that was never played.
 * @param {Record<string, SchoolGame[]>} places
 * @returns {{ due: string[], fresh: string[] }}
 */
export const worthVisiting = (places) => {
  // counted like the number on the sign (school.js)
  const dueAt = (/** @type {string} */ id) =>
    places[id].reduce((sum, game) => sum + (game.playable && game.reviewHref ? Math.max(0, game.due || 0) : 0), 0);
  const ids = Object.keys(places).filter((id) => Object.hasOwn(PLACES, id));
  return {
    due: ids.filter(dueAt).sort((a, b) => dueAt(b) - dueAt(a)),
    fresh: ids.filter((id) => places[id].some((game) => game.playable && !game.plays)),
  };
};

/** Nobody has said anything yet. @returns {SchoolSaid} */
export const nothingSaid = () => ({ used: {}, hint: '', hinted: true });

/**
 * What the resident of a place says next. Greetings and hints take turns in the whole school, a greeting comes first; a resident tells
 * all his greetings before the first one comes back; the same hint never comes twice in a row.
 * @param {string} here his place
 * @param {{ lang: SchoolLang, places: Record<string, SchoolGame[]>, said: SchoolSaid, rnd?: () => number }} options
 * @returns {{ line: SchoolLineSaid, said: SchoolSaid } | null} null = nobody lives here; `said` = give it back the next time
 */
export const speak = (here, { lang, places, said, rnd = Math.random }) => {
  const who = RESIDENTS[here];
  if (!who) return null;
  const tongue = ENGLISH.has(who) ? 'en' : lang;
  const pick = (/** @type {any[]} */ list) => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))];

  if (!said.hinted) {
    const visit = worthVisiting(places);
    for (const kind of /** @type {const} */ (['due', 'fresh'])) {
      const others = visit[kind].filter((id) => id !== here);
      // his own place first; then the most waiting one, but any of the new ones
      const targets = [...(visit[kind].includes(here) ? [here] : []), ...(kind === 'due' || !others.length ? others : [pick(others)])];
      const keyOf = (/** @type {string} */ id) => `${kind}:${id === here ? 'here' : 'there'}:${id}`;
      const to = targets.find((id) => keyOf(id) !== said.hint);
      if (to) {
        const text = HINTS[tongue][kind][to === here ? 'here' : 'there'];
        return { line: { who, kind, text, lang: tongue, to }, said: { ...said, hint: keyOf(to), hinted: true } };
      }
    }
  }

  const lines = LINES[who][tongue];
  const before = said.used[here] || [];
  const all = lines.map((_, i) => i);
  let left = all.filter((i) => !before.includes(i));
  const isNewRound = !left.length;
  if (isNewRound) left = all.filter((i) => i !== before.at(-1));
  const next = pick(left);
  return {
    line: { who, kind: 'chat', text: lines[next], lang: tongue, to: null },
    said: {
      used: { ...said.used, [here]: isNewRound ? [next] : [...before, next] },
      hint: said.hinted ? said.hint : '', // a hint was due, but it was the same one: the next time it may come again
      hinted: false,
    },
  };
};
