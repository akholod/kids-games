// Shared progress feedback. Load after kf.js.
'use strict';
(() => {
  const T = KF.i18n({
    uk: {
      achievement: '🏅 {title} — нове досягнення!',
      card: '🌟 Нова картка: {name}!',
      giftReady: 'Сюрприз у школі відкрився! Забери його 🎁',
      earnCap: 'Сьогодні в цій грі монети вже йдуть повільніше. Спробуй іншу гру! 🎮',
      'sync.synced.short': 'Збережено ✓',
      'sync.synced.long': 'Усе збережено. Прогрес однаковий на всіх пристроях.',
      'sync.pending.short': 'Зберігаю',
      'sync.pending.long': 'Зберігаю прогрес… Це кілька секунд.',
      'sync.offline.short': 'Без інтернету',
      'sync.offline.long': 'Немає інтернету. Прогрес чекає тут і збережеться, коли інтернет повернеться.',
      'sync.expired.short': 'Введи PIN',
      'sync.expired.long': 'Введи PIN ще раз, щоб прогрес зберігався.',
      'test.label': '🧪 Тест-режим · прогрес не зберігається',
      'test.sync.short': 'Тест',
      'test.sync.long': 'Тест-режим: гравець і прогрес живуть лише в цій вкладці, на сервер нічого не йде.',
      'test.exit': 'Вийти',
      'test.short': 'Тест',
      school: 'До школи',
      'purse.label': 'за матч',
      'purse.aria': 'Монети цього матчу: {n}. Вони стануть твоїми, коли дограєш до кінця.',
      'settle.text': 'тепер твої!',
      'leave.title': 'Вийти з матчу?',
      'leave.text': 'Якщо вийдеш зараз, монети цього матчу не зарахуються.',
      'leave.stay': 'Грати далі ⚽',
      'leave.go': 'Вийти',
      'round.purse.label': 'за раунд',
      'round.purse.aria': 'Монети цього раунду: {n}. Вони стануть твоїми, коли дограєш до кінця.',
      'round.leave.title': 'Вийти з раунду?',
      'round.leave.text': 'Якщо вийдеш зараз, монети цього раунду не зарахуються.',
      'round.leave.stay': 'Грати далі',
    },
    es: {
      achievement: '🏅 {title} — ¡nuevo logro!',
      card: '🌟 ¡Carta nueva: {name}!',
      giftReady: '¡Tu sorpresa del cole está abierta! Ve a buscarla 🎁',
      earnCap: 'Hoy en este juego las monedas ya llegan más despacio. ¡Prueba otro juego! 🎮',
      'sync.synced.short': 'Guardado ✓',
      'sync.synced.long': 'Todo guardado. Tu progreso es el mismo en todos los dispositivos.',
      'sync.pending.short': 'Guardando',
      'sync.pending.long': 'Guardando tu progreso… Son unos segundos.',
      'sync.offline.short': 'Sin internet',
      'sync.offline.long': 'No hay internet. Tu progreso espera aquí y se guardará cuando vuelva la conexión.',
      'sync.expired.short': 'Escribe tu PIN',
      'sync.expired.long': 'Escribe tu PIN otra vez para que tu progreso se guarde.',
      'test.label': '🧪 Modo de prueba · el progreso no se guarda',
      'test.exit': 'Salir',
      'test.short': 'Prueba',
      school: 'Al cole',
      'test.sync.short': 'Prueba',
      'test.sync.long': 'Modo de prueba: el jugador y el progreso solo viven en esta pestaña, no se envía nada al servidor.',
      'purse.label': 'en el partido',
      'purse.aria': 'Monedas de este partido: {n}. Serán tuyas cuando termines el partido.',
      'settle.text': '¡ya son tuyas!',
      'leave.title': '¿Salir del partido?',
      'leave.text': 'Si sales ahora, no recibirás las monedas de este partido.',
      'leave.stay': 'Seguir jugando ⚽',
      'leave.go': 'Salir',
      'round.purse.label': 'en la ronda',
      'round.purse.aria': 'Monedas de esta ronda: {n}. Serán tuyas cuando termines la ronda.',
      'round.leave.title': '¿Salir de la ronda?',
      'round.leave.text': 'Si sales ahora, no recibirás las monedas de esta ronda.',
      'round.leave.stay': 'Seguir jugando',
    },
  });
  /** A page that is not a football match says so with <html data-kf-round="round">: the purse and the leave question speak of a round.
   * @param {string} key @param {Record<string, unknown>} [vars] */
  const word = (key, vars) => T(document.documentElement.dataset?.kfRound === 'round' ? `round.${key}` : key, vars);
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SCRIPT = /** @type {HTMLScriptElement | null} */ (document.currentScript);
  // Emoji that shared code draws as the school's pixel icons (kf.css `kf-ico`); the emoji stays in the text.
  const ICONS = { '🪙': 'coin', '⭐': 'star', '🏆': 'awards', '🏅': 'awards', '🔁': 'review', '📒': 'album' };
  /** A text as children for an element, those emoji wrapped: textContent stays the same. @param {string} text @returns {(string | Node)[]} */
  const icons = (text) =>
    String(text)
      .split(/([+−]?\d+ 🪙|🪙|⭐|🏆|🏅|🔁|📒)/u)
      .filter(Boolean)
      .map((part) => {
        const name = ICONS[/** @type {keyof typeof ICONS} */ (part)];
        if (name) {
          const el = document.createElement('kf-ico');
          el.dataset.icon = name;
          el.textContent = part;
          return el;
        }
        if (!part.endsWith(' 🪙') || !/^[+−]?\d+ 🪙$/u.test(part)) return part;
        const price = document.createElement('span'); // «60 🪙» never breaks in two
        price.className = 'kf-n';
        price.append(part.slice(0, -2), ...icons('🪙'));
        return price;
      });
  /** Writes a text into an element, those emoji as icons. @param {HTMLElement} el @param {string} text */
  const write = (el, text) => {
    el.textContent = text;
    el.replaceChildren?.(...icons(text));
  };
  const stack = document.createElement('div');
  stack.className = 'kf-toast-stack';
  stack.setAttribute('role', 'status');
  stack.setAttribute('aria-live', 'polite');
  document.body.append(stack);
  // A modal <dialog> sits in the top layer, above anything in <body>: show feedback inside it instead.
  function host(el) {
    const modal = [...document.querySelectorAll('dialog[open]')].reverse().find((d) => {
      try {
        return d.matches(':modal');
      } catch {
        return false;
      }
    });
    const target = modal || document.body;
    if (el.parentNode !== target) target.append(el);
  }
  // Where the page leaves no free wall beside it a toast lies over the header (kf.css), so they come one after the other there.
  const isNarrow = () => matchMedia('(max-width: 1279px), (max-height: 480px)').matches;
  /** @type {HTMLElement[]} */
  const waiting = [];
  /** @param {HTMLElement} node */
  function showToast(node) {
    host(stack);
    stack.append(node);
    // Keep celebrations visible without covering the match on small screens.
    while (stack.children.length > 2) stack.firstElementChild.remove();
    setTimeout(
      () => {
        node.classList.add('out');
        setTimeout(() => {
          node.remove();
          const next = waiting.shift();
          if (next) showToast(next);
        }, 300);
      },
      waiting.length ? 1700 : 2300,
    );
  }
  function toast(message, kind = '') {
    const node = document.createElement('div');
    node.className = `kf-toast ${kind}`;
    write(node, message);
    if (stack.children.length && isNarrow()) waiting.push(node);
    else showToast(node);
  }
  function confetti() {
    if (reduced()) return;
    const layer = document.createElement('div');
    layer.className = 'kf-confetti';
    const colors = ['#c9f269', '#ffc448', '#fffdf5', '#5bc394'];
    for (let i = 0; i < 36; i++) {
      const bit = document.createElement('i');
      bit.style.left = `${Math.random() * 100}%`;
      bit.style.background = colors[i % colors.length];
      bit.style.setProperty('--drift', `${Math.random() * 220 - 110}px`);
      bit.style.animationDelay = `${Math.random() * 0.55}s`;
      layer.append(bit);
    }
    host(layer);
    setTimeout(() => layer.remove(), 2600);
  }
  // ---- Round purse (coins of the running match; they reach the wallet only at a paying finish) ----
  // Defensive: a page with an older kf.js (no round API) simply shows no purse and never asks before leaving.
  /** @returns {KFRoundSnapshot | null} */
  const round = () => (typeof KF.round === 'function' ? KF.round() : null);
  /** Payable coins of an open round (0 without one). @param {KFRoundSnapshot | null | undefined} r */
  const purseOf = (r) => (r && r.status === 'open' ? Math.max(0, Math.floor(Number(r.coins) || 0)) : 0);
  const pursePills = () => document.querySelectorAll('.coin-pill:has([data-kf-coins])');
  const walletEls = () => document.querySelectorAll('[data-kf-coins]');

  /** One settlement animation at a time: the header counts walletBefore → wallet after. */
  /** @type {{ roundId: number | null, target: number, raf: number, timer: number, fly: HTMLElement | null } | null} */
  let run = null;
  /** @param {number} n */
  const showWallet = (n) => {
    for (const el of walletEls()) el.textContent = String(n);
  };
  // Stops a running settlement and shows the real wallet.
  const stopRun = () => {
    if (!run) return;
    cancelAnimationFrame(run.raf);
    clearTimeout(run.timer);
    run.fly?.remove();
    run = null;
    showWallet(KF.get().coins);
  };

  function updateCoins() {
    const coins = KF.get().coins;
    // A settlement counter heading to this very value keeps going; any other wallet change wins at once.
    if (run && run.target === coins) return;
    stopRun();
    showWallet(coins);
    updatePurse();
  }

  /** The «+N за матч» chip inside every coin pill (the pill's own number stays the wallet). */
  function updatePurse(snapshot = round()) {
    const n = purseOf(snapshot);
    for (const pill of pursePills()) {
      let chip = /** @type {HTMLElement | null} */ (pill.querySelector('.kf-purse'));
      if (!chip) {
        if (!n) continue;
        chip = document.createElement('span');
        chip.className = 'kf-purse';
        chip.setAttribute('role', 'img');
        chip.hidden = true;
        const num = document.createElement('b');
        const label = document.createElement('span');
        label.className = 'kf-purse-label';
        label.textContent = word('purse.label');
        chip.append(num, label);
        pill.append(chip);
      }
      chip.hidden = !n;
      if (!n) continue;
      /** @type {HTMLElement} */ (chip.firstElementChild).textContent = `+${n}`;
      chip.setAttribute('aria-label', word('purse.aria', { n }));
    }
  }

  // ---- Sounds (shared/sfx.js; every call is optional: without the file the page is just silent) ----
  // An answer is heard at once. Everything else that happens in the same task (finish, achievements, coins, a card) is
  // collected and played as one short row: win, then the coins when they land in the header, then the reward.
  /** @type {KFSfxAPI['play']} */
  const play = (name, opts) => !!window.KFSfx?.play(name, opts);
  /** Answers of the current round: a finish with fewer than half right is not a win. */
  const tally = { round: 0, right: 0, all: 0 };
  /** @type {{ answer?: boolean, win?: boolean, paid?: boolean, coins?: number, unlock?: boolean, card?: string } | null} */
  let cue = null;
  // The reward that waits for its turn; whatever is heard next takes it to the end of its own row.
  /** @type {{ timer: ReturnType<typeof setTimeout>, unlock?: boolean, card?: string } | null} */
  let encore = null;
  const playCue = () => {
    const c = cue || {};
    cue = null;
    if (encore) {
      clearTimeout(encore.timer);
      c.unlock ||= encore.unlock;
      c.card ||= encore.card;
      encore = null;
    }
    let at = c.answer ? 350 : 0; // ms until the reward may sound
    if (c.win) {
      play('win');
      at = 1050;
    } else if (c.coins) {
      play('coins', { count: c.coins });
      at = 650;
    }
    if (c.paid) at = 1950; // the coins of the round land in between
    if (!c.unlock && !c.card) return;
    const timer = setTimeout(() => {
      encore = null;
      if (c.unlock) play('unlock');
      else play('reveal', { rarity: c.card });
    }, at);
    encore = { timer, unlock: c.unlock, card: c.card };
  };
  /** @param {NonNullable<typeof cue>} what */
  const addCue = (what) => {
    if (!cue) queueMicrotask(playCue);
    cue = { ...cue, ...what };
  };
  KF.on('answer', ({ correct }) => {
    tally.all++;
    if (correct) tally.right++;
    play(correct ? 'ok' : 'wrong');
    addCue({ answer: true });
  });
  // In the language of the page, not of the site: the school units are Spanish on the Ukrainian site too (exam.js sets html.lang).
  const SOUND_NAMES = { uk: ['Вимкнути звук', 'Увімкнути звук'], es: ['Quitar el sonido', 'Activar el sonido'] };
  /** The mute button (one state for the whole device): in the page header and in the full-screen card stages of the album. */
  function soundButtons() {
    const sfx = window.KFSfx;
    if (!sfx) return;
    /** @type {HTMLButtonElement[]} */
    const buttons = [];
    const draw = () => {
      const name = SOUND_NAMES[document.documentElement.lang === 'es' ? 'es' : 'uk'][sfx.muted ? 1 : 0];
      for (const b of buttons) {
        b.textContent = sfx.muted ? '🔇' : '🔊';
        b.dataset.muted = String(sfx.muted);
        b.title = name;
        b.setAttribute('aria-label', b.title);
      }
    };
    for (const pill of document.querySelectorAll('.site-header .coin-pill, .stage-top .coin-pill')) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'kf-sound';
      b.addEventListener('click', () => {
        if (!sfx.toggle()) play('tap');
      });
      // A press leaves the focus where it was: the next Enter still belongs to the game. With Tab the button takes only its own keys.
      b.addEventListener('mousedown', (e) => e.preventDefault());
      b.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
      });
      pill.before(b);
      buttons.push(b);
    }
    draw();
    sfx.onChange(draw);
    new MutationObserver(draw).observe(document.documentElement, { attributeFilter: ['lang'] });
  }

  KF.on('change', updateCoins);
  KF.on('purse', (snapshot) => {
    if (snapshot && snapshot.id !== tally.round) Object.assign(tally, { round: snapshot.id, right: 0, all: 0 });
    // A new round makes an old settlement count stale.
    if (run && snapshot && snapshot.id !== run.roundId) stopRun();
    updatePurse(snapshot ?? round());
  });
  /** @type {KFRoundReceipt | null} the receipt of the current task (to drop its generic coin toast) */
  let settledNow = null;
  KF.on('settle', (receipt) => {
    settledNow = receipt || null;
    queueMicrotask(() => {
      settledNow = null;
    });
    updatePurse(null);
  });
  // Round credits get their own finish-screen row (roundResult), not the generic «+N 🪙» toast. The core does not emit
  // 'coins' for a settlement; the check below only guards against one arriving in the same task as 'settle'.
  KF.on('coins', (delta) => {
    if (!(delta > 0)) return;
    if (settledNow?.credited === delta) return;
    addCue({ coins: delta });
    queueMicrotask(() => {
      if (settledNow?.credited !== delta) toast(`+${delta} 🪙`, 'coin');
    });
  });
  KF.on('earn-cap', () => toast(T('earnCap')));
  KF.on('gift-ready', () => toast(T('giftReady')));
  KF.on('achievement', (a) => {
    toast(T('achievement', { title: a.title }));
    confetti();
    addCue({ unlock: true });
  });
  KF.on('card', (x) => {
    if (x.isNew) {
      toast(T('card', { name: x.name }));
      confetti();
      addCue({ card: x.cat });
    }
  });
  // Sync state of the logged-in player. Any element with data-kf-sync gets data-state;
  // data-kf-sync="" shows the short label, ="long" the explanation, ="dot" only the state.
  const SYNC = Object.fromEntries(
    ['synced', 'pending', 'offline', 'expired'].map((k) => [k, { short: T(`sync.${k}.short`), long: T(`sync.${k}.long`) }]),
  );
  // ?parent: the sandbox player never syncs, so don't promise "saved on every device"
  if (KF.TEST_MODE) SYNC.synced = { short: T('test.sync.short'), long: T('test.sync.long') };

  function updateSync() {
    const status = KF.auth?.status || 'guest';
    /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('[data-kf-sync]')).forEach((el) => {
      el.dataset.state = status;
      const mode = el.dataset.kfSync;
      if (mode !== 'dot') el.textContent = SYNC[status]?.[mode === 'long' ? 'long' : 'short'] || '';
    });
  }
  if (KF.auth) KF.on('auth', updateSync);
  function testRibbon() {
    if (!KF.TEST_MODE) return;
    const bar = document.createElement('div');
    bar.className = 'kf-test-ribbon';
    bar.setAttribute('role', 'note');
    const label = document.createElement('span');
    label.textContent = T('test.label');
    label.dataset.short = T('test.short'); // the tag shows this word only (kf.css)
    const exit = document.createElement('a');
    exit.href = `${location.pathname}?parent=off`;
    exit.textContent = T('test.exit');
    bar.append(label, exit);
    document.body.prepend(bar);
  }
  // ---- Finish screen: the settled purse moves into the header pill ----
  /** @type {Set<number | null>} receipts already animated (a re-rendered finish gets a static row) */
  const animated = new Set();

  /** The visible header pill to fly to, or null. */
  const targetPill = () => {
    for (const pill of pursePills()) {
      const r = pill.getBoundingClientRect();
      if (r.width && r.bottom > 0 && r.top < innerHeight && !pill.closest('dialog:not([open])')) return pill;
    }
    return null;
  };

  /** Counts the header wallet from → to, then ends the run. */
  const countUp = (from, to) => {
    if (!run) return;
    const r = run;
    play('coins', { count: to - from });
    const ms = Math.min(900, 320 + (to - from) * 45);
    const t0 = performance.now();
    const step = (/** @type {number} */ now) => {
      if (run !== r) return;
      const k = Math.min(1, Math.max(0, (now - t0) / ms)); // a rAF timestamp may precede t0: never below the start
      const eased = 1 - (1 - k) ** 3;
      showWallet(Math.round(from + (to - from) * eased));
      if (k < 1) r.raf = requestAnimationFrame(step);
      else run = null;
    };
    r.raf = requestAnimationFrame(step);
  };

  /**
   * Finish screen of a paying round: a «+N 🪙 тепер твої!» row + the amount flying into the header pill
   * (the pill counts walletBefore → wallet). Call it in the same task as KF.finishGame, with its receipt.
   * Row placement: `opts.into` (an element), else `[data-kf-settle]` inside finishRoot, else before the block with
   * the first button, else at the end. Nothing for credited 0; one animation per receipt; no focus change.
   * @param {Element} finishRoot
   * @param {KFRoundReceipt | null | undefined} receipt
   * `opts.win` = the win sound yes/no when the game knows better than «at least half of the KF.answer were right».
   * @param {{ into?: HTMLElement | null, win?: boolean }} [opts]
   * @returns {HTMLElement | null} the row
   */
  function roundResult(finishRoot, receipt, { into, win = tally.right * 2 >= Math.max(1, tally.all) } = {}) {
    if (!finishRoot) return null;
    const credited = Math.floor(Number(receipt?.credited) || 0);
    const id = receipt?.roundId;
    const same = /** @type {HTMLElement | null} */ (
      [...finishRoot.querySelectorAll('.kf-settle')].find((row) => row instanceof HTMLElement && row.dataset.round === String(id))
    );
    if (same && credited > 0) return same;
    for (const row of finishRoot.querySelectorAll('.kf-settle')) row.remove();
    if (!receipt) return null;
    const fresh = !animated.has(id);
    if (fresh && (receipt.perfect || win)) addCue({ win: true });
    if (credited <= 0) return null;

    const row = document.createElement('div');
    row.className = 'kf-settle';
    row.dataset.round = String(id);
    row.setAttribute('role', 'status');
    const amount = document.createElement('b');
    amount.className = 'kf-settle-amount';
    write(amount, `+${credited} 🪙`);
    const text = document.createElement('span');
    text.textContent = T('settle.text');
    row.append(amount, ' ', text);

    const slot = into || /** @type {HTMLElement | null} */ (finishRoot.querySelector('[data-kf-settle]'));
    if (slot) slot.append(row);
    else {
      // Not in a slot of the game: on short laptop screens (kf.css) the row becomes a sticker in the corner, out of the flow.
      row.classList.add('is-loose');
      finishRoot.classList.add('kf-settle-host');
      let block = finishRoot.querySelector('button, .btn');
      while (block && block.parentElement !== finishRoot) block = block.parentElement;
      if (block) finishRoot.insertBefore(row, block);
      else finishRoot.append(row);
    }

    animated.add(id);
    if (fresh) addCue({ paid: true });
    stopRun();
    const after = Number(receipt.coins);
    const before = Number(receipt.walletBefore);
    // Static row only: replay of the same receipt, reduced motion, a hidden tab, or the wallet already moved on.
    if (!fresh || reduced() || document.hidden || KF.get().coins !== after || !(before < after)) {
      row.classList.add('is-static');
      if (fresh) setTimeout(() => row.getClientRects().length && play('coins', { count: credited }), 1100);
      return row;
    }
    run = { roundId: id, target: after, raf: 0, timer: 0, fly: null };
    const r = run;
    showWallet(before);
    r.timer = window.setTimeout(() => {
      if (run !== r) return;
      const pill = targetPill();
      const from = amount.getBoundingClientRect();
      if (!pill || !from.width) return countUp(before, after);
      const to = pill.getBoundingClientRect();
      const fly = document.createElement('div');
      fly.className = 'kf-fly';
      fly.setAttribute('aria-hidden', 'true');
      write(fly, amount.textContent || '');
      fly.style.left = `${from.left}px`;
      fly.style.top = `${from.top}px`;
      host(fly);
      r.fly = fly;
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      const anim = fly.animate(
        [
          { transform: 'translate(0, 0) scale(1)', opacity: 1 },
          { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 48}px) scale(1.12)`, opacity: 1, offset: 0.4 },
          { transform: `translate(${dx}px, ${dy}px) scale(.45)`, opacity: 0.2 },
        ],
        { duration: 720, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' },
      );
      anim.onfinish = () => {
        fly.remove();
        if (run !== r) return;
        r.fly = null;
        pill.classList.remove('kf-landed');
        pill.getBoundingClientRect(); // restart the pop if a previous one is still on
        pill.classList.add('kf-landed');
        countUp(before, after);
      };
    }, 380);
    return row;
  }

  // ---- Leaving a round with coins in the purse ----
  /** @type {HTMLDialogElement | null} */
  let leaveDialog = null;
  /** @type {Promise<boolean> | null} */
  let leaving = null;

  const buildLeaveDialog = () => {
    const d = document.createElement('dialog');
    d.className = 'ask kf-leave';
    d.setAttribute('aria-labelledby', 'kf-leave-title');
    d.setAttribute('aria-describedby', 'kf-leave-text');
    const box = document.createElement('div');
    box.className = 'kf-leave-box';
    const stake = document.createElement('div');
    stake.className = 'kf-leave-stake';
    stake.setAttribute('aria-hidden', 'true');
    const title = document.createElement('h2');
    title.id = 'kf-leave-title';
    title.textContent = word('leave.title');
    const text = document.createElement('p');
    text.id = 'kf-leave-text';
    text.textContent = word('leave.text');
    const actions = document.createElement('div');
    actions.className = 'ask-actions';
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'btn btn-light';
    go.dataset.yes = '';
    go.textContent = T('leave.go');
    const stay = document.createElement('button');
    stay.type = 'button';
    stay.className = 'btn';
    stay.dataset.no = '';
    stay.textContent = word('leave.stay');
    actions.append(go, stay);
    box.append(stake, title, text, actions);
    d.append(box);
    document.body.append(d);
    return d;
  };

  /**
   * Asks before leaving a round whose purse is not empty. true = leave (the purse is abandoned), false = keep playing
   * (default button, Esc). Resolves true at once with an empty purse. Bound to the round that was open when asked.
   * @returns {Promise<boolean>}
   */
  function confirmLeave() {
    const asked = round();
    const n = purseOf(asked);
    if (!n) return Promise.resolve(true);
    if (leaving) return leaving;
    leaving = new Promise((resolve) => {
      /** @param {boolean} yes */
      const done = (yes) => {
        leaving = null;
        if (yes && typeof KF.roundAbandon === 'function' && round()?.id === asked?.id) KF.roundAbandon();
        resolve(yes);
      };
      const kfg = /** @type {any} */ (globalThis).KFG;
      if (typeof kfg?.confirm !== 'function') {
        done(window.confirm(`${word('leave.title')}\n${word('leave.text')}`));
        return;
      }
      leaveDialog ||= buildLeaveDialog();
      write(/** @type {HTMLElement} */ (leaveDialog.querySelector('.kf-leave-stake')), `+${n} 🪙`);
      kfg.confirm(leaveDialog, { onYes: () => done(true), onNo: () => done(false), focus: 'no' });
    });
    return leaving;
  }

  // ---- The header of the pages behind the school's doors (KG-24): one way back and the title on a sign ----
  //   <header class="site-header"> … <a class="kf-back" href="../../"><span>До школи</span></a><div class="kf-board" aria-hidden="true">
  // A screen inside the page takes the button over with setBack({ label, run }); setBack(null) gives it back to the school.
  const [header] = document.querySelectorAll('.site-header');
  const backLink = /** @type {HTMLAnchorElement | null} */ (header?.querySelector('a.kf-back') ?? null);
  const board = /** @type {HTMLElement | null} */ (header?.querySelector('.kf-board') ?? null);
  /** @type {{ label: string, run: () => void } | null} */
  let step = null;
  const drawBack = () => {
    if (!backLink) return;
    const label = step ? step.label : T('school');
    const word = backLink.querySelector('span');
    if (word) word.textContent = label;
    backLink.setAttribute('aria-label', label);
    // the school is named in the language of the site, a screen of the page in the language of the page
    if (step) backLink.removeAttribute('lang');
    else backLink.lang = KF.lang;
  };
  /** The second press of a double one, when the first has left a screen and given the button its other meaning: it would leave the page. */
  const DOUBLE_MS = 400;
  let pressedAt = Number.NEGATIVE_INFINITY;
  let isChanged = false;
  /** @param {{ label: string, run: () => void } | null} next */
  const setBack = (next) => {
    step = next;
    isChanged = true;
    drawBack();
  };
  backLink?.addEventListener('click', (e) => {
    // with a modifier the link stays a link: the school opens in another tab and the round goes on
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (isChanged && e.timeStamp - pressedAt < DOUBLE_MS) return e.preventDefault();
    if (!step) return;
    e.preventDefault();
    pressedAt = e.timeStamp;
    isChanged = false; // until the screen is left: at once or a moment later
    step.run();
  });

  // The title sign. The page keeps its own <h1> for screen readers; the sign shows the same words in the school's pixel letters,
  // plain text when a letter is missing, it does not fit or the module does not come. The board has a fixed size: nothing shifts.
  let pageTitle = '';
  /** @type {string | null} */
  let screenTitle = null;
  let lettered = '';
  /** @typedef {typeof import('../home/pixel.js').Pixels} PixelsClass */
  /** @returns {Promise<PixelsClass | null>} null = not here (yet): plain text */
  const loadPixels = () =>
    Promise.race([
      import(new URL('../home/pixel.js', SCRIPT?.src).href).then(
        (m) => /** @type {PixelsClass} */ (m.Pixels),
        () => null,
      ),
      new Promise((resolve) => setTimeout(resolve, 1500, null)),
    ]);
  /** The words in pixel letters, at the first size that fits. @param {PixelsClass} Pixels @param {string} words @param {number} room */
  const letter = (Pixels, words, room) => {
    const text = words.toLocaleUpperCase('uk');
    const ruler = new Pixels(8, 14);
    for (const ch of new Set(text.replaceAll(' ', ''))) {
      ruler.ink.fill(0);
      ruler.text(ch, 0, 4, 'k0');
      if (!ruler.ink.some(Boolean)) return null; // the font has no such letter
    }
    /** @type {[number, number][]} scale, lines */
    const tries =
      innerWidth < 620
        ? [
            [2, 1],
            [2, 2],
          ]
        : [
            [3, 1],
            [2, 1],
            [2, 2],
          ];
    for (const [scale, lines] of tries) {
      const most = Math.floor(room / scale);
      const rows = [''];
      // no lookbehind here: Safari before 16.4 cannot read a file that has one
      for (const part of text.match(/[^ -]+-?|-/g) || []) {
        const last = rows[rows.length - 1];
        const longer = last ? `${last}${last.endsWith('-') ? '' : ' '}${part}` : part;
        if (!last || ruler.textWidth(longer) <= most) rows[rows.length - 1] = longer;
        else rows.push(part);
      }
      if (rows.length > lines || rows.some((row) => ruler.textWidth(row) > most)) continue;
      const picture = new Pixels(Math.max(...rows.map((row) => ruler.textWidth(row))), rows.length * 11 - 1);
      rows.forEach((row, i) => picture.text(row, 0, i * 11 + 3, 'k0'));
      const canvas = picture.toCanvas({});
      Object.assign(canvas.style, { width: `${picture.width * scale}px`, height: `${picture.height * scale}px` });
      return canvas;
    }
    return null;
  };
  const drawTitle = async () => {
    if (!board) return;
    const words = (screenTitle ?? pageTitle)
      .replace(/\p{Extended_Pictographic}|\u{FE0F}/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
    const room = board.clientWidth - (innerWidth < 620 ? 22 : 30); // the padding and the frame of the sign (kf.css)
    if (room < 0) return; // behind the school: drawn when the header comes into view
    const now = `${words}|${room}|${innerWidth < 620}`;
    if (now === lettered) return;
    lettered = now;
    if (!words) return board.replaceChildren();
    const Pixels = await loadPixels();
    if (now !== lettered) return;
    const canvas = Pixels && letter(Pixels, words, room);
    const sign = document.createElement('span');
    sign.className = canvas ? 'kf-sign' : 'kf-sign is-text';
    sign.append(canvas || words);
    // a phone in a round with coins has no room for words cut in the middle: the screen names itself below
    board.replaceChildren(...(canvas || room > 80 ? [sign] : []));
  };
  /** The title of a screen inside the page; null = the page's own again. @param {string | null} text */
  const setTitle = (text) => {
    screenTitle = text;
    drawTitle();
  };
  if (board) {
    // after every script of the page: the <h1> is built (exam units) and translated
    const start = () => {
      pageTitle = document.querySelector('main h1')?.textContent || '';
      new ResizeObserver(() => drawTitle()).observe(board);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }
  drawBack();

  // Ordinary same-tab clicks on the way back to the school ask first while the purse holds coins.
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
    if (!(a instanceof HTMLAnchorElement) || !a.matches('a[href="../../"], a.kf-back')) return;
    if ((a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    if (!purseOf(round())) return;
    e.preventDefault();
    confirmLeave().then((yes) => {
      if (yes) location.href = a.href;
    });
  });

  updateCoins();
  soundButtons();
  testRibbon();
  const api = { toast, confetti, updateCoins, updateSync, SYNC, updatePurse, roundResult, confirmLeave, setBack, setTitle, icons };
  window.KFUI = api;
})();
