// The workshop page: buttons, words, keyboard. The rules are in torch.js, the picture in view.js.
// @ts-check

import { createDetective, FIND_IDS, FINDS, foundCount, isFound, withFound } from './finds.js';
import { icon } from './icons.js';
import { findText, partText, T } from './texts.js';
import {
  blocksOff,
  blocksOn,
  canPress,
  circuit,
  flip,
  HOST,
  inTorch,
  isApart,
  isBattery,
  isWhole,
  loose,
  mover,
  newTorch,
  nextIn,
  PARTS,
  putIn,
  skipped,
  STACKS,
  takeOff,
  twist,
} from './torch.js';

/** @typedef {import('./torch.js').PartId} PartId */
/** @typedef {import('./finds.js').FindId} FindId */
/** @typedef {import('./view.js').Mode} Mode */
/** @typedef {Awaited<ReturnType<typeof import('./view.js').createView>>} View */

const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (document.getElementById(id));
const sound = (/** @type {KFSfxName} */ name) => window.KFSfx?.play(name);
const [page, scene, plate, about, note, panel, power, slider] = [
  'wk',
  'wk-scene',
  'wk-plate',
  'wk-about',
  'wk-note',
  'wk-panel',
  'wk-power',
  'wk-slider',
].map($);
const range = /** @type {HTMLInputElement} */ (slider.querySelector('input'));
T.apply();
document.title = `${T('title')} — Keeper Fun Games`;

const torch = newTorch();
/** @type {Mode} */
let mode = 'look';
let spread = 0; // 0 … 1
let rebuilt = false; // it was in pieces: the first light after that is a small feast
let feasts = 0;
/** @type {PartId | null} */
let chosen = null;
/** @type {View} */
let view;

const now = () => circuit(torch, { apart: spread > 0.03 });

// ---- Words ----
/** What the note offers: a button that shows where the circuit is broken. @type {{ id: PartId, why: string } | null} */
let gap = null;
let gapShown = false;
/** The plate: about a part, a note, or both. @param {PartId | null} id @param {string} [text] @param {{ ask?: boolean }} [how] ask = «where?» with its button */
const say = (id, text = '', { ask = false } = {}) => {
  const other = id !== chosen;
  chosen = id;
  about.hidden = !id;
  if (id) {
    const words = partText(id);
    $('wk-name').textContent = words.name;
    $('wk-what').textContent = words.what;
    $('wk-how-text').textContent = words.how;
    if (other) openHow(false);
    drawTry();
  }
  note.hidden = !text;
  $('wk-note-text').textContent = text;
  $('wk-show').hidden = !ask;
  if (!ask && !gapShown) gap = null;
  plate.hidden = !id && !text;
  view.choose(id);
};
const openHow = (/** @type {boolean} */ open) => {
  $('wk-how-text').hidden = !open;
  $('wk-how').setAttribute('aria-expanded', String(open));
  about.classList.toggle('is-open', open);
};
/** The small experiment of a part. @returns {[string, () => void] | null} */
const experiment = (/** @type {PartId} */ id) => {
  if (id === 'reflector' && inTorch(torch, 'reflector')) return ['try.reflector', tryReflector];
  if (isBattery(id)) return torch.parts[id] ? ['try.battery', tryBattery] : ['flip', () => turnBattery(id)];
  if (id === 'cap' && torch.parts.cap) return [torch.loosened ? 'try.tighten' : 'try.loosen', tryCap];
  return null;
};
const drawTry = () => {
  const e = chosen && experiment(chosen);
  const b = $('wk-try');
  b.hidden = !e;
  b.dataset.what = e?.[0] ?? '';
  if (e) /** @type {HTMLElement} */ (b.lastElementChild).textContent = T(e[0]);
};
/** What is special about the light: the key of its text. */
const lightIs = () => {
  if (now().wide) return 'why.wide';
  for (const [id, key] of /** @type {[PartId, string][]} */ ([
    ['glass', 'why.noGlass'],
    ['ring', 'why.noRing'],
    ['oring', 'why.noOring'],
    ['boot', 'why.noBoot'],
  ]))
    if (!inTorch(torch, id)) return key;
  return 'why.lit';
};
const explainLight = () => T(lightIs());
/** Dark although the switch is pressed: first the question, the place only when asked. */
const askWhere = () => {
  const [first] = now().breaks;
  if (!first) return;
  if (first.why === 'apart') return say(null, T('why.apart'));
  gap = first;
  gapShown = false;
  say(null, T('why.where'), { ask: true });
};
const showGap = () => {
  if (!gap) return;
  const { id, why } = gap;
  gapShown = true;
  view.ghosts(why === 'missing' || why === 'short' ? [id] : []);
  discover(detective.shown(why));
  say(why === 'missing' || why === 'short' ? null : id, T(`why.${why}`, partText(id)));
  $('wk-gap').hidden = false;
  place();
};
const forgetGap = () => {
  if (!gap && $('wk-gap').hidden) return view.ghosts([]);
  gap = null;
  gapShown = false;
  $('wk-gap').hidden = true;
  view.ghosts([]);
};

// ---- Discoveries ----
const SLUG = 'workshop';
const detective = createDetective();
/** What the torch shows right now is compared with what is already in the journal. @param {import('./torch.js').Circuit} c @param {boolean} party */
const notice = (c, party) => {
  /** @type {FindId[]} */
  const seen = [];
  if (party) seen.push('build');
  if (c.lit) {
    if (mode === 'current') seen.push('current');
    if (c.wide) seen.push('wide');
    // only when the text says so, too: without the reflector or the glass it speaks about them
    if (['why.noOring', 'why.noBoot'].includes(lightIs())) seen.push('water');
    seen.push(...detective.solved());
  } else if (torch.on && canPress(torch)) detective.dark(c);
  if (isApart(torch)) seen.push('apart');
  discover(seen, party);
};
/** New ones are saved and paid in one go: nothing can get lost in between. @param {FindId[]} ids @param {boolean} [party] a finished round also without a discovery */
const discover = (ids, party = false) => {
  const data = KF.gameData(SLUG);
  const fresh = ids.filter((id, i) => !isFound(data, id) && ids.indexOf(id) === i);
  if (!fresh.length && !party) return;
  const next = withFound(data, fresh);
  KF.roundStart(SLUG);
  if (fresh.length) {
    KF.gameData(SLUG, next);
    KF.earn(
      SLUG,
      fresh.reduce((sum, id) => sum + FINDS[id], 0),
    );
  }
  const { credited } = KF.finishGame(SLUG, { score: foundCount(next), max: FIND_IDS.length, bonus: 0 });
  if (!fresh.length) return;
  let left = credited; // the budget of the day may pay less than all of them are worth
  for (const id of fresh) {
    const n = Math.min(left, FINDS[id]);
    left -= n;
    const words = T(n ? 'find.toast' : 'find.toast.free', { title: findText(id).title, n });
    window.KFUI?.toast(words, n ? 'coin' : '');
  }
  // after the click of the switch, or after the tune of the feast
  setTimeout(
    () => {
      if (credited) window.KFSfx?.play('coins', { count: credited });
      else sound('unlock');
    },
    party ? 1100 : 320,
  );
  drawCount();
  nudge();
};

/** @type {Record<FindId, any>} */
const FIND_ICONS = {
  current: 'current',
  apart: 'off',
  build: 'build',
  wide: 'light',
  loose: 'cap',
  flipped: 'poles',
  short: 'short',
  water: 'water',
};
const journal = /** @type {HTMLDialogElement} */ ($('wk-journal'));
const opener = $('wk-journal-open');
opener.append(icon('journal'), document.createElement('span'));
const drawCount = () => {
  const [n, all] = [foundCount(KF.gameData(SLUG)), FIND_IDS.length];
  /** @type {HTMLElement} */ (opener.lastElementChild).textContent = `${n}/${all}`;
  opener.setAttribute('aria-label', `${T('journal')}. ${T('journal.count', { n, all })}`);
  $('wk-journal-count').textContent = `${n}/${all}`;
  $('wk-journal-count').setAttribute('aria-label', T('journal.count', { n, all }));
};
const nudge = () => {
  opener.classList.remove('is-new');
  opener.getBoundingClientRect(); // starts again when one comes after the other
  opener.classList.add('is-new');
};
/** @param {string} tag @param {string} className @param {...(string | Node)} inside */
const element = (tag, className, ...inside) => {
  const el = Object.assign(document.createElement(tag), { className });
  el.append(...inside);
  return el;
};
const drawJournal = () => {
  const data = KF.gameData(SLUG);
  $('wk-finds').replaceChildren(
    ...FIND_IDS.map((id) => {
      const has = isFound(data, id);
      const { title, learned, toTry } = findText(id);
      const el = has
        ? element(
            'li',
            'wk-find',
            element('span', 'wk-find-sign', icon(FIND_ICONS[id])),
            element('div', 'wk-find-words', element('h3', '', title), element('p', '', learned)),
            element('span', 'wk-find-done', icon('done')),
          )
        : element('li', 'wk-find', element('h3', 'wk-find-sign', '?'), element('p', 'wk-find-words', toTry));
      el.dataset.find = id;
      el.dataset.found = String(has);
      return el;
    }),
  );
  drawCount();
};
opener.addEventListener('click', () => {
  sound('page');
  drawJournal();
  view.sleep(true);
  journal.showModal();
  journal.scrollTop = 0;
});
opener.addEventListener('animationend', () => opener.classList.remove('is-new'));
$('wk-journal-close').append(icon('close'), Object.assign(document.createElement('span'), { textContent: T('close') }));
$('wk-journal-close').setAttribute('aria-label', T('close'));
$('wk-journal-close').addEventListener('click', () => journal.close());
// a tap beside it
journal.addEventListener('click', (e) => {
  if (e.target === journal) journal.close();
});
journal.addEventListener('close', () => {
  view.sleep(false);
  opener.focus({ preventScroll: true });
});
drawCount();

// ---- The state on the screen ----
/** @param {boolean} [party] it was in pieces and shines again: the feast of this moment */
const refresh = (party = false) => {
  const c = now();
  notice(c, party);
  page.dataset.mode = mode;
  page.dataset.loose = String(loose(torch).length > 0);
  page.dataset.lit = String(c.lit);
  for (const b of /** @type {Iterable<HTMLElement>} */ ($('wk-modes').children)) {
    b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
    if (b.dataset.mode === 'build') b.hidden = !loose(torch).length;
  }
  slider.hidden = mode !== 'spread';
  power.setAttribute('aria-pressed', String(torch.on));
  /** @type {HTMLElement} */ (power.lastElementChild).textContent = T(torch.on ? 'off' : 'on');
  for (const b of partButtons) {
    const id = /** @type {PartId} */ (b.dataset.part);
    b.setAttribute('aria-label', partText(id).name);
  }
  for (const b of flips) {
    const id = /** @type {PartId} */ (b.dataset.flip);
    b.hidden = torch.parts[id] || (mode !== 'off' && mode !== 'build');
  }
  $('wk-hint').hidden = mode !== 'build';
  const changed = view.light({
    on: torch.on && canPress(torch),
    lit: c.lit,
    strength: c.strength,
    wide: c.wide,
    flow: mode === 'current' && c.lit,
  });
  view.twist(torch.loosened);
  if (!torch.on || c.lit) forgetGap();
  frame();
  if (changed && mode === 'look') view.goHome();
};

/** Tells the scene which part of the screen is free of controls and of the plate. */
const frame = () => {
  const [all, down, card] = [page.getBoundingClientRect(), panel.getBoundingClientRect(), plate.getBoundingClientRect()];
  const table = mode === 'off' || mode === 'build';
  const lying = all.height < 426 && all.width >= 560;
  const phone = all.width < 620;
  if (lying)
    return view.setFrame({
      left: mode === 'look' && torch.on ? 288 : 226,
      right: all.right - down.left + 14,
      top: 10,
      bottom: mode === 'spread' ? 66 : 12,
    });
  const free = all.bottom - (mode === 'build' ? power.getBoundingClientRect().top : down.top);
  const under = plate.hidden ? 0 : card.bottom - all.top + 10; // the lower edge of the plate
  if (phone) {
    // on the table the parts get everything between the plate and the buttons; 26 = the keys that turn the batteries
    const top = table ? Math.max(76, under) : Math.max(106, about.hidden ? 0 : under);
    return view.setFrame({
      left: table ? 10 : 14,
      right: table ? 10 : 14,
      top: Math.min(top, all.height * 0.46),
      bottom: all.bottom - down.top + 10 + (table ? 26 : 0),
    });
  }
  if (all.width < all.height)
    return view.setFrame({
      left: 40,
      right: 40,
      top: Math.min(Math.max(150, about.hidden ? 0 : under), all.height * 0.46),
      bottom: free + (table ? 76 : 24),
    });
  const beside = Math.max(17, all.width / 2 - 547) + 348; // the right edge of the plate, shown or not
  const bottom = free + (table ? 18 : 28);
  if (table) return view.setFrame({ left: beside + 14, right: 28, top: 74, bottom: bottom + 32 });
  if (mode === 'spread')
    return view.setFrame({ left: all.width * 0.04, right: all.width * 0.04, top: about.hidden ? 100 : Math.max(100, under), bottom });
  if (!about.hidden || (gapShown && !plate.hidden)) return view.setFrame({ left: beside + 24, right: 36, top: 76, bottom });
  view.setFrame({ left: all.width * 0.12, right: all.width * 0.1, top: mode === 'look' ? 76 : 116, bottom });
};

/** @param {Mode} next @param {boolean} [party] */
const setMode = (next, party = false) => {
  if (next === 'build' && !loose(torch).length) next = 'look';
  const same = next === mode;
  mode = next;
  hintLevel = 0;
  forgetGap();
  view.setMode(next);
  if (next === 'spread') {
    if (!same) setSpread(1);
  } else setSpread(0, false);
  refresh(party);
  view.goHome();
  const c = now();
  if (next === 'current') {
    if (c.lit) say(null, T('say.current'));
    else if (c.closed) say(null, T('say.pressToSee'));
    else askWhere();
  } else if (next === 'off') say(null, isApart(torch) ? T('say.allOff') : nextOffText('ring', T('say.off')));
  else if (next === 'look') {
    if (c.lit) say(null, explainLight());
    else if (torch.on && !c.closed) askWhere();
    else say(null, T('say.look'));
  } else say(null, T(`say.${next}`));
};
const setSpread = (/** @type {number} */ v, fresh = true) => {
  spread = v;
  range.value = String(Math.round(v * 100));
  range.style.setProperty('--at', `${v * 100}%`);
  view.spread(v);
  if (fresh) refresh();
};

// ---- What a child does ----
const feast = () => {
  rebuilt = false;
  feasts++;
  sound('win');
  window.KFUI?.confetti();
  say(null, T('say.won'));
};
const pressSwitch = () => {
  run++;
  if (!canPress(torch)) {
    sound('hint');
    return say(null, T('say.noSwitch'));
  }
  torch.on = !torch.on;
  sound('tap');
  const c = now();
  // the light is worth seeing in the dark
  if (torch.on && c.lit && (mode === 'build' || mode === 'off')) {
    mode = 'look';
    view.setMode('look');
  }
  const party = c.lit && rebuilt && isWhole(torch);
  refresh(party);
  if (!torch.on) return say(null, mode === 'current' ? T('say.pressToSee') : '');
  if (party) return feast();
  if (c.lit) return say(null, mode === 'current' ? T('say.current') : explainLight());
  sound('hint');
  askWhere();
};
/** «Next you can take off …» for the end where `id` was. @param {PartId} id @param {string} otherwise */
const nextOffText = (id, otherwise) => {
  const stack = STACKS.find((x) => x.includes(id)) ?? [];
  const next = [...stack].reverse().find((x) => torch.parts[x]);
  return next && loose(torch).length ? T('say.nextOff', { part: partText(next).object }) : otherwise;
};
const remove = (/** @type {PartId} */ id) => {
  if (id === 'body') return say(id, T('say.body'));
  const target = HOST[id] === 'cap' ? id : mover(torch, id);
  const first = HOST[id] === 'cap' && inTorch(torch, 'cap') ? 'cap' : blocksOff(torch, target);
  if (first) {
    sound('hint');
    return say(id, T('say.firstOff', { part: partText(first).object }));
  }
  if (view.isBusy(/** @type {PartId} */ (HOST[target]))) return;
  const was = now().lit;
  takeOff(torch, target);
  rebuilt = true;
  forgetGap();
  sound('turn');
  view.takeOff(target, () => {
    sound('step');
    refresh();
  });
  refresh();
  let text = '';
  if (isApart(torch)) text = T('say.allOff');
  else if (now().lit) text = explainLight();
  else if (torch.on && was) return askAfter(target);
  else if (target === 'heatsink' && torch.parts.led && torch.parts.driver) text = T('say.block');
  else if (target === 'cap' && torch.parts.switch) text = T('say.capOff');
  else text = nextOffText(target, '');
  say(target, text);
};
/** The light went out because of this part. @param {PartId} id */
const askAfter = (id) => {
  askWhere();
  say(id, T('why.where'), { ask: true });
};
const insert = (/** @type {PartId} */ id) => {
  const result = putIn(torch, id);
  if (result.swapped) view.swap();
  id = result.id;
  if (!result.ok) {
    sound('hint');
    view.refuse(id);
    const stop = blocksOn(torch, id);
    if (!stop) return;
    const words = partText(stop.id);
    return say(id, stop.why === 'first' ? T('say.firstOn', { part: words.object }) : T('say.inTheWay', { part: words.it }));
  }
  hintLevel = 0;
  forgetGap();
  sound('flip');
  const missed = skipped(torch, id);
  const left = loose(torch).length;
  say(id, missed ? T('say.skipped', { part: partText(missed).object }) : left ? T('say.left', { n: left }) : '');
  view.putIn(id, () => {
    sound('build');
    if (!isWhole(torch) || mode !== 'build') return refresh();
    const party = now().lit;
    setMode('look', party);
    if (party) feast();
    else if (!torch.on) say(null, T('say.whole'));
  });
  refresh();
};
const turnBattery = (/** @type {PartId} */ id) => {
  run++;
  if (view.isBusy(id) || !flip(torch, id)) return;
  sound('flip');
  view.flip(id, torch.flipped[/** @type {'battery1' | 'battery2'} */ (id)]);
  say(id, T('say.flipped'));
};

// ---- Hints: words, then the part, then its place. Nothing is put together by itself ----
let hintLevel = 0;
const giveHint = () => {
  run++;
  const id = nextIn(torch);
  if (!id) return;
  sound('hint');
  const stop = blocksOn(torch, id);
  if (stop?.why === 'off') return say(stop.id, T('hint.off', { part: partText(stop.id).object, under: partText(id).it }));
  hintLevel = Math.min(3, hintLevel + 1);
  view.ghosts(hintLevel > 2 ? [id] : []);
  if (hintLevel === 1) return say(null, T('hint.1', { what: partText(id).what }));
  say(id, hintLevel === 2 ? T('hint.2') : `${T('hint.2')} ${T('hint.3')}`);
};

// ---- Small experiments ----
let run = 0; // whatever else the child does stops the one that goes on: `run++` in every such place
/** Takes these parts off one after the other. @param {PartId[]} ids @returns {Promise<boolean>} false = something else was pressed meanwhile */
const clear = async (ids) => {
  const mine = ++run;
  if (mode !== 'off') setMode('off');
  for (const id of ids) {
    if (!torch.parts[id]) continue;
    await new Promise((go) => setTimeout(go, 60));
    if (mine !== run) return false;
    if (!takeOff(torch, id)) return false;
    rebuilt = true;
    sound('turn');
    const lies = new Promise((go) => view.takeOff(id, () => go(true)));
    say(id);
    refresh();
    await lies;
    sound('step');
  }
  refresh();
  return mine === run;
};
const tryReflector = async () => {
  if (!(await clear(['ring', 'glass', 'oring', 'reflector']))) return;
  torch.on = false;
  if (canPress(torch) && now().closed) pressSwitch();
  else say('reflector', T('say.nextOff', { part: partText('insulator').object }));
};
const tryBattery = async () => {
  if (!(await clear(['cap', 'battery2']))) return;
  if (!torch.flipped.battery2) {
    flip(torch, 'battery2');
    view.flip('battery2', true);
    sound('flip');
  }
  setMode('build');
  say('battery2', T('say.nowTry'));
};
const tryCap = () => {
  run++;
  if (!twist(torch)) return;
  sound('turn');
  refresh();
  const c = now();
  if (torch.on && !c.closed) return askAfter('cap');
  say('cap', torch.loosened ? T('say.loosened') : c.lit ? explainLight() : T('say.tight'));
};

/** A tap on a part, a finger or Enter. @param {PartId | null} id */
const tap = (id) => {
  run++;
  if (!id) return say(null);
  if (view.isBusy(id)) return;
  if (mode === 'off' && torch.parts[id]) return remove(id);
  if (mode === 'build' && !torch.parts[id]) return insert(id);
  if (mode === 'look' && (id === 'switch' || id === 'boot') && canPress(torch)) return pressSwitch();
  sound('tap');
  say(id, id === 'body' && mode === 'off' ? T('say.body') : '');
};

// ---- Buttons ----
/** @param {string} text @param {any} picture @param {string} className */
const button = (text, picture, className = 'kf-key') => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  if (picture) b.append(icon(picture));
  if (text) b.append(Object.assign(document.createElement('span'), { textContent: text }));
  return b;
};
for (const id of /** @type {Mode[]} */ (['look', 'spread', 'current', 'off', 'build'])) {
  const b = button(T(`mode.${id}`), id);
  b.dataset.mode = id;
  b.setAttribute('aria-pressed', 'false');
  b.addEventListener('click', () => {
    run++;
    sound('tap');
    setMode(id);
  });
  $('wk-modes').append(b);
}
$('wk-hint').append(icon('hint'), Object.assign(document.createElement('span'), { textContent: T('hint') }));
$('wk-hint').addEventListener('click', giveHint);
$('wk-how').title = T('how');
$('wk-how').setAttribute('aria-label', T('how'));
$('wk-how').append(icon('how'), Object.assign(document.createElement('span'), { textContent: T('how') }));
$('wk-how').addEventListener('click', () => {
  sound('tap');
  openHow($('wk-how-text').hidden !== false);
});
$('wk-try').append(icon('try'), document.createElement('span'));
$('wk-try').addEventListener('click', () => chosen && experiment(chosen)?.[1]());
$('wk-show').addEventListener('click', () => {
  sound('tap');
  showGap();
});
power.append(icon('power'), document.createElement('span'));
power.addEventListener('click', pressSwitch);
for (const [id, act] of /** @type {[string, () => void][]} */ ([
  ['closer', () => view.zoom(1.3)],
  ['farther', () => view.zoom(1 / 1.3)],
  ['reset', () => view.goHome()],
])) {
  const b = button('', id, `kf-key${id === 'reset' ? '' : ' is-zoom'}`);
  b.title = T(id);
  b.setAttribute('aria-label', T(id));
  b.addEventListener('click', act);
  $('wk-tools').append(b);
}
range.addEventListener('input', () => {
  setSpread(Number(range.value) / 100);
  if (!note.hidden && !gapShown) say(chosen);
});
const partButtons = PARTS.map((id, i) => {
  const b = button(partText(id).name, null, 'wk-part');
  b.dataset.part = id;
  b.tabIndex = i ? -1 : 0;
  b.addEventListener('click', () => tap(id));
  b.addEventListener('focus', () => {
    for (const other of partButtons) other.tabIndex = other === b ? 0 : -1;
    place();
  });
  $('wk-parts').append(b);
  return b;
});
const flips = /** @type {PartId[]} */ (['battery2', 'battery1']).map((id) => {
  const b = button('', 'flip', 'kf-key wk-flip');
  b.dataset.flip = id;
  b.title = T('flip');
  b.setAttribute('aria-label', T('flip'));
  b.hidden = true;
  b.addEventListener('click', () => turnBattery(id));
  page.append(b);
  return b;
});

/** Buttons that stand at things of the scene go with them. */
const spot = { x: 0, y: 0, size: 0, seen: true, across: false };
const place = () => {
  const b = /** @type {HTMLElement | null} */ (document.activeElement);
  if (b?.dataset?.part) {
    const { x, y, size } = view.where(/** @type {PartId} */ (b.dataset.part), spot);
    b.style.width = b.style.height = `${size}px`;
    b.style.transform = `translate(${x - size / 2}px, ${y - size / 2}px)`;
  }
  const mark = $('wk-gap');
  if (!mark.hidden && gap) {
    const { x, y } = gap.why === 'flipped' ? view.where(gap.id, spot) : view.home(gap.id, spot);
    mark.style.transform = `translate(${x}px, ${y}px)`;
  }
  for (const f of flips) {
    if (f.hidden) continue;
    const id = /** @type {PartId} */ (f.dataset.flip);
    const { x, y, size, across } = view.where(id, spot);
    // a battery that stands across has free space behind it
    f.style.transform = `translate(${x}px, ${across ? y - size * 0.5 - 34 : y + size * 0.2 + 26}px)`;
    f.style.visibility = view.isBusy(id) ? 'hidden' : '';
  }
};

// ---- Keyboard ----
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || page.dataset.state !== 'ready' || journal.open) return;
  // a key that is held turns and zooms on, everything else is one action: the light must not flash
  if (e.repeat && !e.code.startsWith('Arrow') && !'+=-−'.includes(e.key)) {
    if (e.key === 'Enter' || e.key === ' ') e.preventDefault();
    return;
  }
  const at = /** @type {HTMLElement} */ (e.target);
  const part = partButtons.indexOf(/** @type {any} */ (at));
  const side = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (part >= 0 && side) partButtons[(part + side + PARTS.length) % PARTS.length].focus();
  else if (at === range && (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End')) return;
  else if (side) view.orbit(side * 0.16, 0);
  else if (e.key === 'ArrowUp') view.orbit(0, 0.09);
  else if (e.key === 'ArrowDown') view.orbit(0, -0.09);
  else if (e.key === '+' || e.key === '=') view.zoom(1.18);
  else if (e.key === '-' || e.key === '−') view.zoom(1 / 1.18);
  else if (e.key === '0' || e.key === 'Home') view.goHome();
  else if (/^[1-5]$/.test(e.key)) {
    const b = /** @type {HTMLElement} */ ($('wk-modes').children[Number(e.key) - 1]);
    if (!b.hidden) b.click();
  } else if (e.key === ' ' && !at.closest('button, a, input')) pressSwitch();
  else if (e.key === 'Escape') {
    if (chosen || mode === 'look') say(null);
    else {
      run++;
      setMode('look');
    }
  } else return;
  e.preventDefault();
});

// ---- Start ----
const wait = (/** @type {string} */ state, /** @type {string} */ text, title = '', again = false) => {
  page.dataset.state = state;
  const p = $('wk-wait-text');
  p.replaceChildren(...(title ? [Object.assign(document.createElement('strong'), { textContent: title })] : []), text);
  p.parentElement?.querySelector('button')?.remove();
  if (!again) return;
  const b = button(T('again'), null, 'btn');
  b.addEventListener('click', () => location.reload());
  p.after(b);
};

const start = async () => {
  const canvas = document.createElement('canvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', T('stage'));
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true, stencil: false, powerPreference: 'high-performance' });
  if (!context) return wait('fail', T('fail.text'), T('fail.title'));
  scene.append(canvas);
  // later the view looks after it
  let lostEarly = false;
  canvas.addEventListener('webglcontextlost', () => {
    if (view) return;
    lostEarly = true;
    wait('fail', T('fail.text'), T('fail.title'), true);
  });
  const [THREE, { createView }] = await Promise.all([import('../../shared/vendor/three.js'), import('./view.js')]);
  if (lostEarly) return;
  const forced = new URLSearchParams(location.search).get('quality');
  let lostTimer = 0;
  const made = await createView(THREE, scene, canvas, context, forced === 'high' || forced === 'low' ? forced : null, {
    onTap: tap,
    onDrop(id) {
      run++;
      insert(id);
    },
    onTurn() {
      if (mode === 'look' && !chosen && !note.hidden && !torch.on) say(null);
    },
    onFrame: () => view && place(),
    onLost(lost) {
      if (!view) return;
      clearTimeout(lostTimer);
      if (!lost) {
        page.dataset.state = 'ready';
        return;
      }
      wait('lost', T('lost.text'));
      lostTimer = window.setTimeout(() => wait('lost', T('fail.text'), T('fail.title'), true), 5000);
    },
  });
  if (lostEarly) return;
  view = made;
  page.dataset.state = 'ready';
  new ResizeObserver(frame).observe(page);
  new ResizeObserver(frame).observe(panel);
  new ResizeObserver(frame).observe(plate);
  setMode('look');

  /** For tests and for a parent's curiosity. */
  /** @type {any} */ (window).KFWorkshop = {
    state: () => ({
      mode,
      spread,
      on: torch.on,
      parts: { ...torch.parts },
      flipped: { ...torch.flipped },
      loose: loose(torch),
      whole: isWhole(torch),
      loosened: torch.loosened,
      circuit: now(),
      gap: gapShown ? gap : null,
      hintLevel,
      chosen,
      note: note.hidden ? '' : $('wk-note-text').textContent,
      ask: !note.hidden && !$('wk-show').hidden,
      moving: view.isMoving(),
      feasts,
      found: FIND_IDS.filter((id) => isFound(KF.gameData(SLUG), id)),
      view: view.peek(),
    }),
    press: (/** @type {string} */ id) =>
      id === 'power'
        ? pressSwitch()
        : id === 'hint'
          ? giveHint()
          : id === 'show'
            ? showGap()
            : id === 'twist'
              ? tryCap()
              : tap(/** @type {PartId} */ (id)),
    mode: (/** @type {Mode} */ next) => setMode(next),
    spread: (/** @type {number} */ v) => setSpread(Math.max(0, Math.min(1, v))),
    flip: (/** @type {PartId} */ id) => isBattery(id) && turnBattery(id),
    where: (/** @type {PartId} */ id) => ({ ...view.where(id, spot) }),
    home: (/** @type {PartId} */ id) => ({ ...view.home(id, { x: 0, y: 0, size: 0, seen: true }) }),
    stats: () => view.stats(),
    level: (/** @type {number} */ n) => view.toLevel(n),
  };
  if (new URLSearchParams(location.search).has('stats')) {
    const box = Object.assign(document.createElement('div'), { className: 'wk-stats' });
    page.append(box);
    setInterval(() => {
      const s = view.stats();
      box.textContent = `${s.moving ? `${s.fps} fps` : 'rest'}\n${s.calls} calls\n${(s.triangles / 1000).toFixed(1)}k tri\nDPR ${s.ratio.toFixed(2)} (q${s.level} ${s.high ? 'high' : 'low'})\n${s.frames} frames`;
    }, 400);
  }
};
// The registry of kf.js decides who may play: while it says 'beta', only a parent (?parent).
if (KF.siteGames().some((game) => game.slug === SLUG && KF.isPlayable(game)))
  start().catch((e) => {
    console.error(e);
    wait('fail', T('fail.text'), T('fail.title'), true);
  });
else location.replace('../../');
