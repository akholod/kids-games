// An opened room: its games as cards with plain links, four on a page, and the pupil who walks from game to game (home/room-walk.js).
// Built from data; update() touches changed cards only. The cards are laid out by the browser; where he may walk is measured from them
// and only then the room is painted behind them. His game is always the selected one: it is lit up and has the focus.
import { drawGiftMark } from './finds-art.js';
import { PUPIL, pupilPicture } from './painter.js';
import { climbInRoom, createRoomWalker, enterPart, hopInRoom, restInRoom, restStop, standAt, stepInRoom, stopAt } from './room-walk.js';
import { drawInterior } from './scene.js';
import { el, gamePicture, icon, pixelImage, playSound, shortText } from './ui.js';

export const PER_PAGE = 4;
/** Scene px between the cards and the ground under them (school.css, --walk): he is 30 px high. */
const WALK = 34;
/** Half of him: this far he stays from the ends of the ground. */
const HALF = 10;
/** From this width the page buttons have words. */
const WORDS_FROM = 900;

/** 0–3 stars for a record. */
export const starsFor = (/** @type {number} */ best, /** @type {number} */ max) => {
  if (!(best > 0) || !(max > 0)) return 0;
  const share = best / max;
  if (share >= 0.9) return 3;
  return share >= 0.6 ? 2 : 1;
};

/** What is selected: his game, «play» or 🔁 of it, and the link of that. */
/** @typedef {{ link: HTMLAnchorElement | null, control: 'play' | 'review' }} RoomChoice */
/** Where he is, in words that survive another layout. @typedef {{ id: string | null, control: 'play' | 'review' }} RoomSpot */

/**
 * @typedef {object} RoomOptions
 * @property {string} id
 * @property {string} title
 * @property {any} text the dictionary of the language
 * @property {SchoolLang} lang
 * @property {SchoolGame[]} games
 * @property {string[]} gifts slugs of the games that open a gift on the map
 * @property {number} page
 * @property {SchoolPlan} plan
 * @property {{ width: number, height: number }} size CSS px
 * @property {{ evening: boolean, winter: boolean, tree: boolean }} light
 * @property {{ kit: KFKit, look: SchoolLook }} player
 * @property {number} coins
 * @property {HTMLElement | null} action the action button of the walking buttons: the room keeps it at its usual place
 * @property {(choice: RoomChoice) => void} onSelect
 * @property {(() => void) | null} onAwards the hall only
 * @property {() => void} onClose
 */

/** @param {RoomOptions} options */
export const createRoom = (options) => {
  const { id, title, text, lang, gifts, plan, size, light, player, action, onSelect, onAwards, onClose } = options;
  const { scale, compact } = plan;
  let { games, page } = options;

  const element = el('section', 'school-room');
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-modal', 'true');
  element.setAttribute('aria-label', title);
  element.style.setProperty('--px', `${scale}px`);

  // header
  const back = el('button', 'school-frame school-btn is-red', icon('back', scale), compact ? null : text.back);
  back.setAttribute('type', 'button');
  back.setAttribute('aria-label', text.back);
  back.addEventListener('click', onClose);
  const count = el('small', '');
  const heading = el('h2', 'school-plate school-title', title, ' ', count);
  const coins = el('span', '');
  const purse = el('span', 'school-plate school-coins', icon('coin', scale), coins);
  purse.setAttribute('role', 'img');
  const header = el('header', 'school-room-head', back, heading, el('span', 'school-gap'));
  if (onAwards) {
    const awards = el('button', 'school-frame school-btn', icon('awards', scale), compact ? null : text.awards);
    awards.setAttribute('type', 'button');
    awards.setAttribute('aria-label', text.awards);
    awards.addEventListener('click', onAwards);
    header.append(awards);
  }
  header.append(purse);

  const grid = el('ul', 'school-games');
  const pager = el('nav', 'school-pager');
  const me = document.createElement('canvas');
  me.className = 'school-px school-me';
  me.setAttribute('aria-hidden', 'true');
  me.width = PUPIL.w;
  me.height = PUPIL.h;
  Object.assign(me.style, { width: `${PUPIL.w * scale}px`, height: `${PUPIL.h * scale}px` });
  const ink = me.getContext('2d');
  element.append(header, grid, me, el('footer', 'school-foot school-room-foot', pager, action));

  const pages = () => Math.max(1, Math.ceil(games.length / PER_PAGE));
  const shown = () => games.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  const cards = () => /** @type {HTMLElement[]} */ ([...grid.children]);
  const cardOf = (/** @type {string | undefined} */ slug) => (slug ? cards().find((card) => card.dataset.slug === slug) : undefined);

  // ---- The cards ----

  const makeCard = (/** @type {SchoolGame} */ game) => {
    const card = el('li', 'school-game');
    card.dataset.slug = game.slug;
    fillCard(card, game, { text, lang, scale, gifts });
    return card;
  };

  let pagerFor = '';
  const drawPager = () => {
    const now = `${page} ${pages()}`;
    if (now === pagerFor) return;
    pagerFor = now;
    pager.replaceChildren();
    if (pages() < 2) return;
    const words = !compact && size.width >= WORDS_FROM;
    const button = (/** @type {string} */ name, /** @type {string} */ label, /** @type {number} */ to) => {
      const parts = [icon(name, scale), words ? el('span', '', label) : null];
      const b = el('button', 'school-frame school-btn is-sand', ...(name === 'back' ? parts : parts.reverse()));
      b.setAttribute('type', 'button');
      b.setAttribute('aria-label', label);
      b.dataset.focus = name;
      b.addEventListener('click', () => {
        turnTo(to);
        standAt(walker, walker.part);
        place();
        select();
      });
      return b;
    };
    if (page) pager.append(button('back', text.previous, page - 1));
    pager.append(el('span', 'school-plate school-page', text.page(page + 1, pages())));
    if (page + 1 < pages()) pager.append(button('play', text.next, page + 1));
  };

  const setCount = () => {
    count.textContent = games.length ? text.games(games.length) : '';
  };

  const draw = () => {
    page = Math.min(page, pages() - 1);
    element.dataset.count = String(shown().length || 1);
    element.classList.toggle('is-paged', pages() > 1);
    setCount();
    grid.replaceChildren(...(games.length ? shown().map(makeCard) : [emptyCard(text, scale)]));
    grid.scrollTop = 0;
    drawPager();
  };

  // ---- Where he walks ----

  /** Drops the descriptions, then the records, when the cards do not fit. */
  const fit = () => {
    for (const level of ['', 'short', 'shortest']) {
      element.dataset.fit = level;
      if (grid.scrollHeight <= grid.clientHeight) return;
    }
  };

  let backdropFor = '';
  /** Measures the ground of this part from its cards and paints the room to it. @returns {SchoolRoomPart} */
  const layOut = () => {
    fit();
    // offsets, not rectangles: the lit card is a little higher than the others
    const boxes = cards().map((card) => {
      const picture = /** @type {HTMLElement} */ (card.firstElementChild);
      const left = grid.offsetLeft + card.offsetLeft;
      const top = grid.offsetTop + card.offsetTop;
      const bottom = top + card.offsetHeight;
      const free = picture.offsetLeft + picture.offsetWidth; // a phone: he stands beside the picture
      return {
        card,
        top,
        bottom,
        left,
        x: compact ? left + (free + card.offsetWidth) / 2 : left + card.offsetWidth / 2,
        ground: compact ? top + picture.offsetTop + picture.offsetHeight + 2 : bottom + WALK * scale,
      };
    });
    const x0 = Math.round(grid.offsetLeft / scale) + HALF;
    const x1 = Math.round((grid.offsetLeft + grid.offsetWidth) / scale) - HALF;
    const rows = /** @type {SchoolRoomPart['rows']} */ ([]);
    grounds = [];
    let rowTop = Number.NaN;
    for (const { card, top, x, ground } of boxes) {
      if (top !== rowTop) {
        rowTop = top;
        rows.push({ x0, x1, stops: [] });
        grounds.push(Math.round(ground / scale));
      }
      const { slug } = card.dataset;
      if (slug) rows.at(-1).stops.push({ id: slug, x: Math.round(x / scale), review: !!card.querySelector('[data-focus="review"]') });
    }
    const walk = {
      lines: grounds,
      stops: rows.at(-1).stops.map((stop) => stop.x),
      shelf: compact,
      left: Math.round(grid.offsetLeft / scale),
      from: Math.round(Math.min(...boxes.map((box) => box.left)) / scale),
      to: Math.round(Math.max(...boxes.map((box) => box.left + box.card.offsetWidth)) / scale),
      head: Math.round(grid.offsetTop / scale),
      top: Math.round(boxes[0].top / scale),
      bottom: Math.round(boxes.at(-1).bottom / scale),
      foot: Math.round((size.height - grid.offsetTop - grid.offsetHeight) / scale),
    };
    const now = JSON.stringify(walk);
    if (now !== backdropFor) {
      backdropFor = now;
      element.querySelector('.school-backdrop')?.remove();
      const picture = drawInterior(id, Math.ceil(size.width / scale), Math.ceil(size.height / scale), {
        compact,
        winter: light.winter,
        tree: light.tree,
        evening: light.evening,
        walk,
      });
      const canvas = pixelImage(picture, scale, { evening: light.evening });
      canvas.classList.add('school-backdrop');
      element.prepend(canvas);
    }
    return { rows, hasPrevious: page > 0, hasNext: page + 1 < pages() };
  };

  /** The ground of every row, scene px from the top. @type {number[]} */
  let grounds = [];
  /** @type {SchoolRoomWalker} */
  let walker = null;

  /** Another part of the room; the caller puts him into it. */
  const turnTo = (/** @type {number} */ to) => {
    page = to;
    playSound('page');
    draw();
    walker.part = layOut();
    selected = '';
  };

  // ---- The pupil ----

  const pictures = /** @type {Map<string, HTMLCanvasElement>} */ (new Map());
  let shownPicture = '';
  /** The picture of a step: 0 = he stands, 1–4 = he walks. */
  const pose = (/** @type {number} */ phase) => {
    const name = `${phase} ${walker.flip}`;
    if (!ink || name === shownPicture) return;
    shownPicture = name;
    if (!pictures.has(name)) pictures.set(name, pupilPicture({ ...player, evening: light.evening }, 'side', phase, walker.flip));
    ink.clearRect(0, 0, PUPIL.w, PUPIL.h);
    ink.drawImage(pictures.get(name), 0, 0);
  };
  /** Puts him where he is. Room coordinates; what the screen shows of the room is a separate matter (now: all of it). */
  const place = () => {
    const x = Math.round(walker.x);
    const y = grounds[walker.row];
    me.dataset.row = String(walker.row);
    me.dataset.x = String(x);
    me.style.translate = `${(x - PUPIL.footX) * scale}px ${(y - PUPIL.footY) * scale - grid.scrollTop}px`;
  };

  // ---- The selected game ----

  const linkOf = (/** @type {HTMLElement | undefined} */ card, /** @type {string} */ control) =>
    /** @type {HTMLAnchorElement | null} */ (card?.querySelector(`[data-focus="${control}"]`) ?? null);
  const selectedCard = () => cardOf(stopAt(walker)?.id);
  const selectedLink = () => linkOf(selectedCard(), walker.control);

  let selected = '';
  /** Lights up his game and tells the action button; with `focus` the focus goes there too. */
  const select = (focus = true) => {
    const card = selectedCard();
    const link = selectedLink();
    const now = `${card?.dataset.slug} ${walker.control}`;
    if (now !== selected) {
      selected = now;
      for (const other of cards()) other.classList.toggle('is-here', other === card);
      if (card && grid.scrollHeight > grid.clientHeight) card.scrollIntoView({ block: 'nearest' });
      onSelect({ link, control: walker.control });
    }
    if (!focus) return;
    const target = link || card || back;
    if (document.activeElement !== target) target.focus({ preventScroll: true });
  };

  // Tab, a mouse or a finger on a card: he is there at once
  grid.addEventListener('focusin', (event) => {
    const target = /** @type {HTMLElement} */ (event.target);
    const slug = /** @type {HTMLElement | null} */ (target.closest('.school-game'))?.dataset.slug;
    const control = target.dataset.focus === 'review' ? 'review' : 'play';
    if (!slug || (stopAt(walker)?.id === slug && walker.control === control)) return;
    if (stopAt(walker)?.id !== slug) standAt(walker, walker.part, slug);
    walker.control = control;
    place();
    select(false);
  });
  grid.addEventListener('scroll', () => walker && place(), { passive: true });

  /** He has moved by himself. */
  const moved = () => {
    place();
    select();
    return true;
  };
  /** ← or →: a step or, with `hop`, the next game. False = a wall. */
  const go = (/** @type {'left' | 'right'} */ key, /** @type {SchoolRoomStep} */ step, hop = false) => {
    if (step === 'next' || step === 'previous') {
      turnTo(page + (step === 'next' ? 1 : -1));
      enterPart(walker, walker.part, key, hop);
    }
    moved();
    return step !== 'wall';
  };

  const spot = () => /** @type {RoomSpot} */ ({ id: stopAt(walker)?.id ?? null, control: walker.control });

  /** New data: the same games keep their cards, only changed ones are filled again; he and the focus stay where they are. */
  const update = (/** @type {SchoolGame[]} */ next) => {
    const active = /** @type {HTMLElement | null} */ (document.activeElement);
    const wasInGrid = grid.contains(active);
    const wasInPager = pager.contains(active);
    const here = spot();
    const before = shown();
    games = next;
    const index = games.findIndex((game) => game.slug === here.id);
    if (index >= 0) page = Math.floor(index / PER_PAGE);
    page = Math.min(page, pages() - 1);
    const now = shown();
    if (before.length === now.length && now.every((game, i) => game.slug === before[i].slug)) {
      setCount();
      drawPager();
      now.forEach((game, i) => {
        if (JSON.stringify(game) !== JSON.stringify(before[i])) fillCard(cards()[i], game, { text, lang, scale, gifts });
      });
    } else draw();
    const old = JSON.stringify(walker.part.rows.map(({ stops }) => stops.map(({ id: slug, x }) => [slug, x])));
    const part = layOut();
    // the same ground: he goes on from where he is
    if (JSON.stringify(part.rows.map(({ stops }) => stops.map(({ id: slug, x }) => [slug, x]))) === old) walker.part = part;
    else standAt(walker, part, here.id);
    walker.control = here.control === 'review' && stopAt(walker)?.review && stopAt(walker).id === here.id ? 'review' : 'play';
    place();
    selected = '';
    select((wasInGrid || wasInPager) && !element.contains(document.activeElement));
  };

  const setCoins = (/** @type {number} */ value) => {
    coins.textContent = String(value);
    purse.setAttribute('aria-label', text.coins(value));
  };
  setCoins(options.coins);

  return {
    element,
    /** Call it once the room is on the screen: he stands at the game of `at`, else at the first one. */
    show(/** @type {RoomSpot | null} */ at = null) {
      draw();
      walker = createRoomWalker(layOut(), at?.id);
      if (at?.control === 'review' && stopAt(walker)?.id === at.id && stopAt(walker).review) walker.control = 'review';
      pose(0);
      place();
      select();
    },
    page: () => page,
    spot,
    pose,
    /** ← or → held for `seconds`. False = he has come to a wall. */
    walk: (/** @type {'left' | 'right'} */ key, /** @type {number} */ seconds) => go(key, stepInRoom(walker, key, seconds)),
    /** ← or → was let go: he goes on to the game where he comes to rest. False = he is there. */
    rest: (/** @type {'left' | 'right'} */ key, /** @type {string | null} */ base, /** @type {number} */ seconds) =>
      go(key, restInRoom(walker, key, base, seconds)),
    /** The game where that will be. */
    restsAt: (/** @type {'left' | 'right'} */ key, /** @type {string | null} */ base) => restStop(walker, key, base)?.id ?? null,
    /** Reduced motion: the next game at once. False = a wall. */
    hop(/** @type {'left' | 'right'} */ key) {
      const hasMoved = go(key, hopInRoom(walker, key), true);
      pose(0);
      return hasMoved;
    },
    /** One press of ↑ or ↓. row = he has come to another row; exit = he goes out of the room. @returns {'row' | 'stays' | 'exit'} */
    climb(/** @type {'up' | 'down'} */ key) {
      const { row } = walker;
      if (climbInRoom(walker, key) === 'exit') return 'exit';
      moved();
      return walker.row === row ? 'stays' : 'row';
    },
    /** The action button: a real click on the selected link. */
    open: () => selectedLink()?.click(),
    update,
    setCoins,
  };
};

/** Picture, title, a short line, the record and the links of one game. */
const fillCard = (/** @type {HTMLElement} */ card, /** @type {SchoolGame} */ game, { text, lang, scale, gifts }) => {
  const title = el('h3', '', game.title);
  const body = el('div', 'school-frame school-card', title);
  const line = shortText(game, lang);
  if (line) body.append(el('p', '', line));
  if (game.beta) title.append(' ', el('span', 'school-beta', text.beta));
  if (!game.playable) {
    card.tabIndex = -1; // no link: he can stand here, the focus stays on the card
    body.classList.add('is-soon');
    body.append(el('strong', '', text.soon));
    card.replaceChildren(gamePicture(game, scale), body);
    return;
  }
  card.removeAttribute('tabindex');
  body.append(recordLine(game, text, scale));

  const play = /** @type {HTMLAnchorElement} */ (el('a', 'school-frame school-btn is-green school-play', icon('play', scale), text.play));
  play.href = game.href;
  play.dataset.focus = 'play';
  const hasGift = gifts.includes(game.slug);
  play.setAttribute('aria-label', `${text.play}: ${game.title}${hasGift ? `. ${text.gift}` : ''}`);
  const links = el('div', 'school-links', play);
  if (game.reviewHref && game.due > 0) {
    const review = /** @type {HTMLAnchorElement} */ (
      el('a', 'school-frame school-btn is-red school-review', icon('review', scale), String(game.due))
    );
    review.href = game.reviewHref;
    review.dataset.focus = 'review';
    review.setAttribute('aria-label', `${text.review(game.due)}. ${game.title}`);
    links.append(review);
  }
  body.append(links);
  card.replaceChildren(gamePicture(game, scale), body);
  if (!hasGift) return;
  card.append(el('span', 'school-gift-mark', pixelImage(drawGiftMark(), scale)));
};

const recordLine = (/** @type {SchoolGame} */ game, text, /** @type {number} */ scale) => {
  if (game.plays && game.best && !game.max) return el('div', 'school-record', text.record(game.best, 0));
  const stars = starsFor(game.best, game.max);
  if (!game.plays || !stars) return el('div', 'school-record', game.plays ? '' : text.first);
  const line = el(
    'div',
    'school-record',
    ...[1, 2, 3].map((n) => icon(n <= stars ? 'star' : 'starEmpty', scale)),
    `${game.best} / ${game.max}`,
  );
  line.setAttribute('role', 'img');
  line.setAttribute('aria-label', text.record(game.best, game.max));
  return line;
};

/** A room without games. */
const emptyCard = (text, /** @type {number} */ scale) =>
  el('li', 'school-game', gamePicture(null, scale), el('div', 'school-frame school-card is-soon', el('strong', '', text.empty)));
