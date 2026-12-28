// The island prototype (?parent only; plan .pi/plan-island-proto.md): shows the island, puts things on it, measures the speed.
// Not a game: no coins, no saving, no entry in KF.GAMES. Addresses: ?view=2d | 3d, ?quality=0…3 (fixed level), ?island=full,
// ?light=day | evening, ?snow=on | off (the look; the report names it).
// @ts-check

import { report, summary } from './bench.js';
import { createDrag } from './drag.js';
import { icon } from './icons.js';
import { canPlace, exampleIsland, fullIsland, landAt, move, place, remove, step, thingAt } from './model.js';
import { createStage } from './stage.js';
import { THINGS } from './things3d.js';
import * as drawn from './view2d.js';

/** @typedef {0 | 1 | 2 | 3} Turn */
/** @typedef {import('./stage.js').Reason} Reason */

const T = KF.i18n({
  uk: {
    page: 'Острів',
    island: 'Острів. Стрілки ведуть по клітинках, Enter ставить і бере.',
    back: 'До каталогу',
    loading: 'Готую острів…',
    left: 'Повернути острів ліворуч',
    right: 'Повернути острів праворуч',
    closer: 'Ближче',
    farther: 'Далі',
    home: 'Увесь острів',
    turn: 'Повернути річ',
    bin: 'Прибрати з острова',
    drop: 'Покласти назад',
    where: 'Торкнись місця на острові',
    bad: 'Сюди не стане',
    kinds: 'Вигляд острова',
    live: '{fps} к/с · якість {q}',
    rest: 'пауза · якість {q}',
    drawn: 'намальований',
    check: 'Перевірити швидкість',
    stop: 'Зупинити',
    testing: '{name}: {s} с',
    example: 'Малий острів',
    full: 'Великий острів',
    result: 'Швидкість на цьому пристрої',
    fps: 'кадрів/с',
    low: 'найменше',
    quality: 'якість',
    load: 'Завантаження: {bundle} · перша картинка: {frame}',
    seconds: '{n} с',
    copy: 'Копіювати',
    copied: 'Скопійовано',
    close: 'Закрити',
    webgl: 'Тут немає WebGL 2.',
    bundle: '3D не завантажилося.',
    lost: 'Відеокарта перестала відповідати.',
    motion: 'У налаштуваннях вимкнено анімації.',
    slow: '3D тут надто повільне.',
    observatory: 'Обсерваторія',
    cafe: 'Англійський будиночок',
    library: 'Бібліотека',
    greenhouse: 'Теплиця',
    lighthouse: 'Маяк',
    tree: 'Дерево',
    bench: 'Лавка',
    lantern: 'Ліхтар',
    flag: 'Прапор',
  },
  es: {
    page: 'La isla',
    island: 'La isla. Las flechas recorren las casillas; Intro pone y coge.',
    back: 'Al catálogo',
    loading: 'Preparando la isla…',
    left: 'Girar la isla a la izquierda',
    right: 'Girar la isla a la derecha',
    closer: 'Más cerca',
    farther: 'Más lejos',
    home: 'Toda la isla',
    turn: 'Girar el objeto',
    bin: 'Quitar de la isla',
    drop: 'Dejarlo como estaba',
    where: 'Toca un sitio de la isla',
    bad: 'Aquí no cabe',
    kinds: 'Aspecto de la isla',
    live: '{fps} fps · calidad {q}',
    rest: 'pausa · calidad {q}',
    drawn: 'dibujada',
    check: 'Medir la velocidad',
    stop: 'Parar',
    testing: '{name}: {s} s',
    example: 'Isla pequeña',
    full: 'Isla grande',
    result: 'Velocidad en este dispositivo',
    fps: 'fps',
    low: 'mínimo',
    quality: 'calidad',
    load: 'Carga: {bundle} · primera imagen: {frame}',
    seconds: '{n} s',
    copy: 'Copiar',
    copied: 'Copiado',
    close: 'Cerrar',
    webgl: 'Aquí no hay WebGL 2.',
    bundle: 'El 3D no se ha cargado.',
    lost: 'La tarjeta gráfica no responde.',
    motion: 'Las animaciones están desactivadas.',
    slow: 'El 3D va demasiado lento aquí.',
    observatory: 'Observatorio',
    cafe: 'Casita inglesa',
    library: 'Biblioteca',
    greenhouse: 'Invernadero',
    lighthouse: 'Faro',
    tree: 'Árbol',
    bench: 'Banco',
    lantern: 'Farola',
    flag: 'Bandera',
  },
});
const { h } = KFG;

const start = () => {
  document.title = `${T('page')} — Keeper Fun Games`;
  const params = new URLSearchParams(location.search);
  const asked = params.get('view');
  const fixed = /^[0-3]$/.test(params.get('quality') ?? '') ? /** @type {IslandQuality} */ (Number(params.get('quality'))) : null;

  /** @type {IslandMood} */
  const mood = { evening: params.get('light') === 'evening', snow: params.get('snow') === 'on' };
  const look = [mood.evening && 'evening', mood.snow && 'snow'].filter(Boolean).join(', ');

  let model = params.get('island') === 'full' ? fullIsland() : exampleIsland();
  /** The thing in hand; with `id` it was standing on the island. @type {{ thing: IslandThing, turn: Turn, id?: string } | null} */
  let hand = null;
  /** @type {IslandCell | null} */
  let cell = null; // under the mouse, the finger or the keyboard cursor
  let keyboard = false; // the cursor is shown even with an empty hand
  /** @type {IslandView | null} */
  let view = null;

  // ---------- What is on the page ----------
  const key = (/** @type {import('./icons.js').IconName} */ name, /** @type {() => void} */ press, cls = '') =>
    h(
      'button',
      { type: 'button', id: `isl-${name}`, class: `isl-key ${cls}`, 'aria-label': T(name), title: T(name), onclick: press },
      icon(name),
    );
  const loading = h('p', { class: 'isl-loading', role: 'status', text: T('loading') });
  const box = h('div', { class: 'isl-view', id: 'isl-view', tabindex: '0', role: 'application', 'aria-label': T('island') }, loading);
  const live = h('span', { class: 'isl-live', id: 'isl-live' });
  const why = h('p', { class: 'isl-why', id: 'isl-why', role: 'status', hidden: true });
  const kinds = /** @type {const} */ (['3d', '2d']).map((kind) =>
    h('button', { type: 'button', id: `isl-${kind}`, 'aria-pressed': 'false', onclick: () => show(kind), text: kind.toUpperCase() }),
  );
  const testText = h('span', { text: T('check') });
  const testButton = h(
    'button',
    {
      type: 'button',
      id: 'isl-test',
      class: 'isl-test',
      'aria-label': T('check'),
      title: T('check'),
      onclick: () => (stopTest ? stopTest() : test()),
    },
    icon('check'),
    testText,
  );
  const panel = h(
    'section',
    { class: 'isl-panel', id: 'isl-panel' },
    live,
    h('div', { class: 'isl-kinds', role: 'group', 'aria-label': T('kinds') }, kinds),
    testButton,
    why,
  );
  const tiles = THINGS.map((thing) =>
    h('button', {
      type: 'button',
      class: 'isl-tile',
      'data-thing': thing,
      'aria-pressed': 'false',
      'aria-label': T(thing),
      title: T(thing),
      onclick: () => choose(thing),
    }),
  );
  const [turnKey, binKey, dropKey] = [key('turn', turnThing), key('bin', bin), key('drop', letGo)];
  const hint = h('p', { class: 'isl-hint', id: 'isl-hint', role: 'status' });
  const fill = h('i');
  const bar = h('div', { class: 'isl-bar', hidden: true }, fill);
  const page = KFG.$('isl');
  page.append(
    box,
    bar,
    h('a', { class: 'isl-key isl-back', id: 'isl-back', href: '../../', 'aria-label': T('back'), title: T('back') }, icon('back')),
    panel,
    h(
      'div',
      { class: 'isl-camera' },
      key('left', () => view?.turn(1)),
      key('right', () => view?.turn(-1)),
      key('closer', () => view?.zoom(1)),
      key('farther', () => view?.zoom(-1)),
      key('home', () => view?.home()),
    ),
    hint,
    h('div', { class: 'isl-tray' }, h('div', { class: 'isl-shelf' }, tiles), h('div', { class: 'isl-hand' }, turnKey, binKey, dropKey)),
  );
  page.hidden = false;

  // ---------- The things ----------
  /** The island without the thing in hand. */
  const board = () => (hand?.id ? remove(model, hand.id) : model);
  let hintTimer = 0;
  const say = (/** @type {'where' | 'bad' | null} */ text) => {
    clearTimeout(hintTimer);
    hint.textContent = text ? T(text) : '';
    hint.classList.toggle('is-bad', text === 'bad');
    if (text === 'bad') hintTimer = window.setTimeout(() => say(hand ? 'where' : null), 2200);
  };
  const refresh = () => {
    for (const tile of tiles) tile.setAttribute('aria-pressed', String(!!hand && !hand.id && tile.dataset.thing === hand.thing));
    turnKey.disabled = dropKey.disabled = !hand;
    binKey.disabled = !hand?.id;
    box.toggleAttribute('data-hand', !!hand);
    ghost();
  };
  const ghost = () => {
    const over = !hand && cell && thingAt(model, cell);
    if (over) box.dataset.over = 'thing';
    else delete box.dataset.over;
    if (hand) view?.ghost(cell, hand.thing, hand.turn, !!cell && canPlace(board(), hand.thing, cell));
    else view?.ghost(over || keyboard ? cell : null);
  };

  /** A free place near the middle of the island: the thing in hand is seen at once, and the keyboard starts there. */
  const freeCell = (/** @type {IslandThing} */ thing) => {
    const middle = (model.size - 1) / 2;
    const far = (/** @type {IslandCell} */ c) => Math.hypot(c.x - middle, c.y - middle);
    return model.land
      .map((_, i) => ({ x: i % model.size, y: Math.floor(i / model.size) }))
      .filter((c) => canPlace(model, thing, c))
      .reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
  };

  const choose = (/** @type {IslandThing} */ thing) => {
    if (drag.isDragged) return;
    const same = hand && !hand.id && hand.thing === thing;
    letGo();
    if (same) return;
    hand = { thing, turn: 0 };
    if (!cell || !canPlace(model, thing, cell)) cell = freeCell(thing);
    say('where');
    refresh();
  };
  const take = (/** @type {IslandPlaced} */ item) => {
    hand = { thing: item.thing, turn: item.turn, id: item.id };
    cell = { x: item.x, y: item.y };
    view.update(board());
    say('where');
    refresh();
  };
  /** Back to where it was. */
  function letGo() {
    const stood = !!hand?.id;
    hand = null;
    if (stood) view.update(model);
    say(null);
    refresh();
  }
  /** @returns {boolean} the thing in hand stands now */
  const putAt = (/** @type {IslandCell} */ target) => {
    cell = target;
    if (!hand || !canPlace(board(), hand.thing, target)) {
      say('bad');
      ghost();
      return false;
    }
    model = hand.id ? move(model, hand.id, target, hand.turn) : place(model, hand.thing, target, hand.turn);
    hand = null;
    say(null);
    view.update(model);
    refresh();
    return true;
  };
  function turnThing() {
    if (hand) {
      hand.turn = /** @type {Turn} */ ((hand.turn + 1) % 4);
      ghost();
      return;
    }
    const item = cell && thingAt(model, cell);
    if (!item) return;
    model = move(model, item.id, item, /** @type {Turn} */ ((item.turn + 1) % 4));
    view.update(model);
  }
  function bin() {
    const id = hand ? hand.id : keyboard && cell && thingAt(model, cell)?.id;
    if (!id) return;
    hand = null;
    model = remove(model, id);
    view.update(model);
    say(null);
    refresh();
  }
  const pick = (/** @type {IslandCell} */ target) => {
    if (stopTest) return;
    if (hand) {
      putAt(target);
      return;
    }
    const item = thingAt(model, target);
    if (item) take(item);
  };

  // ---------- Dragging from the shelf ----------
  const drag = createDrag({
    box,
    view: () => view,
    onStart: (tile) => {
      const thing = /** @type {IslandThing} */ (tile.dataset.thing);
      letGo();
      hand = { thing, turn: 0 };
      cell = null;
      const picture = h('div', { class: 'isl-drag' }, drawn.portrait(thing, 168));
      picture.firstElementChild.setAttribute('style', 'width:100%;height:100%');
      page.append(picture);
      say('where');
      refresh();
      return picture;
    },
    onMove: (next) => {
      cell = next;
      ghost();
    },
    onEnd: (isMeant) => {
      if (isMeant && cell && putAt(cell)) return;
      const missed = isMeant && cell;
      letGo();
      if (missed) say('bad');
    },
  });
  tiles.forEach(drag.watch);

  // ---------- Keyboard ----------
  /** «Up» on the screen for every quarter turn of the camera. */
  const walk = (/** @type {number} */ dx, /** @type {number} */ dy) => {
    for (let i = view.facing(); i > 0; i--) [dx, dy] = [dy, -dx];
    keyboard = true;
    cell = cell ? step(model, cell, dx, dy) : freeCell('tree');
    if (hand) say('where');
    ghost();
  };
  /** By place on the keyboard, so that they work in every language. @type {Record<string, () => void>} */
  const keys = {
    ArrowUp: () => walk(0, -1),
    ArrowDown: () => walk(0, 1),
    ArrowLeft: () => walk(-1, 0),
    ArrowRight: () => walk(1, 0),
    Enter: () => cell && pick(cell),
    KeyR: turnThing,
    KeyQ: () => view.turn(1),
    KeyE: () => view.turn(-1),
    Equal: () => view.zoom(1),
    NumpadAdd: () => view.zoom(1),
    Minus: () => view.zoom(-1),
    NumpadSubtract: () => view.zoom(-1),
    Delete: bin,
    Backspace: bin,
    Escape: () => {
      keyboard = false;
      letGo();
    },
  };
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || !view || document.querySelector('dialog[open]')) return;
    if (stopTest) {
      if (e.key === 'Escape') stopTest();
      return;
    }
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    const run = digit ? () => choose(THINGS[Number(digit[1]) - 1]) : keys[e.code];
    if (!run) return;
    if (e.code === 'Enter' && e.target instanceof Element && e.target.closest('button,a')) return;
    e.preventDefault();
    if (e.repeat && !e.code.startsWith('Arrow')) return;
    if (digit || e.code.startsWith('Arrow')) box.focus({ preventScroll: true });
    if (digit) keyboard = true;
    run();
  });

  // ---------- The two views ----------
  /** Times of the first picture, ms from the navigation start. @type {IslandReport['load']} */
  const load = { bundle: null, frame: null };
  let lastFrame = 0;
  /** @type {((ms: number) => void) | null} */
  let measuring = null;

  const stage = createStage(box, {
    model: board,
    mood: () => mood,
    asked,
    fixed,
    isBusy: () => !!stopTest,
    onPick: (target) => {
      keyboard = false;
      pick(target);
    },
    onHover: (target) => {
      if (stopTest) return;
      if (target) keyboard = false;
      else if (keyboard || hand) return; // the thing in hand stays where it was seen last
      cell = target;
      ghost();
    },
    onFrame: (ms) => {
      lastFrame = performance.now();
      measuring?.(ms);
    },
    onBundle: () => {
      if (!view) load.bundle ??= performance.now();
    },
    onShown: (isFirst) => {
      view = stage.view;
      stopTest?.(); // it was measuring the other view
      loading.remove();
      if (isFirst)
        requestAnimationFrame(() =>
          setTimeout(() => {
            load.frame = performance.now();
            page.dataset.ready = 'true';
          }),
        );
      ghost();
      label();
    },
    onReason: () => label(),
  });
  const { show } = stage;
  const label = () => {
    for (const button of kinds) button.setAttribute('aria-pressed', String(button.id === `isl-${view?.kind}`));
    const { reason } = stage;
    why.hidden = !reason;
    why.textContent = reason ? T(reason) : '';
    page.dataset.reason = reason ?? '';
    tell();
  };
  const tell = () => {
    if (!view || stopTest) return;
    const { governor } = stage;
    const q = fixed ?? governor.quality;
    const fresh = performance.now() - lastFrame < 1200;
    live.textContent =
      view.kind === '2d' ? T('drawn') : fresh ? T('live', { fps: governor.fps ? Math.round(governor.fps) : '…', q }) : T('rest', { q });
    page.dataset.quality = view.kind === '3d' ? String(q) : '';
  };
  setInterval(tell, 500);

  // ---------- The speed test ----------
  const [SETTLE, MEASURE] = [1000, 8000]; // ms for each island
  /** @type {(() => void) | null} */
  let stopTest = null;

  /** Drawn frames of one island while the camera goes round. @returns {Promise<IslandRun | null>} null = stopped */
  const measure = (/** @type {IslandModel} */ island, /** @type {string} */ name, /** @type {number} */ done) =>
    new Promise((resolve) => {
      const kind = view.kind;
      /** @type {number[]} */
      const frames = [];
      let time = -SETTLE;
      view.update(island);
      view.spin(true);
      const finish = (/** @type {boolean} */ whole) => {
        measuring = null;
        view.spin(false);
        const run = { ...summary(frames), ...(kind === '3d' ? { quality: fixed ?? stage.governor.quality } : {}) };
        resolve(whole ? run : null);
      };
      stopTest = () => finish(false);
      measuring = (ms) => {
        if (view.kind !== kind) {
          finish(false);
          return;
        }
        time += ms;
        if (time > 0) frames.push(ms);
        live.textContent = T('testing', { name, s: Math.max(0, Math.ceil((MEASURE - time) / 1000)) });
        fill.style.transform = `scaleX(${(done + (time + SETTLE) / (SETTLE + MEASURE)) / 2})`;
        if (time >= MEASURE) finish(true);
      };
    });

  const test = async () => {
    if (!view) return;
    keyboard = false;
    cell = null;
    letGo();
    page.classList.add('is-testing');
    bar.hidden = false;
    fill.style.transform = 'scaleX(0)';
    testText.textContent = T('stop');
    view.home();
    if (view.kind === '3d' && fixed === null) stage.restart();
    const small = await measure(exampleIsland(), T('example'), 0);
    const big = small && (await measure(fullIsland(), T('full'), 1));
    stopTest = null;
    page.classList.remove('is-testing');
    bar.hidden = true;
    testText.textContent = T('check');
    view.update(model);
    view.home();
    const tooSlow = view.kind === '3d' && fixed === null && stage.governor.gaveUp;
    if (big) showResult(small, big, tooSlow ? 'slow' : stage.reason);
    if (tooSlow && !stage.insisted) show('2d', 'slow');
    refresh();
    label();
  };

  const showResult = (/** @type {IslandRun} */ small, /** @type {IslandRun} */ big, /** @type {Reason | null} */ because) => {
    const { gpu } = view.info();
    const plain = report({
      device: navigator.userAgent,
      screen: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio || 1 },
      gpu,
      view: view.kind,
      ...(because ? { reason: because } : {}),
      load,
      example: small,
      full: big,
    });
    // the look, when it is not a day without snow
    const text = look ? plain.replace('\n', `\nLook: ${look}\n`) : plain;
    const levels = view.kind === '3d';
    const row = (/** @type {string} */ name, /** @type {IslandRun} */ run) =>
      h(
        'tr',
        {},
        h('th', { scope: 'row', text: name }),
        h('td', {}, h('b', { text: String(Math.round(run.fps)) })),
        h('td', { text: String(Math.round(run.low)) }),
        levels && h('td', { text: String(run.quality) }),
      );
    const time = (/** @type {number | null} */ ms) =>
      ms === null ? '—' : T('seconds', { n: (ms / 1000).toLocaleString(KF.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) });
    const facts = h('p', { class: 'isl-facts' }, T('load', { bundle: time(load.bundle), frame: time(load.frame) }), gpu && h('br'), gpu);
    const copy = h('button', { type: 'button', id: 'isl-copy', class: 'btn' }, T('copy'));
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(text);
        copy.textContent = T('copied');
      } catch {
        // no permission: the text to copy by hand
        if (dialog.querySelector('textarea')) return;
        const area = h('textarea', { readonly: true });
        area.value = text;
        facts.after(area);
        area.select();
      }
    });
    const dialog = h(
      'dialog',
      { class: 'isl-result', id: 'isl-result', 'aria-labelledby': 'isl-result-title', 'data-report': text },
      h('h2', { id: 'isl-result-title', text: T('result') }),
      h(
        'table',
        {},
        h(
          'thead',
          {},
          h('tr', {}, h('td'), h('th', { text: T('fps') }), h('th', { text: T('low') }), levels && h('th', { text: T('quality') })),
        ),
        h('tbody', {}, row(T('example'), small), row(T('full'), big)),
      ),
      facts,
      h(
        'div',
        { class: 'isl-buttons' },
        copy,
        h('button', { type: 'button', id: 'isl-close', class: 'btn btn-light', onclick: () => dialog.close() }, T('close')),
      ),
    );
    dialog.addEventListener('close', () => {
      dialog.remove();
      testButton.focus({ preventScroll: true });
    });
    document.body.append(dialog);
    dialog.showModal();
    copy.focus();
  };

  // ---------- Go ----------
  refresh();
  stage.start().then(() => {
    // the pictures of the shelf come after the island: nobody waits for them
    const paintNext = (/** @type {number} */ i) => {
      if (i >= tiles.length) return;
      tiles[i].append(drawn.portrait(THINGS[i], 136));
      requestAnimationFrame(() => paintNext(i + 1));
    };
    paintNext(0);
  });

  /** For tests and for the console. */
  Object.assign(window, {
    KFIsland: {
      get view() {
        return view;
      },
      get model() {
        return model;
      },
      get hand() {
        return hand;
      },
      get cell() {
        return cell;
      },
      show,
      landAt: (/** @type {IslandCell} */ c) => landAt(model, c),
    },
  });
};

if (KF.TEST_MODE) start();
else location.replace('../../');
