// «Острів знань» / «La isla del saber» (KG-9, plans .pi/plan-island-1.md … -3.md): a town built with answers.
// This file: the island on the screen, the thing in hand, the way of the game (first visit → round → reward → placing → thanks → a new level).
// The people in the streets: people.js; the decorations for coins and all other sheets: sheets.js.
// Rules and data are pure modules: kinds.js, model.js, store.js, town.js, places.js.
// Addresses: ?view=2d | 3d, ?quality=0…3; for parents (?parent) also ?example=off, ?town=1…4 (sample.js), ?light=day | evening, ?snow=on | off.
// @ts-check

import { ambience } from '../../home/places.js';
import { dueSubjects, playableSubjects, prepare, subjects } from '../../shared/mixer/mixer.js';
import { playRound } from '../../shared/mixer/round.js';
import { fillExample } from '../mixer/example.js';
import { createBubbles } from './bubbles.js';
import { createDrag } from './drag.js';
import { icon } from './icons.js';
import { forSale, KINDS, kindOf } from './kinds.js';
import { canPlace, cellsOf, landAt, place, remove, step, thingAt } from './model.js';
import { createPeople, playerLook } from './people.js';
import { goodCell, turnFor } from './places.js';
import { sampleTown } from './sample.js';
import { createSheets, photo, wishCard } from './sheets.js';
import { createStage } from './stage.js';
import { bagThing, buy, celebrate, countRound, give, islandOf, offer, prizeId, putThing, readSave, takeOffer, thank } from './store.js';
import { nameOf, T } from './texts.js';
import {
  CITY_LIMIT,
  DAY_LIMIT,
  homes,
  isMet,
  met,
  needsOf,
  newLevel,
  ownedKinds,
  progress,
  REACH,
  rewardOf,
  thingsOf,
  unlockedAt,
  wishes,
  roadsFor,
} from './town.js';

/** @typedef {IslandPlaced['turn']} Turn */
/**
 * What is in hand. `from`: where it was taken. `isNext`: the next road of a street. `spot`: the place it goes to when nobody points at another one.
 * @typedef {{ id: string, thing: IslandThing, turn: Turn, isTurned: boolean, from: 'bag' | 'island', isNext: boolean, spot: IslandCell | null }} Hand
 */

const SLUG = 'island';
const { h } = KFG;
const utcDay = () => new Date().toISOString().slice(0, 10);
/** Never the same on two devices. */
const newId = (/** @type {string} */ letter) =>
  `${letter}${crypto.getRandomValues(new Uint32Array(2)).reduce((text, n) => text + n.toString(36), '')}`;

const key2 = (/** @type {IslandMet} */ { house, need }) => `${house.id}:${need}`;

const sound = (/** @type {KFSfxName} */ name, /** @type {KFSfxOptions} */ opts = {}) => window.KFSfx?.play(name, opts);

const start = () => {
  const params = new URLSearchParams(location.search);
  const page = KFG.$('isl');
  const roundRoot = KFG.$('isl-round');

  // ---------- The island as it is saved ----------
  let seen = ''; // the saved text this page knows
  let save = readSave(null);
  let { model, bag } = islandOf(save);
  /** @type {MixSubject[]} */
  let due = [];
  /** @type {Hand | null} */
  let hand = null;
  /** @type {IslandCell | null} */
  let cell = null; // under the mouse, the finger or the keyboard cursor
  let isKeyboard = false; // the cursor is shown even with an empty hand
  /** The family this visit is about: its wish was tapped, or the building was chosen for it. @type {string | null} */
  let family = null;
  /** @type {'loading' | 'island' | 'getting' | 'round' | 'sheet'} */
  let mode = 'loading';

  const people = createPeople(model);
  const load = () => {
    const raw = KF.gameData(SLUG);
    seen = JSON.stringify(raw);
    save = readSave(raw);
    const { size } = model;
    ({ model, bag } = islandOf(save));
    // a bigger land grows on all sides: a cell keeps its place
    const grown = (model.size - size) / 2;
    const shift = (/** @type {IslandCell | null} */ c) => c && { x: c.x + grown, y: c.y + grown };
    cell = shift(cell);
    if (hand) hand.spot = shift(hand.spot);
    const value = hand && thingsOf(save)[hand.id];
    if (hand && (!value || value.split(':')[0] !== hand.thing)) hand = null; // another device or tab has taken it away
    // somebody new comes out of the house that is just being thanked
    people.update(model, progress(save).level, met(model).find((m) => !save.thanked[key2(m)])?.house);
  };
  /** Every change: what is saved now → one step of store.js → saved. */
  const change = (/** @type {(save: IslandSave) => IslandSave} */ run) => {
    const now = readSave(KF.gameData(SLUG));
    const next = run(now);
    if (next !== now) {
      seen = JSON.stringify(next);
      KF.gameData(SLUG, next);
    }
    load();
  };

  // ---------- What is on the page ----------
  const key = (
    /** @type {import('./icons.js').IconName} */ name,
    /** @type {() => void} */ press,
    /** @type {string} */ text = name,
    /** @type {string} */ cls = '',
  ) =>
    h(
      'button',
      { type: 'button', id: `isl-${name}`, class: `isl-key ${cls}`, 'aria-label': T(text), title: T(text), onclick: press },
      icon(name),
    );
  const loading = h('p', { class: 'isl-loading', role: 'status', text: T('loading') });
  const box = h('div', { class: 'isl-view', id: 'isl-view', tabindex: '0', role: 'application', 'aria-label': T('island') }, loading);
  const hint = h('p', { class: 'isl-hint', id: 'isl-hint', role: 'status' });
  const main = h('button', { type: 'button', class: 'btn isl-main', id: 'isl-main', onclick: () => (hand ? putHere() : askPlay()) });
  const shelf = h('div', { class: 'isl-shelf', id: 'isl-shelf', role: 'group', 'aria-label': T('bag') });
  const held = h('div', { class: 'isl-held' });
  const [turnKey, bagKey, dropKey] = [key('turn', turnThing), key('bag', toBag, 'toBag'), key('drop', () => letGo(true))];
  const tray = h('div', { class: 'isl-tray' }, shelf, h('div', { class: 'isl-hand' }, held, turnKey, bagKey, dropKey));
  const marks = h('div', { class: 'isl-marks' });
  const [townName, townCount, townBar] = [h('b'), h('span'), h('i')];
  const town = h('div', { class: 'isl-town', id: 'isl-town', role: 'img' }, townName, townCount, townBar);
  const buyKey = h('button', { type: 'button', class: 'isl-buy', id: 'isl-buy', onclick: openDecor }, h('span', { text: T('decor') }));
  const controls = h(
    'div',
    { class: 'isl-controls' },
    h('a', { class: 'isl-key isl-back', id: 'isl-back', href: '../../', 'aria-label': T('back'), title: T('back') }, icon('back')),
    town,
    hint,
    marks,
    h('div', { class: 'isl-low' }, tray, main, buyKey),
    h(
      'div',
      { class: 'isl-camera', role: 'group', 'aria-label': T('camera') },
      key('left', () => stage.view?.turn(1)),
      key('right', () => stage.view?.turn(-1)),
      key('closer', () => stage.view?.zoom(1)),
      key('farther', () => stage.view?.zoom(-1)),
      key('home', () => stage.view?.home()),
    ),
  );
  page.append(box, controls);
  page.hidden = false;
  const sheets = createSheets(page, [box, controls]);
  const bubbles = createBubbles(marks, { box, view: () => stage.view, onWish: openWish });

  const setMode = (/** @type {typeof mode} */ next) => {
    mode = next;
    page.dataset.mode = next;
  };

  // ---------- Drawing ----------
  /** The island without the thing in hand. */
  const board = () => (hand ? remove(model, hand.id) : model);
  const isThere = (/** @type {IslandCell | null} */ c) => !!hand && !!c && canPlace(board(), hand.thing, c);
  /** The island as if the thing in hand stood on the cell. */
  const tried = (/** @type {IslandCell} */ c) => place(board(), hand.thing, c, hand.turn);

  /** The next thing of a family's list after the road (also while the road is missing). */
  const nextNeed = (/** @type {IslandModel} */ now, /** @type {IslandPlaced} */ house) =>
    needsOf(house.id, progress(save).level).find((n) => n !== 'road' && !isMet(now, house, n));
  /** The families that wait for this: a road at the door, or the next thing of their list. */
  const waitingFor = (/** @type {IslandModel} */ now, /** @type {IslandNeed | null} */ need) =>
    need ? homes(now).filter((house) => (need === 'road' ? !isMet(now, house, need) : nextNeed(now, house) === need)) : [];

  /** What the thing in hand would do here: families it makes happy, and those who wait for such a thing. @returns {import('./bubbles.js').Bubble[]} */
  const promises = () => {
    const { gives } = KINDS[hand.thing];
    if (!gives) return [];
    const now = board();
    const before = new Set(met(now).map(key2));
    const happy = isThere(cell) ? met(tried(cell)).filter((m) => m.need === gives && !before.has(key2(m))) : [];
    const waiting = waitingFor(now, gives).filter((house) => !happy.some((m) => m.house.id === house.id));
    return [
      ...happy.map((m) => ({ ...m, kind: /** @type {const} */ ('happy') })),
      ...waiting.slice(0, 6).map((house) => ({ house, need: gives, kind: /** @type {const} */ ('mark') })),
    ];
  };

  let sayTimer = 0;
  /** The line at the top: what to do now, or for a moment what has just happened. */
  const tell = (/** @type {string} */ text = '', /** @type {'' | 'bad' | 'good'} */ tone = '') => {
    clearTimeout(sayTimer);
    hint.textContent = text || calmHint();
    hint.className = `isl-hint${tone ? ` is-${tone}` : ''}`;
    if (text) sayTimer = window.setTimeout(() => tell(), tone === 'good' ? 2600 : 2000);
  };
  const isNew = () => !Object.keys(save.things).some((id) => !id.startsWith('start-')) && !Object.keys(save.offers).length;
  const calmHint = () => {
    if (mode !== 'island') return '';
    if (hand) {
      if (hand.thing === 'house' && isNew()) return T('putHouse');
      if (page.dataset.happy) return T('happy');
      if (hand.isNext) return T('moreRoad');
      return T(hand.thing === 'road' && isNew() ? 'putRoad' : 'where');
    }
    if (isNew() && bag.house.length) return T('takeHouse');
    if (isNew() || !Object.values(bag).some((ids) => ids.length)) return T('firstPlay');
    return '';
  };

  /** @type {Map<IslandThing, { el: HTMLButtonElement, count: HTMLElement, shown: string | null }>} shown: the id in the picture */
  const tiles = new Map();
  /** Does the bag go on sideways? */
  const measureShelf = () => {
    if (shelf.clientWidth) shelf.classList.toggle('is-long', shelf.scrollWidth > shelf.clientWidth + 1);
  };
  new ResizeObserver(measureShelf).observe(shelf);
  /** The road, what a family waits for, the other buildings, decorations: in a full bag the useful things come first. */
  const inOrder = () => {
    const wanted = new Set(homes(model).map((house) => nextNeed(model, house)));
    const rank = (/** @type {IslandThing} */ thing) => {
      const { group, gives } = KINDS[thing];
      return group === 'road' ? 0 : group === 'decor' ? 3 : wanted.has(gives) ? 1 : 2;
    };
    return /** @type {IslandThing[]} */ (Object.keys(KINDS)).filter((thing) => bag[thing].length).sort((a, b) => rank(a) - rank(b));
  };
  const drawTown = () => {
    const { level, owned, to } = progress(save);
    const name = T(`level.${level}`);
    townName.textContent = name;
    townCount.textContent = to ? `${owned} / ${to}` : String(owned);
    townBar.hidden = !to;
    townBar.style.setProperty('--part', String(owned / (to ?? owned)));
    town.dataset.level = String(level);
    town.setAttribute('aria-label', T(to ? 'townNext' : 'town', { name, owned, to }));
  };
  const MANY = 7; // kinds in one row of the bag
  const drawTray = () => {
    const kinds = inOrder();
    shelf.classList.toggle('is-many', kinds.length > MANY);
    for (const [thing, { el }] of tiles)
      if (!kinds.includes(thing)) {
        el.remove();
        tiles.delete(thing);
      }
    kinds.forEach((thing, i) => {
      let tile = tiles.get(thing);
      if (!tile) {
        const count = h('span', { class: 'isl-count' });
        const el = h(
          'button',
          { type: 'button', class: 'isl-tile', 'data-thing': thing, title: nameOf(thing), onclick: () => choose(thing) },
          count,
        );
        tile = { el, count, shown: null };
        tiles.set(thing, tile);
        drag.watch(el);
      }
      // the picture is the one that is taken next: houses differ, roads do not
      const next = thing === 'road' ? '' : bag[thing][0];
      if (tile.shown !== next) {
        const { el } = tile;
        const isFirst = tile.shown === null;
        tile.shown = next;
        const draw = () => {
          if (tiles.get(thing)?.shown !== next) return;
          el.querySelector('.isl-photo')?.remove();
          el.prepend(photo(thing, 56, next));
        };
        // the first pictures come after the island: nobody waits for them
        if (isFirst) requestAnimationFrame(draw);
        else draw();
      }
      const n = bag[thing].length;
      tile.count.textContent = String(n);
      tile.count.hidden = n < 2;
      tile.el.setAttribute('aria-label', n > 1 ? `${nameOf(thing)}: ${n}` : nameOf(thing));
      if (shelf.children[i] !== tile.el) shelf.insertBefore(tile.el, shelf.children[i] ?? null);
    });
    measureShelf();
    page.toggleAttribute('data-hand', !!hand);
    page.toggleAttribute('data-empty', !hand && !kinds.length);
    if (!hand) return;
    const n = hand.from === 'bag' ? bag[hand.thing].length : 1;
    if (held.dataset.id !== hand.id || held.dataset.n !== String(n)) {
      held.dataset.id = hand.id;
      held.dataset.thing = hand.thing;
      held.dataset.n = String(n);
      held.replaceChildren(photo(hand.thing, 56, hand.id), h('span', { class: 'isl-count', hidden: n < 2, text: String(n) }));
      held.title = nameOf(hand.thing);
    }
    turnKey.hidden = hand.thing === 'road'; // roads turn by themselves
    bagKey.hidden = hand.from === 'bag';
  };
  const drawGhost = () => {
    const { view } = stage;
    const over = !hand && cell && thingAt(model, cell);
    box.toggleAttribute('data-over', !!over);
    box.toggleAttribute('data-hand', !!hand);
    if (!view) return;
    if (!hand) {
      view.ghost(over || isKeyboard ? cell : null);
      return;
    }
    if (cell && !hand.isTurned && hand.from === 'bag') hand.turn = turnFor(board(), hand.thing, cell);
    const { gives } = KINDS[hand.thing];
    view.ghost(cell, hand.thing, hand.turn, isThere(cell), gives && gives !== 'road' ? REACH : 0, hand.id);
  };
  const drawMarks = () => {
    const isOpen = mode === 'island';
    const list = !isOpen
      ? []
      : hand
        ? promises()
        : isParty() // first the feast, then the next wish
          ? []
          : wishes(model, due)
              .filter((w) => !thanking.has(w.house.id))
              .map(({ house, need }) => ({ house, need, kind: /** @type {const} */ ('wish') }));
    if (list.some((b) => b.kind === 'happy')) page.dataset.happy = 'true';
    else delete page.dataset.happy;
    bubbles.show(list);
  };
  /** What depends on the place under the finger. */
  const point = () => {
    drawGhost();
    drawMarks();
    if (!hint.classList.contains('is-bad') && !hint.classList.contains('is-good')) tell();
  };
  const refresh = () => {
    closeWish();
    drawTray();
    drawTown();
    buyKey.hidden = isNew(); // the first visit has enough to do
    main.textContent = T(mode === 'getting' ? 'getting' : hand ? 'put' : 'play');
    main.disabled = mode === 'getting' || mode === 'loading';
    main.classList.toggle('is-calling', !hand && mode === 'island' && isNew() && !bag.house.length);
    point();
  };

  // ---------- The thing in hand ----------
  const take = (
    /** @type {string} */ id,
    /** @type {IslandThing} */ thing,
    /** @type {{ from?: Hand['from'], turn?: Turn, spot?: IslandCell | null, after?: IslandCell | null }} */ {
      from = 'bag',
      turn = 0,
      spot,
      after = null,
    } = {},
  ) => {
    const where = spot ?? goodCell(model, thing, { families: waitingFor(model, KINDS[thing].gives), house: family, after });
    hand = { id, thing, turn, isTurned: false, from, isNext: !!after, spot: where };
    cell = where;
    if (from === 'island') stage.view?.update(board());
  };
  const choose = (/** @type {IslandThing} */ thing) => {
    if (drag.isDragged || mode !== 'island') return;
    const isSame = hand?.from === 'bag' && hand.thing === thing;
    letGo();
    if (isSame || !bag[thing].length) return;
    take(bag[thing][0], thing);
    sound('turn');
    tell();
    refresh();
  };
  /** Back to where it was. isRefused: the first house and road do not jump into the hand again. */
  let isRefused = false;
  function letGo(isMeant = false) {
    const stood = hand?.from === 'island';
    if (hand && isMeant) isRefused = true;
    hand = null;
    if (stood) stage.view?.update(model);
    tell();
    refresh();
    if (isMeant) goOn();
  }
  /** Why it cannot stand there. */
  const complain = (/** @type {IslandThing} */ thing, /** @type {IslandCell} */ c) => {
    const cells = cellsOf(thing, c);
    const why = cells.some((one) => thingAt(board(), one))
      ? 'taken'
      : cells.every((one) => landAt(model, one) !== 'sea')
        ? (KINDS[thing].ground ?? 'grass')
        : 'sea';
    tell(T(why), 'bad');
    KFG.shake(hint);
  };
  let paved = 0; // roads put one after another: each sounds a little higher
  /** @returns {boolean} the thing in hand stands now */
  const putAt = (/** @type {IslandCell | null} */ target) => {
    if (!hand || !target) return false;
    cell = target;
    if (!isThere(target)) {
      point();
      complain(hand.thing, target);
      return false;
    }
    if (hand.from === 'bag' && !hand.isTurned) hand.turn = turnFor(board(), hand.thing, target);
    const { id, thing, turn, from, isNext } = hand;
    if (!isNext) paved = 0;
    hand = null;
    change((now) => putThing(now, id, target, turn));
    if (thing === 'road') sound('road', { count: ++paved });
    else sound(KINDS[thing].group === 'building' ? 'build' : 'tap');
    // a street goes on while there are roads
    const next = thing === 'road' && from === 'bag' ? bag.road[0] : null;
    if (next) take(next, 'road', { after: target });
    else if (!isKeyboard) cell = null;
    stage.view.update(board());
    tell();
    refresh();
    thankNew();
    if (!next) {
      family = null;
      goOn();
    }
    return true;
  };
  const putHere = () => putAt(cell ?? hand?.spot ?? null);
  function turnThing() {
    if (mode !== 'island') return;
    if (hand) {
      if (hand.thing === 'road') return;
      hand.turn = /** @type {Turn} */ ((hand.turn + 1) % 4);
      hand.isTurned = true;
      sound('turn');
      drawGhost();
      return;
    }
    const item = cell && thingAt(model, cell);
    if (!item || item.thing === 'road') return;
    change((now) => putThing(now, item.id, item, /** @type {Turn} */ ((item.turn + 1) % 4)));
    sound('turn');
    stage.view.update(model);
    refresh();
  }
  function toBag() {
    const id = hand ? hand.from === 'island' && hand.id : isKeyboard && cell && thingAt(model, cell)?.id;
    if (!id) return;
    hand = null;
    change((now) => bagThing(now, id));
    sound('turn');
    stage.view.update(model);
    tell();
    refresh();
  }
  const pick = (/** @type {IslandCell} */ target) => {
    if (mode !== 'island') return;
    if (hand) {
      putAt(target);
      return;
    }
    closeWish();
    const item = thingAt(model, target);
    if (!item) return;
    take(item.id, item.thing, { from: 'island', turn: item.turn, spot: { x: item.x, y: item.y } });
    sound('turn');
    tell();
    refresh();
  };

  // ---------- Dragging from the bag ----------
  shelf.addEventListener(
    'wheel',
    (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) shelf.scrollLeft += e.deltaY;
    },
    { passive: true },
  );
  const drag = createDrag({
    box,
    view: () => (mode === 'island' ? stage.view : null),
    isScroller: () => shelf.classList.contains('is-long'),
    onStart: (tile) => {
      const thing = /** @type {IslandThing} */ (tile.dataset.thing);
      letGo();
      page.classList.add('is-dragging'); // the bag stays: the finger holds its tile
      take(bag[thing][0], thing);
      sound('turn');
      cell = null;
      const picture = h('div', { class: 'isl-drag' }, photo(thing, 84, hand.id));
      page.append(picture);
      tell();
      refresh();
      return picture;
    },
    onMove: (next) => {
      cell = next;
      point();
    },
    onEnd: (isMeant) => {
      page.classList.remove('is-dragging');
      if (isMeant && cell && putAt(cell)) return;
      const [missed, thing] = [isMeant ? cell : null, hand?.thing];
      letGo();
      if (missed && thing) complain(thing, missed);
    },
  });

  // ---------- Wishes ----------
  /** @type {{ el: HTMLElement, button: HTMLElement } | null} */
  let wishOpen = null;
  function closeWish() {
    if (!wishOpen) return;
    const { el, button } = wishOpen;
    wishOpen = null;
    bubbles.follow(null);
    if (el.contains(document.activeElement)) button.focus({ preventScroll: true });
    el.remove();
    button.setAttribute('aria-expanded', 'false');
    delete page.dataset.wish;
  }
  function openWish(/** @type {string} */ houseId, /** @type {HTMLElement} */ button) {
    const isSame = wishOpen?.button === button;
    closeWish();
    const wish = wishes(model, due).find((w) => w.house.id === houseId);
    if (isSame || !wish) return;
    const { level } = progress(save);
    const had = ownedKinds(save);
    const helpers = /** @type {IslandThing[]} */ (Object.keys(KINDS)).filter(
      (k) => KINDS[k].gives === wish.need && (bag[k].length || (KINDS[k].level <= level && !(KINDS[k].one && had.has(k)))),
    );
    const owned = helpers.find((k) => bag[k].length);
    const thing = owned ?? helpers.find((k) => KINDS[k].subject === wish.subject) ?? helpers[0];
    const el = wishCard({
      wish,
      thing,
      canPut: !!owned,
      onPut: () => {
        family = houseId;
        letGo();
        take(bag[thing][0], thing);
        sound('turn');
        tell();
        refresh();
      },
      onPlay: () => play({ first: wish.subject, house: houseId }),
    });
    marks.append(el);
    wishOpen = { el, button };
    page.dataset.wish = houseId;
    button.setAttribute('aria-expanded', 'true');
    bubbles.follow(() => {
      const [b, area] = [button.getBoundingClientRect(), box.getBoundingClientRect()];
      const [w, tall] = [el.offsetWidth, el.offsetHeight];
      const x = Math.max(8, Math.min(area.width - w - 8, b.left + b.width / 2 - area.left - w / 2));
      const above = b.top - area.top - tall - 10;
      const beside = b.right - area.left + 14;
      // over the bubble, else beside it (the house stays in sight), else under it
      const at =
        above >= 72
          ? [x, above]
          : beside + w < area.width - 80
            ? [beside, Math.max(72, b.top - area.top + b.height / 2 - tall / 2)]
            : [x, Math.min(area.height - tall - 8, b.bottom - area.top + 10)];
      el.style.transform = `translate(${Math.round(at[0])}px,${Math.round(at[1])}px)`;
    });
    el.querySelector('button').focus({ preventScroll: true });
  }

  /** Families with hearts over the roof just now: their next wish comes after them. @type {Set<string>} */
  const thanking = new Set();
  const HEARTS = 2300; // ms
  const ROW = 1600; // ms from the first family to the last: one building may please a whole street
  const CHIMES = 3; // sounds in a row at most
  /** Hearts for the needs that are met for the first time: the families one after another. */
  const thankNew = () => {
    const fresh = met(model).filter((m) => !save.thanked[key2(m)]);
    if (!fresh.length) return;
    change((now) => fresh.reduce((next, { house, need }) => thank(next, house.id, need), now));
    const glad = [...new Map(fresh.map((m) => [m.house.id, m.house])).values()];
    for (const house of glad) thanking.add(house.id);
    drawMarks();
    const gap = Math.min(800, ROW / Math.max(1, glad.length - 1));
    glad.forEach((house, i) =>
      setTimeout(
        () => {
          setTimeout(() => {
            thanking.delete(house.id);
            goOn();
            drawMarks();
          }, HEARTS);
          if (mode !== 'island' || sheets.isOpen) return;
          stage.view?.cheer?.(house);
          if (i < CHIMES) sound('thanks');
          if (!i) tell(T('thanks'), 'good');
        },
        250 + i * gap,
      ),
    );
  };

  // ---------- The way of the game ----------
  /** A level is reached and nobody has celebrated it yet. */
  const isParty = () => newLevel(save) !== null;
  /**
   * A quiet moment: nothing in hand, nothing open, no hearts in the air. Is there something that comes by itself?
   * One after another: a new level, a waiting offer, the first steps.
   */
  const goOn = () => {
    if (mode !== 'island' || hand || drag.isDragged || wishOpen || sheets.isOpen || thanking.size) return;
    const grown = newLevel(save);
    if (grown !== null) {
      feast(grown);
      return;
    }
    const waiting = Object.keys(save.offers)
      .sort()
      .find((id) => save.offers[id].split(',').some(kindOf));
    if (waiting) {
      showOffer(waiting);
      return;
    }
    if (!isNew() || isRefused) return;
    // the first visit: the house, then the road to it, are in the hand already
    const thing = bag.house.length ? 'house' : bag.road.length && wishes(model, due).some((w) => w.need === 'road') ? 'road' : null;
    if (!thing) return;
    take(bag[thing][0], thing);
    tell();
    refresh();
  };

  /** Fireworks over the whole island, then the card with what is new. The level counts as celebrated when the child has seen the card. */
  const feast = (/** @type {number} */ level) => {
    setMode('sheet');
    refresh();
    stage.view?.home();
    stage.view?.fireworks?.();
    sound('fireworks');
    setTimeout(
      () =>
        sheets.grown({ level, kinds: unlockedAt(level).sort((a, b) => (KINDS[b].span ?? 1) - (KINDS[a].span ?? 1)) }, () => {
          change((now) => celebrate(now, level));
          setMode('island');
          refresh();
          main.focus({ preventScroll: true });
          goOn();
        }),
      KFG.reduced() ? 400 : 1500,
    );
  };

  // ---------- Decorations for coins ----------
  /** @type {{ draw: () => void } | null} */
  let decorOpen = null;
  function openDecor() {
    if (mode !== 'island' || sheets.isOpen) return;
    letGo();
    setMode('sheet');
    refresh();
    decorOpen = sheets.decor({
      kinds: forSale(new Date()),
      coins: () => KF.get().coins,
      inBag: (kind) => bag[kind].length,
      buy: (kind) => {
        const id = newId('d');
        const now = readSave(KF.gameData(SLUG));
        if (buy(now, id, kind) === now) return 'full'; // asked before the coins are taken
        if (!KF.spendCoins(KINDS[kind].price)) return 'poor';
        change((next) => buy(next, id, kind));
        refresh();
        return 'done';
      },
      onClose: () => {
        decorOpen = null;
        setMode('island');
        refresh();
        goOn();
      },
    });
  }

  /** Something to play with; a parent in the sandbox gets the example history. */
  const ready = (async () => {
    if (KF.TEST_MODE && !subjects().length && params.get('example') !== 'off') await fillExample();
    due = dueSubjects();
  })().catch((e) => console.error(e));

  const sorry = () => tell(T(navigator.onLine ? 'failed' : 'offline'), 'bad');

  const askPlay = async () => {
    if (mode !== 'island') return;
    closeWish();
    letGo();
    setMode('getting');
    refresh();
    await ready;
    /** @type {MixSubject[] | null} */
    const known = await playableSubjects().catch((e) => {
      console.warn(String(e));
      return null;
    });
    setMode('island');
    refresh();
    if (!known) sorry();
    else if (!known.length) sheets.toSchool(goOn);
    else if (known.length === 1) play();
    else sheets.choose(known, (subject) => play({ subject }), goOn);
  };

  const play = async (
    /** @type {{ subject?: MixSubject | null, first?: MixSubject | null, house?: string | null }} */ {
      subject = null,
      first = null,
      house = null,
    } = {},
  ) => {
    if (mode !== 'island') return;
    letGo();
    family = house;
    setMode('getting');
    refresh();
    await ready;
    const items = await prepare({ subject, first }).catch((e) => {
      console.warn(String(e));
      return /** @type {MixItem[] | null} */ (null);
    });
    if (!items?.length) {
      setMode('island');
      refresh();
      if (items) sheets.toSchool(goOn);
      else sorry();
      return;
    }
    setMode('round');
    refresh();
    stage.view?.rest?.(true);
    controls.inert = box.inert = true;
    roundRoot.hidden = false;
    document.documentElement.classList.add('is-round');
    scrollTo({ top: 0, behavior: 'instant' });
    KF.roundStart(SLUG);
    const back = () => {
      document.documentElement.classList.remove('is-round');
      roundRoot.hidden = true;
      controls.inert = box.inert = false;
      stage.view?.rest?.(false);
      due = dueSubjects();
      setMode('island');
      breathe();
    };
    playRound(roundRoot, {
      items,
      slug: SLUG,
      onQuit: () => {
        KF.roundAbandon();
        back();
        family = null;
        refresh();
        main.focus({ preventScroll: true });
        goOn();
      },
      onFinish: (result) => {
        const receipt = KF.finishGame(SLUG, { ...result, bonus: 0 });
        back();
        reward(result, receipt, [...new Set(items.map((item) => item.subject))]);
      },
    });
  };

  /** Everything a round gives is saved before it is shown. */
  const reward = (
    /** @type {{ score: number, max: number }} */ { score, max },
    /** @type {KFRoundReceipt} */ receipt,
    /** @type {MixSubject[]} */ played,
  ) => {
    const id = newId('r');
    const day = utcDay();
    load();
    const isFull = Object.keys(save.days[day] ?? {}).length >= DAY_LIMIT;
    const got = rewardOf({ save, model, day, score, max, subjects: played, dueSubjects: due, rnd: Math.random, date: new Date() });
    const roads = roadsFor(save);
    change((now) => {
      let next = now;
      for (let i = 1; i <= roads; i++) next = give(next, `${id}-r${i}`, 'road');
      if (got.offer) return countRound(offer(next, id, got.offer), day, id);
      return got.gift ? give(next, `${id}-g`, got.gift) : next;
    });
    refresh();
    const coins = h('span', { class: 'isl-coins' });
    const result = h('div', { class: 'isl-result' }, h('span', { class: 'isl-score', text: T('score', { score, max }) }), coins);
    if (got.offer) showOffer(id, { result, receipt, coins, roads });
    else {
      setMode('sheet');
      const isBuilt = progress(save).owned >= CITY_LIMIT;
      const isTomorrow = isFull && score >= Math.ceil((max * 5) / 8);
      const text = got.gift ? (isTomorrow ? 'giftLimit' : 'giftText') : isBuilt ? 'builtText' : isTomorrow ? 'tomorrow' : 'tryAgain';
      const title = got.gift ? 'gift' : isBuilt ? 'built' : 'played';
      const card = sheets.gift({ thing: got.gift ?? null, id: `${id}-g`, title: T(title), text: T(text), result, roads }, () => {
        setMode('island');
        family = null;
        refresh();
        fly([...(got.gift ? [got.gift] : []), .../** @type {IslandThing[]} */ (Array(roads).fill('road'))]);
        main.focus({ preventScroll: true });
        goOn();
      });
      KFUI.roundResult(card, receipt, { into: coins, win: false });
    }
  };

  /** The offer on the screen. @type {{ id: string, close: () => void } | null} */
  let offerOpen = null;
  /** The three buildings of a round; `round` = it has just been played (else: the choice waited). */
  const showOffer = (
    /** @type {string} */ id,
    /** @type {{ result: HTMLElement, receipt: KFRoundReceipt, coins: HTMLElement, roads: number } | null} */ round = null,
  ) => {
    const kinds = /** @type {IslandThing[]} */ (save.offers[id].split(',').filter((name) => kindOf(name)));
    if (!kinds.length) return; // all from a newer version of the page: they wait for it
    setMode('sheet');
    refresh();
    const wanted = (/** @type {IslandNeed | null} */ need) => waitingFor(model, need);
    const had = ownedKinds(save);
    const sheet = sheets.offer(
      {
        kinds,
        idOf: (kind) => prizeId(id, kind),
        wanted: (need) => wanted(need).length > 0,
        isNew: (kind) => !had.has(kind),
        result: round?.result ?? null,
        roads: round?.roads ?? 0,
      },
      (kind) => {
        offerOpen = null;
        setMode('island');
        change((now) => takeOffer(now, id, kind));
        if (!bag[kind].includes(prizeId(id, kind))) {
          // another device or tab was faster
          refresh();
          goOn();
          return;
        }
        const { gives } = KINDS[kind];
        if (!wanted(gives).some((house) => house.id === family)) family = null;
        stage.view?.update(model);
        take(prizeId(id, kind), kind);
        sound('turn');
        tell();
        refresh();
        if (round) fly(/** @type {IslandThing[]} */ (Array(round.roads).fill('road')));
        main.focus({ preventScroll: true });
      },
    );
    offerOpen = { id, close: sheet.close };
    if (!round) return;
    KFUI.roundResult(sheet.card, round.receipt, { into: round.coins, win: true });
    KFUI.confetti();
  };

  /** Pictures fly from the middle of the screen into the bag. */
  const fly = (/** @type {IslandThing[]} */ things) => {
    if (KFG.reduced()) return;
    const to = tray.getBoundingClientRect();
    const [x, y] = [innerWidth / 2, innerHeight * 0.45];
    things.forEach((thing, i) => {
      const el = h('div', { class: 'isl-fly', 'aria-hidden': 'true' }, photo(thing, 56));
      page.append(el);
      const from = `translate(${x - 28 + (i - (things.length - 1) / 2) * 44}px,${y}px)`;
      const move = el.animate(
        [
          { transform: `${from} scale(.4)`, opacity: 0 },
          { transform: `${from} scale(1.15)`, opacity: 1, offset: 0.35 },
          { transform: `translate(${to.left + to.width / 2 - 28}px,${to.top + 8}px) scale(.6)`, opacity: 0.3 },
        ],
        { duration: 760, delay: i * 90, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'both' },
      );
      move.onfinish = () => el.remove();
    });
  };

  // ---------- Keyboard ----------
  /** «Up» on the screen for every quarter turn of the camera. */
  const walk = (/** @type {number} */ dx, /** @type {number} */ dy) => {
    for (let i = stage.view.facing(); i > 0; i--) [dx, dy] = [dy, -dx];
    closeWish();
    isKeyboard = true;
    cell = cell ? step(model, cell, dx, dy) : (goodCell(model, 'tree') ?? { x: (model.size - 1) / 2, y: (model.size - 1) / 2 });
    if (hand) hand.spot = cell;
    point();
  };
  /** By place on the keyboard, so that they work in every language. @type {Record<string, () => void>} */
  const keys = {
    ArrowUp: () => walk(0, -1),
    ArrowDown: () => walk(0, 1),
    ArrowLeft: () => walk(-1, 0),
    ArrowRight: () => walk(1, 0),
    Enter: () => {
      if (hand) putHere();
      else if (isKeyboard && cell) pick(cell);
    },
    Space: () => main.click(),
    KeyP: askPlay,
    KeyB: () => buyKey.hidden || openDecor(),
    KeyR: turnThing,
    KeyQ: () => stage.view.turn(1),
    KeyE: () => stage.view.turn(-1),
    Equal: () => stage.view.zoom(1),
    NumpadAdd: () => stage.view.zoom(1),
    Minus: () => stage.view.zoom(-1),
    NumpadSubtract: () => stage.view.zoom(-1),
    Delete: toBag,
    Backspace: toBag,
    Escape: () => {
      if (wishOpen) {
        closeWish();
        goOn();
      } else {
        isKeyboard = false;
        letGo(true);
      }
    },
  };
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || !stage.view || mode !== 'island' || sheets.isOpen) return;
    if (document.querySelector('dialog[open]') || drag.isDragged) return;
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    const nth = digit && [...shelf.children][Number(digit[1]) - 1];
    const run = nth instanceof HTMLElement ? () => choose(/** @type {IslandThing} */ (nth.dataset.thing)) : keys[e.code];
    if (!run) return;
    if ((e.code === 'Enter' || e.code === 'Space') && e.target instanceof Element && e.target.closest('button,a')) return;
    e.preventDefault();
    if (e.repeat && !e.code.startsWith('Arrow')) return;
    if (digit || e.code.startsWith('Arrow')) box.focus({ preventScroll: true });
    if (digit) isKeyboard = true;
    run();
  });

  // ---------- Evening and winter ----------
  /** By the clock and the calendar of the device, as in the school; a parent may ask for another light or snow. @returns {IslandMood} */
  const moodNow = () => {
    const { evening, season } = ambience(new Date());
    const [light, snow] = KF.TEST_MODE ? [params.get('light'), params.get('snow')] : [];
    return {
      evening: light === 'evening' || (light !== 'day' && evening),
      snow: snow === 'on' || (snow !== 'off' && season === 'winter'),
    };
  };
  let mood = moodNow();
  /** At the start, every minute, when the page comes back and after a round (the island rests during it). */
  const breathe = () => {
    const next = moodNow();
    const isSame = next.evening === mood.evening && next.snow === mood.snow;
    if (isSame ? page.dataset.light : mode === 'round') return;
    mood = next;
    page.dataset.light = document.documentElement.dataset.light = mood.evening ? 'evening' : 'day';
    page.dataset.snow = mood.snow ? 'on' : 'off';
    if (!isSame) stage.view?.mood(mood);
  };

  // ---------- The two views ----------
  const quality = params.get('quality') ?? '';
  const stage = createStage(box, {
    me: playerLook(),
    model: board,
    mood: () => mood,
    asked: params.get('view'),
    fixed: /^[0-3]$/.test(quality) ? /** @type {IslandQuality} */ (Number(quality)) : null,
    onPick: (target) => {
      isKeyboard = false;
      pick(target);
    },
    onHover: (target) => {
      if (mode !== 'island' || drag.isDragged) return;
      if (target) isKeyboard = false;
      else if (isKeyboard) return;
      // the mouse went away, to a button: the thing waits at its own place again
      cell = target ?? hand?.spot ?? null;
      point();
    },
    onCamera: () => bubbles.layout(),
    onShown: (isFirst) => {
      loading.remove();
      page.dataset.reason = stage.reason ?? '';
      if (mode === 'round') stage.view.rest?.(true);
      people.show(stage.view);
      point();
      if (isFirst) {
        buyKey.prepend(photo('flowers', 40));
        ready.then(begin);
      }
    },
  });

  const begin = () => {
    setMode('island');
    tell();
    refresh();
    thankNew();
    goOn();
    page.dataset.ready = 'true';
  };

  // ---------- Go ----------
  // Synced from another device, or changed in another tab.
  KF.on('change', () => {
    decorOpen?.draw(); // the wallet
    if (JSON.stringify(KF.gameData(SLUG)) === seen) return;
    const before = hand?.id;
    load();
    stage.view?.update(board());
    if (mode === 'loading') return;
    if (before && !hand) tell();
    if (offerOpen && !Object.hasOwn(save.offers, offerOpen.id)) {
      // answered on another device
      offerOpen.close();
      offerOpen = null;
      setMode('island');
    }
    refresh();
    decorOpen?.draw();
    goOn();
  });
  // Another player, or a page the browser kept while the child was elsewhere («back»): what this page holds in memory is not theirs or is old.
  const player = KF.auth.user?.id;
  KF.on('auth', () => {
    if (KF.auth.user?.id !== player) location.reload();
  });
  addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload();
  });
  document.addEventListener('visibilitychange', () => document.hidden || breathe());
  setInterval(breathe, 60_000);
  setMode('loading');
  // a ready town for a parent: only into an empty sandbox, so a reload keeps what was built since
  const sample = KF.TEST_MODE && !Object.keys(KF.gameData(SLUG)).length && sampleTown(Number(params.get('town')));
  if (sample) KF.gameData(SLUG, sample);
  breathe();
  load();
  refresh();
  stage.start();

  /** For tests and for the console. */
  Object.assign(window, {
    KFIsland: {
      get view() {
        return stage.view;
      },
      get save() {
        return save;
      },
      get model() {
        return model;
      },
      get bag() {
        return bag;
      },
      get hand() {
        return hand;
      },
      get cell() {
        return cell;
      },
      get mode() {
        return mode;
      },
      get wishes() {
        return wishes(model, due);
      },
      get people() {
        return people.walkers;
      },
      get mood() {
        return mood;
      },
      show: stage.show,
    },
  });
};

// The registry of kf.js decides who may play: while it says 'beta', only a parent (?parent).
if (KF.siteGames().some((game) => game.slug === SLUG && KF.isPlayable(game))) {
  document.title = `${T('page')} — Keeper Fun Games`;
  T.apply();
  start();
} else location.replace('../../');
