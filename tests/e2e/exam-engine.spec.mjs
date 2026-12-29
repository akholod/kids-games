// A new exam unit is just content: the sociales-planeta page gets a small fake unit (generic task types only) in place of its
// content.js and must run it end to end on the shared engine — a station and the final exam, by keyboard — with the records of its own slug.
import {
  test,
  expect,
  open,
  coins,
  record,
  expectNoCyrillic,
  purse,
  openRound,
  trackRound,
  expectSettledOnce,
  pursePill,
  spendBudget,
  budgetUnits,
  leaveDialog,
} from './helpers.mjs';

const SLUG = 'exam-demo';

const choice = (q, options, answer) => ({ type: 'choice', q, options, answer });
const tf = (q, truth) => ({ type: 'tf', q, truth });
const sort = (q) => ({
  type: 'sort',
  q,
  bins: [
    { id: 'big', label: 'Grandes', icon: '🐘' },
    { id: 'small', label: 'Pequeños', icon: '🐜' },
  ],
  items: [
    { text: 'elefante', bin: 'big' },
    { text: 'ballena', bin: 'big' },
    { text: 'hormiga', bin: 'small' },
    { text: 'mosca', bin: 'small' },
  ],
});
const order = (q) => ({ type: 'order', q, items: ['uno', 'dos', 'tres'] });
const pairs = (q) => ({
  type: 'pairs',
  q,
  pairs: [
    ['perro', 'ladra'],
    ['gato', 'maúlla'],
    ['vaca', 'muge'],
  ],
});

const UNIT = {
  slug: SLUG,
  lang: 'es',
  title: 'Unidad de prueba',
  subject: 'Pruebas',
  unitLabel: 'Unidad 9',
  intro: 'Un examen que es solo contenido.',
  round: 4,
  stations: [
    {
      id: 'a',
      title: 'Estación A',
      icon: '🅰️',
      intro: 'De todo un poco.',
      tasks: [
        choice('A1', ['x', 'y', 'z'], 1),
        choice('A2', ['x', 'y'], 0),
        tf('A3', true),
        tf('A4', false),
        sort('A5'),
        order('A6'),
        pairs('A7'),
      ],
    },
    {
      id: 'b',
      title: 'Estación B',
      icon: '🅱️',
      intro: 'Solo elegir.',
      tasks: [choice('B1', ['x', 'y'], 1), choice('B2', ['x', 'y', 'z'], 2), tf('B3', true), tf('B4', true), tf('B5', false)],
    },
    {
      id: 'c',
      title: 'Estación C',
      icon: '©️',
      intro: 'Ordenar y unir.',
      tasks: [sort('C1'), order('C2'), pairs('C3'), choice('C4', ['x', 'y'], 0), tf('C5', true)],
    },
  ],
  exam: { perStation: { a: 2, b: 2, c: 1 } },
  strings: { stationsTitle: 'Zonas' },
  lists: { praise: ['¡Hurra!'] },
};

const LETTERS = 'ABCDEFGH';
const text = (page, selector) => page.locator(selector).first().textContent();

// Texts of the buttons' own text nodes (the <kbd> hint is not part of it).
const ownTexts = (page, selector) =>
  page.evaluate(
    (sel) =>
      [...document.querySelectorAll(sel)].map((b) =>
        [...b.childNodes]
          .filter((n) => n.nodeType === 3)
          .map((n) => n.textContent)
          .join(''),
      ),
    selector,
  );

// Answers the current task by keys, reading what is right from the engine's session. `wrong` only works for choice / true-false.
const answerByKeys = async (page, { wrong = false } = {}) => {
  const key = (k) => page.keyboard.press(k);
  const t = await page.evaluate(() => __exam.session.task);
  switch (t.type) {
    case 'choice': {
      const shown = await ownTexts(page, '#work .choice');
      const right = shown.indexOf(t.options[t.answer]);
      return key(String(wrong ? ((right + 1) % shown.length) + 1 : right + 1));
    }
    case 'tf':
      return key(t.truth !== wrong ? 'v' : 'f');
    case 'sort': {
      for (let i = 0; i < 10 && !(await page.evaluate(() => __exam.session.answered)); i++) {
        const chip = await text(page, '#work .chip[aria-pressed=true]');
        const bin = t.items.find((it) => it.text === chip).bin;
        await key(String(t.bins.findIndex((b) => b.id === bin) + 1));
      }
      return;
    }
    case 'order': {
      const shown = await ownTexts(page, '#work .ord-card span:not(.ord-num)');
      for (const item of t.items) await key(LETTERS[shown.indexOf(item)]);
      return key('Enter');
    }
    case 'pairs': {
      const left = await ownTexts(page, '#work .pairs .col:first-child .pr');
      const right = await ownTexts(page, '#work .pairs .col:last-child .pr');
      for (const [k, l] of left.entries()) {
        const r = right.indexOf(t.pairs.find((p) => p[0] === l)[1]);
        await key(String(k + 1));
        await key(LETTERS[r]);
      }
      return;
    }
    case 'pick': {
      // arrows to every word, Space on the right ones, Enter
      const right = [...t.text.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
      const shown = await ownTexts(page, '#work .pick-word');
      for (const w of shown) {
        await key('ArrowRight');
        if (right.includes(w)) await key(' ');
      }
      return key('Enter');
    }
    default:
      throw new Error(`unsupported task type ${t.type}`);
  }
};

// Answers every task of the running round by keys and goes on with Enter; `wrongAt` = task indexes to miss on purpose.
const playRound = async (page, { wrongAt = [] } = {}) => {
  const n = await page.evaluate(() => __exam.session.tasks.length);
  for (let i = 0; i < n; i++) {
    expect(await page.evaluate(() => __exam.session.index)).toBe(i);
    await answerByKeys(page, { wrong: wrongAt.includes(i) });
    await expect(page.locator('#feedback .fb-actions .btn').first()).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish')).toBeVisible();
};

test('a fake unit with generic tasks plays a station and the exam on the shared engine', async ({ page, tap }) => {
  await page.route('**/games/sociales-planeta/content.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: `window.SP_CONTENT = ${JSON.stringify(UNIT)};` }),
  );
  await open(page, '/games/sociales-planeta/');

  // Hub: everything comes from the unit
  await expect(page.locator('#stations .station')).toHaveCount(3);
  await expect(page.locator('#hub h1')).toHaveText('Unidad de prueba');
  await expect(page.locator('.game-top .eyebrow')).toHaveText('Pruebas');
  await expect(page.locator('#hub .section-label')).toHaveText('Zonas'); // unit.strings override
  await expect(page.locator('#exam-info')).toContainText('5 preguntas');
  expect(await record(page, SLUG)).toBeNull();
  expect(await record(page, 'sociales-planeta')).toBeNull();

  // Station A, perfect, by keys
  const c0 = await coins(page);
  await page.locator('#stations .station').nth(0).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#intro-title')).toHaveText('Estación A');
  await expect(page.locator('#intro-meta')).toContainText('4 preguntas');
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  await expect(page.locator('#play-label')).toContainText('Estación A');
  await answerByKeys(page);
  await expect(page.locator('#feedback .fb-title')).toHaveText(/./); // feedback is up
  await expect(page.locator('#dots .dot.ok')).toHaveCount(1);
  await page.keyboard.press('Enter');
  for (let i = 1; i < 4; i++) {
    await answerByKeys(page);
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish')).toBeVisible();
  await expect(page.locator('#finish .score-pill')).toContainText('4 / 4');
  expect(await record(page, SLUG)).toMatchObject({ plays: 1, best: 10, max: 10 });
  expect(await record(page, 'sociales-planeta')).toBeNull();
  expect(await page.evaluate((s) => KF.gameData(s).st.a, SLUG)).toMatchObject({ best: 4, max: 4, stars: 3, plays: 1 });
  expect((await coins(page)) - c0).toBe(9); // 4 answers + the perfect bonus

  // Esc on the finish screen: back to the hub, which shows the record
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();
  await expect(page.locator('#stations .station').nth(0)).toContainText('Mejor: 4/4');
  await expect(page.locator('#tally')).toContainText('1/3');

  // The same station again with taps to start: no second bonus
  const c1 = await coins(page);
  await tap(page.locator('#stations .station').nth(0));
  await tap(page.locator('#intro-go'));
  await playRound(page);
  expect((await coins(page)) - c1).toBe(4);
  await tap(page.locator('#finish .actions .btn').last());
  await expect(page.locator('#hub')).toBeVisible();

  // The exam: one deliberate miss (station B has only choice / true-false, so one is always there)
  await tap(page.locator('#exam-btn'));
  await expect(page.locator('#play-label')).toContainText('Examen final');
  const kinds = await page.evaluate(() => __exam.session.tasks.map((t) => t.type));
  expect(kinds).toHaveLength(5);
  const miss = kinds.findIndex((k) => k === 'choice' || k === 'tf');
  expect(miss).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < 5; i++) {
    await answerByKeys(page, { wrong: i === miss });
    if (i === miss) {
      await expect(page.locator('#cards i.y')).toHaveCount(1);
      await expect(page.locator('#feedback .ref-card.y')).toBeVisible();
    }
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish')).toBeVisible();
  await expect(page.locator('#finish .score-pill')).toContainText('4 / 5');
  await expect(page.locator('#finish .grade b')).toHaveText('Notable');
  await expect(page.locator('#finish .rrow')).toHaveCount(3);
  await expect(page.locator('#finish .rrow .btn')).toHaveCount(1); // «Repasar» for the station with the miss
  expect(await page.evaluate((s) => KF.gameData(s).exam, SLUG)).toMatchObject({ n: 8, grade: 'Notable', nota: '8,0' });
  expect(await record(page, SLUG)).toMatchObject({ plays: 3, best: 10, max: 10 });
  expect(await page.evaluate((s) => KF.gameData(s).topics, SLUG)).toMatchObject({ a: { total: 10 } });

  // Esc mid-round asks, and "yes" goes back to the hub
  await tap(page.locator('#finish .actions .btn').first()); // again
  await expect(page.locator('#play')).toBeVisible();
  await answerByKeys(page);
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(page.locator('#quit-dlg')).toHaveJSProperty('open', true);
  await tap(page.locator('#quit-yes'));
  await expect(page.locator('#hub')).toBeVisible();
  expect(await record(page, SLUG)).toMatchObject({ plays: 3 }); // the abandoned round is not counted
});

test('the unit praise list is used for right answers', { tag: '@laptop' }, async ({ page }) => {
  await page.route('**/games/sociales-planeta/content.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: `window.SP_CONTENT = ${JSON.stringify(UNIT)};` }),
  );
  await open(page, '/games/sociales-planeta/');
  await page.evaluate(() => __exam.startStation('b'));
  await answerByKeys(page);
  await expect(page.locator('#feedback .fb.ok .fb-title')).toHaveText('¡Hurra! ⚽');
});

// ---- optional engine features: task keys, weights, answer hook, hero redrawn on every hub visit ----

// The fake unit with the given stations; `mountOpts` is the source of the options object passed to KFExam.mount next to art/types.
const openUnit = async (page, stations, { mountOpts = '', exam = { [stations[0].id]: 1 }, round = 4, lang, unitExtra = {} } = {}) => {
  const unit = { ...UNIT, round, stations, exam: { perStation: exam }, ...unitExtra };
  await page.route('**/games/sociales-planeta/content.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: `window.SP_CONTENT = ${JSON.stringify(unit)};` }),
  );
  await page.route('**/games/sociales-planeta/game.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `KFExam.mount(window.SP_CONTENT, { art: window.SPArt, types: window.SP_TYPES, ${mountOpts} });`,
    }),
  );
  await open(page, '/games/sociales-planeta/', { lang });
};

const station = (id, tasks) => ({ id, title: `Estación ${id}`, icon: '🔹', intro: 'Prueba.', tasks });
const keyed = (key, i, extra = {}) => ({ ...choice(`${key}-${i}`, ['x', 'y'], 0), key, ...extra });
const ids = (page) => page.evaluate(() => __exam.session.tasks.map((t) => t.q));

test('tasks with a key: one draw has no repeated key while enough distinct keys exist', { tag: '@laptop' }, async ({ page }) => {
  // 6 keys, two tasks each; a round of 4 (and an exam draw of 4) always has room for 4 different keys.
  const tasks = ['k0', 'k1', 'k2', 'k3', 'k4', 'k5'].flatMap((k) => [keyed(k, 1), keyed(k, 2)]);
  await openUnit(page, [station('k', tasks)], { exam: { k: 4 } });
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => __exam.startStation('k'));
    const keys = await page.evaluate(() => __exam.session.tasks.map((t) => t.key));
    expect(keys).toHaveLength(4);
    expect(new Set(keys).size).toBe(4);
  }
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => __exam.startExam());
    const keys = await page.evaluate(() => __exam.session.tasks.map((t) => t.key));
    expect(new Set(keys).size).toBe(keys.length);
  }
});

test('tasks with a key: keys repeat only when there are not enough distinct ones', { tag: '@laptop' }, async ({ page }) => {
  const tasks = ['k0', 'k1'].flatMap((k) => [keyed(k, 1), keyed(k, 2), keyed(k, 3)]);
  await openUnit(page, [station('k', tasks)]);
  await page.evaluate(() => __exam.startStation('k'));
  const keys = await page.evaluate(() => __exam.session.tasks.map((t) => t.key));
  expect(keys).toHaveLength(4);
  expect(keys.filter((k) => k === 'k0').length).toBeGreaterThanOrEqual(1);
  expect(keys.filter((k) => k === 'k1').length).toBeGreaterThanOrEqual(1);
});

test('weight: weight 0 is never drawn while enough weighted tasks exist, a heavy task is always drawn', { tag: '@laptop' }, async ({
  page,
}) => {
  const zero = [0, 1, 2].map((i) => keyed(`z${i}`, 1, { w: 0 }));
  const normal = [0, 1, 2, 3, 4, 5].map((i) => keyed(`n${i}`, 1, { w: 1 }));
  const heavy = keyed('heavy', 1, { w: 1000 });
  await openUnit(page, [station('w', [...zero, ...normal, heavy])], { mountOpts: 'weight: (t) => t.w,', exam: { w: 4 } });
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => __exam.startStation('w'));
    const qs = await ids(page);
    expect(qs).toHaveLength(4);
    expect(qs).toContain('heavy-1');
    expect(qs.filter((q) => q.startsWith('z'))).toEqual([]);
  }
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => __exam.startExam());
    const qs = await ids(page);
    expect(qs).toContain('heavy-1');
    expect(qs.filter((q) => q.startsWith('z'))).toEqual([]);
  }
});

test('onAnswer gets the session task and the verdict; a throwing hook does not break the round', { tag: '@laptop' }, async ({ page }) => {
  const tasks = [0, 1, 2, 3].map((i) => keyed(`w${i}`, 1));
  const mountOpts = `onAnswer: (t, ok) => {
    (window.__log ||= []).push({ station: t.station, key: t.key, q: t.q, ok });
    if (window.__log.length === 2) throw new Error('hook failed');
  },`;
  await openUnit(page, [station('h', tasks)], { mountOpts });
  await page.evaluate(() => __exam.startStation('h'));
  await answerByKeys(page); // right
  expect(await page.evaluate(() => window.__log)).toHaveLength(1);
  await page.keyboard.press('Enter');
  await answerByKeys(page, { wrong: true }); // wrong, and the hook throws
  await expect(page.locator('#feedback .fb.miss')).toBeVisible();
  await page.keyboard.press('Enter');
  await answerByKeys(page);
  await page.keyboard.press('Enter');
  await answerByKeys(page);
  await page.keyboard.press('Enter');
  await expect(page.locator('#finish')).toBeVisible();
  const log = await page.evaluate(() => window.__log);
  expect(log.map((e) => e.ok)).toEqual([true, false, true, true]);
  for (const e of log) {
    expect(e.station).toBe('h');
    expect(e.key).toBe(e.q.split('-')[0]);
  }
  expect(await page.evaluate((s) => KF.gameData(s).topics.h, SLUG)).toMatchObject({ total: 4, right: 3 });
});

test('the hub hero is drawn again on every return to the hub', { tag: '@laptop' }, async ({ page }) => {
  await page.route('**/games/sociales-planeta/art.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.SPArt = { art: () => null, hero: () => { const d = document.createElement('div'); d.className = 'demo-hero'; d.textContent = 'rounds:' + Object.keys(KF.gameData('${SLUG}').st || {}).length; return d; } };`,
    }),
  );
  await openUnit(page, [
    station(
      'a',
      [0, 1, 2, 3].map((i) => keyed(`a${i}`, 1)),
    ),
  ]);
  await expect(page.locator('#hero-art .demo-hero')).toHaveText('rounds:0');
  await page.evaluate(() => __exam.startStation('a'));
  await playRound(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();
  await expect(page.locator('#hero-art .demo-hero')).toHaveCount(1);
  await expect(page.locator('#hero-art .demo-hero')).toHaveText('rounds:1');
});

// ---- shared task types: label (scene from the unit art) and fill (a word into a sentence) ----

const fill = (q, text, answer, extra = {}) => ({ type: 'fill', q, text, answer, ...extra });
const FILLS = [
  fill('Completa', 'Las ___ son el material sólido de los relieves.', 'rocas'),
  fill('Completa', 'Los animales ___ viven en el agua.', 'acuáticos', { extra: 'tm' }),
  fill('Completa', 'La ___ mide lo caliente que está algo.', 'temperatura'),
  fill('Completa', 'Las ___ son relieves altos.', 'montañas'),
];
const withStation = (tasks, id = 'f') => tasks.map((t) => ({ ...t, station: id }));
const VOCAB = [
  ['la roca', 'скеля'],
  ['el relieve', 'рельєф'],
  ['la montaña', 'гора'],
  ['el valle', 'долина'],
  ['la llanura', 'рівнина'],
  ['el río', 'річка'],
  ['la costa', 'узбережжя'],
  ['el lago', 'озеро'],
];
const fillStation = () => ({ ...station('f', FILLS), vocab: VOCAB });

// Starts the given tasks as a round of station f.
const play = (page, tasks) => page.evaluate((t) => __exam.play(t), withStation(tasks));
const slotsText = (page) => page.locator('#work .fill-slot').allTextContents();
const typeWord = async (page, word) => {
  for (const c of word) await page.keyboard.press(c);
};
// The word as a kid types it: the plain vowel for an accented one.
const plain = (word) => word.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const fbTitle = (page) => page.locator('#feedback .fb-title').first();

test('fill: the sentence shows a gap, tiles are letters + traps, a right first try cheers and fills the sentence in', async ({ page }) => {
  await openUnit(page, [fillStation()]);
  await play(page, [FILLS[0]]);
  await expect(page.locator('#work .fill-text')).toHaveAttribute('lang', 'es');
  await expect(page.locator('#work .fill-text')).toHaveText('Las ___ son el material sólido de los relieves.');
  await expect(page.locator('#work .fill-gap')).toHaveCount(1);
  await expect(page.locator('#work .fill-slot')).toHaveCount(5);
  const tiles = await page.locator('#work .fill-tile').allTextContents();
  expect(tiles).toHaveLength(7); // r o c a s + 2 traps
  expect([...'rocas'].every((c) => tiles.includes(c))).toBe(true);
  const traps = [...tiles];
  for (const c of 'rocas') traps.splice(traps.indexOf(c), 1);
  expect(traps.filter((c) => 'aeiou'.includes(c))).toHaveLength(1); // a vowel and a consonant, none of the word's letters
  expect(traps.filter((c) => !'aeiou'.includes(c))).toHaveLength(1);
  expect(traps.some((c) => 'rocas'.includes(c))).toBe(false);
  await expect(page.locator('#work .kbd-hint')).toContainText('tilde');
  // tap the tiles in the right order (the pool is shuffled: pick the first free tile with the letter)
  for (const c of 'rocas')
    await page
      .locator('#work .fill-tile:not([disabled])', { hasText: new RegExp(`^${c}$`) })
      .first()
      .click();
  await expect(page.locator('#work .fill-check')).toBeEnabled();
  await page.locator('#work .fill-check').click();
  await expect(fbTitle(page)).toHaveText('¡Hurra! ⚽');
  await expect(page.locator('#work .fill-gap')).toHaveCount(0);
  await expect(page.locator('#work .fill-word')).toHaveText('rocas');
  await expect(page.locator('#work .fill-task')).toHaveClass(/is-done/);
  await expect(page.locator('#work .fill-slot.good')).toHaveCount(5);
  expect(await page.evaluate(() => __exam.session.results)).toEqual([true]);
});

test('fill: typing — plain vowels give accented tiles, ñ works, Backspace erases, Enter checks, dead keys are ignored', {
  tag: '@laptop',
}, async ({ page }) => {
  await openUnit(page, [fillStation()]);
  await play(page, [FILLS[1], FILLS[3]]);
  // acuáticos: the pool has both a and á; the second «a» typed takes the á tile
  await typeWord(page, 'acu');
  await page.keyboard.press('Backspace');
  expect(await slotsText(page)).toEqual(['a', 'c', '', '', '', '', '', '', '']);
  await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Dead', code: 'Quote', bubbles: true })));
  expect(await slotsText(page)).toEqual(['a', 'c', '', '', '', '', '', '', '']);
  await typeWord(page, plain('uaticos'));
  expect(await slotsText(page)).toEqual([...'acuáticos']);
  await page.keyboard.press('x'); // full / no such tile: nothing happens, no error
  await page.keyboard.press('Enter');
  await expect(fbTitle(page)).toHaveText('¡Hurra! ⚽');
  await expect(page.locator('#work .fill-word')).toHaveText('acuáticos');
  await page.keyboard.press('Enter'); // next task
  // montañas: ñ typed as itself
  await typeWord(page, 'monta');
  // Playwright cannot press «ñ»: the key event a Spanish keyboard sends
  await page.evaluate(() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ñ', code: 'Semicolon', bubbles: true })));
  await typeWord(page, 'as');
  expect(await slotsText(page)).toEqual([...'montañas']);
  await page.keyboard.press('Enter');
  await expect(fbTitle(page)).toHaveText('¡Hurra! ⚽');
});

test('fill: a plain vowel takes the accented tile only when no plain tile of it is free', { tag: '@laptop' }, async ({ page }) => {
  const cafe = (extra) => fill('Completa', 'El ___ es una bebida.', 'café', { extra });
  await openUnit(page, [fillStation()]);
  await play(page, [cafe('xz'), cafe('ae')]);
  // pool c a f é x z: no plain e, so «e» takes the é
  await typeWord(page, 'cafe');
  expect(await slotsText(page)).toEqual([...'café']);
  await page.keyboard.press('Enter');
  await expect(fbTitle(page)).toHaveText('¡Hurra! ⚽');
  await page.keyboard.press('Enter');
  // pool c a f é a e: the plain e is free, so it goes first (and is a mistake here)
  await typeWord(page, 'cafe');
  expect(await slotsText(page)).toEqual([...'cafe']);
});

test('fill: wrong then right is soft; the 2nd miss shows the word', { tag: '@laptop' }, async ({ page }) => {
  await openUnit(page, [fillStation()]);
  await play(page, [FILLS[0], FILLS[0]]);
  // «racos»: r c s are right (locked green), a and o go back
  await typeWord(page, 'racos');
  await page.keyboard.press('Enter');
  await expect(page.locator('#work .fill-slot.good')).toHaveCount(3);
  await expect(page.locator('#work .inline-hint')).toHaveText('Las letras verdes están bien. Prueba con las demás.');
  expect(await slotsText(page)).toEqual(['r', '', 'c', '', 's']);
  await expect(page.locator('#feedback .fb')).toHaveCount(0); // not resolved yet
  await typeWord(page, 'oa');
  await page.keyboard.press('Enter');
  await expect(fbTitle(page)).toHaveText('¡Bien hecho! ⚽'); // soft
  expect(await page.evaluate(() => __exam.session.results)).toEqual([true]);
  await page.keyboard.press('Enter');
  // second task: two misses
  await typeWord(page, 'racos');
  await page.keyboard.press('Enter');
  await typeWord(page, 'ao'); // wrong again
  await page.keyboard.press('Enter');
  await expect(page.locator('#feedback .fb.miss')).toBeVisible();
  await expect(fbTitle(page)).toContainText('La respuesta es: rocas.');
  await expect(page.locator('#work .fill-slot.fixed')).toHaveCount(2); // the two letters the game put right
  await expect(page.locator('#work .fill-word.fix')).toHaveText('rocas');
  expect(await slotsText(page)).toEqual([...'rocas']);
  expect(await page.evaluate(() => __exam.session.results)).toEqual([true, false]);
});

test('fill: Check is off and Enter asks to fill the gaps while slots are empty', { tag: '@laptop' }, async ({ page }) => {
  await openUnit(page, [fillStation()]);
  await play(page, [FILLS[0]]);
  await typeWord(page, 'ro');
  await expect(page.locator('#work .fill-check')).toBeDisabled();
  await page.keyboard.press('Enter');
  await expect(page.locator('#work .inline-hint')).toHaveText('Rellena todos los huecos antes de comprobar.');
  await expect(page.locator('#work .fill-slot')).toHaveCount(5);
});

test('fill: 11 letters fit a 360px phone; tiles and slots are tappable (44px+)', async ({ page, tap }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openUnit(page, [fillStation()]);
  await play(page, [FILLS[2]]);
  const boxes = async (sel) => page.locator(sel).evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  const slots = await boxes('#work .fill-slot');
  const tiles = await boxes('#work .fill-tile');
  expect(slots).toHaveLength(11);
  expect(tiles).toHaveLength(13);
  for (const b of [...slots, ...tiles]) {
    expect(b.left).toBeGreaterThanOrEqual(0);
    expect(b.right).toBeLessThanOrEqual(360);
  }
  for (const b of tiles) {
    expect(b.width).toBeGreaterThanOrEqual(44);
    expect(b.height).toBeGreaterThanOrEqual(44);
  }
  for (const b of slots) expect(b.width).toBeGreaterThanOrEqual(36);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  for (const c of 'temperatura') await tap(page.locator('#work .fill-tile:not([disabled])', { hasText: new RegExp(`^${c}$`) }).first());
  await tap(page.locator('#work .fill-check'));
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();
});

test('fill: one task fits a short laptop window without page scroll (with the longest word)', { tag: '@laptop' }, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 650 });
  await openUnit(page, [fillStation()]);
  await play(page, [FILLS[2]]);
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(2);
  await typeWord(page, 'temperatura');
  await page.keyboard.press('Enter');
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();
  await page.waitForTimeout(400);
  const box = await page.locator('#feedback .fb-actions .btn').first().boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(650);
});

// ---- label ----

const GLOBE = {
  type: 'label',
  q: 'Pon cada nombre en su sitio',
  scene: 'globe',
  labels: [
    { id: 'ecuador', text: 'Ecuador' },
    { id: 'eje', text: 'Eje' },
    { id: 'polo-sur', text: 'Polo Sur' },
  ],
};

test('label (shared type): chips and slots by keyboard; wrong then right is soft; scene classes come from the scene', async ({ page }) => {
  const compass = {
    ...GLOBE,
    scene: 'compass-rose',
    labels: [
      { id: 'n', text: 'Norte' },
      { id: 's', text: 'Sur' },
    ],
  };
  await openUnit(page, [station('f', [GLOBE])]);
  await play(page, [GLOBE, compass]);
  await expect(page.locator('#work .label-task .scene')).not.toHaveClass(/compass/);
  const shown = await ownTexts(page, '#work .chip');
  expect([...shown].sort()).toEqual(['Ecuador', 'Eje', 'Polo Sur']);
  const spots = await page.locator('#work .slot').evaluateAll((els) => els.map((e) => e.dataset.spot));
  expect([...spots].sort()).toEqual(['ecuador', 'eje', 'polo-sur']);
  const idOf = { Ecuador: 'ecuador', Eje: 'eje', 'Polo Sur': 'polo-sur' };
  const slotOf = (text) => LETTERS[spots.indexOf(idOf[text])];
  // one miss on purpose with the first chip, then everything right
  await page.keyboard.press('1');
  await page.keyboard.press(LETTERS[(spots.indexOf(idOf[shown[0]]) + 1) % 3]);
  await expect(page.locator('#work .inline-hint')).toHaveText('Ese no es su sitio. Prueba otro.');
  for (const [k, text] of shown.entries()) {
    await page.keyboard.press(String(k + 1));
    await page.keyboard.press(slotOf(text));
  }
  await expect(page.locator('#work .slot.filled')).toHaveCount(3);
  await expect(fbTitle(page)).toHaveText('¡Bien hecho! ⚽');
  await page.keyboard.press('Enter');
  // the compass rose scene brings its own class
  await expect(page.locator('#work .label-task .scene')).toHaveClass(/compass/);
  await expect(page.locator('#work .kbd-hint')).toContainText('1–2');
});

test('label: an unknown scene falls back to a plain choice', { tag: '@laptop' }, async ({ page }) => {
  await openUnit(page, [station('f', [GLOBE])]);
  await play(page, [{ ...GLOBE, scene: 'nope' }]);
  await expect(page.locator('#work .choice')).toHaveCount(1);
  await expect(page.locator('#work .label-task')).toHaveCount(0);
});

// ---- vocab (Ukrainian help) ----

test('vocab: shown in the intro dialog (uk site) as a two-column list; the dialog fits 1280×650', { tag: '@laptop' }, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 650 });
  await openUnit(page, [fillStation(), station('g', [keyed('g', 1)])]);
  await page.locator('#stations .station').nth(0).click();
  const v = page.locator('#intro-dlg .vocab');
  await expect(v).toBeVisible();
  await expect(v.locator('h3')).toHaveText('📖 Словничок');
  await expect(v.locator('.vocab-row')).toHaveCount(VOCAB.length);
  await expect(v.locator('dt').first()).toHaveAttribute('lang', 'es');
  await expect(v.locator('dt').first()).toHaveText('la roca');
  await expect(v.locator('dd').first()).toHaveAttribute('lang', 'uk');
  await expect(v.locator('dd').first()).toHaveText('скеля');
  const fit = await page.evaluate(() => {
    const d = document.getElementById('intro-dlg');
    const r = d.getBoundingClientRect();
    return { scroll: d.scrollHeight - d.clientHeight, top: r.top, bottom: r.bottom, h: innerHeight };
  });
  expect(fit.scroll).toBeLessThanOrEqual(1); // no scroll inside the dialog
  expect(fit.top).toBeGreaterThanOrEqual(0);
  expect(fit.bottom).toBeLessThanOrEqual(fit.h);
  // a station without vocab has no list
  await page.keyboard.press('Escape');
  await page.locator('#stations .station').nth(1).click();
  await expect(page.locator('#intro-dlg .vocab')).toHaveCount(0);
});

test('vocab: usable at 360px — nothing wider than the screen, the dialog scrolls inside if needed, buttons reachable', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await openUnit(page, [fillStation()]);
  await page.locator('#stations .station').nth(0).click();
  const m = await page.evaluate(() => {
    const d = document.getElementById('intro-dlg');
    const r = d.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: d.scrollWidth - d.clientWidth };
  });
  expect(m.left).toBeGreaterThanOrEqual(0);
  expect(m.right).toBeLessThanOrEqual(360);
  expect(m.bottom).toBeLessThanOrEqual(640);
  expect(m.w).toBeLessThanOrEqual(1);
  await page.locator('#intro-go').scrollIntoViewIfNeeded();
  await expect(page.locator('#intro-go')).toBeInViewport();
});

test('vocab: the «📖 Словничок» button belongs to a station round — opens and closes (Esc / button), keys stay with the task', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await openUnit(page, [fillStation()], { exam: { f: 2 } });
  await page.locator('#stations .station').nth(0).click();
  await page.keyboard.press('Enter'); // start from the dialog
  const btn = page.locator('#play-vocab');
  await expect(btn).toBeVisible();
  await expect(btn).toHaveText('📖 Словничок');
  await expect(page.locator('#vocab-dlg')).toHaveCount(0);
  // by keyboard: focus the button, Enter opens, Esc closes and returns the focus
  await btn.focus();
  await page.keyboard.press('Enter');
  const dlg = page.locator('#vocab-dlg');
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('.vocab-row')).toHaveCount(VOCAB.length);
  await expect(dlg.locator('dt').nth(1)).toHaveAttribute('lang', 'es');
  await expect(dlg.locator('dd').nth(1)).toHaveAttribute('lang', 'uk');
  expect(await page.evaluate(() => __exam.session.answered)).toBe(false);
  await page.keyboard.press('a'); // the dialog is modal: the task must not get this key
  await page.keyboard.press('Escape');
  await expect(dlg).toHaveCount(0);
  await expect(btn).toBeFocused();
  expect((await slotsText(page)).every((t) => t === '')).toBe(true);
  expect(await page.evaluate(() => __exam.session.index)).toBe(0); // Esc closed the glossary, it did not ask to quit
  await expect(page.locator('#quit-dlg')).not.toHaveJSProperty('open', true);
  // the task keeps its keys while the dialog is closed
  const task = await page.evaluate(() => __exam.session.task);
  await btn.blur();
  await typeWord(page, plain(task.answer).slice(0, 2));
  expect((await slotsText(page)).filter(Boolean)).toHaveLength(2);
  // by tap: the close button; the tap leaves the focus alone
  await tap(btn);
  await expect(dlg).toBeVisible();
  await tap(page.locator('#vocab-close'));
  await expect(dlg).toHaveCount(0);
  await expect(btn).not.toBeFocused();
  // the exam never has it
  await page.evaluate(() => __exam.startExam());
  await expect(page.locator('#play-vocab')).toHaveCount(0);
  await expect(page.locator('#vocab-dlg')).toHaveCount(0);
  // back in a station round it is there again
  await page.evaluate(() => __exam.startStation('f'));
  await expect(page.locator('#play-vocab')).toBeVisible();
});

test('vocab: a phone round shows the button without breaking the head', async ({ page, tap }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openUnit(page, [fillStation()]);
  await page.evaluate(() => __exam.startStation('f'));
  const btn = page.locator('#play-vocab');
  await expect(btn).toBeInViewport();
  const b = await btn.boundingBox();
  expect(b.height).toBeGreaterThanOrEqual(44);
  expect(b.x + b.width).toBeLessThanOrEqual(360);
  await tap(btn);
  await expect(page.locator('#vocab-dlg')).toBeVisible();
  const d = await page.locator('#vocab-dlg').boundingBox();
  expect(d.x).toBeGreaterThanOrEqual(0);
  expect(d.x + d.width).toBeLessThanOrEqual(360);
  await tap(page.locator('#vocab-close'));
});

test('vocab: nothing of it is in the DOM on the Spanish site (?lang=es)', { tag: '@laptop' }, async ({ page }) => {
  await openUnit(page, [fillStation()], { lang: 'es' });
  await page.locator('#stations .station').nth(0).click();
  await expect(page.locator('#intro-dlg')).toBeVisible();
  await expect(page.locator('.vocab, .vocab-list, .vocab-row, #vocab-dlg, #play-vocab')).toHaveCount(0);
  await expectNoCyrillic(page, 'in the intro dialog');
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  await expect(page.locator('.vocab, .vocab-list, .vocab-row, #vocab-dlg, #play-vocab')).toHaveCount(0);
  await expectNoCyrillic(page, 'in the round');
  expect(await page.evaluate(() => /[\u0400-\u04FF]/.test(document.getElementById('exam-root').innerHTML))).toBe(false);
  await page.evaluate(() => __exam.startExam());
  await expect(page.locator('#play-vocab')).toHaveCount(0);
});

// ---- station reading (station.text), passage, pick ----

const READING = {
  title: 'La leyenda del río',
  paragraphs: ['Había una vez un río muy largo.', 'El río cantaba por las noches.'],
  notes: [
    ['río', 'corriente de agua'],
    ['cantar', 'hacer música con la voz'],
  ],
};
const PICK = 'El [portero] para el [balón], dice Ana.';
const pickTask = (extra = {}) => ({ type: 'pick', q: 'Toca los nombres', text: PICK, ...extra });
// A station with a reading: four choices (the first with a passage) plus a pick.
const readStation = (extra = {}) => ({
  ...station('t', [
    { ...choice('T1', ['x', 'y'], 1), passage: 'Un [portero] y un [.]\nOtro párrafo.' },
    choice('T2', ['x', 'y', 'z'], 0),
    choice('T3', ['x', 'y'], 0),
    pickTask(),
  ]),
  text: READING,
  ...extra,
});
const plainStation = () =>
  station('p', [choice('P1', ['x', 'y'], 1), choice('P2', ['x', 'y'], 0), choice('P3', ['x', 'y'], 0), choice('P4', ['x', 'y'], 1)]);
// What the page does for speech: a fake voice that says each paragraph for 900 ms and counts hushes.
const fakeVoice = (page, can = true) =>
  page.evaluate((can) => {
    window.__said = [];
    window.__hushed = 0;
    window.__until = 0;
    KFG.canSay = () => can;
    KFG.say = (t) => {
      window.__said.push(t);
      window.__until = Date.now() + 900;
      return true;
    };
    KFG.speaking = () => Date.now() < window.__until;
    KFG.hush = () => {
      window.__hushed++;
      window.__until = 0;
    };
  }, can);
const startRead = async (page) => {
  await page.locator('#stations .station').nth(0).click();
  await page.locator('#intro-go').click();
  await expect(page.locator('#read-screen')).toBeVisible();
};

test('reading: after «Empezar» of the intro dialog the reading screen comes first; «Empezar las preguntas» starts the round (click and Enter)', async ({
  page,
}) => {
  await openUnit(page, [readStation(), plainStation()], { exam: { t: 1, p: 1 } });
  await page.locator('#stations .station').nth(1).click(); // a station without a text: straight to the questions
  await page.locator('#intro-go').click();
  await expect(page.locator('#play')).toBeVisible();
  await expect(page.locator('#read-screen')).toBeHidden();
  await expect(page.locator('#play-text')).toHaveCount(0);
  await page.evaluate(() => __exam.toHub());

  // a station with a text: the reading first, nothing started yet
  await startRead(page);
  await expect(page.locator('#play')).toBeHidden();
  await expect(page.locator('#hub')).toBeHidden();
  expect(await page.evaluate(() => __exam.session)).toBeNull();
  await expect(page.locator('#read-title')).toHaveText('La leyenda del río');
  await expect(page.locator('#read-screen .read-p')).toHaveText(READING.paragraphs);
  await expect(page.locator('#read-screen .read-text')).toHaveAttribute('lang', 'es');
  await expect(page.locator('#read-screen .read-note')).toHaveCount(2);
  await expect(page.locator('#read-screen .read-note dt').first()).toHaveText('río');
  await expect(page.locator('#read-screen .read-note dd').first()).toHaveText('corriente de agua');
  await expect(page.locator('#read-start')).toHaveText('Empezar las preguntas');
  await expect(page.locator('#read-start')).toBeFocused();
  await page.locator('#read-start').click();
  await expect(page.locator('#play')).toBeVisible();
  await expect(page.locator('#read-screen')).toBeHidden();
  expect(await page.evaluate(() => __exam.session.station)).toBe('t');

  // by keyboard: Enter on «Empezar», Enter on «Empezar las preguntas»; Esc on the reading goes back to the hub
  await page.evaluate(() => __exam.toHub());
  await page.locator('#stations .station').nth(0).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('#read-screen')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();
  await expect(page.locator('#read-screen')).toBeHidden();
  await page.locator('#stations .station').nth(0).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('#read-screen')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  await expect(page.locator('#play-label')).toContainText('Estación t');
  // the whole round by keys (choices and the pick), then «Otra vez» goes straight to the questions
  await playRound(page);
  await page.locator('#finish .actions .btn', { hasText: 'Otra vez' }).click();
  await expect(page.locator('#play')).toBeVisible();
  await expect(page.locator('#read-screen')).toBeHidden();
});

test('reading: «Escuchar» reads the paragraphs one by one with a highlight, «Parar» stops, leaving stops; hidden when nothing can say it', {
  tag: '@laptop',
}, async ({ page }) => {
  await page.clock.install(); // the wait for what must not come takes no real time
  await openUnit(page, [readStation()]);
  await fakeVoice(page, false);
  await startRead(page);
  await expect(page.locator('#read-listen')).toBeHidden();
  await page.keyboard.press('Escape');

  await fakeVoice(page);
  await startRead(page);
  const listen = page.locator('#read-listen');
  await expect(listen).toBeVisible();
  await expect(listen).toHaveText('🔊 Escuchar');
  await listen.click();
  await expect(listen).toHaveText('⏹ Parar');
  await expect(page.locator('#read-screen .read-p.is-reading')).toHaveText(READING.paragraphs[0]);
  await expect(page.locator('#read-screen .read-p.is-reading')).toHaveText(READING.paragraphs[1]); // the next one, chained
  expect(await page.evaluate(() => __said)).toEqual(READING.paragraphs);
  await expect(listen).toHaveText('🔊 Escuchar'); // the end
  await expect(page.locator('#read-screen .is-reading')).toHaveCount(0);

  // Parar in the middle
  await page.evaluate(() => (__said.length = 0));
  await listen.click();
  await expect(page.locator('#read-screen .is-reading')).toHaveCount(1);
  const hushed = await page.evaluate(() => __hushed);
  await listen.click();
  await expect(listen).toHaveText('🔊 Escuchar');
  await expect(page.locator('#read-screen .is-reading')).toHaveCount(0);
  expect(await page.evaluate(() => __hushed)).toBeGreaterThan(hushed);
  await page.clock.runFor(1300);
  expect(await page.evaluate(() => __said)).toEqual([READING.paragraphs[0]]); // nothing chained after Parar

  // leaving the screen stops it
  await listen.click();
  const before = await page.evaluate(() => __hushed);
  await page.keyboard.press('Escape');
  await expect(page.locator('#hub')).toBeVisible();
  expect(await page.evaluate(() => __hushed)).toBeGreaterThan(before);
  await page.clock.runFor(1300);
  expect(await page.evaluate(() => __said.length)).toBe(2);
});

test('reading: «📜 Texto» in a station round opens the text, Esc / the button close it and give the focus back', async ({ page, tap }) => {
  await page.clock.install(); // the wait for what must not come takes no real time
  await openUnit(page, [readStation()]);
  await fakeVoice(page);
  await page.evaluate(() => __exam.startStation('t'));
  const btn = page.locator('#play-text');
  await expect(btn).toBeVisible();
  await expect(btn).toHaveAttribute('aria-label', 'Texto');
  await expect(page.locator('#text-dlg')).toHaveCount(0);
  // keyboard: focus, Enter opens, a key meant for the task is not taken, Esc closes and the focus is back
  await btn.focus();
  await page.keyboard.press('Enter');
  const dlg = page.locator('#text-dlg');
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('h2')).toHaveText('La leyenda del río');
  await expect(dlg.locator('.read-p')).toHaveText(READING.paragraphs);
  await expect(dlg.locator('.read-note')).toHaveCount(2);
  await page.keyboard.press('1');
  expect(await page.evaluate(() => __exam.session.answered)).toBe(false);
  await dlg.locator('#text-listen').click();
  await expect(dlg.locator('.read-p.is-reading')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(dlg).toHaveCount(0);
  await expect(btn).toBeFocused();
  const said = await page.evaluate(() => __said.length);
  await page.clock.runFor(1300);
  expect(await page.evaluate(() => __said.length)).toBe(said); // closing stopped the reading
  expect(await page.evaluate(() => __exam.session.index)).toBe(0); // Esc closed the dialog, it did not ask to quit
  await expect(page.locator('#quit-dlg')).not.toHaveJSProperty('open', true);
  // a tap: the close button, the focus is left alone
  await btn.blur();
  await tap(btn);
  await expect(dlg).toBeVisible();
  await tap(page.locator('#text-close'));
  await expect(dlg).toHaveCount(0);
  await expect(btn).not.toBeFocused();
  // the round goes on and the text stays reachable
  await page.evaluate(() => __exam.session.task);
  await answerByKeys(page);
  await page.keyboard.press('Enter');
  await expect(btn).toBeVisible();
});

test('reading: in the exam «📜 Texto» comes and goes with the task’s station', { tag: '@laptop' }, async ({ page }) => {
  await openUnit(page, [readStation(), plainStation()], { exam: { t: 2, p: 2 } });
  await page.evaluate(() => __exam.startExam());
  const stations = await page.evaluate(() => __exam.session.tasks.map((t) => t.station));
  expect([...stations].sort()).toEqual(['p', 'p', 't', 't']);
  for (const [i, st] of stations.entries()) {
    expect(await page.evaluate(() => __exam.session.index)).toBe(i);
    await expect(page.locator('#play-text')).toHaveCount(st === 't' ? 1 : 0);
    if (st === 't') {
      await page.locator('#play-text').click();
      await expect(page.locator('#text-dlg .read-p')).toHaveText(READING.paragraphs);
      await page.keyboard.press('Escape');
      await expect(page.locator('#text-dlg')).toHaveCount(0);
    }
    await answerByKeys(page);
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish')).toBeVisible();
  await expect(page.locator('#play-text')).toHaveCount(0);
  // a round of the plain station never has it; no reading screen in the exam
  await page.evaluate(() => __exam.startStation('p'));
  await expect(page.locator('#play-text')).toHaveCount(0);
});

test('reading screen: a long text scrolls inside its box, not the page (1366×657, 1280×650); a phone has no sideways overflow', async ({
  page,
}) => {
  const long = {
    title: 'Una lectura muy larga',
    paragraphs: Array.from(
      { length: 9 },
      (_, i) => `Párrafo ${i + 1}. ${'El río bajaba de la montaña y cantaba por las noches a los animales del bosque. '.repeat(3)}`,
    ),
    notes: Array.from({ length: 8 }, (_, i) => [`palabra${i}`, `un significado un poco largo número ${i}`]),
  };
  await openUnit(page, [readStation({ text: long })]);
  for (const [w, h] of [
    [1366, 657],
    [1280, 650],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await startRead(page);
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight), `${w}×${h}: page scroll`).toBeLessThanOrEqual(
      2,
    );
    const box = await page.locator('#read-screen .read-body').evaluate((e) => ({ inner: e.scrollHeight - e.clientHeight }));
    expect(box.inner, 'the text box scrolls inside').toBeGreaterThan(0);
    const start = await page.locator('#read-start').boundingBox();
    expect(start.y + start.height, `${w}×${h}: «Empezar las preguntas» on screen`).toBeLessThanOrEqual(h);
    await page.keyboard.press('Escape');
  }
  // a short text does not need to scroll at all
  await page.setViewportSize({ width: 1366, height: 657 });
  await openUnit(page, [readStation()]);
  await startRead(page);
  await page.waitForTimeout(150);
  expect(await page.locator('#read-screen .read-body').evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(2);
  // phone: scrolling the page is fine, a sideways overflow is not
  await page.setViewportSize({ width: 360, height: 740 });
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('passage: between the question and the work area, \\n = paragraph, [x] = a mark, a lone [.] is a ringed full stop, text only', async ({
  page,
}) => {
  const t1 = { ...choice('Q1', ['x', 'y'], 0), passage: 'Un [portero] y un [.]\nOtro [párrafo] aquí.' };
  const t2 = { ...choice('Q2', ['x', 'y'], 0), passage: '<b>no html</b> y <img src=x onerror=alert(1)> [<i>x</i>]' };
  const t3 = { ...sort('Q3'), passage: 'Pasaje de un [sort].' };
  const t4 = choice('Q4', ['x', 'y'], 0);
  await openUnit(page, [station('s', [t1, t2, t3, t4])]);
  await page.evaluate((t) => __exam.play(t.map((x) => ({ ...x, station: 's' }))), [t1, t2, t3, t4]);
  const passage = page.locator('#passage');
  await expect(passage).toBeVisible();
  await expect(passage.locator('p')).toHaveCount(2);
  await expect(passage.locator('mark.passage-mark')).toHaveText(['portero', '.', 'párrafo']);
  await expect(passage.locator('mark.is-dot')).toHaveCount(1);
  await expect(passage.locator('mark.is-dot')).toHaveText('.');
  // it sits between the prompt and the work area
  const order = await page.evaluate(() => {
    const y = (id) => document.getElementById(id).getBoundingClientRect().top;
    return [y('prompt'), y('passage'), y('work')];
  });
  expect(order[0]).toBeLessThan(order[1]);
  expect(order[1]).toBeLessThan(order[2]);
  // the mark of a lone full stop is visible: a ring (box-shadow) round it
  expect(await passage.locator('mark.is-dot').evaluate((e) => getComputedStyle(e).boxShadow)).not.toBe('none');
  await answerByKeys(page);
  await page.keyboard.press('Enter');
  // markup in the text stays text
  await expect(passage.locator('b, img, i')).toHaveCount(0);
  await expect(passage).toContainText('<b>no html</b>');
  await expect(passage.locator('mark')).toHaveText(['<i>x</i>']);
  await answerByKeys(page);
  await page.keyboard.press('Enter');
  // a built-in type that is not choice gets it as well
  await expect(passage).toBeVisible();
  await expect(passage.locator('mark')).toHaveText(['sort']);
  await expect(page.locator('#work .bin').first()).toBeVisible();
  await answerByKeys(page);
  await page.keyboard.press('Enter');
  // none: the passage box is gone
  await expect(passage).toBeHidden();
  await expect(passage.locator('p')).toHaveCount(0);
});

test('passage: a task with a passage fits a short laptop window without page scroll', { tag: '@laptop' }, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 650 });
  const t = {
    ...choice('¿Qué hace el portero con el balón?', ['Lo para', 'Lo pierde', 'Lo canta'], 0),
    passage: 'El [portero] para el [balón].\nLa afición grita.',
  };
  await openUnit(page, [station('s', [t])]);
  await page.evaluate((x) => __exam.play([{ ...x, station: 's' }]), t);
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => document.scrollingElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(2);
});

const pickWord = (page, w) => page.locator('#work .pick-word', { hasText: new RegExp(`^${w}$`) });
const pickState = (page) =>
  page.locator('#work .pick-word').evaluateAll((els) => els.map((e) => e.getAttribute('aria-pressed') === 'true'));

test('pick: words are buttons, punctuation stays beside them but is not tappable; right first time is a full cheer', async ({ page }) => {
  await openUnit(page, [station('k', [pickTask()])]);
  await page.evaluate((t) => __exam.play([{ ...t, station: 'k' }]), pickTask());
  await expect(page.locator('#work .pick-word')).toHaveText(['El', 'portero', 'para', 'el', 'balón', 'dice', 'Ana']);
  await expect(page.locator('#work .pick-text')).toHaveText('El portero para el balón, dice Ana.'); // brackets stripped, punctuation kept
  await expect(page.locator('#work .pick-text')).toHaveAttribute('lang', 'es');
  expect(await page.locator('#work .pick-word').evaluateAll((els) => els.some((e) => /[,.[\]]/.test(e.textContent)))).toBe(false);
  for (const b of await page.locator('#work .pick-word').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(48);
  await expect(page.locator('#work .kbd-hint')).toContainText('Espacio');
  // nothing picked: asks for picks
  await page.locator('#work .pick-check').click();
  await expect(page.locator('#work .inline-hint')).toHaveText('Toca primero las palabras y luego pulsa Comprobar.');
  expect(await page.evaluate(() => __exam.session.answered)).toBe(false);
  // a tap toggles
  await pickWord(page, 'portero').click();
  await expect(pickWord(page, 'portero')).toHaveAttribute('aria-pressed', 'true');
  await pickWord(page, 'portero').click();
  await expect(pickWord(page, 'portero')).toHaveAttribute('aria-pressed', 'false');
  await pickWord(page, 'portero').click();
  await pickWord(page, 'balón').click();
  await page.locator('#work .pick-check').click();
  await expect(page.locator('#feedback .fb.ok .fb-title')).toHaveText('¡Hurra! ⚽');
  await expect(page.locator('#work .pick-word.is-good')).toHaveCount(2);
  expect(await page.evaluate(() => __exam.session.results)).toEqual([true]);
});

test('pick: a wrong first check locks the right picks and takes the wrong back; then right is soft', { tag: '@laptop' }, async ({
  page,
}) => {
  await openUnit(page, [station('k', [pickTask()])]);
  await page.evaluate((t) => __exam.play([{ ...t, station: 'k' }]), pickTask());
  await pickWord(page, 'portero').click();
  await pickWord(page, 'dice').click();
  await page.locator('#work .pick-check').click();
  await expect(page.locator('#work .inline-hint')).toHaveText('Las verdes están bien. ¿Falta alguna o sobra otra? ¡Prueba otra vez!');
  await expect(page.locator('#work .pick-word.is-good')).toHaveText(['portero']);
  await expect(pickWord(page, 'portero')).toBeDisabled();
  await expect(pickWord(page, 'dice')).toHaveAttribute('aria-pressed', 'false'); // back
  await expect(page.locator('#feedback .fb')).toHaveCount(0); // not resolved yet
  await pickWord(page, 'balón').click();
  await page.locator('#work .pick-check').click();
  await expect(page.locator('#feedback .fb.ok .fb-title')).toHaveText('¡Bien hecho! ⚽');
  await expect(page.locator('#work .pick-word.is-good')).toHaveText(['portero', 'balón']);
  expect(await page.evaluate(() => __exam.session.results)).toEqual([true]);
});

test('pick: wrong twice shows the answer — right green, missed outlined, wrong red — and is false', { tag: '@laptop' }, async ({
  page,
}) => {
  await openUnit(page, [station('k', [pickTask({ fact: 'El portero usa las manos.' })])]);
  await page.evaluate((t) => __exam.play([{ ...t, station: 'k' }]), pickTask({ fact: 'El portero usa las manos.' }));
  await pickWord(page, 'dice').click();
  await page.locator('#work .pick-check').click();
  await expect(page.locator('#work .inline-hint')).toHaveText('Todavía no. ¡Prueba otra vez!'); // nothing was right: no greens
  await expect(page.locator('#work .pick-word.is-good')).toHaveCount(0);
  expect(await pickState(page)).toEqual(Array(7).fill(false));
  await pickWord(page, 'portero').click();
  await pickWord(page, 'Ana').click();
  await page.locator('#work .pick-check').click();
  await expect(page.locator('#feedback .fb.miss')).toBeVisible();
  await expect(page.locator('#feedback .fb-title')).toContainText('La respuesta es: portero, balón.');
  await expect(page.locator('#work .pick-word.is-good')).toHaveText(['portero']);
  await expect(page.locator('#work .pick-word.is-missed')).toHaveText(['balón']);
  await expect(page.locator('#work .pick-word.is-wrong')).toHaveText(['Ana']);
  await expect(page.locator('#work .pick-word:not([disabled])')).toHaveCount(0);
  await expect(page.locator('#feedback .fb-fact')).toContainText('manos');
  expect(await page.evaluate(() => __exam.session.results)).toEqual([false]);
});

test('pick by keyboard: ← → move between words, Space marks, Enter checks (also on a focused word), Backspace clears', {
  tag: '@laptop',
}, async ({ page }) => {
  await openUnit(page, [station('k', [pickTask()])]);
  await page.evaluate((t) => __exam.play([{ ...t, station: 'k' }]), pickTask());
  const focused = () => page.evaluate(() => document.activeElement?.textContent);
  await page.keyboard.press('ArrowRight');
  expect(await focused()).toBe('El');
  await page.keyboard.press('ArrowRight');
  expect(await focused()).toBe('portero');
  await page.keyboard.press(' ');
  expect(await pickState(page)).toEqual([false, true, false, false, false, false, false]);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  expect(await focused()).toBe('Ana'); // wraps round
  await page.keyboard.press(' ');
  await page.keyboard.press(' '); // toggled twice: off again
  expect((await pickState(page)).filter(Boolean)).toHaveLength(1);
  await page.keyboard.press('Backspace');
  expect(await pickState(page)).toEqual(Array(7).fill(false));
  await page.keyboard.press('ArrowRight'); // from Ana: wraps to El
  expect(await focused()).toBe('El');
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  expect(await focused()).toBe('balón');
  await page.keyboard.press(' ');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  expect(await focused()).toBe('portero');
  await page.keyboard.press(' ');
  expect(await pickState(page)).toEqual([false, true, false, false, true, false, false]);
  await page.keyboard.press('Enter'); // on a focused word: checks, does not toggle
  await expect(page.locator('#feedback .fb.ok .fb-title')).toHaveText('¡Hurra! ⚽');
  await expect(page.locator('#work .pick-word.is-good')).toHaveText(['portero', 'balón']);
  await expect(page.locator('#feedback .fb-actions .btn').first()).toBeFocused();
  await page.keyboard.press('Enter');
});

test('pick: wraps at 360px without sideways overflow, every word 48px+ and inside the screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const t = pickTask({ text: 'Los [jugadores] del equipo corren por el campo, pasan el [balón] y gritan [gol] con mucha alegría.' });
  await openUnit(page, [station('k', [t])]);
  await page.evaluate((x) => __exam.play([{ ...x, station: 'k' }]), t);
  const boxes = await page.locator('#work .pick-word').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  expect(boxes.length).toBe(17);
  for (const b of boxes) {
    expect(b.left).toBeGreaterThanOrEqual(0);
    expect(b.right).toBeLessThanOrEqual(360);
    expect(b.height).toBeGreaterThanOrEqual(48);
  }
  expect(new Set(boxes.map((b) => Math.round(b.top))).size).toBeGreaterThan(1); // wrapped onto several lines
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  for (const w of ['jugadores', 'balón', 'gol']) await pickWord(page, w).click();
  await page.locator('#work .pick-check').click();
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();
});

// ---- listening (task.listen) and picture choice (choice + pics), with contentLang 'en' ----

// A drawing per key: a 10×10 svg tagged with its key; the key «nada» has none (the unit's art cannot draw it).
const routePicArt = (page) =>
  page.route('**/games/sociales-planeta/art.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.SPArt = { art: (k) => { if (k === 'nada') return null; const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 10 10'); s.dataset.art = k; return s; }, hero: () => null };`,
    }),
  );
const ENGLISH = { contentLang: 'en' };
const enStation = (tasks) => station('e', tasks);
const playE = (page, tasks) => page.evaluate((t) => __exam.play(t.map((x) => ({ ...x, station: 'e' }))), tasks);
// Counts what the engine says (through the real KFG.say, which plays the clip).
const spySay = (page) =>
  page.evaluate(() => {
    window.__say = [];
    window.__hush = 0;
    const say = KFG.say;
    const hush = KFG.hush;
    KFG.say = (...a) => {
      window.__say.push(a.slice(0, 2));
      return say(...a);
    };
    KFG.hush = () => {
      window.__hush++;
      return hush();
    };
  });
const LISTEN_TEXT = 'frog'; // has a clip in shared/audio.js (en)

test('listen: autoplay once, button and key R say it again, the sentence appears after the answer, contentLang is on the content', async ({
  page,
}) => {
  await openUnit(page, [enStation([choice('Q1', ['frog', 'toad'], 0), choice('Q2', ['x', 'y'], 0)])], { unitExtra: ENGLISH });
  await page.addScriptTag({ url: '/shared/audio.js' });
  await spySay(page);
  await playE(page, [
    { ...choice('Which animal?', ['frog', 'toad'], 0), listen: LISTEN_TEXT, passage: 'A [frog].' },
    choice('Q2', ['x', 'y'], 0),
  ]);

  const box = page.locator('#listen');
  const btn = page.locator('#listen-btn');
  await expect(box).toBeVisible();
  await expect(btn).toBeVisible();
  await expect(btn).toHaveAttribute('aria-label', 'Escuchar otra vez (tecla R)');
  await expect(btn.locator('kbd')).toHaveText('R');
  await expect(btn.locator('.listen-txt')).toHaveText('Escuchar');
  await expect(page.locator('#listen-said')).toBeHidden();
  await expect(page.locator('#listen-nosound')).toBeHidden();
  // order: prompt, passage, listen, work
  const tops = await page.evaluate(() =>
    ['prompt', 'passage', 'listen', 'work'].map((id) => document.getElementById(id).getBoundingClientRect().top),
  );
  expect([...tops].sort((a, b) => a - b)).toEqual(tops);
  // the content language is on the prompt, the passage and the choices
  await expect(page.locator('#prompt')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#passage')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#listen-said')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#work .choices')).toHaveAttribute('lang', 'en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');

  // the clip starts by itself, once
  await expect.poll(() => page.evaluate(() => __say.length)).toBe(1);
  expect(await page.evaluate(() => __say[0])).toEqual([LISTEN_TEXT, 'en']);
  await expect(btn).toHaveClass(/is-playing/);
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => __say.length)).toBe(1);

  // key R and the button
  await page.keyboard.press('r');
  expect(await page.evaluate(() => __say.length)).toBe(2);
  await btn.click();
  expect(await page.evaluate(() => __say.length)).toBe(3);
  expect(await page.evaluate(() => __say.every((s) => s[0] === 'frog' && s[1] === 'en'))).toBe(true);

  // the number keys still answer the task; the sentence shows once it is answered
  await answerByKeys(page);
  await expect(page.locator('#listen-said')).toBeVisible();
  await expect(page.locator('#listen-said')).toHaveText('«frog»');
  await page.keyboard.press('R'); // also after the answer
  expect(await page.evaluate(() => __say.length)).toBe(4);

  // the next task has no listen: the block is gone and the sound was stopped; R does nothing
  const hushed = await page.evaluate(() => __hush);
  await page.keyboard.press('Enter');
  await expect(box).toBeHidden();
  await expect(btn).not.toHaveClass(/is-playing/);
  expect(await page.evaluate(() => __hush)).toBeGreaterThan(hushed);
  await page.keyboard.press('r');
  expect(await page.evaluate(() => __say.length)).toBe(4);
});

test('listen: each task plays only its own sentence; leaving the round stops the sound', { tag: '@laptop' }, async ({ page }) => {
  await openUnit(page, [enStation([choice('Q1', ['frog', 'toad'], 0)])], { unitExtra: ENGLISH });
  await page.addScriptTag({ url: '/shared/audio.js' });
  await spySay(page);
  const t1 = { ...choice('First', ['frog', 'toad'], 0), listen: 'frog' };
  const t2 = { ...choice('Second', ['cat', 'dog'], 0), listen: 'cat' };
  await playE(page, [t1, t2]);
  await expect.poll(() => page.evaluate(() => __say.length)).toBe(1);
  await answerByKeys(page);
  await page.keyboard.press('Enter');
  await expect(page.locator('#prompt')).toHaveText('Second');
  await expect.poll(() => page.evaluate(() => __say.length)).toBe(2);
  expect(await page.evaluate(() => __say.map((s) => s[0]))).toEqual(['frog', 'cat']);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => __say.length)).toBe(2);
  // quitting mid-round hushes
  const hushed = await page.evaluate(() => __hush);
  await page.keyboard.press('Escape');
  await page.locator('#quit-yes').click();
  await expect(page.locator('#hub')).toBeVisible();
  expect(await page.evaluate(() => __hush)).toBeGreaterThan(hushed);
});

test('listen: without any sound the sentence is shown at once with a note and the button is gone; the task stays playable', {
  tag: '@laptop',
}, async ({ page }) => {
  await openUnit(page, [enStation([choice('Q1', ['frog', 'toad'], 0)])], { unitExtra: ENGLISH });
  await spySay(page);
  await page.evaluate(() => {
    KFG.canSay = () => false;
  });
  await playE(page, [{ ...choice('Which animal?', ['frog', 'toad'], 0), listen: 'It’s a frog.' }]);
  await expect(page.locator('#listen')).toBeVisible();
  await expect(page.locator('#listen-btn')).toBeHidden();
  await expect(page.locator('#listen-said')).toBeVisible();
  await expect(page.locator('#listen-said')).toHaveText('«It’s a frog.»');
  await expect(page.locator('#listen-nosound')).toBeVisible();
  await expect(page.locator('#listen-nosound')).toHaveText('No hay sonido en este aparato: lee la frase.');
  await page.waitForTimeout(500);
  await page.keyboard.press('r');
  expect(await page.evaluate(() => __say.length)).toBe(0);
  await answerByKeys(page);
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();
  await expect(page.locator('#listen-said')).toHaveText('«It’s a frog.»');
});

test('listen: R is left to the task when its own keys take the letter (fill); art + listen works', { tag: '@laptop' }, async ({ page }) => {
  await routePicArt(page);
  await openUnit(page, [enStation([choice('Q1', ['frog', 'toad'], 0)])], { unitExtra: ENGLISH });
  await page.addScriptTag({ url: '/shared/audio.js' });
  await spySay(page);
  await playE(page, [{ type: 'fill', q: 'Look, listen and write.', art: 'frog', listen: 'frog', text: 'It’s a ___.', answer: 'frog' }]);
  await expect(page.locator('#listen-btn')).toBeVisible();
  await expect.poll(() => page.evaluate(() => __say.length)).toBe(1);
  await page.keyboard.press('f');
  await page.keyboard.press('r'); // a letter of «frog»: it goes into the word, nothing is said again
  expect(await page.evaluate(() => __say.length)).toBe(1);
  await expect(page.locator('#work .fill-slot')).toHaveText(['f', 'r', '', '']);
  await typeWord(page, 'og');
  await expect(page.locator('#work .fill-slot')).toHaveText(['f', 'r', 'o', 'g']);
  await page.locator('#listen-btn').click(); // the button still works
  expect(await page.evaluate(() => __say.length)).toBe(2);
});

test('pics: picture buttons by art key with names, keys 1–n, right / wrong / dim, the answer line uses the label', async ({ page }) => {
  await routePicArt(page);
  await openUnit(page, [enStation([choice('Q1', ['frog', 'toad'], 0)])], { unitExtra: ENGLISH });
  const pics = (answer, extra = {}) => ({
    type: 'choice',
    q: 'Choose the picture.',
    pics: true,
    options: ['frog', 'toad', 'snake'],
    labels: ['a frog', 'a toad', 'a snake'],
    answer,
    ...extra,
  });
  await playE(page, [pics(1), pics(1, { labels: undefined }), pics(2)]);
  const btns = page.locator('#work .choices.pics .choice.pic');
  await expect(btns).toHaveCount(3);
  await expect(page.locator('#work .choices')).not.toHaveClass(/words/);
  const info = await btns.evaluateAll((els) =>
    els.map((e) => ({
      key: e.dataset.key,
      label: e.getAttribute('aria-label'),
      kbd: e.querySelector('kbd').textContent,
      art: e.querySelector('.pic-art svg')?.dataset.art,
    })),
  );
  expect(info.map((i) => i.kbd)).toEqual(['1', '2', '3']);
  expect(info.map((i) => i.art)).toEqual(info.map((i) => i.key));
  expect([...info.map((i) => i.key)].sort()).toEqual(['frog', 'snake', 'toad']);
  for (const i of info) expect(i.label).toBe({ frog: 'a frog', toad: 'a toad', snake: 'a snake' }[i.key]);
  await expect(page.locator('#work .kbd-hint')).toHaveText('Teclas 1–3');

  // a wrong picture by key: the right one turns green, the other dims, the answer is the label of the right one
  const toadAt = info.findIndex((i) => i.key === 'toad');
  await page.keyboard.press(String(((toadAt + 1) % 3) + 1));
  await expect(page.locator('#work .choice.pic.right')).toHaveAttribute('data-key', 'toad');
  await expect(page.locator('#work .choice.pic.wrong')).toHaveCount(1);
  await expect(page.locator('#work .choice.pic.dim')).toHaveCount(1);
  await expect(page.locator('#work .choice.pic[disabled]')).toHaveCount(3);
  await expect(page.locator('#feedback .fb.miss')).toContainText('La respuesta es: a toad.');
  await page.keyboard.press('Enter');

  // no labels: aria-label falls back to the key, the miss shows no answer text (the green picture is the answer)
  await expect(btns).toHaveCount(3);
  expect(await btns.evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') === e.dataset.key))).toEqual([true, true, true]);
  await page.locator('#work .choice.pic[data-key="snake"]').click();
  await expect(page.locator('#work .choice.pic.right')).toHaveAttribute('data-key', 'toad');
  await expect(page.locator('#feedback .fb.miss')).toContainText('Mira cómo queda bien.');
  await page.keyboard.press('Enter');

  // a right one by click
  await page.locator('#work .choice.pic[data-key="snake"]').click();
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();
  await expect(page.locator('#listen')).toBeHidden();
});

test('pics: listen and choose the picture; a missing drawing (or no art) falls back to text buttons with the labels', {
  tag: '@laptop',
}, async ({ page }) => {
  await routePicArt(page);
  await openUnit(page, [enStation([choice('Q1', ['frog', 'toad'], 0)])], { unitExtra: ENGLISH });
  await page.addScriptTag({ url: '/shared/audio.js' });
  await spySay(page);
  const both = {
    type: 'choice',
    q: 'Listen and choose.',
    listen: 'frog',
    pics: true,
    options: ['toad', 'frog'],
    labels: ['toad', 'frog'],
    answer: 1,
  };
  const noArt = { type: 'choice', q: 'No drawing.', pics: true, options: ['frog', 'nada'], labels: ['a frog', 'a nada'], answer: 1 };
  const noArtNoLabels = { type: 'choice', q: 'No drawing, no labels.', pics: true, options: ['frog', 'nada'], answer: 0 };
  await playE(page, [both, noArt, noArtNoLabels]);
  await expect(page.locator('#listen-btn')).toBeVisible();
  await expect.poll(() => page.evaluate(() => __say.length)).toBe(1);
  await expect(page.locator('#work .choice.pic')).toHaveCount(2);
  await page.locator('#work .choice.pic[data-key="frog"]').click();
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();
  await expect(page.locator('#listen-said')).toHaveText('«frog»');
  await page.keyboard.press('Enter');

  // text fallback: plain choice buttons named by the labels, no picture classes, the right one still found
  await expect(page.locator('#work .choice')).toHaveCount(2);
  await expect(page.locator('#work .choice.pic')).toHaveCount(0);
  await expect(page.locator('#work .choices.pics')).toHaveCount(0);
  expect((await ownTexts(page, '#work .choice')).sort()).toEqual(['a frog', 'a nada']);
  await page.locator('#work .choice', { hasText: 'a nada' }).click();
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();
  await page.keyboard.press('Enter');
  expect((await ownTexts(page, '#work .choice')).sort()).toEqual(['frog', 'nada']);
  await page.locator('#work .choice', { hasText: 'nada' }).click();
  await expect(page.locator('#feedback .fb.miss')).toContainText('La respuesta es: frog.');
});

test('contentLang defaults to the unit language: a Spanish unit has lang es on its content and no listen block', {
  tag: '@laptop',
}, async ({ page }) => {
  await openUnit(page, [station('s', [choice('Q1', ['x', 'y'], 0), fill('Completa', 'Las ___ son sólidas.', 'rocas')])]);
  await page.evaluate(() => __exam.startStation('s'));
  await expect(page.locator('#prompt')).toHaveAttribute('lang', 'es');
  await expect(page.locator('#listen')).toBeHidden();
  await expect(page.locator('#listen-btn')).toBeHidden(); // hidden with its block
});

test('tf: key letters are the first letters of «true» / «false» (T / F in English, V / F in Spanish); equal letters fall back to V / F; 1 / 2 always work', {
  tag: '@laptop',
}, async ({ page }) => {
  const kbds = () => page.locator('#work .choices.tf kbd').allTextContents();
  const pressAndCheck = async (key, rightButton) => {
    await page.keyboard.press(key);
    await expect(page.locator(`#work .choices.tf .choice:nth-child(${rightButton})`)).toHaveClass(/right/);
  };
  const tasks = [tf('T1', true), tf('T2', false), tf('T3', true), tf('T4', false)];
  // English strings
  await openUnit(page, [enStation(tasks)], {
    unitExtra: { contentLang: 'en', strings: { true: 'True', false: 'False', kTf: 'Teclas T = True, F = False' } },
  });
  await playE(page, tasks);
  expect(await kbds()).toEqual(['T', 'F']);
  await expect(page.locator('#work .kbd-hint')).toHaveText('Teclas T = True, F = False');
  await page.keyboard.press('v'); // the Spanish key does nothing now
  await expect(page.locator('#feedback .fb')).toHaveCount(0);
  await pressAndCheck('t', 1);
  await page.keyboard.press('Enter');
  await pressAndCheck('f', 2);
  await page.keyboard.press('Enter');
  await pressAndCheck('1', 1);
  await page.keyboard.press('Enter');
  await pressAndCheck('2', 2);
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();

  // equal first letters: back to V / F
  await openUnit(page, [enStation(tasks)], { unitExtra: { strings: { true: 'Sí', false: 'Si' } } });
  await playE(page, tasks);
  expect(await kbds()).toEqual(['V', 'F']);
  await pressAndCheck('v', 1);
});

// ---- opt-in rewards: unit.practiceCoin (station answers pay less) and exam.sendOff (the red card sends the player off) ----
// Expected coins come from the parent's rule: practice pays 0.5 per right answer, the sendOff exam pays 1 per right answer only
// at the end of an exam finished without a red card (+ the first-perfect bonus of 5), through the daily budget (40 in full, then a third).

const SO_TASKS_A = [tf('SA1', true), tf('SA2', false), choice('SA3', ['x', 'y', 'z'], 2), tf('SA4', true), choice('SA5', ['x', 'y'], 1)];
const SO_TASKS_B = [tf('SB1', false), choice('SB2', ['x', 'y', 'z'], 0), tf('SB3', true)];
const SO_STATIONS = [station('a', SO_TASKS_A), station('b', SO_TASKS_B)];
const SO_N = 6; // exam: 4 + 2
const soExam = (extra = {}) => ({ perStation: { a: 4, b: 2 }, redAfter: 3, ...extra });
const openRewards = (page, { practiceCoin, exam = {} } = {}) =>
  openUnit(page, SO_STATIONS, {
    unitExtra: { exam: soExam(exam), ...(practiceCoin !== undefined ? { practiceCoin } : {}) },
  });
const rightCount = (page) => page.evaluate(() => KF.get().stats.correct);
const examData = (page) => page.evaluate((s) => KF.gameData(s).exam ?? null, SLUG);

// Plays the running exam by keys: plan[i] = true (right) / false (wrong); `each(i)` runs after the feedback of task i is up.
const playPlan = async (page, plan, each = async () => {}) => {
  for (const [i, ok] of plan.entries()) {
    await answerByKeys(page, { wrong: !ok });
    await expect(page.locator('#feedback .fb')).toBeVisible();
    await each(i);
    await page.keyboard.press('Enter');
  }
};

test('practiceCoin 0.5: a station answer puts half a coin in the round purse (every 2nd right answer = 1 coin), the perfect bonus stays 5', {
  tag: '@laptop',
}, async ({ page }) => {
  await openRewards(page, { practiceCoin: 0.5 });
  const c0 = await coins(page);
  await page.evaluate(() => __exam.startStation('a'));
  await trackRound(page);
  await answerByKeys(page);
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();
  expect(await purse(page)).toBe(0); // 0.5
  await page.keyboard.press('Enter');
  await answerByKeys(page);
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();
  expect(await purse(page)).toBe(1); // 0.5 + 0.5
  await expect(pursePill(page).locator('b')).toHaveText('+1');
  await expect(pursePill(page).locator('.kf-purse-label')).toHaveText('за матч'); // the shared header speaks the site language (uk);
  expect(await coins(page)).toBe(c0); // the wallet waits for the finish
  await page.keyboard.press('Enter');
  for (let i = 2; i < 4; i++) {
    await answerByKeys(page);
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('#finish .score-pill')).toContainText('4 / 4');
  // 4 × 0.5 in the purse + the first-perfect bonus 5, credited once
  await expectSettledOnce(page, { wallet0: c0, held: 2, credited: 7 });
  await expect(page.locator('#finish .msg')).toContainText('Has ganado 7 🪙.');
  await expect(page.locator('#finish .kf-settle')).toHaveText('+7 🪙 тепер твої!');
  await expect(pursePill(page)).toBeHidden();
  // the same station perfect again: a fresh, empty purse; no bonus, 2 coins
  const c1 = await coins(page);
  await page.evaluate(() => __exam.startStation('a'));
  expect(await openRound(page)).toMatchObject({ slug: SLUG, coins: 0, status: 'open' });
  await playRound(page);
  expect((await coins(page)) - c1).toBe(2);
});

test('practiceCoin is for stations only: the final exam (without sendOff) puts 1 coin per right answer in the purse at once', {
  tag: '@laptop',
}, async ({ page }) => {
  await openRewards(page, { practiceCoin: 0.5 });
  const c0 = await coins(page);
  await page.evaluate(() => __exam.startExam());
  await answerByKeys(page);
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();
  expect(await purse(page)).toBe(1);
  expect(await coins(page)).toBe(c0);
});

test('without practiceCoin a station answer puts 1 coin in the purse at once (default unchanged)', { tag: '@laptop' }, async ({ page }) => {
  await openRewards(page);
  const c0 = await coins(page);
  await page.evaluate(() => __exam.startStation('a'));
  await answerByKeys(page);
  await expect(page.locator('#feedback .fb.ok')).toBeVisible();
  expect(await purse(page)).toBe(1);
  expect(await coins(page)).toBe(c0);
});

test('sendOff: the exam intro warns about the red card; without sendOff it does not', { tag: '@laptop' }, async ({ page }) => {
  await openRewards(page, { exam: { sendOff: true } });
  const info = page.locator('#exam-info');
  await expect(info).toContainText(`${SO_N} preguntas`);
  await expect(info).toContainText('🟨');
  await expect(info).toContainText('🟥');
  await expect(info).toContainText('3.ª'); // redAfter 3
  await expect(info).toContainText('expulsión y sin monedas');
  await openRewards(page);
  await expect(page.locator('#exam-info')).toContainText(`${SO_N} preguntas`);
  await expect(page.locator('#exam-info')).not.toContainText('🟥');
  await expect(page.locator('#exam-info')).not.toContainText('sin monedas');
});

test('sendOff: no coin during the exam (answers still count); finished perfect = 1 per right answer + the first-perfect bonus, once', {
  tag: '@laptop',
}, async ({ page }) => {
  await openRewards(page, { exam: { sendOff: true } });
  const c0 = await coins(page);
  const r0 = await rightCount(page);
  await page.evaluate(() => __exam.startExam());
  expect(await page.evaluate(() => __exam.session.tasks.length)).toBe(SO_N);
  await playPlan(page, Array(SO_N).fill(true), async (i) => {
    expect(await coins(page), `coins after answer ${i + 1}`).toBe(c0);
    expect(await rightCount(page), `right answers counted after answer ${i + 1}`).toBe(r0 + i + 1);
  });
  await expect(page.locator('#finish')).toBeVisible();
  await expect(page.locator('#finish')).not.toHaveAttribute('data-sendoff', /./);
  await expect(page.locator('#finish .score-pill')).toContainText(`${SO_N} / ${SO_N}`);
  expect((await coins(page)) - c0).toBe(SO_N + 5);
  await expect(page.locator('#finish .msg')).toContainText(`Has ganado ${SO_N + 5} 🪙.`);
  expect(await examData(page)).toMatchObject({ n: 10 });
  // a second perfect exam: the right answers again, no bonus
  const c1 = await coins(page);
  await page.evaluate(() => __exam.startExam());
  await playPlan(page, Array(SO_N).fill(true));
  await expect(page.locator('#finish')).toBeVisible();
  expect((await coins(page)) - c1).toBe(SO_N);
});

test('sendOff: yellow cards say how many are left before the red; finished with 2 misses = the right answers paid, no bonus', {
  tag: '@laptop',
}, async ({ page }) => {
  await openRewards(page, { exam: { sendOff: true } });
  const c0 = await coins(page);
  await page.evaluate(() => __exam.startExam());
  const ref = page.locator('#feedback .ref');
  await playPlan(page, [false, true, false, true, true, true], async (i) => {
    if (i === 0) {
      await expect(ref.locator('.ref-card.y')).toBeVisible();
      await expect(ref).toContainText('¡Tarjeta amarilla!');
      await expect(ref).toContainText('¡Cuidado! Te quedan 2.');
      await expect(ref).not.toContainText('No pasa nada');
    }
    if (i === 2) {
      await expect(ref.locator('.ref-card.y')).toBeVisible();
      await expect(ref).toContainText('¡Cuidado! Te quedan 1.');
    }
    expect(await coins(page)).toBe(c0);
  });
  await expect(page.locator('#finish')).toBeVisible();
  await expect(page.locator('#finish')).not.toHaveAttribute('data-sendoff', /./);
  await expect(page.locator('#finish .score-pill')).toContainText(`4 / ${SO_N}`);
  expect((await coins(page)) - c0).toBe(4);
  expect(await examData(page)).toMatchObject({ nota: '6,7' }); // 4/6
});

test('sendOff: the end-of-exam pay goes through the daily budget (after 40 coins of this game today: a third)', { tag: '@laptop' }, async ({
  page,
}) => {
  await openRewards(page, { exam: { sendOff: true } });
  expect(await spendBudget(page, SLUG, 40)).toBe(40);
  const c0 = await coins(page);
  await page.evaluate(() => __exam.startExam());
  await trackRound(page);
  await playPlan(page, Array(SO_N).fill(true));
  await expect(page.locator('#finish')).toBeVisible();
  // budget units 40 → 40 + 6 + 5 = 51: paid floor(40 + 11 / 3) − 40 = 3; the purse showed the 6 answers at a third: 2
  await expectSettledOnce(page, { wallet0: c0, held: 2, credited: 3 });
  expect(await budgetUnits(page, SLUG)).toBe(51);
});

test('sendOff: the red card sends the player off — no coins, the nota over the whole exam, no exam record; «Otra vez» starts clean', async ({
  page,
  tap,
}) => {
  await openRewards(page, { exam: { sendOff: true } });
  const c0 = await coins(page);
  await page.evaluate(() => __exam.startExam());
  // right, right, then three misses: the 3rd is the red card at task 5 of 6
  for (const [i, ok] of [true, true, false, false, false].entries()) {
    await answerByKeys(page, { wrong: !ok });
    await expect(page.locator('#feedback .fb')).toBeVisible();
    expect(await coins(page)).toBe(c0);
    if (i === 1) expect(await purse(page), 'two right answers wait in the purse').toBe(2);
    if (i < 4) await page.keyboard.press('Enter');
  }
  await expect(page.locator('#feedback .ref-card.r')).toBeVisible();
  await expect(page.locator('#feedback .ref')).toContainText('¡Tarjeta roja!');
  await expect(page.locator('#cards i')).toHaveCount(3);
  await page.keyboard.press('Enter');
  const fin = page.locator('#finish');
  await expect(fin).toBeVisible();
  await expect(fin).toHaveAttribute('data-sendoff', '1');
  await expect(fin.locator('h1')).toHaveText('¡Expulsado! 🟥');
  await expect(fin.locator('.msg')).toContainText('Con 3 fallos el árbitro te saca del campo');
  await expect(fin.locator('.msg')).toContainText('no hay monedas');
  await expect(fin.locator('.actions .btn')).toHaveText(['Otra vez', 'A las estaciones']);
  await expect(fin.locator('.actions .btn').first()).toBeFocused();
  expect(await coins(page)).toBe(c0);
  // the purse is lost with the send-off, and its coins used none of today's budget
  expect(await openRound(page)).toBeNull();
  expect(await budgetUnits(page, SLUG)).toBe(0);
  await expect(fin.locator('.kf-settle')).toHaveCount(0);
  // nota over the full exam: 2 of 6 → 3 (not 2 of the 5 played → 4)
  expect(await record(page, SLUG)).toMatchObject({ plays: 1, best: 3, max: 10 });
  expect(await examData(page)).toBeNull();

  // «Otra vez»: a new exam from the first task with no cards; finished with 2 misses it is a normal finish again
  await tap(fin.locator('.actions .btn').first());
  await expect(page.locator('#play')).toBeVisible();
  expect(await page.evaluate(() => ({ m: __exam.session.mode, i: __exam.session.index, c: __exam.session.cards }))).toEqual({
    m: 'exam',
    i: 0,
    c: 0,
  });
  expect(await openRound(page)).toMatchObject({ coins: 0, status: 'open' });
  await expect(page.locator('#cards i')).toHaveCount(0);
  await playPlan(page, [true, false, true, false, true, true]);
  await expect(fin).toBeVisible();
  await expect(fin).not.toHaveAttribute('data-sendoff', /./);
  await expect(fin.locator('h1')).toHaveCount(0);
  expect((await coins(page)) - c0).toBe(4);
  expect(await examData(page)).toMatchObject({ nota: '6,7' });
});

test('sendOff: the record of a finished exam is not touched by a later send-off; «A las estaciones» goes to the hub', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await openRewards(page, { exam: { sendOff: true } });
  await page.evaluate(() => __exam.startExam());
  await playPlan(page, [true, true, true, true, false, true]);
  await expect(page.locator('#finish')).toBeVisible();
  const best = await examData(page);
  expect(best).toMatchObject({ nota: '8,3' }); // 5/6
  await page.evaluate(() => __exam.startExam());
  await playPlan(page, [false, false, false]);
  await expect(page.locator('#finish')).toHaveAttribute('data-sendoff', '1');
  expect(await examData(page)).toEqual(best);
  await tap(page.locator('#finish .actions .btn').last());
  await expect(page.locator('#hub')).toBeVisible();
});

test('without sendOff the red card changes nothing: coins into the purse at once, «No pasa nada», the restart button, the exam goes on to its end', {
  tag: '@laptop',
}, async ({ page }) => {
  await openRewards(page);
  const c0 = await coins(page);
  await page.evaluate(() => __exam.startExam());
  await playPlan(page, [false, false, false, true, true, true], async (i) => {
    const ref = page.locator('#feedback .ref');
    if (i === 0) await expect(ref).toContainText('No pasa nada. ¡Sigue jugando!');
    if (i === 2) {
      await expect(ref.locator('.ref-card.r')).toBeVisible();
      await expect(ref).toContainText('Llevas varios fallos, pero el examen sigue.');
      await expect(page.locator('#feedback .fb-actions .btn')).toHaveCount(2); // «Siguiente» + «Empezar de nuevo»
    }
    if (i === 3) {
      expect(await purse(page)).toBe(1);
      expect(await coins(page)).toBe(c0);
    }
  });
  await expect(page.locator('#finish')).toBeVisible();
  await expect(page.locator('#finish')).not.toHaveAttribute('data-sendoff', /./);
  await expect(page.locator('#finish .score-pill')).toContainText(`3 / ${SO_N}`);
  expect((await coins(page)) - c0).toBe(3);
  expect(await openRound(page)).toBeNull();
  expect(await examData(page)).toMatchObject({ nota: '5,0' });
});

test('without sendOff, «Empezar de nuevo» on the red card with coins in the purse asks first: stay keeps the round, leave restarts with an empty purse', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await openRewards(page);
  const c0 = await coins(page);
  await page.evaluate(() => __exam.startExam());
  await playUpTo(page, [true, false, false, false]); // 1 coin in the purse, the 3rd miss is red
  await expect(page.locator('#feedback .ref-card.r')).toBeVisible();
  const restart = page.locator('#feedback .fb-actions .btn').nth(1);
  await expect(restart).toHaveText('Empezar de nuevo ↺');
  await tap(restart);
  const dlg = leaveDialog(page);
  await expect(dlg).toHaveJSProperty('open', true);
  await expect(dlg.locator('h2')).toHaveText('Вийти з матчу?'); // shared dialog: site language;
  await expect(dlg.locator('p')).toHaveText('Якщо вийдеш зараз, монети цього матчу не зарахуються.');
  await expect(dlg.locator('.kf-leave-stake')).toHaveText('+1 🪙');
  await expect(dlg.locator('[data-no]')).toBeFocused(); // «Грати далі ⚽» is the default
  await tap(dlg.locator('[data-no]'));
  await expect(dlg).toHaveJSProperty('open', false);
  expect(await page.evaluate(() => __exam.session.index)).toBe(3); // the same exam, still on the red card
  expect(await purse(page)).toBe(1);

  await tap(restart);
  await tap(dlg.locator('[data-yes]'));
  await expect.poll(() => page.evaluate(() => __exam.session.index)).toBe(0);
  await expect(page.locator('#cards i')).toHaveCount(0);
  expect(await openRound(page)).toMatchObject({ coins: 0, status: 'open' });
  expect(await coins(page)).toBe(c0);
});

// ---- exam.var (only with sendOff): once per exam, the red card can be cancelled for `var` coins (KF.spendCoins) ----
// Expected values from the parent's contract: the button «📺 VAR: anular la roja (2 🪙)» (#var-btn) next to «Siguiente», key A,
// disabled with «Necesitas 2 🪙» under 2 coins; used = cards back to redAfter − 1 and the exam goes on; the next red = send-off, no VAR.

const VAR_LABEL = '📺 VAR: anular la roja (2 🪙)';
const openVar = (page, exam = { sendOff: true, var: 2 }) => openRewards(page, { exam });
// Plays the plan by keys and stops on the feedback of its last answer (no Enter after it).
const playUpTo = async (page, plan) => {
  for (const [i, ok] of plan.entries()) {
    await answerByKeys(page, { wrong: !ok });
    await expect(page.locator('#feedback .fb')).toBeVisible();
    if (i < plan.length - 1) await page.keyboard.press('Enter');
  }
};
const tap0 = (page, sel) => page.locator(sel).first().click();
const RED_PLAN = [true, false, false, false]; // the 3rd mistake (redAfter 3) is the red card, at task 4 of 6

test('VAR: the red card offers the button next to «Siguiente»; used, it costs 2 coins, cancels the red and the exam goes on to a paid end', async ({
  page,
  tap,
}) => {
  await openVar(page);
  const c0 = await coins(page);
  await page.evaluate(() => __exam.startExam());
  await playUpTo(page, RED_PLAN);
  await expect(page.locator('#feedback .ref-card.r')).toBeVisible();
  const actions = page.locator('#feedback .fb-actions');
  await expect(actions.locator('.btn').first()).toHaveText('Siguiente →');
  await expect(actions.locator('#var-btn')).toHaveText(VAR_LABEL);
  await expect(actions.locator('#var-btn')).toBeEnabled();
  await expect(page.locator('#var-note')).toHaveCount(0);
  await tap(page.locator('#var-btn'));
  expect((await coins(page)) - c0).toBe(-2);
  await expect(page.locator('#var-btn')).toHaveCount(0);
  await expect(page.locator('#feedback .ref-card.y')).toBeVisible();
  await expect(page.locator('#feedback .ref-card.r')).toHaveCount(0);
  await expect(page.locator('#feedback .ref')).toContainText('roja anulada');
  await expect(page.locator('#cards i')).toHaveCount(2);
  expect(await page.evaluate(() => __exam.session.cards)).toBe(2);
  // «Siguiente»: the next task, not the send-off
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  expect(await page.evaluate(() => __exam.session.index)).toBe(4);
  await playPlan(page, [true, true]);
  await expect(page.locator('#finish')).toBeVisible();
  await expect(page.locator('#finish')).not.toHaveAttribute('data-sendoff', /./);
  await expect(page.locator('#finish .score-pill')).toContainText(`3 / ${SO_N}`);
  // the exam pay is unchanged: 3 right answers, paid at the end; minus the 2 of the VAR
  expect((await coins(page)) - c0).toBe(1);
  expect(await examData(page)).toMatchObject({ nota: '5,0' });
});

test('VAR: once per exam — the next mistake after a VAR is a red card without the button, «Siguiente» sends off', {
  tag: '@laptop',
}, async ({ page }) => {
  await openVar(page);
  const c0 = await coins(page);
  await page.evaluate(() => __exam.startExam());
  await playUpTo(page, RED_PLAN);
  await page.keyboard.press('a');
  expect((await coins(page)) - c0).toBe(-2);
  await page.keyboard.press('Enter');
  await answerByKeys(page, { wrong: true });
  await expect(page.locator('#feedback .ref-card.r')).toBeVisible();
  await expect(page.locator('#var-btn')).toHaveCount(0);
  await page.keyboard.press('a'); // nothing to cancel any more
  expect((await coins(page)) - c0).toBe(-2);
  await page.keyboard.press('Enter');
  await expect(page.locator('#finish')).toHaveAttribute('data-sendoff', '1');
  expect((await coins(page)) - c0).toBe(-2);
  expect(await examData(page)).toBeNull();
  // a new exam: the VAR is there again
  await tap0(page, '#finish .actions .btn');
  await playUpTo(page, RED_PLAN);
  await expect(page.locator('#var-btn')).toBeEnabled();
});
test('VAR not used: «Siguiente» (Enter) is the send-off as before, no coin spent', { tag: '@laptop' }, async ({ page }) => {
  await openVar(page);
  const c0 = await coins(page);
  await page.evaluate(() => __exam.startExam());
  await playUpTo(page, RED_PLAN);
  await expect(page.locator('#var-btn')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('#finish')).toHaveAttribute('data-sendoff', '1');
  expect(await coins(page)).toBe(c0);
});

test('VAR by keys: A uses it only on the red card (not on a yellow one); Enter then goes on', { tag: '@laptop' }, async ({ page }) => {
  await openVar(page);
  const c0 = await coins(page);
  await page.evaluate(() => __exam.startExam());
  await playUpTo(page, [false]); // a yellow card
  await page.keyboard.press('a');
  expect(await coins(page)).toBe(c0);
  await expect(page.locator('#feedback .ref-card.y')).toBeVisible();
  await page.keyboard.press('Enter');
  await playUpTo(page, [false, false]); // 3rd mistake: red
  await expect(page.locator('#var-btn')).toBeVisible();
  await page.keyboard.press('a');
  expect((await coins(page)) - c0).toBe(-2);
  await expect(page.locator('#var-btn')).toHaveCount(0);
  await expect(page.locator('#feedback .fb-actions .btn').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
  expect(await page.evaluate(() => __exam.session.index)).toBe(3);
});

test('VAR with fewer than 2 coins: the button is disabled with «Necesitas 2 🪙»; A and a click do nothing; exactly 2 coins is enough', {
  tag: '@laptop',
}, async ({ page }) => {
  await openVar(page);
  await page.evaluate(() => KF.spendCoins(KF.get().coins - 1));
  expect(await coins(page)).toBe(1);
  await page.evaluate(() => __exam.startExam());
  await playUpTo(page, RED_PLAN);
  await expect(page.locator('#var-btn')).toBeDisabled();
  await expect(page.locator('#var-btn')).toHaveText(VAR_LABEL);
  await expect(page.locator('#var-note')).toHaveText('Necesitas 2 🪙');
  await page.keyboard.press('a');
  await page.locator('#var-btn').click({ force: true });
  expect(await coins(page)).toBe(1);
  await expect(page.locator('#feedback .ref-card.r')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('#finish')).toHaveAttribute('data-sendoff', '1');

  // exactly 2 coins: enabled, and the VAR leaves 0
  await page.evaluate(() => KF.addCoins(1));
  expect(await coins(page)).toBe(2);
  await page.evaluate(() => __exam.startExam());
  await playUpTo(page, RED_PLAN);
  await expect(page.locator('#var-btn')).toBeEnabled();
  await expect(page.locator('#var-note')).toHaveCount(0);
  await page.keyboard.press('a');
  expect(await coins(page)).toBe(0);
  await page.keyboard.press('Enter');
  await expect(page.locator('#play')).toBeVisible();
});

test('VAR pays from the wallet only: 1 coin in the wallet + 1 in the purse is not enough; the purse stays as it was', {
  tag: '@laptop',
}, async ({ page }) => {
  await openVar(page);
  await page.evaluate(() => KF.spendCoins(KF.get().coins - 1));
  await page.evaluate(() => __exam.startExam());
  await playUpTo(page, RED_PLAN); // the right answer waits in the purse
  expect(await purse(page)).toBe(1);
  expect(await coins(page)).toBe(1);
  await expect(page.locator('#var-btn')).toBeDisabled();
  await expect(page.locator('#var-note')).toHaveText('Necesitas 2 🪙');
  await page.keyboard.press('a');
  await page.locator('#var-btn').click({ force: true });
  expect(await coins(page)).toBe(1);
  expect(await purse(page)).toBe(1);
  await expect(page.locator('#feedback .ref-card.r')).toBeVisible();
  expect(await page.evaluate(() => __exam.session.cards)).toBe(3);
});

test('no VAR: without exam.var, with var 0, or with var but without sendOff (the red card then changes nothing)', {
  tag: '@laptop',
}, async ({ page }) => {
  for (const exam of [{ sendOff: true }, { sendOff: true, var: 0 }, { var: 2 }]) {
    await openVar(page, exam);
    await page.evaluate(() => __exam.startExam());
    await playUpTo(page, RED_PLAN);
    await expect(page.locator('#feedback .ref-card.r'), JSON.stringify(exam)).toBeVisible();
    await expect(page.locator('#var-btn'), JSON.stringify(exam)).toHaveCount(0);
    const before = await coins(page);
    await page.keyboard.press('a');
    expect(await coins(page), JSON.stringify(exam)).toBe(before);
    await page.keyboard.press('Enter');
    if (exam.sendOff) await expect(page.locator('#finish')).toHaveAttribute('data-sendoff', '1');
    else await expect(page.locator('#play')).toBeVisible();
  }
});

// The contract's wording of the cancelled-card title: «VAR: ¡roja anulada!».
test('VAR: the cancelled card says «VAR: ¡roja anulada!»', { tag: '@laptop' }, async ({ page }) => {
  await openVar(page);
  await page.evaluate(() => __exam.startExam());
  await playUpTo(page, RED_PLAN);
  await page.keyboard.press('a');
  await expect(page.locator('#feedback .ref .fb-title')).toHaveText('VAR: ¡roja anulada!');
});
