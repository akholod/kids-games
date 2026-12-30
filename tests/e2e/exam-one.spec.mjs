// One task of any exam unit outside its unit's page: KFExam.renderOne (shared/exam/exam.js, task KG-12). A stub page loads the content and
// the drawings of all ten units and shows tasks one after another in one root. Expected texts and answers are written here by hand.
// Proving red: KF_E2E_SWAP='shared/exam/exam.js=/tmp/x.js' (helpers.mjs).
import { test, expect, open } from './helpers.mjs';
import { examPlayer, unitPage } from './drivers.mjs';

// slug → globals of its content and drawings, language of its tasks, texts of its own (scoreIcon, cardsLabel)
const UNITS = {
  'sociales-planeta': { content: 'SP_CONTENT', art: 'SPArt', lang: 'es', icon: '⚽', cards: 'Tarjetas' },
  'naturales-entorno': { content: 'CN_CONTENT', art: 'CNArt', lang: 'es', icon: '⚽', cards: 'Tarjetas' },
  'lengua-mundo': { content: 'LE_CONTENT', art: 'LEArt', lang: 'es', icon: '⚽', cards: 'Tarjetas' },
  'lengua-poemas': { content: 'LP_CONTENT', art: 'LPArt', lang: 'es', icon: '⚽', cards: 'Tarjetas' },
  'sociales-clima': { content: 'SC_CONTENT', art: 'SCArt', lang: 'es', icon: '🎈', cards: 'Nubes' },
  'naturales-animales': { content: 'NA_CONTENT', art: 'NAArt', lang: 'es', icon: '📸', cards: 'Baches' },
  'cultura-asturiana': { content: 'CA_CONTENT', art: 'CAArt', lang: 'es', icon: '⚽', cards: 'Tarjetas' },
  religion: { content: 'RE_CONTENT', art: 'REArt', lang: 'es', icon: '🕊️', cards: 'Olas' },
  'english-animals': { content: 'EA_CONTENT', art: 'EAArt', lang: 'en', icon: '⚽', cards: 'Tarjetas' },
  'english-bedroom': { content: 'EB_CONTENT', art: 'EBArt', lang: 'en', icon: '⚽', cards: 'Tarjetas' },
};

const URL = '/games/exam-one-test/';
const script = (src) => `<script src="${src}"></script>`;
const SHARED = ['site', 'cards', 'kf', 'sfx', 'kf-ui', 'audio', 'kf-game', 'exam/exam', 'exam/types'];
const HTML = `<!doctype html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>one</title><link rel="stylesheet" href="../../shared/kf.css"><link rel="stylesheet" href="../../shared/exam/exam.css"></head>
<body><main class="kf-main"><div class="kf-panel" id="root"></div></main>
${SHARED.map((name) => script(`../../shared/${name}.js`)).join('')}${script('../sociales-planeta/maps.js')}${script('../english-bedroom/rooms.js')}
${Object.keys(UNITS)
  .map((slug) => script(`../${slug}/content.js`) + script(`../${slug}/art.js`))
  .join('')}</body></html>`;

// window.__show(task, slug, artOf?) renders like a page of its own would; window.__one has the shape examPlayer (drivers.mjs) reads.
const openStub = async (page) => {
  await page.route(`**${URL}*`, (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: HTML }));
  await open(page, URL);
  await page.evaluate((units) => {
    window.__units = units;
    // the strokes of a drawing (its ids are new every time)
    window.__strokes = (svg) => [...svg.querySelectorAll('path')].map((p) => p.getAttribute('d'));
    window.__calls = []; // every resolve of every task: [slug, correct, info]
    window.__show = (slug, task) => {
      const session = { task, answered: false };
      const one = KFExam.renderOne(document.getElementById('root'), {
        unit: window[units[slug].content],
        art: window[units[slug].art],
        task,
        resolve: (...answer) => {
          session.answered = true;
          window.__calls.push([slug, ...answer]);
        },
      });
      window.__one = { one, session };
      if (one) one.el.querySelector('.work').id = 'work'; // for examPlayer
      return one;
    };
  }, UNITS);
};

const player = examPlayer('__one');
const calls = (page) => page.evaluate(() => window.__calls);
const destroy = (page) => page.evaluate(() => window.__one.one.destroy());

// Shows the task of the unit's content with this type and `has` in it.
const show = (page, { unit, type, has }) =>
  page.evaluate(
    ([slug, t, text]) => {
      const task = window[window.__units[slug].content].stations
        .flatMap((s) => s.tasks)
        .find((x) => x.type === t && !x.listen && JSON.stringify(x).includes(text));
      if (!task) throw new Error(`no ${t} task with «${text}» in ${slug}`);
      if (!window.__show(slug, task)) throw new Error(`renderOne gave null for «${text}»`);
    },
    [unit, type, has],
  );

// Everything a task could write: the progress (coins, answers, day log), an open round, the mistake logs, the storages.
const written = (page) =>
  page.evaluate(() =>
    JSON.stringify([
      KF.get(),
      KF.round(),
      Object.keys(window.__units).map((slug) => KF.mistakes(slug)),
      { ...localStorage },
      { ...sessionStorage },
    ]),
  );

// Listeners on document and window that a task may add, by type (Chrome's own list: it also knows those removed by a signal).
// Only of the site's own scripts: Playwright listens on the window too.
const LISTENED = ['keydown', 'keyup', 'pointermove', 'pointerup', 'resize'];
const listeners = async (page) => {
  const cdp = await page.context().newCDPSession(page);
  const out = [];
  const own = new Set();
  cdp.on('Debugger.scriptParsed', (s) => s.url.includes('/shared/') && own.add(s.scriptId));
  await cdp.send('Debugger.enable');
  for (const target of ['document', 'window']) {
    const { result } = await cdp.send('Runtime.evaluate', { expression: target });
    const got = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId });
    out.push(...got.listeners.filter((l) => own.has(l.scriptId)).map((l) => `${target} ${l.type}`));
  }
  await cdp.detach();
  return out.filter((l) => LISTENED.includes(l.split(' ')[1])).sort();
};

const work = (page, selector) => page.locator(`.exam-one .work ${selector}`);
// Text of a button without its key hint and its icon.
const byText = (page, selector, text) => {
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return work(page, selector).filter({ hasText: new RegExp(`${escaped}$`) });
};

// ---------- wrong answers: the task ends with resolve(false) ----------
const tiles = async (page, tap, word) => {
  for (const letter of word)
    await tap(
      page
        .locator('.fill-tile:not([disabled])')
        .filter({ hasText: new RegExp(`^${letter}$`) })
        .first(),
    );
  await tap(work(page, '.fill-check'));
};
const inOrder = async (page, tap, items) => {
  for (const text of items) await tap(work(page, '.ord-card').filter({ has: page.getByText(text, { exact: true }) }));
  await tap(work(page, '.ord-actions .btn-dark'));
};

const TYPES = {
  choice: [
    {
      unit: 'sociales-planeta',
      has: '¿Qué capa es la capa de aire que rodea la Tierra?',
      q: '¿Qué capa es la capa de aire que rodea la Tierra?',
      art: 'layers',
      answer: 'La atmósfera',
      wrong: (page, tap) => tap(byText(page, '.choice', 'La geosfera')),
    },
    {
      unit: 'english-animals',
      has: '"key":"scorpion"',
      q: 'Look and choose.',
      art: 'scorpion',
      answer: 'scorpion',
      wrong: (page, tap) => tap(byText(page, '.choice', 'lizard')),
    },
  ],
  tf: [
    {
      unit: 'lengua-poemas',
      has: 'Los verbos terminados en -bir',
      q: 'Los verbos terminados en -bir, como subir, se escriben con v.',
      answer: 'Falso',
      wrong: (page, tap) => tap(byText(page, '.choice', 'Verdadero')),
    },
    {
      unit: 'english-bedroom',
      has: '"passage":"It’s a bed."',
      q: 'Look and read. True or false?',
      passage: 'It’s a bed.',
      art: 'bed',
      answer: 'True',
      wrong: (page, tap) => tap(byText(page, '.choice', 'False')),
    },
  ],
  sort: [
    {
      unit: 'naturales-entorno',
      has: '¿Es un ser vivo o forma parte del medio físico?',
      q: '¿Es un ser vivo o forma parte del medio físico?',
      bins: ['Ser vivo', 'Medio físico'],
    },
    {
      unit: 'naturales-animales',
      has: '¿Qué come cada animal?',
      q: '¿Qué come cada animal?',
      bins: ['Herbívoros', 'Carnívoros', 'Omnívoros'],
    },
  ],
  order: [
    {
      unit: 'sociales-planeta',
      has: 'Ordena las etapas del ciclo del agua',
      q: 'Ordena las etapas del ciclo del agua. Empieza por el agua del mar que se calienta con el sol.',
      art: 'water-cycle',
      wrong: async (page, tap) => {
        await inOrder(page, tap, ['Precipitación', 'Evaporación', 'Condensación']);
        await inOrder(page, tap, ['Precipitación', 'Evaporación', 'Condensación']);
      },
    },
    {
      unit: 'english-bedroom',
      has: '["This","is","my","speaker."]',
      q: 'Look and make the sentence.',
      art: 'speaker',
      wrong: async (page, tap) => {
        await inOrder(page, tap, ['speaker.', 'This', 'is', 'my']);
        await inOrder(page, tap, ['speaker.', 'This', 'is', 'my']);
      },
    },
  ],
  pairs: [
    {
      unit: 'naturales-animales',
      has: 'Une cada animal con lo que usa para comer.',
      q: 'Une cada animal con lo que usa para comer.',
      miss: ['el buitre', 'Pinzas'],
    },
    {
      unit: 'english-animals',
      has: '["butterfly","mariposa"]',
      q: 'Match the English and the Spanish words.',
      miss: ['frog', 'mariposa'],
    },
  ],
  label: [
    {
      unit: 'sociales-clima',
      has: '"id":"capricornio"',
      q: 'Pon cada nombre en su línea imaginaria.',
      scene: 'globo',
      miss: ['Ecuador', 'artico'],
    },
    {
      unit: 'religion',
      has: '"scene":"belen"',
      q: 'Pon cada nombre en su sitio del belén.',
      scene: 'belen',
      miss: ['José', 'angel'],
    },
  ],
  fill: [
    {
      unit: 'cultura-asturiana',
      has: '"answer":"hogaza"',
      q: 'Completa la frase.',
      answer: 'hogaza',
      wrong: async (page, tap) => {
        await tiles(page, tap, 'ohgaza');
        await tiles(page, tap, 'oh'); // the four right letters stay
      },
    },
    {
      unit: 'english-animals',
      has: '"answer":"scorpion"',
      q: 'Look and write.',
      answer: 'scorpion',
      wrong: async (page, tap) => {
        await tiles(page, tap, 'csorpion');
        await tiles(page, tap, 'cs');
      },
    },
  ],
  pick: [
    {
      unit: 'lengua-mundo',
      has: '[lucía]',
      q: 'Toca las palabras que deben llevar mayúscula.',
      answer: 'ayer, lucía, hugo, retiro',
      trap: 'lunes',
    },
    {
      unit: 'religion',
      has: 'Dios eligió a [Noé]',
      q: 'Toca el nombre del elegido y cómo era.',
      answer: 'Noé, bueno, justo',
      trap: 'hombre',
    },
  ],
};

// Two misses on the first card / pair / label (the engine then puts it itself), the rest right.
const missThenFinish = {
  sort: async (page, tap, task) => {
    const chip = await work(page, '.chip[aria-pressed=true]').textContent();
    const right = await page.evaluate((text) => {
      const { items, bins } = window.__one.session.task;
      return bins.findIndex((b) => b.id === items.find((it) => text.endsWith(it.text)).bin);
    }, chip);
    const wrong = right === 0 ? 1 : 0;
    await tap(work(page, '.bin').nth(wrong));
    await tap(work(page, '.bin').nth(wrong));
    await expect(work(page, '.fixed'), `${task.unit}: the card went to its box`).toHaveCount(1);
    await player.answerTask(page, tap);
  },
  pairs: async (page, tap, { miss }) => {
    for (let i = 0; i < 2; i++) {
      await tap(byText(page, '.col:first-child .pr', miss[0]));
      await tap(byText(page, '.col:last-child .pr', miss[1]));
    }
    const pairs = await page.evaluate(() => window.__one.session.task.pairs);
    for (const [left, right] of pairs) {
      if (left === miss[0]) continue;
      await tap(byText(page, '.col:first-child .pr', left));
      await tap(byText(page, '.col:last-child .pr', right));
    }
  },
  label: async (page, tap, { miss }) => {
    for (let i = 0; i < 2; i++) {
      await tap(byText(page, '.chip', miss[0]));
      await tap(work(page, `.slot[data-spot="${miss[1]}"]`));
    }
    await player.answerTask(page, tap);
  },
  pick: async (page, tap, { trap }) => {
    for (let i = 0; i < 2; i++) {
      await tap(page.getByRole('button', { name: trap, exact: true }));
      await tap(work(page, '.pick-check'));
    }
  },
};

const expectDrawn = async (page, type, task) => {
  const { lang } = UNITS[task.unit];
  await expect(page.locator('#root > .exam-one'), 'one task on the page').toHaveCount(1);
  await expect(page.locator('.exam-one .prompt-text')).toHaveText(task.q);
  await expect(page.locator('.exam-one .prompt-text')).toHaveAttribute('lang', lang);
  expect(await page.evaluate(() => window.__one.one.lang)).toBe(lang);
  if (task.passage) await expect(page.locator('.exam-one .passage')).toHaveText(task.passage);
  else await expect(page.locator('.exam-one .passage')).toBeHidden();
  if (type === 'tf') await expect(work(page, '.kbd-hint')).toHaveText(lang === 'en' ? /T = True, F = False/ : /V = verdadero, F = falso/);
  if (task.bins) for (const [i, bin] of task.bins.entries()) await expect(work(page, '.bin').nth(i)).toContainText(bin);
  if (task.art || task.scene) {
    const box = work(page, task.art ? '.art > svg' : '.scene > svg');
    await expect(box).toBeVisible();
    const own = await page.evaluate(
      ([name, art, scene]) => window.__strokes(art ? window[name].art(art) : window[name].scene(scene).el),
      [UNITS[task.unit].art, task.art, task.scene],
    );
    expect(own.length, 'the unit has the drawing').toBeGreaterThan(0);
    expect(await box.evaluate((svg) => window.__strokes(svg)), 'the drawing of this unit').toEqual(own);
  }
};

test.describe('a task of one unit, then the same type of another', () => {
  for (const [type, pair] of Object.entries(TYPES)) {
    test(`${type}: ${pair[0].unit}, ${pair[1].unit}`, async ({ page, tap, hasTouch }) => {
      await openStub(page);
      const before = await written(page);
      // right A (taps), right B (keys; taps on the phone), wrong A, wrong B
      for (const wrong of [false, true]) {
        for (const [i, task] of pair.entries()) {
          const had = (await calls(page)).length;
          await show(page, { ...task, type });
          await expectDrawn(page, type, task);
          expect(await calls(page), 'nothing is answered yet').toHaveLength(had);
          if (!wrong) await player.answerTask(page, tap, { keyboard: i === 1 && !hasTouch });
          else if (task.wrong) await task.wrong(page, tap);
          else await missThenFinish[type](page, tap, task);
          for (const key of ['1', '2', 'v', 'f', 't', 'a', 'Enter']) await page.keyboard.press(key); // the answer is given: nothing more
          const all = await calls(page);
          expect(all, 'one answer').toHaveLength(had + 1);
          expect(all[had].slice(0, 2)).toEqual([task.unit, !wrong]);
          if (wrong && task.answer) expect(all[had][2].answer).toBe(task.answer);
          await expect(page.locator('.feedback, .fb, .toast, dialog[open]'), 'no feedback').toHaveCount(0);
          await destroy(page);
          await expect(page.locator('#root > *')).toHaveCount(0);
        }
      }
      expect(await written(page), 'nothing is written').toBe(before);
    });
  }
});

test('every generic task of the ten units can be shown; own types and listening tasks cannot', { tag: '@laptop' }, async ({
  page,
  hasTouch,
}) => {
  if (!hasTouch) await page.setViewportSize({ width: 1366, height: 657 });
  await openStub(page);
  const { shown, refused, problems } = await page.evaluate((laptop) => {
    const generic = ['choice', 'tf', 'sort', 'order', 'pairs', 'label', 'fill', 'pick'];
    const root = document.getElementById('root');
    const doc = document.documentElement;
    const out = { shown: {}, refused: {}, problems: [] };
    for (const [slug, unit] of Object.entries(window.__units)) {
      out.shown[slug] = 0;
      out.refused[slug] = 0;
      for (const station of window[unit.content].stations)
        for (const [i, task] of station.tasks.entries()) {
          const bad = (what) => out.problems.push(`${slug}/${station.id}[${i}] ${task.type}: ${what}`);
          let one = null;
          try {
            one = window.__show(slug, task);
          } catch (e) {
            bad(e.message);
            root.replaceChildren();
            continue;
          }
          if (!generic.includes(task.type) || task.listen) {
            out.refused[slug]++;
            if (one || root.childNodes.length) bad('should be null and add nothing');
            one?.destroy();
            continue;
          }
          if (!one) {
            bad('null');
            continue;
          }
          out.shown[slug]++;
          const box = root.firstElementChild;
          if (box !== one.el || root.childNodes.length !== 1) bad('its box is not in the root');
          if (box.querySelector('.prompt-text').textContent !== task.q) bad('question');
          if (box.querySelector('.passage').hidden !== !task.passage) bad('passage');
          if (box.querySelectorAll('.work button').length < 2) bad('nothing to answer with');
          for (const el of box.querySelectorAll('.prompt-text, .passage, .work [lang]')) if (el.lang !== unit.lang) bad(`lang ${el.lang}`);
          if (task.art && !box.querySelector('.work .art svg')) bad(`no picture «${task.art}»`);
          if (task.type === 'label' && box.querySelectorAll('.slot').length !== task.labels.length) bad('slots');
          const wide = doc.scrollWidth - innerWidth;
          if (wide > 0) bad(`${wide}px wider than the screen`);
          const high = doc.scrollHeight - innerHeight;
          if (laptop && high > 0) bad(`${high}px higher than the screen`);
          one.destroy();
          if (root.childNodes.length) bad('left something behind');
        }
    }
    return out;
  }, !hasTouch);
  expect(problems).toEqual([]);
  for (const slug of Object.keys(UNITS)) expect(shown[slug], `${slug}: tasks shown`).toBeGreaterThan(40);
  expect(refused['sociales-planeta'], 'own types are met').toBeGreaterThan(0);
  expect(refused['english-animals'], 'listening tasks are met').toBeGreaterThan(0);
  expect(await calls(page), 'showing is not answering').toEqual([]);
});

test('a scene fits the height that the page leaves for it', { tag: '@laptop' }, async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'a phone scrolls');
  await page.setViewportSize({ width: 1366, height: 657 });
  await openStub(page);
  // the same task under a page header of this height
  const under = async (header) => {
    await page.evaluate((px) => {
      document.getElementById('header')?.remove();
      document.querySelector('main').insertAdjacentHTML('beforebegin', `<div id="header" style="height:${px}px"></div>`);
    }, header);
    await show(page, { ...TYPES.label[1], type: 'label' });
    // the size is worked out by a ResizeObserver: before the next frame is painted, not at once
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    const got = await page.evaluate(() => ({
      over: document.documentElement.scrollHeight - innerHeight,
      height: document.querySelector('.scene').getBoundingClientRect().height,
    }));
    await destroy(page);
    return got;
  };
  const low = await under(100);
  const high = await under(240);
  const higher = await under(280);
  expect(low.over, 'no page scroll').toBeLessThanOrEqual(0);
  // the scene is not at its limits here: it gives away exactly what the header takes
  expect(low.height - high.height, 'less room, a smaller scene').toBeGreaterThan(20);
  expect(Math.abs(high.height - higher.height - 40), `${high.height} → ${higher.height}`).toBeLessThanOrEqual(1);
});

test('the texts are the ones of the task’s unit; the box is added after what the page has', { tag: '@laptop' }, async ({ page }) => {
  await openStub(page);
  const got = await page.evaluate((units) => {
    const root = document.getElementById('root');
    root.innerHTML = '<p id="mine">x</p>';
    const out = {};
    for (const [slug, unit] of Object.entries(units)) {
      const task = window[unit.content].stations.flatMap((s) => s.tasks).find((t) => t.type === 'tf' && !t.listen);
      const one = window.__show(slug, task);
      const kids = [...root.children].map((el) => el.id || el.className);
      out[slug] = [one.T('scoreIcon'), one.T('cardsLabel'), one.T('true'), one.lang, kids];
      one.destroy();
    }
    return { out, left: root.innerHTML };
  }, UNITS);
  for (const [slug, { icon, cards, lang }] of Object.entries(UNITS))
    expect(got.out[slug], slug).toEqual([icon, cards, lang === 'en' ? 'True' : 'Verdadero', lang, ['mine', 'exam-one']]);
  expect(got.left).toBe('<p id="mine">x</p>');
});

test('passage: marks, lines, a full stop; hidden again in the next task', { tag: '@laptop' }, async ({ page }) => {
  await openStub(page);
  const passage = page.locator('.exam-one .passage');
  await show(page, { unit: 'lengua-mundo', type: 'choice', has: '[belleza]' });
  await expect(passage).toHaveText('Entre todos los seres, uno destacaba por su belleza y su fortaleza: el baobab.');
  await expect(passage.locator('mark')).toHaveText(['belleza', 'fortaleza']);
  await expect(passage).toHaveAttribute('lang', 'es');
  await destroy(page);
  await show(page, { unit: 'lengua-poemas', type: 'choice', has: 'Un gato valiente' });
  await expect(passage.locator('p')).toHaveText(['Un gato valiente', 'saltó de repente', 'al techo de la torre.']);
  await expect(passage.locator('mark')).toHaveCount(0);
  await destroy(page);
  await page.evaluate(() => window.__show('religion', { type: 'tf', q: 'Q', truth: true, passage: 'Hola[.] Adiós' }));
  await expect(passage).toHaveText('Hola. Adiós');
  await expect(passage.locator('mark')).toHaveText(['.']);
  await destroy(page);
  await show(page, { unit: 'english-bedroom', type: 'tf', has: 'It’s a guitar.' });
  await expect(passage).toHaveText('It’s a guitar.');
  await expect(passage).toHaveAttribute('lang', 'en');
  await destroy(page);
  await show(page, { unit: 'religion', type: 'tf', has: 'Noé era un hombre bueno y justo.' });
  await expect(passage).toBeHidden();
});

test('null and an untouched page for what cannot be shown', { tag: '@laptop' }, async ({ page }) => {
  await openStub(page);
  const before = await listeners(page);
  const got = await page.evaluate(() => {
    const root = document.getElementById('root');
    root.innerHTML = '<p>mine</p>';
    const labels = [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ];
    const label = { type: 'label', q: 'Q', scene: 'x', labels };
    const drawn = (ids) => ({
      art: () => null,
      scene: () => ({
        el: document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
        box: [100, 100],
        spots: ids.map((id, i) => ({ id, x: 20 + 40 * i, y: 50, w: 30 })),
      }),
    });
    const real = { type: 'label', q: 'Q', labels };
    const cases = {
      'own type': [{ type: 'mapTap', q: 'Q', map: 'world', kind: 'continent', target: 'europa' }, window.SPArt],
      'unknown type': [{ type: 'nope', q: 'Q' }],
      'type of Object.prototype': [{ type: 'toString', q: 'Q' }],
      listen: [{ type: 'choice', q: 'Q', options: ['a', 'b'], answer: 0, listen: 'Hola.' }],
      'pick without text': [{ type: 'pick', q: 'Q', say: 'vaca', options: ['vaca', 'baca'] }],
      'label without art': [label],
      'label, art without scenes': [label, { art: () => null }],
      'label, unknown scene': [label, { art: () => null, scene: () => null }],
      'label, unknown scene of a real unit': [{ ...real, scene: 'no-such-scene' }, window.REArt],
      'label, no spot of its labels': [label, drawn(['z'])],
      'control: label with its scene': [label, drawn(['a', 'b'])],
      'control: choice without art': [{ type: 'choice', q: 'Q', options: ['a', 'b'], answer: 0 }],
    };
    const out = {};
    for (const [name, [task, art]] of Object.entries(cases)) {
      const one = KFExam.renderOne(root, { unit: window.RE_CONTENT, art, task, resolve: () => window.__calls.push(name) });
      out[name] = [one === null ? 'null' : 'shown', root.children.length];
      one?.destroy();
    }
    root.replaceChildren();
    return out;
  });
  expect(got).toEqual({
    'own type': ['null', 1],
    'unknown type': ['null', 1],
    'type of Object.prototype': ['null', 1],
    listen: ['null', 1],
    'pick without text': ['null', 1],
    'label without art': ['null', 1],
    'label, art without scenes': ['null', 1],
    'label, unknown scene': ['null', 1],
    'label, unknown scene of a real unit': ['null', 1],
    'label, no spot of its labels': ['null', 1],
    'control: label with its scene': ['shown', 2],
    'control: choice without art': ['shown', 2],
  });
  expect(await calls(page)).toEqual([]);
  expect(await listeners(page)).toEqual(before);
});

test('label scenes: only the leader lines of the slots on the screen are visible', async ({ page }) => {
  await openStub(page);
  const lines = () =>
    page.locator('.exam-one [data-ld]').evaluateAll((els) => {
      const ids = (shown) => els.filter((el) => (getComputedStyle(el).display !== 'none') === shown).map((el) => el.dataset.ld);
      return { visible: ids(true).sort(), hidden: ids(false).sort() };
    });
  const cases = [
    {
      task: { unit: 'sociales-clima', has: '"id":"capricornio"' },
      visible: ['antartico', 'artico', 'cancer', 'capricornio', 'ecuador'],
    },
    { task: { unit: 'sociales-clima', has: '"id":"meseta"' }, visible: ['llanura', 'meseta', 'montana', 'valle'] },
    { task: { unit: 'sociales-clima', has: '"id":"golfo"' }, visible: ['acantilado', 'cabo', 'golfo', 'isla', 'playa'] },
    { task: { unit: 'religion', has: '"scene":"belen"' }, visible: ['angel', 'estrella', 'jose', 'maria', 'mula-buey', 'nino'] },
  ];
  for (const { task, visible } of cases) {
    await show(page, { ...task, type: 'label' });
    const got = await lines();
    expect(got.visible, task.has).toEqual(visible);
    expect(got.hidden.length, `${task.has}: the scene knows more spots`).toBeGreaterThan(0);
    await destroy(page);
  }
});

test.describe('destroy', () => {
  test('no listener stays, whatever the type; twice is harmless, also with the next task on the page', { tag: '@laptop' }, async ({
    page,
  }) => {
    await openStub(page);
    const before = await listeners(page);
    for (const [type, pair] of Object.entries(TYPES)) {
      await show(page, { ...pair[0], type });
      expect((await listeners(page)).length, `${type}: a shown task listens`).toBeGreaterThan(before.length);
      await destroy(page);
      expect(await listeners(page), type).toEqual(before);
    }
    await show(page, { ...TYPES.choice[0], type: 'choice' });
    await page.evaluate(() => {
      window.__old = window.__one.one;
      window.__old.destroy();
    });
    await show(page, { ...TYPES.tf[1], type: 'tf' });
    await page.evaluate(() => window.__old.destroy());
    await expect(page.locator('.exam-one .prompt-text')).toHaveText('Look and read. True or false?');
    await page.keyboard.press('t');
    expect(await calls(page)).toEqual([['english-bedroom', true, { answer: 'True' }]]);
  });

  test('keys do nothing, then they answer only the next task', { tag: '@laptop' }, async ({ page }) => {
    await openStub(page);
    // true = somebody took the key
    const press = (key) =>
      page.evaluate((k) => !document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })), key);
    for (const [type, key] of [
      ['choice', '1'],
      ['tf', 'v'],
      ['sort', '1'],
      ['order', 'a'],
      ['pairs', '1'],
      ['label', '1'],
      ['fill', 'h'],
      ['pick', 'ArrowRight'],
    ]) {
      await show(page, { ...TYPES[type][0], type });
      await destroy(page);
      expect(await press(key), `${type}: ${key} after destroy`).toBe(false);
      await show(page, { ...TYPES[type][0], type });
      expect(await press(key), `${type}: ${key} in the next task`).toBe(true);
      await destroy(page);
    }
    // of the keys above only those of choice and tf are a whole answer, once each
    expect((await calls(page)).map(([unit]) => unit)).toEqual(['sociales-planeta', 'lengua-poemas']);
  });

  test('a late answer is not reported', { tag: '@laptop' }, async ({ page, tap }) => {
    await openStub(page);
    // everything but the last tap, then the task goes away and the tap comes
    const late = async (selector) => {
      const button = await work(page, selector).first().elementHandle();
      await destroy(page);
      await button.evaluate((el) => el.click());
    };
    await show(page, { ...TYPES.choice[0], type: 'choice' });
    await late('.choice');
    await show(page, { ...TYPES.tf[0], type: 'tf' });
    await late('.choice');
    await show(page, { ...TYPES.order[0], type: 'order' });
    for (const text of ['Evaporación', 'Condensación', 'Precipitación']) await tap(work(page, '.ord-card').filter({ hasText: text }));
    await late('.ord-actions .btn-dark');
    await show(page, { ...TYPES.pick[1], type: 'pick' });
    for (const word of ['Noé', 'bueno', 'justo']) await tap(page.getByRole('button', { name: word, exact: true }));
    await late('.pick-check');
    expect(await calls(page)).toEqual([]);
  });

  test('in the middle of a drag: no ghost, no drop; the next task takes mouse and keys', { tag: '@laptop' }, async ({ page, hasTouch }) => {
    test.skip(hasTouch, 'a finger scrolls, it does not drag');
    await openStub(page);
    const before = await listeners(page);
    const middle = async (locator) => {
      const b = await locator.boundingBox();
      return [b.x + b.width / 2, b.y + b.height / 2];
    };
    const ghost = page.locator('.ghost');
    const chip = work(page, '.chip').first();

    // pressed, not moved yet
    await show(page, { ...TYPES.sort[0], type: 'sort' });
    await page.mouse.move(...(await middle(chip)));
    await page.mouse.down();
    await destroy(page);
    expect(await listeners(page), 'pressed only').toEqual(before);
    await page.mouse.move(300, 300, { steps: 3 });
    await expect(ghost).toHaveCount(0);
    await page.mouse.up();

    // moving over a box
    await show(page, { ...TYPES.sort[0], type: 'sort' });
    await page.mouse.move(...(await middle(chip)));
    await page.mouse.down();
    await page.mouse.move(...(await middle(work(page, '.bin').first())), { steps: 4 });
    await expect(ghost).toHaveCount(1);
    await destroy(page);
    await expect(ghost).toHaveCount(0);
    expect(await listeners(page), 'in the middle').toEqual(before);

    // the mouse goes up over the next task
    await show(page, { ...TYPES.sort[1], type: 'sort' });
    await page.mouse.move(...(await middle(work(page, '.bin').nth(1))), { steps: 3 });
    await expect(work(page, '.bin.over')).toHaveCount(0);
    await page.mouse.up();
    await expect(ghost).toHaveCount(0);
    await expect(work(page, '.chip')).toHaveCount(6);
    await expect(work(page, '.bin-items span')).toHaveCount(0);
    await expect(work(page, '.inline-hint')).toHaveText('');
    expect(await calls(page)).toEqual([]);

    // and it is played by drags and by keys
    const card = await chip.textContent();
    const bin = await page.evaluate((text) => {
      const { items, bins } = window.__one.session.task;
      return bins.findIndex((b) => b.id === items.find((it) => it.text === text).bin);
    }, card);
    await page.mouse.move(...(await middle(chip)));
    await page.mouse.down();
    await page.mouse.move(...(await middle(work(page, '.bin').nth(bin))), { steps: 4 });
    await expect(work(page, '.bin').nth(bin)).toHaveClass(/over/);
    await page.mouse.up();
    await expect(ghost).toHaveCount(0);
    await expect(work(page, '.bin').nth(bin).locator('.bin-items')).toHaveText(card);
    await expect(work(page, '.chip')).toHaveCount(5);
    await player.answerTask(page, null, { keyboard: true });
    expect(await calls(page)).toEqual([['naturales-animales', true, { soft: false }]]);
  });
});

test('a unit’s own page still drags with the mouse', { tag: '@laptop' }, async ({ page, hasTouch }) => {
  test.skip(hasTouch, 'a finger scrolls, it does not drag');
  await open(page, '/games/naturales-entorno/');
  const unit = unitPage('CN_CONTENT', '__cn');
  await unit.playOnly(page, await unit.taskWhere(page, 'sort', (t) => t.q === '¿Es un ser vivo o forma parte del medio físico?'));
  const chip = page.locator('#work .chip').first();
  const text = await chip.textContent();
  const living = /caballo|gallina|delfín|pino|girasol|rana|cactus/.test(text);
  const bin = page.locator('#work .bin').nth(living ? 0 : 1);
  await chip.dragTo(bin);
  await expect(page.locator('.ghost')).toHaveCount(0);
  await expect(page.locator('#work .chip')).toHaveCount(5);
  await expect(bin.locator('.bin-items span')).toHaveCount(1);
});
