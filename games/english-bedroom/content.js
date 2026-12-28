// «Bedroom» — English, Oxford «Open Up 3», Unit 2 (Class Book pp. 14–23, Activity Book pp. 12–19, the teacher's list
// «Unit 2. Vocabulary and grammar» and the speaking sheet). An ExamUnit (types/exam.d.ts) for the shared exam engine: the UI is
// Spanish like the other exam units, the tasks are English (contentLang 'en'). Every sentence and both readings are our own words.
// `listen` = a sentence the engine plays (British clip, scripts/build-audio.mjs; rerun it after changing one).
// `pics` = the options are drawings (art.js keys); `labels` = what they show (screen readers, the answer after a miss).
// Two stations (guess, sorry) hold the unit's own task types (types.js: guessRoom, sorry); the rest uses the generic renderers.
//
// ART CONTRACT (what art.js must draw; the exact lists are computed at the bottom into window.EB_ART_KEYS / EB_SCENES / EB_SPOTS):
//   things:  bed rug alarm-clock guitar photos speaker cushions lights hammock futon bunk-beds chair desk window door cupboard
//            tablet book alien kitchen floor
//   kids:    kid-one (one child = «my»), kids-two (two children = «our»)
//   placements: at:<thing>:<above|behind|in-front-of|next-to>:<ref> and at:<thing>:between:<ref>:<ref2>
//   label scenes: «bedroom» (Oscar's room) and «japan» (futons); the hotspot id of a label = the thing key (EB_SPOTS).
'use strict';

(() => {
  // ---- names of the drawings --------------------------------------------------------------------------------------------
  /** thing key → the words with their article (a plural has none). */
  /** @type {Record<string, string>} */
  const NAME = {
    bed: 'a bed',
    rug: 'a rug',
    'alarm-clock': 'an alarm clock',
    guitar: 'a guitar',
    photos: 'photos',
    speaker: 'a speaker',
    cushions: 'cushions',
    lights: 'lights',
    hammock: 'a hammock',
    futon: 'a futon',
    'bunk-beds': 'bunk beds',
    chair: 'a chair',
    desk: 'a desk',
    window: 'a window',
    door: 'a door',
    cupboard: 'a cupboard',
    tablet: 'a tablet',
    book: 'a book',
    alien: 'an alien',
    kitchen: 'a kitchen',
    floor: 'the floor',
  };
  const PLURAL = new Set(['photos', 'cushions', 'lights', 'bunk-beds']);
  const PREP = /** @type {Record<string, string>} */ ({
    above: 'above',
    behind: 'behind',
    'in-front-of': 'in front of',
    'next-to': 'next to',
  });
  /** «bed», «alarm clock», «photos» */
  const bare = (/** @type {string} */ k) => NAME[k].replace(/^(a|an|the) /, '');
  const the = (/** @type {string} */ k) => `the ${bare(k)}`;
  /** «above the bed» / «between the cupboard and the door» from the tail of a placement key. */
  const rel = (/** @type {string} */ prep, /** @type {string} */ r1, /** @type {string | undefined} */ r2) =>
    prep === 'between' ? `between ${the(r1)} and ${the(/** @type {string} */ (r2))}` : `${PREP[prep]} ${the(r1)}`;
  /** What a drawing shows (for the picture choices). */
  const label = (/** @type {string} */ key) => {
    if (key === 'kid-one') return 'one child';
    if (key === 'kids-two') return 'two children';
    if (key.startsWith('at:')) {
      const [, th, prep, r1, r2] = key.split(':');
      return `${the(th)} ${rel(prep, r1, r2)}`;
    }
    return NAME[key];
  };
  /** «The guitar is next to the bed.» */
  const full = (/** @type {string} */ key) => {
    const [, th, prep, r1, r2] = key.split(':');
    return `The ${bare(th)} ${PLURAL.has(th) ? 'are' : 'is'} ${rel(prep, r1, r2)}.`;
  };
  /** «It’s next to the bed.» / «They’re above the window.» */
  const short1 = (/** @type {string} */ key) => {
    const [, th, prep, r1, r2] = key.split(':');
    return `${PLURAL.has(th) ? 'They’re' : 'It’s'} ${rel(prep, r1, r2)}.`;
  };

  // ---- task builders ----------------------------------------------------------------------------------------------------
  /** Choose the picture: `options[0]` is right (the UI shuffles). */
  const pics = (/** @type {string} */ q, /** @type {string[]} */ options, extra = {}) => ({
    type: 'choice',
    q,
    pics: true,
    options,
    labels: options.map(label),
    answer: 0,
    ...extra,
  });
  /** Short answers of Grammar 2, always in this order (the skill is to pick there is / are + yes / no). */
  const SHORT = ['Yes, there is.', 'No, there isn’t.', 'Yes, there are.', 'No, there aren’t.'];
  /** @type {Record<string, number>} */
  const SA = { yesIs: 0, noIs: 1, yesAre: 2, noAre: 3 };
  const short = (/** @type {string} */ q, /** @type {string | null} */ art, /** @type {string} */ ans, extra = {}) => ({
    type: 'choice',
    q,
    ...(art ? { art } : {}),
    options: SHORT,
    answer: SA[ans],
    fixed: true,
    ...extra,
  });
  const HAVE = ['Yes, I have.', 'No, I haven’t.'];
  const have = (/** @type {string} */ q, /** @type {boolean} */ yes, extra = {}) => ({
    type: 'choice',
    q,
    options: HAVE,
    answer: yes ? 0 : 1,
    fixed: true,
    ...extra,
  });
  /** «Look and choose.» of a thing: its word is right, the others are traps. */
  const look = (/** @type {string} */ k, /** @type {string[]} */ wrong) => ({
    type: 'choice',
    q: 'Look and choose.',
    art: k,
    key: `t-${k}`,
    options: [bare(k), ...wrong.map(bare)],
    answer: 0,
  });
  /** «Where’s the guitar?» — the right preposition against two traps with the same reference. */
  const where = (/** @type {string} */ key, /** @type {string[]} */ wrongPreps, extra = {}) => {
    const [, th, , r1, r2] = key.split(':');
    return {
      type: 'choice',
      q: PLURAL.has(th) ? `Where are the ${bare(th)}?` : `Where’s the ${bare(th)}?`,
      art: key,
      key: `w-${th}`,
      options: [
        short1(key),
        ...wrongPreps.map((p) =>
          r2 ? `${PLURAL.has(th) ? 'They’re' : 'It’s'} ${PREP[p]} ${the(r1)} and ${the(r2)}.` : short1(`at:${th}:${p}:${r1}`),
        ),
      ],
      answer: 0,
      ...extra,
    };
  };
  const tf = (/** @type {string | null} */ art, /** @type {string} */ passage, /** @type {boolean} */ truth, fix = '', extra = {}) => ({
    type: 'tf',
    q: 'Look and read. True or false?',
    ...(art ? { art } : {}),
    passage,
    truth,
    ...(fix ? { fix } : {}),
    ...extra,
  });
  const pairsEs = (/** @type {[string, string][]} */ pairs) => ({ type: 'pairs', q: 'Match the English and the Spanish.', pairs });

  /** @type {ExamUnit} */
  const unit = {
    slug: 'english-bedroom',
    title: 'Bedroom',
    contentLang: 'en',
    subject: 'Inglés · 3.º',
    unitLabel: 'Unit 2 · Examen de Inglés',
    intro:
      'Prepara el examen de inglés del Unit 2 «Bedroom»: las cosas del dormitorio, This is / These are, my / our, above · behind · between · in front of · next to, Is there…?, dónde dormimos, la historia del alien y el speaking (adivina la habitación y pide perdón).',
    testHook: '__eb',
    practice: { strikes: 3 },
    hues: {
      things: '#1c7ed6',
      'this-these': '#e8590c',
      where: '#7048e8',
      'is-there': '#c2255c',
      sleep: '#0b7285',
      alien: '#2b8a3e',
      guess: '#e67700',
      sorry: '#5f3dc4',
    },
    strings: {
      kFill: 'Teclado: escribe las letras. ⌫ borra, Enter comprueba',
      true: 'True',
      false: 'False',
      kTf: 'Teclas T = True, F = False',
    },
    sampling: {
      caps: { sort: 1, order: 1, pairs: 1, label: 1, pick: 1, fill: 2 },
      examCaps: { sort: 1, order: 1, pairs: 1, label: 1, pick: 1, fill: 1 },
      always: ['label'],
    },
    exam: {
      perStation: { things: 2, 'this-these': 2, where: 2, 'is-there': 2, sleep: 1, alien: 2, guess: 1, sorry: 1 },
      redAfter: 4,
    },
    stations: [
      // ---------------------------------------------------------------- 1. My bedroom things
      {
        id: 'things',
        title: 'My bedroom',
        icon: '🛏️',
        intro:
          'Las cosas del dormitorio: bed, rug, alarm clock, guitar, photos, speaker, cushions, lights. Mira, escucha, elige y escribe. Recuerda a / an.',
        vocab: [
          ['bed', 'ліжко'],
          ['rug', 'килимок'],
          ['alarm clock', 'будильник'],
          ['guitar', 'гітара'],
          ['photos', 'фотографії'],
          ['speaker', 'колонка'],
          ['cushions', 'диванні подушки'],
          ['lights', 'вогники, світильники'],
          ['a / an', 'a — перед приголосним звуком, an — перед голосним (an alarm clock)'],
        ],
        tasks: [
          look('bed', ['rug', 'guitar']),
          look('rug', ['bed', 'speaker']),
          look('alarm-clock', ['cushions', 'speaker']),
          look('guitar', ['speaker', 'bed']),
          look('photos', ['lights', 'cushions']),
          look('speaker', ['guitar', 'cushions']),
          look('cushions', ['photos', 'lights']),
          look('lights', ['photos', 'cushions']),
          pics('Find the bed.', ['bed', 'rug', 'cushions', 'guitar'], { key: 't-bed' }),
          pics('Find the rug.', ['rug', 'bed', 'photos', 'speaker'], { key: 't-rug' }),
          pics('Find the alarm clock.', ['alarm-clock', 'speaker', 'lights', 'tablet'], { key: 't-alarm-clock' }),
          pics('Find the guitar.', ['guitar', 'speaker', 'chair', 'book'], { key: 't-guitar' }),
          pics('Find the photos.', ['photos', 'cushions', 'lights', 'book'], { key: 't-photos' }),
          pics('Find the speaker.', ['speaker', 'alarm-clock', 'tablet', 'guitar'], { key: 't-speaker' }),
          pics('Find the cushions.', ['cushions', 'bed', 'rug', 'photos'], { key: 't-cushions' }),
          pics('Find the lights.', ['lights', 'photos', 'window', 'cushions'], { key: 't-lights' }),
          pics('Listen and choose.', ['rug', 'bed', 'cushions', 'chair'], { listen: 'It’s a rug.', key: 't-rug' }),
          pics('Listen and choose.', ['alarm-clock', 'speaker', 'tablet', 'lights'], {
            listen: 'It’s an alarm clock.',
            key: 't-alarm-clock',
          }),
          pics('Listen and choose.', ['photos', 'book', 'cushions', 'lights'], { listen: 'They’re photos.', key: 't-photos' }),
          pics('Listen and choose.', ['cushions', 'rug', 'bed', 'photos'], { listen: 'They’re cushions.', key: 't-cushions' }),
          pics('Listen and choose.', ['guitar', 'speaker', 'alarm-clock', 'desk'], { listen: 'It’s a guitar.', key: 't-guitar' }),
          pics('Listen and choose.', ['lights', 'photos', 'window', 'cushions'], { listen: 'They’re lights.', key: 't-lights' }),
          { type: 'fill', q: 'Look and write.', art: 'guitar', key: 't-guitar', text: 'It’s a ___.', answer: 'guitar' },
          { type: 'fill', q: 'Look and write.', art: 'speaker', key: 't-speaker', text: 'It’s a ___.', answer: 'speaker' },
          { type: 'fill', q: 'Look and write.', art: 'bed', key: 't-bed', text: 'It’s a ___.', answer: 'bed' },
          { type: 'fill', q: 'Look and write.', art: 'rug', key: 't-rug', text: 'It’s a ___.', answer: 'rug' },
          { type: 'fill', q: 'Look and write.', art: 'alarm-clock', key: 't-alarm-clock', text: 'It’s an ___ clock.', answer: 'alarm' },
          { type: 'fill', q: 'Look and write.', art: 'photos', key: 't-photos', text: 'They’re ___.', answer: 'photos' },
          { type: 'fill', q: 'Look and write.', art: 'cushions', key: 't-cushions', text: 'They’re ___.', answer: 'cushions' },
          { type: 'fill', q: 'Look and write.', art: 'lights', key: 't-lights', text: 'They’re ___.', answer: 'lights' },
          { type: 'fill', q: 'Listen and write.', listen: 'It’s a rug.', key: 'lw-rug', text: 'It’s a ___.', answer: 'rug' },
          {
            type: 'fill',
            q: 'Listen and write.',
            listen: 'They’re cushions.',
            key: 'lw-cushions',
            text: 'They’re ___.',
            answer: 'cushions',
          },
          { type: 'fill', q: 'Listen and write.', listen: 'It’s a guitar.', key: 'lw-guitar', text: 'It’s a ___.', answer: 'guitar' },
          {
            type: 'choice',
            q: 'Look and complete: It’s ___ alarm clock.',
            art: 'alarm-clock',
            key: 'aan-alarm',
            options: ['an', 'a'],
            answer: 0,
          },
          { type: 'choice', q: 'Look and complete: It’s ___ bed.', art: 'bed', key: 'aan-bed', options: ['a', 'an'], answer: 0 },
          { type: 'choice', q: 'Look and complete: It’s ___ alien.', art: 'alien', key: 'aan-alien', options: ['an', 'a'], answer: 0 },
          { type: 'choice', q: 'Look and complete: It’s ___ rug.', art: 'rug', key: 'aan-rug', options: ['a', 'an'], answer: 0 },
          tf('bed', 'It’s a bed.', true, '', { key: 't-bed' }),
          tf('rug', 'It’s a guitar.', false, 'It’s a rug.', { key: 't-rug' }),
          tf('cushions', 'They’re cushions.', true, '', { key: 't-cushions' }),
          tf('lights', 'They’re photos.', false, 'They’re lights.', { key: 't-lights' }),
          tf('alarm-clock', 'It’s an alarm clock.', true, '', { key: 't-alarm-clock' }),
          tf('speaker', 'It’s a rug.', false, 'It’s a speaker.', { key: 't-speaker' }),
          {
            type: 'label',
            q: 'Find the things. Put the names on them.',
            scene: 'bedroom',
            labels: [
              { id: 'bed', text: 'bed' },
              { id: 'rug', text: 'rug' },
              { id: 'alarm-clock', text: 'alarm clock' },
              { id: 'guitar', text: 'guitar' },
            ],
          },
          {
            type: 'label',
            q: 'Find the things. Put the names on them.',
            scene: 'bedroom',
            labels: [
              { id: 'speaker', text: 'speaker' },
              { id: 'door', text: 'door' },
              { id: 'window', text: 'window' },
              { id: 'cupboard', text: 'cupboard' },
            ],
          },
          {
            type: 'sort',
            q: 'a or an? Put the words in the right box.',
            bins: [
              { id: 'a', label: 'a', icon: '🅰️' },
              { id: 'an', label: 'an', icon: '🔤' },
            ],
            items: [
              { text: 'bed', bin: 'a' },
              { text: 'rug', bin: 'a' },
              { text: 'guitar', bin: 'a' },
              { text: 'speaker', bin: 'a' },
              { text: 'alarm clock', bin: 'an' },
              { text: 'alien', bin: 'an' },
              { text: 'apple', bin: 'an' },
              { text: 'egg', bin: 'an' },
            ],
          },
          {
            type: 'sort',
            q: 'a or an? Put the words in the right box.',
            bins: [
              { id: 'a', label: 'a', icon: '🅰️' },
              { id: 'an', label: 'an', icon: '🔤' },
            ],
            items: [
              { text: 'hammock', bin: 'a' },
              { text: 'desk', bin: 'a' },
              { text: 'tablet', bin: 'a' },
              { text: 'chair', bin: 'a' },
              { text: 'orange', bin: 'an' },
              { text: 'umbrella', bin: 'an' },
              { text: 'ice cream', bin: 'an' },
              { text: 'owl', bin: 'an' },
            ],
          },
          {
            type: 'pick',
            q: 'Tap the plural things (more than one).',
            text: 'I’ve got [photos] on the wall, a rug and [lights] above the bed.',
          },
          {
            type: 'pick',
            q: 'Tap the things in the bedroom.',
            text: 'I’ve got a [bed], a [rug] and a [guitar] in my room. I’m very happy.',
          },
          pairsEs([
            ['bed', 'cama'],
            ['rug', 'alfombra'],
            ['alarm clock', 'despertador'],
            ['guitar', 'guitarra'],
          ]),
          pairsEs([
            ['photos', 'fotos'],
            ['speaker', 'altavoz'],
            ['cushions', 'cojines'],
            ['lights', 'luces'],
          ]),
        ],
      },

      // ---------------------------------------------------------------- 2. This is / These are, my / our
      {
        id: 'this-these',
        title: 'This is / These are',
        icon: '👉',
        intro: 'This is… para una cosa, These are… para varias. my = mío (una persona), our = nuestro (dos personas o más).',
        vocab: [
          ['This is…', 'Це… (один предмет)'],
          ['These are…', 'Це… (кілька предметів)'],
          ['my', 'мій, моя, моє, мої'],
          ['our', 'наш, наша, наше, наші'],
        ],
        tasks: [
          {
            type: 'choice',
            q: 'Look and complete: ___ my speaker.',
            art: 'speaker',
            key: 'x-speaker',
            options: ['This is', 'These are'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Look and complete: ___ our cushions.',
            art: 'cushions',
            key: 'x-cushions',
            options: ['These are', 'This is'],
            answer: 0,
          },
          { type: 'choice', q: 'Look and complete: ___ our rug.', art: 'rug', key: 'x-rug', options: ['This is', 'These are'], answer: 0 },
          {
            type: 'choice',
            q: 'Look and complete: ___ my lights.',
            art: 'lights',
            key: 'x-lights',
            options: ['These are', 'This is'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Look and complete: ___ our photos.',
            art: 'photos',
            key: 'x-photos',
            options: ['These are', 'This is'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Look and complete: ___ my alarm clock.',
            art: 'alarm-clock',
            key: 'x-alarm',
            options: ['This is', 'These are'],
            answer: 0,
          },
          { type: 'choice', q: 'One child: “This is ___ guitar.”', art: 'kid-one', key: 'o-guitar', options: ['my', 'our'], answer: 0 },
          { type: 'choice', q: 'Two children: “This is ___ bed.”', art: 'kids-two', key: 'o-bed', options: ['our', 'my'], answer: 0 },
          {
            type: 'choice',
            q: 'One child: “These are ___ cushions.”',
            art: 'kid-one',
            key: 'o-cushions',
            options: ['my', 'our'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Two children: “These are ___ photos.”',
            art: 'kids-two',
            key: 'o-photos',
            options: ['our', 'my'],
            answer: 0,
          },
          pics('Listen and choose.', ['speaker', 'cushions', 'guitar', 'alarm-clock'], { listen: 'This is my speaker.', key: 'l-speaker' }),
          pics('Listen and choose.', ['cushions', 'rug', 'bed', 'speaker'], { listen: 'These are my cushions.', key: 'l-cushions' }),
          pics('Listen and choose.', ['lights', 'photos', 'guitar', 'rug'], { listen: 'These are our lights.', key: 'l-lights' }),
          pics('Listen and choose.', ['rug', 'cushions', 'lights', 'bed'], { listen: 'This is our rug.', key: 'l-rug' }),
          pics('Listen. Who is talking?', ['kids-two', 'kid-one'], { listen: 'These are our photos.', key: 'l-who1' }),
          pics('Listen. Who is talking?', ['kid-one', 'kids-two'], { listen: 'This is my guitar.', key: 'l-who2' }),
          { type: 'fill', q: 'Look and write.', art: 'kid-one', key: 'f-my1', text: 'This is ___ speaker.', answer: 'my' },
          { type: 'fill', q: 'Look and write.', art: 'kids-two', key: 'f-our1', text: 'These are ___ lights.', answer: 'our' },
          { type: 'fill', q: 'Look and write.', art: 'kid-one', key: 'f-my2', text: 'These are ___ photos.', answer: 'my' },
          { type: 'fill', q: 'Look and write.', art: 'kids-two', key: 'f-our2', text: 'This is ___ rug.', answer: 'our' },
          { type: 'fill', q: 'Look and write.', art: 'guitar', key: 'f-is1', text: 'This ___ my guitar.', answer: 'is' },
          { type: 'fill', q: 'Look and write.', art: 'cushions', key: 'f-are1', text: 'These ___ our cushions.', answer: 'are' },
          { type: 'fill', q: 'Listen and write.', listen: 'This is our bed.', key: 'lf-bed', text: 'This is ___ bed.', answer: 'our' },
          {
            type: 'fill',
            q: 'Listen and write.',
            listen: 'These are my lights.',
            key: 'lf-lights',
            text: 'These ___ my lights.',
            answer: 'are',
          },
          { type: 'order', q: 'Look and make the sentence.', art: 'speaker', items: ['This', 'is', 'my', 'speaker.'] },
          { type: 'order', q: 'Look and make the sentence.', art: 'cushions', items: ['These', 'are', 'our', 'cushions.'] },
          { type: 'order', q: 'Look and make the sentence.', art: 'photos', items: ['These', 'are', 'my', 'photos.'] },
          { type: 'order', q: 'Look and make the sentence.', art: 'rug', items: ['This', 'is', 'our', 'new', 'rug.'] },
          { type: 'order', q: 'Look and make the sentence.', art: 'lights', items: ['These', 'are', 'our', 'colourful', 'lights.'] },
          tf('guitar', 'This is my guitar.', true),
          tf('cushions', 'This is my cushions.', false, 'These are my cushions.'),
          tf('lights', 'These are our lights.', true),
          tf('rug', 'These are our rug.', false, 'This is our rug.'),
          tf('kids-two', 'These are our cushions.', true, '', { listen: 'These are our cushions.', q: 'Listen and look. True or false?' }),
          tf('kids-two', 'These are my cushions.', false, 'Two children: These are our cushions.', {
            listen: 'These are my cushions.',
            q: 'Listen and look. True or false?',
          }),
          {
            type: 'sort',
            q: 'One thing or more things? Put them in the right box.',
            bins: [
              { id: 'this', label: 'This is…', icon: '1️⃣' },
              { id: 'these', label: 'These are…', icon: '🔢' },
            ],
            items: [
              { text: 'a bed', bin: 'this' },
              { text: 'a rug', bin: 'this' },
              { text: 'a speaker', bin: 'this' },
              { text: 'an alarm clock', bin: 'this' },
              { text: 'cushions', bin: 'these' },
              { text: 'lights', bin: 'these' },
              { text: 'photos', bin: 'these' },
              { text: 'bunk beds', bin: 'these' },
            ],
          },
          {
            type: 'sort',
            q: 'One thing or more things? Put them in the right box.',
            bins: [
              { id: 'this', label: 'This is…', icon: '1️⃣' },
              { id: 'these', label: 'These are…', icon: '🔢' },
            ],
            items: [
              { text: 'a guitar', bin: 'this' },
              { text: 'a hammock', bin: 'this' },
              { text: 'a chair', bin: 'this' },
              { text: 'a cupboard', bin: 'this' },
              { text: 'my photos', bin: 'these' },
              { text: 'our lights', bin: 'these' },
              { text: 'my cushions', bin: 'these' },
              { text: 'our chairs', bin: 'these' },
            ],
          },
          {
            type: 'sort',
            q: 'Ana and Ben share a room. Who says “my” and who says “our”?',
            passage: 'Ana has a guitar and cushions. Ben has a speaker and a tablet. They share the rug, the lights and the cupboard.',
            bins: [
              { id: 'ana', label: 'Ana: “my…”', icon: '🎸' },
              { id: 'ben', label: 'Ben: “my…”', icon: '🔊' },
              { id: 'both', label: 'Both: “our…”', icon: '🤝' },
            ],
            items: [
              { text: 'the guitar', bin: 'ana' },
              { text: 'the cushions', bin: 'ana' },
              { text: 'the speaker', bin: 'ben' },
              { text: 'the tablet', bin: 'ben' },
              { text: 'the rug', bin: 'both' },
              { text: 'the lights', bin: 'both' },
              { text: 'the cupboard', bin: 'both' },
            ],
          },
          { type: 'pick', q: 'Tap the words my and our.', text: 'This is [my] speaker. These are [our] cushions.' },
          { type: 'pick', q: 'Tap This and These.', text: '[This] is my rug. [These] are my photos.' },
          pairsEs([
            ['This is my bed.', 'Esta es mi cama.'],
            ['These are our lights.', 'Estas son nuestras luces.'],
            ['These are my photos.', 'Estas son mis fotos.'],
            ['This is our rug.', 'Esta es nuestra alfombra.'],
          ]),
        ],
      },

      // ---------------------------------------------------------------- 3. Where is it?
      {
        id: 'where',
        title: 'Where is it?',
        icon: '📍',
        intro:
          'Dónde está: above (encima), behind (detrás), between (entre), in front of (delante de), next to (al lado de). Mira el dibujo y elige la frase.',
        vocab: [
          ['above', 'над'],
          ['behind', 'позаду, за'],
          ['between', 'між'],
          ['in front of', 'перед'],
          ['next to', 'поруч із'],
          ['Where’s the…?', 'Де…? (один предмет)'],
          ['Where are the…?', 'Де…? (кілька предметів)'],
        ],
        tasks: [
          where('at:guitar:next-to:bed', ['above', 'behind']),
          where('at:lights:above:window', ['behind', 'in-front-of']),
          where('at:speaker:behind:chair', ['above', 'in-front-of']),
          where('at:bed:in-front-of:window', ['above', 'next-to']),
          where('at:tablet:behind:desk', ['next-to', 'in-front-of']),
          where('at:hammock:above:rug', ['behind', 'next-to']),
          where('at:speaker:next-to:alarm-clock', ['above', 'behind']),
          where('at:chair:in-front-of:desk', ['behind', 'above']),
          where('at:photos:above:desk', ['behind', 'next-to']),
          where('at:rug:next-to:bed', ['above', 'in-front-of']),
          where('at:guitar:between:cupboard:door', ['above', 'behind']),
          where('at:alarm-clock:between:book:tablet', ['above', 'behind']),
          pics('Find the picture.', ['at:guitar:next-to:bed', 'at:guitar:behind:bed', 'at:guitar:above:bed', 'at:guitar:in-front-of:bed'], {
            listen: 'The guitar is next to the bed.',
            key: 'p-next',
          }),
          pics('Find the picture.', ['at:guitar:behind:bed', 'at:guitar:next-to:bed', 'at:guitar:above:bed', 'at:guitar:in-front-of:bed'], {
            listen: 'The guitar is behind the bed.',
            key: 'p-behind',
          }),
          pics('Find the picture.', ['at:guitar:above:bed', 'at:guitar:next-to:bed', 'at:guitar:behind:bed', 'at:guitar:in-front-of:bed'], {
            listen: 'The guitar is above the bed.',
            key: 'p-above',
          }),
          pics('Find the picture.', ['at:guitar:in-front-of:bed', 'at:guitar:above:bed', 'at:guitar:next-to:bed', 'at:guitar:behind:bed'], {
            listen: 'The guitar is in front of the bed.',
            key: 'p-front',
          }),
          pics(
            'Find the picture.',
            ['at:speaker:behind:chair', 'at:speaker:next-to:alarm-clock', 'at:lights:above:window', 'at:hammock:above:rug'],
            {
              listen: full('at:speaker:behind:chair'),
              key: 'p-speaker',
            },
          ),
          pics('Find the picture.', ['at:hammock:above:rug', 'at:rug:next-to:bed', 'at:photos:above:desk', 'at:bed:in-front-of:window'], {
            listen: full('at:hammock:above:rug'),
            key: 'p-hammock',
          }),
          pics(
            'Find the picture.',
            ['at:guitar:between:cupboard:door', 'at:alarm-clock:between:book:tablet', 'at:guitar:next-to:bed', 'at:chair:in-front-of:desk'],
            {
              listen: full('at:guitar:between:cupboard:door'),
              key: 'p-between',
            },
          ),
          pics(
            'Find the picture.',
            ['at:lights:above:window', 'at:tablet:behind:desk', 'at:speaker:next-to:alarm-clock', 'at:chair:in-front-of:desk'],
            {
              listen: full('at:lights:above:window'),
              key: 'p-lights',
            },
          ),
          pics(
            'Find the picture. The bed is in front of the window.',
            ['at:bed:in-front-of:window', 'at:rug:next-to:bed', 'at:photos:above:desk', 'at:tablet:behind:desk'],
            {
              key: 'p-bed',
            },
          ),
          pics(
            'Find the picture. The chair is in front of the desk.',
            ['at:chair:in-front-of:desk', 'at:speaker:behind:chair', 'at:hammock:above:rug', 'at:rug:next-to:bed'],
            {
              key: 'p-chair',
            },
          ),
          {
            type: 'fill',
            q: 'Look and write.',
            art: 'at:speaker:behind:chair',
            key: 'f-behind',
            text: 'The speaker is ___ the chair.',
            answer: 'behind',
          },
          {
            type: 'fill',
            q: 'Look and write.',
            art: 'at:lights:above:window',
            key: 'f-above',
            text: 'The lights are ___ the window.',
            answer: 'above',
          },
          {
            type: 'fill',
            q: 'Look and write.',
            art: 'at:guitar:between:cupboard:door',
            key: 'f-between',
            text: 'The guitar is ___ the cupboard and the door.',
            answer: 'between',
          },
          {
            type: 'fill',
            q: 'Look and write.',
            art: 'at:guitar:next-to:bed',
            key: 'f-next',
            text: 'The guitar is ___ to the bed.',
            answer: 'next',
          },
          {
            type: 'fill',
            q: 'Look and write.',
            art: 'at:bed:in-front-of:window',
            key: 'f-front',
            text: 'The bed is in ___ of the window.',
            answer: 'front',
          },
          {
            type: 'fill',
            q: 'Listen and write.',
            listen: 'The hammock is above the rug.',
            key: 'lf-above',
            text: 'The hammock is ___ the rug.',
            answer: 'above',
          },
          {
            type: 'fill',
            q: 'Listen and write.',
            listen: 'The tablet is behind the desk.',
            key: 'lf-behind',
            text: 'The tablet is ___ the desk.',
            answer: 'behind',
          },
          {
            type: 'order',
            q: 'Look and make the sentence.',
            art: 'at:guitar:next-to:bed',
            items: ['The', 'guitar', 'is', 'next', 'to', 'the', 'bed.'],
          },
          {
            type: 'order',
            q: 'Look and make the sentence.',
            art: 'at:lights:above:window',
            items: ['The', 'lights', 'are', 'above', 'the', 'window.'],
          },
          {
            type: 'order',
            q: 'Look and make the sentence.',
            art: 'at:speaker:behind:chair',
            items: ['The', 'speaker', 'is', 'behind', 'the', 'chair.'],
          },
          {
            type: 'order',
            q: 'Look and make the answer.',
            art: 'at:guitar:between:cupboard:door',
            items: ['It’s', 'between', 'the', 'cupboard', 'and', 'the', 'door.'],
          },
          {
            type: 'order',
            q: 'Look and make the sentence.',
            art: 'at:chair:in-front-of:desk',
            items: ['The', 'chair', 'is', 'in', 'front', 'of', 'the', 'desk.'],
          },
          { type: 'order', q: 'Make the question.', art: 'at:tablet:behind:desk', items: ['Where’s', 'the', 'tablet?'] },
          tf('at:tablet:behind:desk', 'The tablet is behind the desk.', true),
          tf('at:lights:above:window', 'The lights are next to the window.', false, 'The lights are above the window.'),
          tf('at:photos:above:desk', 'The photos are above the desk.', true),
          tf('at:bed:in-front-of:window', 'The bed is behind the window.', false, 'The bed is in front of the window.'),
          tf('at:alarm-clock:between:book:tablet', 'The alarm clock is between the book and the tablet.', true),
          tf('at:speaker:next-to:alarm-clock', 'The speaker is above the alarm clock.', false, 'The speaker is next to the alarm clock.'),
          tf('at:hammock:above:rug', 'The hammock is above the rug.', true, '', {
            listen: 'The hammock is above the rug.',
            q: 'Listen and look. True or false?',
          }),
          tf('at:chair:in-front-of:desk', 'The chair is behind the desk.', false, 'The chair is in front of the desk.', {
            listen: 'The chair is behind the desk.',
            q: 'Listen and look. True or false?',
          }),
          {
            type: 'label',
            q: 'Look at Oscar’s room. Put the names on the things.',
            scene: 'bedroom',
            labels: [
              { id: 'bed', text: 'bed' },
              { id: 'hammock', text: 'hammock' },
              { id: 'window', text: 'window' },
              { id: 'rug', text: 'rug' },
            ],
          },
          {
            type: 'label',
            q: 'Look at Oscar’s room. Put the names on the things.',
            scene: 'bedroom',
            labels: [
              { id: 'guitar', text: 'guitar' },
              { id: 'cupboard', text: 'cupboard' },
              { id: 'door', text: 'door' },
              { id: 'speaker', text: 'speaker' },
            ],
          },
          {
            type: 'sort',
            q: 'Prepositions or things? Put the words in the right box.',
            bins: [
              { id: 'prep', label: 'Where?', icon: '📍' },
              { id: 'thing', label: 'Things', icon: '🛏️' },
            ],
            items: [
              { text: 'above', bin: 'prep' },
              { text: 'behind', bin: 'prep' },
              { text: 'between', bin: 'prep' },
              { text: 'next to', bin: 'prep' },
              { text: 'in front of', bin: 'prep' },
              { text: 'cupboard', bin: 'thing' },
              { text: 'tablet', bin: 'thing' },
              { text: 'window', bin: 'thing' },
            ],
          },
          {
            type: 'pick',
            q: 'Tap the words that say where.',
            text: 'The guitar is [between] the bed and the door. The lights are [above] the window.',
          },
          { type: 'pick', q: 'Tap the words that say where.', text: 'My speaker is [behind] the chair. My rug is [next] to the bed.' },
          pairsEs([
            ['above', 'encima de'],
            ['behind', 'detrás de'],
            ['between', 'entre'],
            ['next to', 'al lado de'],
          ]),
          pairsEs([
            ['in front of', 'delante de'],
            ['above', 'encima de'],
            ['behind', 'detrás de'],
            ['between', 'entre'],
          ]),
        ],
      },

      // ---------------------------------------------------------------- 4. Is there…?
      {
        id: 'is-there',
        title: 'Is there…?',
        icon: '❓',
        intro:
          'Preguntas y respuestas: Is there a…? / Are there…? / Have you got a…? — Yes, there is. / No, there isn’t. / Yes, there are. / No, there aren’t. / Yes, I have. / No, I haven’t. Y el inglés de cada día: I’m sorry for breaking… / Don’t worry! / Let’s repair it. / Good idea!',
        vocab: [
          ['Is there a…?', 'Чи є…? (один предмет)'],
          ['Are there…?', 'Чи є…? (кілька предметів)'],
          ['Yes, there is.', 'Так, є.'],
          ['No, there isn’t.', 'Ні, немає.'],
          ['Yes, there are.', 'Так, є (кілька).'],
          ['No, there aren’t.', 'Ні, немає (кількох).'],
          ['Have you got…?', 'У тебе є…?'],
          ['Yes, I have. / No, I haven’t.', 'Так, є. / Ні, немає.'],
          ['I’m sorry for breaking…', 'Мені шкода, що я зламав(ла)…'],
          ['Don’t worry!', 'Не хвилюйся!'],
          ['Let’s repair it. / Let’s repair them.', 'Давай полагодимо це. / Давай полагодимо їх.'],
          ['Good idea! Maybe my … can help.', 'Гарна ідея! Може, мій/моя … допоможе.'],
        ],
        tasks: [
          short('Look and answer. Is there a guitar?', 'at:guitar:next-to:bed', 'yesIs', { key: 'i-guitar' }),
          short('Look and answer. Is there a rug?', 'at:guitar:next-to:bed', 'noIs', { key: 'i-rug' }),
          short('Look and answer. Is there a chair?', 'at:speaker:behind:chair', 'yesIs', { key: 'i-chair' }),
          short('Look and answer. Is there a hammock?', 'at:hammock:above:rug', 'yesIs', { key: 'i-hammock' }),
          short('Look and answer. Is there a desk?', 'at:hammock:above:rug', 'noIs', { key: 'i-desk' }),
          short('Look and answer. Are there lights?', 'at:lights:above:window', 'yesAre', { key: 'i-lights' }),
          short('Look and answer. Are there photos?', 'at:lights:above:window', 'noAre', { key: 'i-photos' }),
          short('Look and answer. Are there photos?', 'at:photos:above:desk', 'yesAre', { key: 'i-photos2' }),
          short('Look and answer. Are there cushions?', 'at:chair:in-front-of:desk', 'noAre', { key: 'i-cushions' }),
          short('Look and answer. Is there a tablet?', 'at:tablet:behind:desk', 'yesIs', { key: 'i-tablet' }),
          short('Look and answer. Is there a window?', 'at:tablet:behind:desk', 'noIs', { key: 'i-window' }),
          short('Listen, look and answer.', 'at:speaker:next-to:alarm-clock', 'yesIs', {
            listen: 'Is there a speaker?',
            key: 'li-speaker',
          }),
          short('Listen, look and answer.', 'at:speaker:next-to:alarm-clock', 'noIs', { listen: 'Is there a bed?', key: 'li-bed' }),
          short('Listen, look and answer.', 'at:lights:above:window', 'yesAre', { listen: 'Are there lights?', key: 'li-lights' }),
          short('Listen, look and answer.', 'at:bed:in-front-of:window', 'noAre', { listen: 'Are there lights?', key: 'li-lights2' }),
          short('Listen, look and answer.', 'at:guitar:between:cupboard:door', 'yesIs', { listen: 'Is there a door?', key: 'li-door' }),
          short('Read the description and answer. Is there a guitar?', null, 'yesIs', {
            passage: 'Mia’s room: There is a bed, a rug and a guitar. There are cushions on the bed.',
            key: 'm-guitar',
          }),
          short('Read the description and answer. Are there cushions?', null, 'yesAre', {
            passage: 'Mia’s room: There is a bed, a rug and a guitar. There are cushions on the bed.',
            key: 'm-cushions',
          }),
          short('Read the description and answer. Is there a hammock?', null, 'noIs', {
            passage: 'Mia’s room: There is a bed, a rug and a guitar. There are cushions on the bed.',
            key: 'm-hammock',
          }),
          short('Read the description and answer. Are there lights?', null, 'noAre', {
            passage: 'Mia’s room: There is a bed, a rug and a guitar. There are cushions on the bed.',
            key: 'm-lights',
          }),
          have('Read and answer. Sam, have you got a guitar?', true, {
            passage: 'Sam: I’ve got a bed, a guitar and a speaker.',
            key: 'h-guitar',
          }),
          have('Read and answer. Sam, have you got a rug?', false, {
            passage: 'Sam: I’ve got a bed, a guitar and a speaker.',
            key: 'h-rug',
          }),
          have('Listen and answer.', true, {
            listen: 'Have you got a speaker?',
            passage: 'You’ve got a speaker in your bedroom.',
            key: 'lh-speaker',
          }),
          have('Listen and answer.', false, {
            listen: 'Have you got a hammock?',
            passage: 'You haven’t got a hammock in your bedroom.',
            key: 'lh-hammock',
          }),
          {
            type: 'choice',
            q: 'Choose a or an: Is there ___ alarm clock in your bedroom?',
            key: 'aan-q1',
            options: ['an', 'a'],
            answer: 0,
          },
          { type: 'choice', q: 'Choose a or an: Is there ___ rug in your bedroom?', key: 'aan-q2', options: ['a', 'an'], answer: 0 },
          {
            type: 'choice',
            q: 'Choose the question: you want to know about lights.',
            key: 'q-lights',
            options: ['Are there lights?', 'Is there lights?'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Choose the question: you want to know about a chair.',
            key: 'q-chair',
            options: ['Is there a chair?', 'Are there a chair?'],
            answer: 0,
          },
          { type: 'order', q: 'Make the question.', items: ['Is', 'there', 'a', 'chair', 'in', 'your', 'bedroom?'] },
          { type: 'order', q: 'Make the question.', items: ['Are', 'there', 'cushions', 'on', 'the', 'bed?'] },
          { type: 'order', q: 'Make the question.', items: ['Have', 'you', 'got', 'a', 'rug?'] },
          { type: 'order', q: 'Make the answer.', items: ['Yes,', 'there', 'is.'] },
          { type: 'order', q: 'Make the answer.', items: ['No,', 'there', 'aren’t.'] },
          { type: 'order', q: 'Make the answer.', items: ['No,', 'I', 'haven’t.'] },
          { type: 'order', q: 'Make the question.', items: ['Is', 'there', 'an', 'alarm', 'clock?'] },
          {
            type: 'fill',
            q: 'Is there a rug? Look and write the answer.',
            art: 'at:rug:next-to:bed',
            key: 'f-is',
            text: 'Yes, there ___.',
            answer: 'is',
          },
          {
            type: 'fill',
            q: 'Are there lights? Look and write the answer.',
            art: 'at:lights:above:window',
            key: 'f-are',
            text: 'Yes, there ___.',
            answer: 'are',
          },
          {
            type: 'fill',
            q: 'Have you got a guitar? Look and write the answer.',
            art: 'guitar',
            key: 'f-have',
            text: 'Yes, I ___.',
            answer: 'have',
          },
          {
            type: 'fill',
            q: 'Look and write.',
            art: 'at:photos:above:desk',
            key: 'f-there1',
            text: 'There ___ photos above the desk.',
            answer: 'are',
          },
          {
            type: 'fill',
            q: 'Look and write.',
            art: 'at:chair:in-front-of:desk',
            key: 'f-there2',
            text: 'There ___ a chair in front of the desk.',
            answer: 'is',
          },
          {
            type: 'fill',
            q: 'Listen and write.',
            listen: 'Is there an alarm clock?',
            key: 'lf-an',
            text: 'Is there ___ alarm clock?',
            answer: 'an',
          },
          {
            type: 'sort',
            q: 'Is there…? or Are there…? Put the things in the right box.',
            bins: [
              { id: 'is', label: 'Is there…?', icon: '1️⃣' },
              { id: 'are', label: 'Are there…?', icon: '🔢' },
            ],
            items: [
              { text: 'a chair', bin: 'is' },
              { text: 'a rug', bin: 'is' },
              { text: 'an alarm clock', bin: 'is' },
              { text: 'a futon', bin: 'is' },
              { text: 'cushions', bin: 'are' },
              { text: 'lights', bin: 'are' },
              { text: 'photos', bin: 'are' },
              { text: 'bunk beds', bin: 'are' },
            ],
          },
          {
            type: 'sort',
            q: 'Read about Mia’s room. Put the things in the right box.',
            passage: 'Mia’s room: There is a bed and a rug. There are cushions and photos. There isn’t a guitar. There aren’t any lights.',
            bins: [
              { id: 'yes', label: 'In Mia’s room', icon: '✅' },
              { id: 'no', label: 'Not in Mia’s room', icon: '❌' },
            ],
            items: [
              { text: 'a bed', bin: 'yes' },
              { text: 'a rug', bin: 'yes' },
              { text: 'cushions', bin: 'yes' },
              { text: 'photos', bin: 'yes' },
              { text: 'a guitar', bin: 'no' },
              { text: 'lights', bin: 'no' },
            ],
          },
          {
            type: 'pick',
            q: 'Tap the things that are in Sam’s bedroom.',
            text: 'In my bedroom there is a [bed] and a [rug]. There aren’t any lights. I haven’t got a hammock.',
          },
          { type: 'pick', q: 'Tap the short answers.', text: 'Is there a rug? [Yes], there is. Have you got a guitar? [No], I haven’t.' },
          {
            type: 'pairs',
            q: 'Match the questions and the answers.',
            pairs: [
              ['Is there a rug?', 'Yes, there is.'],
              ['Are there lights?', 'Yes, there are.'],
              ['Have you got a guitar?', 'Yes, I have.'],
            ],
          },
          {
            type: 'pairs',
            q: 'Match the questions and the answers.',
            pairs: [
              ['Is there a bed?', 'No, there isn’t.'],
              ['Are there photos?', 'No, there aren’t.'],
              ['Have you got a tablet?', 'No, I haven’t.'],
            ],
          },
          pairsEs([
            ['Is there a chair?', '¿Hay una silla?'],
            ['Are there cushions?', '¿Hay cojines?'],
            ['Have you got a rug?', '¿Tienes una alfombra?'],
            ['No, there isn’t.', 'No, no hay.'],
          ]),
          tf('at:rug:next-to:bed', 'There is a rug.', true),
          tf('at:rug:next-to:bed', 'There are lights.', false, 'There aren’t any lights.'),
          tf('at:photos:above:desk', 'There are photos.', true),
          tf('at:speaker:behind:chair', 'There is a bed.', false, 'There isn’t a bed.'),
          // Everyday English («I’m sorry», «Don’t worry», «Let’s repair it»): kept out of the speaking station so that an exam
          // draw of 1 task there is always a role play.
          {
            type: 'choice',
            q: 'You break your friend’s speaker. What do you say?',
            art: 'speaker',
            key: 'e-sorry',
            options: ['I’m sorry for breaking it.', 'Good idea, thanks!', 'Maybe my dad can help.'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Your friend is sorry. What do you say first?',
            key: 'e-worry',
            options: ['Don’t worry!', 'I’m sorry!', 'Good idea!'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Your guitar is broken. What can you say?',
            art: 'guitar',
            key: 'e-repair',
            options: ['Let’s repair it.', 'Let’s play it.', 'Let’s eat it.'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'The lights are broken. What do we say?',
            art: 'lights',
            key: 'e-them',
            options: ['Let’s repair them.', 'Let’s repair it.', 'Let’s repair her.'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Listen. Choose a good answer.',
            listen: 'Let’s repair it.',
            key: 'e-l1',
            options: ['Good idea!', 'Happy birthday!', 'See you later!'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Listen. Choose a good answer.',
            listen: 'I’m sorry for breaking your chair.',
            key: 'e-l2',
            options: ['Don’t worry!', 'Good idea!', 'Let’s repair it.'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Listen. Who can help?',
            listen: 'Maybe my dad can help.',
            key: 'e-l3',
            options: ['dad', 'mum', 'teacher', 'friend'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Complete: Maybe my ___ can help.',
            key: 'e-help',
            options: ['grandma', 'sorry', 'worry'],
            answer: 0,
          },
          {
            type: 'order',
            q: 'Put the dialogue in order.',
            items: ['Oh no! I’m sorry for breaking your speaker.', 'Don’t worry!', 'Let’s repair it.', 'Good idea! Maybe my dad can help.'],
          },
          {
            type: 'order',
            q: 'Put the dialogue in order.',
            items: ['I’m sorry for breaking your lights.', 'Don’t worry!', 'Let’s repair them.', 'Good idea! Maybe my mum can help.'],
          },
          { type: 'order', q: 'Make the sentence.', items: ['I’m', 'sorry', 'for', 'breaking', 'your', 'guitar.'] },
          { type: 'order', q: 'Make the sentence.', items: ['Maybe', 'my', 'sister', 'can', 'help.'] },
          {
            type: 'fill',
            q: 'Look and write.',
            art: 'tablet',
            key: 'ef-sorry',
            text: 'I’m ___ for breaking your tablet.',
            answer: 'sorry',
          },
          { type: 'fill', q: 'Look and write.', art: 'chair', key: 'ef-repair', text: 'Let’s ___ it.', answer: 'repair' },
          { type: 'fill', q: 'Listen and write.', listen: 'Don’t worry!', key: 'ef-worry', text: 'Don’t ___!', answer: 'worry' },
          { type: 'fill', q: 'Listen and write.', listen: 'Good idea!', key: 'ef-idea', text: 'Good ___!', answer: 'idea' },
          { type: 'fill', q: 'Look and write.', key: 'ef-help', text: 'Maybe my mum can ___.', answer: 'help' },
          {
            type: 'pick',
            q: 'Tap the three key words.',
            text: 'Oh no! I’m [sorry] for breaking your chair. Let’s [repair] it. Maybe my [dad] can help.',
          },
          pairsEs([
            ['Don’t worry!', 'No te preocupes.'],
            ['Let’s repair it.', 'Vamos a arreglarlo.'],
            ['Good idea!', '¡Buena idea!'],
            ['Maybe my dad can help.', 'Quizá mi padre pueda ayudar.'],
          ]),
          pairsEs([
            ['I’m sorry for breaking your guitar.', 'Siento haber roto tu guitarra.'],
            ['Let’s repair them.', 'Vamos a arreglarlas.'],
            ['Maybe my friend can help.', 'Quizá mi amigo pueda ayudar.'],
          ]),
          tf(
            null,
            'Your friend says: “I’m sorry.” You say: “Let’s repair it.” Is it the right answer?',
            false,
            'First you say: “Don’t worry!”',
            {
              q: 'Read. True or false?',
            },
          ),
        ],
      },

      // ---------------------------------------------------------------- 5. Where we sleep
      {
        id: 'sleep',
        aboutText: true,
        title: 'Where we sleep',
        icon: '🌙',
        intro:
          'Dónde duermen los niños en el mundo: hammock, futon, bunk beds, floor, chair, kitchen. Lee (o escucha) las dos historias y contesta.',
        vocab: [
          ['hammock', 'гамак'],
          ['futon', 'футон (японський матрац)'],
          ['bunk beds', 'двоярусне ліжко'],
          ['on top', 'нагорі'],
          ['floor', 'підлога'],
          ['kitchen', 'кухня'],
          ['chair', 'стілець'],
          ['cupboard', 'шафа'],
          ['flat', 'квартира'],
          ['balcony', 'балкон'],
        ],
        text: {
          title: 'Where we sleep',
          paragraphs: [
            'Not everybody sleeps in a bed like yours. Some people sleep in a hammock. Some sleep on a futon. A few even sleep on a chair or in the kitchen!',
            'Luc lives in a flat in Paris. There isn’t a garden, but there’s a little balcony. In his bedroom there’s a rug on the floor, a desk and a colourful chair. Luc has bunk beds, and he sleeps on top. There are five lights above the desk.',
            'Junko and Miki are sisters from Japan. At night they put their futons on the floor and go to sleep. In the morning they fold the futons and put them in the cupboard. Then the floor is free again, and they can play.',
          ],
          notes: [
            ['a flat', 'un piso'],
            ['a balcony', 'un balcón'],
            ['bunk beds', 'literas'],
            ['on top', 'arriba'],
            ['a futon', 'un futón'],
            ['a hammock', 'una hamaca'],
            ['the floor', 'el suelo'],
            ['a cupboard', 'un armario'],
          ],
        },
        tasks: [
          {
            type: 'choice',
            q: 'Where does Luc live?',
            key: 's-luc',
            options: ['in a flat in Paris', 'in a house in Japan', 'in a kitchen'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'What has Luc got instead of a garden?',
            key: 's-balcony',
            options: ['a little balcony', 'a big garden', 'a swimming pool'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Where does Luc sleep?',
            art: 'bunk-beds',
            key: 's-top',
            options: ['on the top bunk', 'on the floor', 'in a hammock'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'What’s on the floor in Luc’s bedroom?',
            key: 's-rug',
            options: ['a rug', 'a futon', 'a hammock'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'What colour is Luc’s chair?',
            art: 'chair',
            key: 's-chair',
            options: ['It’s colourful.', 'It’s boring.', 'It’s scary.'],
            answer: 0,
          },
          { type: 'choice', q: 'Where are Junko and Miki from?', key: 's-japan', options: ['Japan', 'Paris', 'Spain'], answer: 0 },
          {
            type: 'choice',
            q: 'Where do the sisters sleep?',
            art: 'futon',
            key: 's-futon',
            options: ['on futons on the floor', 'in hammocks', 'on top of bunk beds'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Where do they put the futons in the morning?',
            key: 's-cupboard',
            options: ['in the cupboard', 'on the chair', 'in the kitchen'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Why do the sisters put the futons away?',
            key: 's-free',
            options: ['The floor is free again.', 'The futons are dirty.', 'It’s night.'],
            answer: 0,
          },
          pics('Find the hammock.', ['hammock', 'futon', 'bunk-beds', 'chair'], { key: 'sp-hammock' }),
          pics('Find the futon.', ['futon', 'bed', 'hammock', 'rug'], { key: 'sp-futon' }),
          pics('Find the bunk beds.', ['bunk-beds', 'bed', 'futon', 'hammock'], { key: 'sp-bunk' }),
          pics('Find the cupboard.', ['cupboard', 'door', 'desk', 'window'], { key: 'sp-cupboard' }),
          pics('Listen and choose.', ['futon', 'hammock', 'bunk-beds', 'chair'], { listen: 'Junko sleeps on a futon.', key: 'sl-futon' }),
          pics('Listen and choose.', ['bunk-beds', 'futon', 'bed', 'hammock'], {
            listen: 'Luc sleeps on top of the bunk beds.',
            key: 'sl-bunk',
          }),
          pics('Listen and choose.', ['hammock', 'chair', 'futon', 'rug'], { listen: 'I sleep in a hammock.', key: 'sl-hammock' }),
          pics('Listen and choose.', ['chair', 'desk', 'kitchen', 'floor'], { listen: 'Luc has got a colourful chair.', key: 'sl-chair' }),
          { type: 'fill', q: 'Look and write.', art: 'hammock', key: 'sf-hammock', text: 'I sleep in a ___.', answer: 'hammock' },
          { type: 'fill', q: 'Look and write.', art: 'futon', key: 'sf-futon', text: 'The sisters sleep on a ___.', answer: 'futon' },
          { type: 'fill', q: 'Look and write.', art: 'floor', key: 'sf-floor', text: 'The futon is on the ___.', answer: 'floor' },
          {
            type: 'fill',
            q: 'Look and write.',
            art: 'cupboard',
            key: 'sf-cupboard',
            text: 'The futons go in the ___.',
            answer: 'cupboard',
          },
          {
            type: 'fill',
            q: 'Look and write.',
            art: 'kitchen',
            key: 'sf-kitchen',
            text: 'Some people sleep in the ___.',
            answer: 'kitchen',
          },
          { type: 'fill', q: 'Listen and write.', listen: 'Luc sleeps on top.', key: 'sl-top', text: 'Luc sleeps on ___.', answer: 'top' },
          tf('bunk-beds', 'Luc sleeps on top of the bunk beds.', true, '', { q: 'Read. True or false?' }),
          tf('futon', 'Junko and Miki sleep in hammocks.', false, 'They sleep on futons.', { q: 'Read. True or false?' }),
          tf('floor', 'The sisters put the futons on the floor at night.', true, '', { q: 'Read. True or false?' }),
          tf(null, 'Luc’s flat has got a big garden.', false, 'There isn’t a garden, but there’s a balcony.', {
            q: 'Read. True or false?',
          }),
          tf(null, 'The sisters put their futons in the cupboard in the morning.', true, '', { q: 'Read. True or false?' }),
          tf(null, 'Luc lives in Japan.', false, 'Luc lives in Paris.', { q: 'Read. True or false?' }),
          tf(null, 'There are five lights above Luc’s desk.', true, '', { q: 'Read. True or false?' }),
          {
            type: 'sort',
            q: 'Who has it? Put the things in the right box.',
            bins: [
              { id: 'luc', label: 'Luc (Paris)', icon: '🧒' },
              { id: 'sisters', label: 'Junko and Miki (Japan)', icon: '👧' },
            ],
            items: [
              { text: 'bunk beds', bin: 'luc' },
              { text: 'a balcony', bin: 'luc' },
              { text: 'a desk', bin: 'luc' },
              { text: 'a colourful chair', bin: 'luc' },
              { text: 'futons', bin: 'sisters' },
              { text: 'the floor at night', bin: 'sisters' },
              { text: 'a cupboard for the futons', bin: 'sisters' },
            ],
          },
          {
            type: 'sort',
            q: 'Where do you sleep? Put the words in the right box.',
            bins: [
              { id: 'on', label: 'on…', icon: '⬆️' },
              { id: 'in', label: 'in…', icon: '⬇️' },
            ],
            items: [
              { text: 'a futon', bin: 'on' },
              { text: 'a chair', bin: 'on' },
              { text: 'the top bunk', bin: 'on' },
              { text: 'the floor', bin: 'on' },
              { text: 'a hammock', bin: 'in' },
              { text: 'a bed', bin: 'in' },
              { text: 'the kitchen', bin: 'in' },
            ],
          },
          {
            type: 'order',
            q: 'Look and make the sentence.',
            art: 'bunk-beds',
            items: ['Luc', 'sleeps', 'on', 'top.'],
          },
          { type: 'order', q: 'Make the sentence.', items: ['They', 'sleep', 'on', 'futons', 'on', 'the', 'floor.'] },
          { type: 'order', q: 'Make the sentence.', items: ['I', 'sleep', 'in', 'a', 'hammock.'] },
          {
            type: 'order',
            q: 'Put the day in order.',
            items: [
              'At night they put the futons on the floor.',
              'They sleep on the futons.',
              'In the morning they put the futons in the cupboard.',
            ],
          },
          { type: 'pick', q: 'Tap the places to sleep.', text: 'Some people sleep in a [hammock], on a [futon] or on a [chair].' },
          {
            type: 'pick',
            q: 'Tap the things in Luc’s bedroom.',
            text: 'Luc has got a [rug], a [desk] and a [chair]. He hasn’t got a hammock.',
          },
          {
            type: 'label',
            q: 'Look at the sisters’ room in Japan. Put the names on the things.',
            scene: 'japan',
            labels: [
              { id: 'futon', text: 'futon' },
              { id: 'floor', text: 'floor' },
              { id: 'cupboard', text: 'cupboard' },
            ],
          },
          pairsEs([
            ['hammock', 'hamaca'],
            ['futon', 'futón'],
            ['bunk beds', 'literas'],
            ['floor', 'suelo'],
          ]),
          pairsEs([
            ['kitchen', 'cocina'],
            ['chair', 'silla'],
            ['cupboard', 'armario'],
            ['on top', 'arriba'],
          ]),
        ],
      },

      // ---------------------------------------------------------------- 6. An alien in my bedroom
      {
        id: 'alien',
        aboutText: true,
        title: 'An alien in my bedroom',
        icon: '👽',
        intro:
          'La historia de Oscar y el alien en su dormitorio. Léela (o escúchala) y contesta: dónde está cada cosa y cómo es la habitación.',
        vocab: [
          ['alien', 'інопланетянин'],
          ['window', 'вікно'],
          ['door', 'двері'],
          ['cupboard', 'шафа'],
          ['tablet', 'планшет'],
          ['book', 'книжка'],
          ['colourful', 'барвистий'],
          ['comfortable', 'зручний'],
          ['fun', 'веселий'],
          ['calm', 'спокійний'],
          ['boring', 'нудний'],
        ],
        text: {
          title: 'An alien in my bedroom',
          paragraphs: [
            'It’s a rainy afternoon and Oscar is bored. He’s in his bedroom and there’s nothing to do.',
            'Suddenly, a little green alien flies in through the window! «Hello, human!» it says. «Is this a bedroom?» «Yes, it is,» says Oscar. «It’s my bedroom.»',
            'The alien looks around. «Where do you sleep?» «In that bed, in front of the window,» says Oscar. «And what’s that, above the rug?» «That’s my hammock. I love it in summer.»',
            '«Is there a hammock on your planet?» asks Oscar. «No, there isn’t,» says the alien. «On planet Zog we sleep on the ceiling!» Oscar laughs.',
            'Next the alien finds the alarm clock. Ring, ring! It jumps. The speaker is next to the alarm clock, and the alien presses a button. Music! Now the alien is dancing.',
            'Between the cupboard and the door there’s a guitar. The alien plays it and Oscar sings. His tablet is behind him, but he doesn’t need it today.',
            'At last the alien says goodbye. «Your bedroom is colourful, comfortable and fun!» «Thanks,» says Oscar. «And it isn’t boring any more!» The alien waves from the window, and Oscar waves back.',
          ],
          notes: [
            ['bored', 'aburrido'],
            ['an alien', 'un extraterrestre'],
            ['flies in', 'entra volando'],
            ['the ceiling', 'el techo'],
            ['presses a button', 'pulsa un botón'],
            ['any more', 'ya no'],
          ],
        },
        tasks: [
          { type: 'choice', q: 'How does Oscar feel at the start?', key: 'a-start', options: ['bored', 'happy', 'sleepy'], answer: 0 },
          {
            type: 'choice',
            q: 'Where does the alien come in?',
            key: 'a-window',
            options: ['through the window', 'through the door', 'through the cupboard'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Where’s Oscar’s bed?',
            key: 'a-bed',
            options: ['in front of the window', 'behind the window', 'above the rug'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'What’s above the rug?',
            art: 'hammock',
            key: 'a-hammock',
            options: ['a hammock', 'a speaker', 'a guitar'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Where does the alien sleep on planet Zog?',
            key: 'a-zog',
            options: ['on the ceiling', 'in a hammock', 'on a futon'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Where’s the speaker?',
            key: 'a-speaker',
            options: ['next to the alarm clock', 'behind the alarm clock', 'above the alarm clock'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Where’s the guitar?',
            art: 'guitar',
            key: 'a-guitar',
            options: ['between the cupboard and the door', 'in front of the cupboard and the door', 'above the cupboard and the door'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'What does the alien play?',
            key: 'a-play',
            options: ['the guitar', 'the speaker', 'the tablet'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'Where’s Oscar’s tablet?',
            art: 'tablet',
            key: 'a-tablet',
            options: ['behind Oscar', 'above Oscar', 'in front of Oscar'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'What does the alien say about the bedroom?',
            key: 'a-say',
            options: ['It’s colourful, comfortable and fun.', 'It’s dark, scary and dangerous.', 'It’s noisy, long and slimy.'],
            answer: 0,
          },
          {
            type: 'choice',
            q: 'At the end, what does Oscar say?',
            key: 'a-end',
            options: ['«It isn’t boring!»', '«It’s boring!»', '«I’m sleepy!»'],
            answer: 0,
          },
          short('Is there a hammock in Oscar’s bedroom?', 'hammock', 'yesIs', { key: 'a-s1' }),
          short('Is there a hammock on planet Zog?', null, 'noIs', { key: 'a-s2' }),
          short('Is there a guitar in Oscar’s bedroom?', 'guitar', 'yesIs', { key: 'a-s3' }),
          short('Are there bunk beds in Oscar’s bedroom?', null, 'noAre', { key: 'a-s4' }),
          pics('Find the alien.', ['alien', 'kid-one', 'kids-two', 'book'], { key: 'ap-alien' }),
          pics('Listen and choose.', ['guitar', 'speaker', 'tablet', 'alarm-clock'], {
            listen: 'The alien plays the guitar.',
            key: 'al-guitar',
          }),
          pics(
            'Listen and choose.',
            ['at:hammock:above:rug', 'at:rug:next-to:bed', 'at:bed:in-front-of:window', 'at:chair:in-front-of:desk'],
            {
              listen: 'The hammock is above the rug.',
              key: 'al-hammock',
            },
          ),
          pics(
            'Listen and choose.',
            ['at:speaker:next-to:alarm-clock', 'at:speaker:behind:chair', 'at:lights:above:window', 'at:tablet:behind:desk'],
            {
              listen: 'The speaker is next to the alarm clock.',
              key: 'al-speaker',
            },
          ),
          { type: 'fill', q: 'Look and write.', text: 'The bedroom is colourful, ___ and fun.', answer: 'comfortable', key: 'af-comf' },
          { type: 'fill', q: 'Look and write.', text: 'Oscar’s bedroom isn’t ___.', answer: 'boring', key: 'af-boring' },
          {
            type: 'fill',
            q: 'Look and write.',
            art: 'window',
            text: 'The alien comes in through the ___.',
            answer: 'window',
            key: 'af-window',
          },
          {
            type: 'fill',
            q: 'Look and write.',
            art: 'at:hammock:above:rug',
            text: 'The hammock is ___ the rug.',
            answer: 'above',
            key: 'af-above',
          },
          { type: 'fill', q: 'Listen and write.', listen: 'Oscar is bored.', text: 'Oscar is ___.', answer: 'bored', key: 'al-bored' },
          tf(null, 'Oscar is happy at the start.', false, 'He’s bored.', { q: 'Read. True or false?' }),
          tf(null, 'The bed is in front of the window.', true, '', { q: 'Read. True or false?' }),
          tf(null, 'The alien plays the guitar.', true, '', { q: 'Read. True or false?' }),
          tf(null, 'The guitar is next to the bed.', false, 'It’s between the cupboard and the door.', { q: 'Read. True or false?' }),
          tf(null, 'At the end, Oscar says his bedroom is boring.', false, 'He says it isn’t boring any more.', {
            q: 'Read. True or false?',
          }),
          tf(null, 'The tablet is behind Oscar.', true, '', { q: 'Read. True or false?' }),
          tf(null, 'On planet Zog the aliens sleep in hammocks.', false, 'They sleep on the ceiling.', { q: 'Read. True or false?' }),
          { type: 'order', q: 'Make the sentence.', items: ['Oscar', 'is', 'bored.'] },
          {
            type: 'order',
            q: 'Make the sentence.',
            art: 'at:bed:in-front-of:window',
            items: ['The', 'bed', 'is', 'in', 'front', 'of', 'the', 'window.'],
          },
          {
            type: 'order',
            q: 'Make the sentence.',
            art: 'at:speaker:next-to:alarm-clock',
            items: ['The', 'speaker', 'is', 'next', 'to', 'the', 'alarm', 'clock.'],
          },
          {
            type: 'order',
            q: 'Make the answer.',
            art: 'at:guitar:between:cupboard:door',
            items: ['It’s', 'between', 'the', 'cupboard', 'and', 'the', 'door.'],
          },
          {
            type: 'order',
            q: 'Put the story in order.',
            items: ['Oscar is bored.', 'An alien comes in.', 'The alien plays the guitar.', 'The alien says goodbye.'],
          },
          {
            type: 'pick',
            q: 'Tap the words that describe the bedroom.',
            text: 'Oscar’s bedroom is [colourful], [comfortable] and [fun]. It isn’t boring.',
          },
          {
            type: 'pick',
            q: 'Tap the things in Oscar’s room.',
            text: 'There is a [bed], a [hammock] and a [guitar]. There isn’t a swimming pool.',
          },
          {
            type: 'sort',
            q: 'A nice room or not? Put the words in the right box.',
            bins: [
              { id: 'nice', label: 'A nice room', icon: '😊' },
              { id: 'not', label: 'Not nice', icon: '😞' },
            ],
            items: [
              { text: 'colourful', bin: 'nice' },
              { text: 'comfortable', bin: 'nice' },
              { text: 'fun', bin: 'nice' },
              { text: 'calm', bin: 'nice' },
              { text: 'boring', bin: 'not' },
              { text: 'scary', bin: 'not' },
              { text: 'dark', bin: 'not' },
            ],
          },
          {
            type: 'label',
            q: 'Look at Oscar’s room. Put the names on the things.',
            scene: 'bedroom',
            labels: [
              { id: 'hammock', text: 'hammock' },
              { id: 'guitar', text: 'guitar' },
              { id: 'tablet', text: 'tablet' },
              { id: 'book', text: 'book' },
            ],
          },
          pairsEs([
            ['colourful', 'colorido'],
            ['comfortable', 'cómodo'],
            ['fun', 'divertido'],
            ['calm', 'tranquilo'],
          ]),
          pairsEs([
            ['happy', 'feliz'],
            ['sad', 'triste'],
            ['sleepy', 'con sueño'],
            ['bored', 'aburrido'],
          ]),
        ],
      },

      // ---------------------------------------------------------------- 7. SPEAKING 1: guess the room
      {
        id: 'guess',
        round: 4,
        title: 'Guess the room',
        icon: '🎤',
        intro:
          'Speaking 1: adivina la habitación (A, B, C o D). Una persona elige una en secreto y la otra pregunta: Is there a…? / Are there…? / Is the guitar next to the bed? Al final: «I know! It is Room C!». Habla con el micrófono o construye las frases con fichas.',
        vocab: [
          ['Is there a…? / Are there…?', 'Чи є…?'],
          ['Is the … above / behind / next to / in front of / between…?', 'Чи … над / за / поруч із / перед / між…?'],
          ['Yes, there is. / No, there isn’t.', 'Так, є. / Ні, немає.'],
          ['Yes, there are. / No, there aren’t.', 'Так, є (кілька). / Ні, немає (кількох).'],
          ['Yes, it is. / No, it isn’t.', 'Так. / Ні.'],
          ['I know! It is Room C!', 'Я знаю! Це кімната C!'],
          ['Yes, it is! Great job!', 'Так! Молодець!'],
        ],
        tasks: [
          { type: 'guessRoom', q: 'Guess the room. Ask the questions.', role: 'ask', set: 'exam', id: 'ask-exam-1' },
          { type: 'guessRoom', q: 'Guess the room. Ask the questions.', role: 'ask', set: 'exam', id: 'ask-exam-2' },
          { type: 'guessRoom', q: 'Guess the room. Ask the questions.', role: 'ask', set: 'random', id: 'ask-rnd-1' },
          { type: 'guessRoom', q: 'Guess the room. Ask the questions.', role: 'ask', set: 'random', id: 'ask-rnd-2' },
          { type: 'guessRoom', q: 'Guess the room. Answer the questions.', role: 'answer', set: 'exam', id: 'ans-exam-1' },
          { type: 'guessRoom', q: 'Guess the room. Answer the questions.', role: 'answer', set: 'exam', id: 'ans-exam-2' },
          { type: 'guessRoom', q: 'Guess the room. Answer the questions.', role: 'answer', set: 'random', id: 'ans-rnd-1' },
          { type: 'guessRoom', q: 'Guess the room. Answer the questions.', role: 'answer', set: 'random', id: 'ans-rnd-2' },
        ],
      },

      // ---------------------------------------------------------------- 8. SPEAKING 2: I’m sorry!
      {
        id: 'sorry',
        round: 4,
        title: 'I’m sorry!',
        icon: '🛠️',
        intro:
          'Speaking 2: «I’m sorry for breaking your guitar.» — «Don’t worry!» — «Let’s repair it.» — «Good idea! Maybe my dad can help.» Haz los dos papeles, A y B, y practica el inglés de cada día.',
        vocab: [
          ['I’m sorry for breaking…', 'Мені шкода, що я зламав(ла)…'],
          ['Don’t worry!', 'Не хвилюйся!'],
          ['Let’s repair it. / Let’s repair them.', 'Давай полагодимо це. / Давай полагодимо їх.'],
          ['Good idea!', 'Гарна ідея!'],
          ['Maybe my … can help.', 'Може, мій/моя … допоможе.'],
          ['mum, dad, brother, sister', 'мама, тато, брат, сестра'],
          ['grandad, grandma, friend, teacher', 'дідусь, бабуся, друг/подруга, вчитель(ка)'],
        ],
        tasks: [
          { type: 'sorry', q: 'Role play. You break something. Say sorry.', role: 'A', id: 'role-a-1' },
          { type: 'sorry', q: 'Role play. You break something. Say sorry.', role: 'A', id: 'role-a-2' },
          { type: 'sorry', q: 'Role play. You break something. Say sorry.', role: 'A', id: 'role-a-3' },
          { type: 'sorry', q: 'Role play. You break something. Say sorry.', role: 'A', id: 'role-a-4' },
          { type: 'sorry', q: 'Role play. Your friend broke something. Answer.', role: 'B', id: 'role-b-1' },
          { type: 'sorry', q: 'Role play. Your friend broke something. Answer.', role: 'B', id: 'role-b-2' },
          { type: 'sorry', q: 'Role play. Your friend broke something. Answer.', role: 'B', id: 'role-b-3' },
          { type: 'sorry', q: 'Role play. Your friend broke something. Answer.', role: 'B', id: 'role-b-4' },
          { type: 'sorry', q: 'Role play. You break something. Say sorry.', role: 'A', id: 'role-a-5' },
          { type: 'sorry', q: 'Role play. Your friend broke something. Answer.', role: 'B', id: 'role-b-5' },
        ],
      },
    ],
  };

  // ---- the list of drawings the unit uses (art.js checks its coverage) ------------------------------------------------------
  const keys = new Set();
  const scenes = new Set();
  /** @type {Record<string, Set<string>>} */
  const spots = {};
  for (const s of unit.stations) {
    for (const task of s.tasks) {
      const t = /** @type {any} */ (task);
      if (t.art) keys.add(t.art);
      if (t.pics) for (const o of t.options) keys.add(o);
      if (t.type === 'label') {
        scenes.add(t.scene);
        spots[t.scene] ||= new Set();
        for (const l of t.labels) spots[t.scene].add(l.id);
      }
    }
  }
  // the placements put their things and references on the same list, so art.js can draw every one of them
  for (const k of [...keys]) {
    if (k.startsWith('at:')) for (const part of k.split(':').filter((p, i) => i === 1 || i >= 3)) keys.add(part);
  }
  /** @type {any} */ (window).EB_ART_KEYS = [...keys].sort();
  /** @type {any} */ (window).EB_SCENES = [...scenes].sort();
  /** @type {any} */ (window).EB_SPOTS = Object.fromEntries(Object.entries(spots).map(([k, v]) => [k, [...v].sort()]));
  window.EB_CONTENT = unit;
})();
