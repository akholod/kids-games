// An opened room: its games as cards with plain links, four on a page, and the pupil who walks from game to game (home/room-walk.js).
// Built from data; update() touches changed cards only. The cards are laid out by the browser; where he may walk is measured from them
// and only then the room is painted behind them. His game is always the selected one: it is lit up and has the focus.
import { drawGiftMark } from './finds-art.js';
import { PUPIL, pupilPicture } from './painter.js';
import {
  advanceClimb,
  climbInRoom,
  createRoomWalker,
  endClimb,
  enterPart,
  hopInRoom,
  restInRoom,
  restStop,
  standAt,
  stepInRoom,
  stopAt,
} from './room-walk.js';
import { drawInterior } from './scene.js';
import { onTap } from '../shared/pad.js';
import { crisp, el, gamePicture, icon, pixelImage, playSound, shortText } from './ui.js';

export const PER_PAGE = 4;
/** Scene px between the cards and the ground under them (--walk in school.css): he is 30 px high. On phones every pixel counts. */
const WALK = 34;
const WALK_COMPACT = 31;
/** A lying phone: he walks at the bottom edge between the buttons, his feet so many CSS px above it. */
const FEET = 8;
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
 * @property {(play: HTMLAnchorElement | null) => void} onSelect the link into his game; null = it cannot be played
 * @property {(() => void) | null} onAwards the hall only
 * @property {() => void} onClose
 */

/** @param {RoomOptions} options */
export const createRoom = (options) => {
  const { id, title, text, lang, gifts, plan, size, light, player, action, onSelect, onAwards, onClose } = options;
  const { scale, compact } = plan;
  const isTall = plan.shape === 'tall';
  /** A lying phone: one row, the ground beside the buttons. */
  const isLow = compact && !isTall;
  const walk = compact ? WALK_COMPACT : WALK;
  let { games, page } = options;

  const element = el('section', 'school-room');
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-modal', 'true');
  element.setAttribute('aria-label', title);
  element.style.setProperty('--px', `${scale}px`);
  element.style.setProperty('--walk', `${walk * scale}px`);
  // the smaller pictures of a phone without room (fit)
  element.style.setProperty('--small', `${crisp(scale * 0.75)}px`);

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
  // with the walking buttons 🔁 of his game is a button of its own over the action button; the keyboard has the one on the card
  const review = action && /** @type {HTMLAnchorElement} */ (el('a', 'school-frame school-btn is-red school-room-review'));
  if (review) {
    review.tabIndex = -1;
    onTap(review, () => review.click());
  }
  // a lying phone needs its bottom edge for him
  if (isLow) purse.before(pager);
  element.append(header, grid, me, el('footer', 'school-foot school-room-foot', isLow ? null : pager, review, action));

  const pages = () => Math.max(1, Math.ceil(games.length / PER_PAGE));
  const shown = () => games.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  const cards = () => /** @type {HTMLElement[]} */ ([...grid.children]);
  /** A standing screen has two games on a floor, the first ones on the lower. */
  const floors = () => (isTall && shown().length > 2 ? 2 : 1);
  const cardOf = (/** @type {string | undefined} */ slug) => (slug ? cards().find((card) => card.dataset.slug === slug) : undefined);

  // ---- The cards ----

  const makeCard = (/** @type {SchoolGame} */ game) => {
    const card = el('li', 'school-game');
    card.dataset.slug = game.slug;
    (compact ? fillTile : fillCard)(card, game, { text, lang, scale, gifts });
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
    element.dataset.floors = String(floors());
    element.classList.toggle('is-paged', pages() > 1);
    setCount();
    grid.replaceChildren(...(games.length ? shown().map(makeCard) : [emptyCard(text, scale, compact)]));
    grid.scrollTop = 0;
    drawPager();
  };

  // ---- Where he walks ----

  /** When the cards do not fit: without descriptions (a phone: with smaller pictures), then without records. */
  const fit = () => {
    for (const level of ['', 'short', 'shortest']) {
      element.dataset.fit = level;
      // two floors of unequal cards: they are squeezed
      const isEven = !isTall || new Set(cards().map((card) => card.offsetHeight)).size < 2;
      if (isEven && grid.scrollHeight <= grid.clientHeight) return;
    }
  };

  let backdropFor = '';
  /** @type {HTMLElement | null} */
  let backdrop = null;
  /** Measures the floors of this part from its cards and paints the room to them. @returns {SchoolRoomPart} */
  const layOut = () => {
    fit();
    const px = (/** @type {number} */ css) => Math.round(css / scale);
    // offsets, not rectangles: the lit card is a little higher than the others
    const boxes = cards().map((card, i) => {
      const left = grid.offsetLeft + card.offsetLeft;
      const top = grid.offsetTop + card.offsetTop;
      return { card, row: floors() > 1 && i > 1 ? 1 : 0, left, right: left + card.offsetWidth, top, bottom: top + card.offsetHeight };
    });
    const x0 = px(grid.offsetLeft) + HALF;
    let x1 = px(grid.offsetLeft + grid.offsetWidth) - HALF;
    // the last card of a small lying phone may reach over the action button, he may not
    if (isLow && action)
      x1 = Math.min(x1, Math.floor((action.getBoundingClientRect().left - element.getBoundingClientRect().left - 4) / scale) - HALF);
    const rows = Array.from({ length: floors() }, (_, row) => {
      const own = boxes.filter((box) => box.row === row);
      return {
        x0,
        x1,
        y: isLow ? Math.floor((size.height - FEET) / scale) : px(Math.max(...own.map(({ bottom }) => bottom)) + walk * scale),
        stops: own
          .filter(({ card }) => card.dataset.slug)
          .map(({ card, left, right }) => ({
            id: card.dataset.slug,
            x: Math.min(x1, px((left + right) / 2)),
            review: floors() === 1 && !action && !!linkOf(card, 'review'),
          })),
      };
    });
    const ladder = rows.length > 1 ? px(grid.offsetLeft + grid.offsetWidth / 2) : null;
    // cards that do not fit are scrolled, the walls and the floors with them
    const height = size.height + (isTall ? grid.scrollHeight - grid.clientHeight : 0);
    const ground = {
      lines: rows.map(({ y }) => y),
      ladder,
      stops: rows[0].stops.map(({ x }) => x),
      wall: isLow ? [x0 - HALF, x1 + HALF] : [12, Math.ceil(size.width / scale) - 12],
      from: px(Math.min(...boxes.map(({ left }) => left))),
      to: px(Math.max(...boxes.map(({ right }) => right))),
      head: px(header.offsetHeight),
      top: px(Math.min(...boxes.map(({ top }) => top))),
      bottom: px(Math.max(...boxes.map(({ bottom }) => bottom))),
    };
    const now = JSON.stringify([ground, height]);
    if (now !== backdropFor) {
      backdropFor = now;
      backdrop?.remove();
      const picture = drawInterior(id, Math.ceil(size.width / scale), Math.ceil(height / scale), {
        compact,
        winter: light.winter,
        tree: light.tree,
        evening: light.evening,
        walk: ground,
      });
      backdrop = pixelImage(picture, scale, { evening: light.evening });
      backdrop.classList.add('school-backdrop');
      element.prepend(backdrop);
    }
    return { rows, ladder, hasPrevious: page > 0, hasNext: page + 1 < pages() };
  };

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
  /** The picture of a step: 0 = he stands, 1–4 = he walks; on the ladder he is seen from the back. */
  const pose = (/** @type {number} */ phase) => {
    const isOnLadder = walker.part.rows.every(({ y }) => y !== walker.y);
    const [dir, step] = isOnLadder ? /** @type {const} */ (['back', [0, 1, 0, 2, 0][phase]]) : /** @type {const} */ (['side', phase]);
    const name = `${dir} ${step} ${walker.flip}`;
    if (!ink || name === shownPicture) return;
    shownPicture = name;
    if (!pictures.has(name)) pictures.set(name, pupilPicture({ ...player, evening: light.evening }, dir, step, walker.flip));
    ink.clearRect(0, 0, PUPIL.w, PUPIL.h);
    ink.drawImage(pictures.get(name), 0, 0);
  };
  /** Puts him where he is. Room coordinates; what the screen shows of the room is a separate matter (now: all of it, or it scrolls). */
  const place = () => {
    const x = Math.round(walker.x);
    const scrolled = isLow ? 0 : grid.scrollTop;
    me.dataset.row = String(walker.row);
    me.dataset.x = String(x);
    if (walker.climb) me.dataset.climb = 'yes';
    else delete me.dataset.climb;
    me.style.translate = `${(x - PUPIL.footX) * scale}px ${(Math.round(walker.y) - PUPIL.footY) * scale - scrolled}px`;
    if (isTall) backdrop.style.translate = `0 ${-scrolled}px`;
  };

  // ---- The selected game ----

  const linkOf = (/** @type {HTMLElement | undefined} */ card, /** @type {string} */ control) =>
    /** @type {HTMLAnchorElement | null} */ (card?.querySelector(`[data-focus="${control}"]`) ?? null);
  const selectedCard = () => cardOf(stopAt(walker)?.id);

  let selected = '';
  /** Lights up his game and tells the buttons; with `focus` the focus goes there too. */
  const select = (focus = true) => {
    const card = selectedCard();
    const now = `${card?.dataset.slug} ${walker.control}`;
    if (now !== selected) {
      selected = now;
      for (const other of cards()) other.classList.toggle('is-here', other === card);
      if (card && isTall)
        grid.scrollTop = walker.row ? 0 : grid.scrollHeight; // his floor, too
      else if (card && grid.scrollHeight > grid.clientHeight) card.scrollIntoView({ block: 'nearest' });
      onSelect(linkOf(card, 'play'));
      nameReview(linkOf(card, 'review'));
    }
    if (!focus) return;
    const target = linkOf(card, walker.control) || card || back;
    if (document.activeElement !== target) target.focus({ preventScroll: true });
  };

  /** The second button of a touch screen: 🔁 of his game. */
  const nameReview = (/** @type {HTMLAnchorElement | null} */ link) => {
    if (!review) return;
    review.hidden = !link;
    if (!link) return;
    review.href = link.href;
    review.setAttribute('aria-label', link.getAttribute('aria-label'));
    review.replaceChildren(icon('review', crisp(compact ? 2 : 3)), link.textContent);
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
        if (JSON.stringify(game) !== JSON.stringify(before[i]))
          (compact ? fillTile : fillCard)(cards()[i], game, { text, lang, scale, gifts });
      });
    } else draw();
    // on the ladder the floors must be the same, too
    const groundOf = (/** @type {SchoolRoomPart} */ { rows }) =>
      JSON.stringify(rows.map(({ y, stops }) => [walker.climb && y, stops.map(({ id: slug, x }) => [slug, x])]));
    const old = groundOf(walker.part);
    const part = layOut();
    // the same ground: he goes on from where he is
    if (groundOf(part) === old) {
      walker.part = part;
      if (!walker.climb) walker.y = part.rows[walker.row].y;
    } else standAt(walker, part, here.id);
    restoreControl(here);
    place();
    selected = '';
    select((wasInGrid || wasInPager) && !element.contains(document.activeElement));
  };

  /** 🔁 is selected again when it is still there. */
  const restoreControl = (/** @type {RoomSpot | null} */ at) => {
    const isThere = at?.control === 'review' && stopAt(walker)?.id === at.id && !!linkOf(selectedCard(), 'review');
    walker.control = isThere ? 'review' : 'play';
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
      restoreControl(at);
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
    /**
     * One press of ↑ or ↓. climb = he is on his way to the other floor (goOn); exit = he goes out of the room.
     * @returns {'moved' | 'wall' | 'climb' | 'exit'}
     */
    climb(/** @type {'up' | 'down'} */ key) {
      const result = climbInRoom(walker, key);
      if (result !== 'exit') moved();
      return result;
    },
    isClimbing: () => !!walker.climb,
    /** He goes on over the ladder for `seconds`. False = he has arrived. */
    goOn(/** @type {number} */ seconds) {
      if (!walker.climb) return false;
      const isOnWay = !!advanceClimb(walker, seconds);
      place();
      return isOnWay;
    },
    /** Nothing moves any more: he stands at the game he was going to. */
    stop() {
      endClimb(walker);
      place();
      pose(0);
    },
    /** The action button: a real click on the link into his game. */
    open: () => linkOf(selectedCard(), 'play')?.click(),
    update,
    setCoins,
  };
};

/** «🔁 3»: into the review of a game. */
const reviewLink = (/** @type {SchoolGame} */ game, text, /** @type {number} */ scale) => {
  if (!game.playable || !game.reviewHref || !(game.due > 0)) return null;
  const link = /** @type {HTMLAnchorElement} */ (
    el('a', 'school-frame school-btn is-red school-review', icon('review', scale), String(game.due))
  );
  link.href = game.reviewHref;
  link.dataset.focus = 'review';
  link.setAttribute('aria-label', `${text.review(game.due)}. ${game.title}`);
  return link;
};

/** The link into a game: its address and its name. */
const leadInto = (/** @type {HTMLElement} */ link, /** @type {SchoolGame} */ game, text, /** @type {boolean} */ hasGift) => {
  /** @type {HTMLAnchorElement} */ (link).href = game.href;
  link.dataset.focus = 'play';
  link.setAttribute('aria-label', `${text.play}: ${game.title}${hasGift ? `. ${text.gift}` : ''}`);
};

const giftMark = (/** @type {number} */ scale) => el('span', 'school-gift-mark', pixelImage(drawGiftMark(), scale));

/** Picture, title, a short line, the record and the links of one game. */
const fillCard = (/** @type {HTMLElement} */ card, /** @type {SchoolGame} */ game, { text, lang, scale, gifts }) => {
  const title = el('h3', '', game.title);
  const body = el('div', 'school-frame school-card', title);
  const line = shortText(game, lang);
  if (line) body.append(el('p', '', line));
  if (game.beta) title.append(' ', el('span', 'school-beta', text.beta));
  card.replaceChildren(gamePicture(game, scale), body);
  if (!game.playable) {
    card.tabIndex = -1; // no link: he can stand here, the focus stays on the card
    body.classList.add('is-soon');
    body.append(el('strong', '', text.soon));
    return;
  }
  card.removeAttribute('tabindex');
  const hasGift = gifts.includes(game.slug);
  const play = el('a', 'school-frame school-btn is-green school-play', icon('play', scale), text.play);
  leadInto(play, game, text, hasGift);
  body.append(recordLine(game, text, scale), el('div', 'school-links', play, reviewLink(game, text, scale)));
  if (hasGift) card.append(giftMark(scale));
};

/** A phone: the whole card is one button with the picture, the title and (standing) the record; 🔁 lies on it beside the picture. */
const fillTile = (/** @type {HTMLElement} */ card, /** @type {SchoolGame} */ game, { text, scale, gifts }) => {
  const tag = game.playable ? game.beta && text.beta : text.soon;
  const tile = el(game.playable ? 'a' : 'div', 'school-frame school-tile', gamePicture(game, scale), el('h3', '', game.title));
  card.replaceChildren(tile);
  if (tag) card.append(el('span', 'school-beta', tag));
  if (!game.playable) {
    card.tabIndex = -1;
    tile.classList.add('is-soon');
    return;
  }
  card.removeAttribute('tabindex');
  const hasGift = gifts.includes(game.slug);
  leadInto(tile, game, text, hasGift);
  tile.append(recordLine(game, text, scale));
  const review = reviewLink(game, text, scale);
  if (review) card.append(review);
  if (hasGift) card.append(giftMark(scale));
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
const emptyCard = (text, /** @type {number} */ scale, /** @type {boolean} */ compact) =>
  compact
    ? el('li', 'school-game', el('div', 'school-frame school-tile is-soon', gamePicture(null, scale), el('h3', '', text.empty)))
    : el('li', 'school-game', gamePicture(null, scale), el('div', 'school-frame school-card is-soon', el('strong', '', text.empty)));
