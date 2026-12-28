// Words of a round in shared/kf-ui.js: a match by default, a neutral round with <html data-kf-round="round"> (KG-9, .pi/plan-island-1.md «kf-ui»).
// The dialog in a real page: tests/e2e/round-purse.spec.mjs. KF_UI_SRC = a scratch copy of kf-ui.js (to prove a test red).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { boot } from './kf-boot.mjs';

const code = fs.readFileSync(process.env.KF_UI_SRC || fileURLToPath(new URL('../../shared/kf-ui.js', import.meta.url)), 'utf8');

/** As much of an element as kf-ui.js uses here. */
const element = (tag) => {
  const el = {
    tag,
    className: '',
    dataset: {},
    children: [],
    attributes: {},
    textContent: '',
    append: (...nodes) => void el.children.push(...nodes),
    setAttribute: (name, value) => {
      el.attributes[name] = value;
    },
    get firstElementChild() {
      return el.children[0];
    },
    find: (ok) => (ok(el) ? el : el.children.reduce((got, child) => got ?? child.find(ok), null)),
    querySelector: (selector) => el.find((x) => x !== el && x.className.split(' ').includes(selector.slice(1))),
  };
  return el;
};

/** The words a child sees with 3 coins in the purse. */
const words = async (lang, mode) => {
  const { KF } = boot({ search: `?lang=${lang}` });
  const pill = element('span');
  const dialogs = [];
  const html = element('html');
  if (mode) html.dataset.kfRound = mode;
  const round = { id: 1, slug: 'x', status: 'open', coins: 3 };
  const sandbox = {
    KF: { i18n: KF.i18n, lang: KF.lang, on() {}, get: () => ({ coins: 10 }), round: () => round, roundAbandon() {}, TEST_MODE: false },
    KFG: {
      confirm: (dialog, { onNo }) => {
        dialogs.push(dialog);
        onNo();
      },
    },
    document: {
      documentElement: html,
      body: element('body'),
      createElement: element,
      addEventListener() {},
      querySelectorAll: (selector) => (selector.startsWith('.coin-pill') ? [pill] : []),
    },
    matchMedia: () => ({ matches: true }),
    setTimeout,
    clearTimeout,
    queueMicrotask,
  };
  sandbox.window = sandbox;
  vm.runInNewContext(code, sandbox);
  assert.equal(await sandbox.KFUI.confirmLeave(), false);
  const [dialog] = dialogs;
  const text = (ok) => dialog.find(ok).textContent;
  const chip = pill.querySelector('.kf-purse');
  return {
    title: text((x) => x.tag === 'h2'),
    text: text((x) => x.tag === 'p'),
    stay: text((x) => 'no' in x.dataset),
    go: text((x) => 'yes' in x.dataset),
    chip: chip.querySelector('.kf-purse-label').textContent,
    aria: chip.attributes['aria-label'],
  };
};

const MATCH = {
  uk: {
    title: 'Вийти з матчу?',
    text: 'Якщо вийдеш зараз, монети цього матчу не зарахуються.',
    stay: 'Грати далі ⚽',
    go: 'Вийти',
    chip: 'за матч',
    aria: 'Монети цього матчу: 3. Вони стануть твоїми, коли дограєш до кінця.',
  },
  es: {
    title: '¿Salir del partido?',
    text: 'Si sales ahora, no recibirás las monedas de este partido.',
    stay: 'Seguir jugando ⚽',
    go: 'Salir',
    chip: 'en el partido',
    aria: 'Monedas de este partido: 3. Serán tuyas cuando termines el partido.',
  },
};
const ROUND = {
  uk: {
    title: 'Вийти з раунду?',
    text: 'Якщо вийдеш зараз, монети цього раунду не зарахуються.',
    stay: 'Грати далі',
    go: 'Вийти',
    chip: 'за раунд',
  },
  es: {
    title: '¿Salir de la ronda?',
    text: 'Si sales ahora, no recibirás las monedas de esta ronda.',
    stay: 'Seguir jugando',
    go: 'Salir',
    chip: 'en la ronda',
  },
};

for (const lang of ['uk', 'es']) {
  test(`${lang}: without the attribute the words of a match, as before`, async () => {
    assert.deepEqual(await words(lang), MATCH[lang]);
    assert.deepEqual(await words(lang, 'match'), MATCH[lang]);
  });

  test(`${lang}: data-kf-round="round" → the words of a round`, async () => {
    const { aria, ...seen } = await words(lang, 'round');
    assert.deepEqual(seen, ROUND[lang]);
    // its exact text is not in the plan: the number, and no match in it
    assert.match(aria, /\b3\b/);
    assert.doesNotMatch(aria, /матч|partido/i);
  });
}
