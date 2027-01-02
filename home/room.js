// An opened room: its games as cards with plain links and the pupil who walks from game to game (home/room-walk.js). A room with many games
// is wider than the screen (standing: higher), and the camera goes with him.
// Built from data; update() touches changed cards only. The cards are laid out by the browser; where he may walk is measured from them
// and only then the room is painted behind them. His game is always the selected one: it is lit up and has the focus.
import { drawGiftMark } from './finds-art.js';
import { PUPIL, pupilPicture } from './painter.js';
import {
  advanceClimb,
  climbInRoom,
  createRoomWalker,
  endClimb,
  hopInRoom,
  restInRoom,
  restStop,
  ROOM_SPEED,
  standAt,
  stepInRoom,
  stopAt,
} from './room-walk.js';
import { drawInterior } from './scene.js';
import { onTap } from '../shared/pad.js';
import { crisp, el, gamePicture, icon, pixelImage, shortText } from './ui.js';

/** So many games stand side by side in cards of the usual width (school.css). */
const USUAL = 4;
/** More of them are as wide as there is room, but not narrower than this (a phone: LEAST_TILE); then the room is wider than the screen … */
const LEAST = 226;
const LEAST_TILE = 128;
/** … and this share of the next card can be seen at its edge. */
const PEEK = 0.3;
/** The camera lets him walk between these shares of the free width, as in the yard (home/camera.js). */
const FREE_FROM = 0.36;
const FREE_TO = 0.64;
/** It is so many times faster than he: when he starts far from the middle, it catches up and does not jump. */
const CAMERA = 5;
/** A house that scrolls: scene px kept under his feet. */
const UNDER_FEET = 6;
/** Scene px between the cards and the ground under them (--walk in school.css): he is 30 px high. On phones every pixel counts. */
const WALK = 34;
const WALK_COMPACT = 31;
/** A lying phone: he walks at the bottom edge between the buttons, his feet so many CSS px above it. */
const FEET = 8;
/** Half of him: this far he stays from the ends of the ground. */
const HALF = 10;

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
 * @property {() => boolean} calm reduced motion
 * @property {SchoolPlan} plan
 * @property {{ width: number, height: number }} size CSS px
 * @property {{ evening: boolean, winter: boolean, tree: boolean }} light
 * @property {{ kit: KFKit, look: SchoolLook }} player
 * @property {number} coins
 * @property {HTMLElement | null} action the action button of the walking buttons: the room keeps it at its usual place
 * @property {(play: HTMLAnchorElement | null) => void} onSelect the link into his game; null = it cannot be played
 * @property {() => void} onJump he has been put at another game: the walk he was on is over
 * @property {(() => void) | null} onAwards the hall only
 * @property {() => void} onClose
 */

/** @param {RoomOptions} options */
export const createRoom = (options) => {
  const { id, title, text, lang, gifts, calm, plan, size, light, player, action, onSelect, onJump, onAwards, onClose } = options;
  const { scale, compact } = plan;
  const isTall = plan.shape === 'tall';
  /** A lying phone: one row, the ground beside the buttons. */
  const isLow = compact && !isTall;
  const walk = compact ? WALK_COMPACT : WALK;
  let { games } = options;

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
  const world = el('div', 'school-room-world', grid, me);
  const view = el('div', 'school-room-view', world);
  element.append(header, view, el('footer', 'school-foot school-room-foot', review, action));

  const cards = () => /** @type {HTMLElement[]} */ ([...grid.children]);
  /** A standing screen has two games on a floor, the first ones on the lowest. */
  const floors = () => (isTall ? Math.max(1, Math.ceil(games.length / 2)) : 1);
  const rowOf = (/** @type {number} */ i) => (isTall ? i >> 1 : 0);
  const cardOf = (/** @type {string | undefined} */ slug) => (slug ? cards().find((card) => card.dataset.slug === slug) : undefined);

  // ---- The cards ----

  const makeCard = (/** @type {SchoolGame} */ game) => {
    const card = el('li', 'school-game');
    card.dataset.slug = game.slug;
    (compact ? fillTile : fillCard)(card, game, { text, lang, scale, gifts });
    return card;
  };

  const setCount = () => {
    count.textContent = games.length ? text.games(games.length) : '';
  };

  const draw = () => {
    element.dataset.count = String(games.length || 1);
    element.dataset.floors = String(floors());
    setCount();
    grid.replaceChildren(...(games.length ? games.map(makeCard) : [emptyCard(text, scale, compact)]));
    if (isTall)
      cards().forEach((card, i) => {
        card.style.gridRow = String(floors() - rowOf(i));
      });
  };

  // ---- How big the room is, and where he walks ----

  /** The free width: what no button at the sides covers, CSS px from the left edge of the screen. */
  let free = [0, size.width];
  /** One row of many games: the width of the cards and of the room. */
  const spread = () => {
    const { columnGap, paddingLeft, paddingRight, marginLeft, marginRight } = getComputedStyle(grid);
    free = [Number.parseFloat(marginLeft), size.width - Number.parseFloat(marginRight)];
    if (isTall || games.length <= USUAL) {
      grid.style.gridTemplateColumns = world.style.width = '';
      return;
    }
    const gap = Number.parseFloat(columnGap);
    const inside = Number.parseFloat(paddingLeft) + Number.parseFloat(paddingRight);
    const room = free[1] - free[0] - inside;
    const count = games.length;
    let width = (room - gap * (count - 1)) / count;
    for (let seen = count - 1; seen && width < (compact ? LEAST_TILE : LEAST); seen--) width = (room - gap * seen) / (seen + PEEK);
    // not wider than the cards of the other rooms
    width = Math.floor(Math.min(width, compact ? 220 : 290));
    grid.style.gridTemplateColumns = `repeat(${count}, ${width}px)`;
    world.style.width = `${Math.max(size.width, size.width - room + count * width + (count - 1) * gap)}px`;
  };

  /**
   * When the cards do not fit: without descriptions (a phone: with smaller pictures), then without records. A house of more than two floors
   * is higher than the screen when even that is not enough: two whole floors are seen. The same for any room on a very small screen.
   */
  const fit = () => {
    const { marginBottom, paddingTop } = getComputedStyle(grid);
    const head = header.offsetHeight;
    element.style.setProperty('--head', `${head}px`);
    const low = Number.parseFloat(marginBottom);
    const place = size.height - head - low;
    grid.style.flex = 'none'; // as high as its cards
    const all = floors();
    const find = () => {
      for (const seen of all > 2 ? [all, 2] : [all])
        for (const level of ['', 'short', 'shortest']) {
          element.dataset.fit = level;
          // two floors of a higher house: without the space over the highest one
          const height = seen < all ? ((grid.offsetHeight - Number.parseFloat(paddingTop)) * seen) / all : grid.offsetHeight;
          if (height <= place) return;
        }
    };
    find();
    // a lying phone has no strip under the cards: they scroll by themselves
    const more = isLow ? 0 : Math.max(0, grid.offsetHeight - place);
    if (!more) grid.style.flex = '';
    world.style.height = more ? `${size.height + more}px` : '';
    element.style.setProperty('--deck', `${Math.max(0, low - UNDER_FEET * scale)}px`);
    if (more) element.dataset.scrolls = 'y';
    else if (world.offsetWidth > size.width) element.dataset.scrolls = 'x';
    else delete element.dataset.scrolls;
  };

  let backdropFor = '';
  /** @type {HTMLElement[]} */
  let backdrop = [];
  /** The games in room coordinates, CSS px. @type {{ card: HTMLElement, row: number, left: number, right: number, top: number, bottom: number }[]} */
  let boxes = [];
  /** Measures the floors from the cards and paints the room to them. @returns {SchoolRoomPart} */
  const layOut = () => {
    spread();
    fit();
    const width = world.offsetWidth;
    const height = world.offsetHeight;
    const px = (/** @type {number} */ css) => Math.round(css / scale);
    // offsets, not rectangles: the lit card is a little higher than the others
    boxes = cards().map((card, i) => {
      const left = grid.offsetLeft + card.offsetLeft;
      const top = grid.offsetTop + card.offsetTop;
      return { card, row: rowOf(i), left, right: left + card.offsetWidth, top, bottom: top + card.offsetHeight };
    });
    const x0 = px(grid.offsetLeft) + HALF;
    let x1 = px(grid.offsetLeft + grid.offsetWidth) - HALF;
    // the last card of a small lying phone may reach over the action button, he may not
    if (isLow && action && width <= size.width)
      x1 = Math.min(x1, Math.floor((action.getBoundingClientRect().left - element.getBoundingClientRect().left - 4) / scale) - HALF);
    const rows = Array.from({ length: floors() }, (_, row) => {
      const own = boxes.filter((box) => box.row === row);
      return {
        x0,
        x1,
        y: isLow ? Math.floor((height - FEET) / scale) : px(Math.max(...own.map(({ bottom }) => bottom)) + walk * scale),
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
    const ground = {
      lines: rows.map(({ y }) => y),
      ladder,
      stops: rows[0].stops.map(({ x }) => x),
      wall: isLow ? [x0 - HALF, x1 + HALF] : [12, Math.ceil(width / scale) - 12],
      from: px(Math.min(...boxes.map(({ left }) => left))),
      to: px(Math.max(...boxes.map(({ right }) => right))),
      head: px(header.offsetHeight),
      top: px(Math.min(...boxes.map(({ top }) => top))),
      bottom: px(Math.max(...boxes.map(({ bottom }) => bottom))),
    };
    const now = JSON.stringify([ground, width, height]);
    if (now !== backdropFor) {
      backdropFor = now;
      for (const old of backdrop) old.remove();
      const picture = drawInterior(id, Math.ceil(width / scale), Math.ceil(height / scale), {
        compact,
        winter: light.winter,
        tree: light.tree,
        evening: light.evening,
        walk: ground,
      });
      const image = pixelImage(picture, scale, { evening: light.evening });
      image.classList.add('school-backdrop');
      world.prepend(image);
      backdrop = [image];
      if (element.dataset.scrolls === 'y') {
        const rowsOf = (/** @type {number} */ from, /** @type {number} */ to) =>
          pixelImage(picture.cut(0, from, picture.width, to - from), scale, { evening: light.evening });
        const top = el('div', 'school-room-strip', rowsOf(0, ground.head + 1));
        top.style.height = 'var(--head)';
        const low = Number.parseFloat(element.style.getPropertyValue('--deck'));
        const from = Math.floor((height - low) / scale);
        const floor = rowsOf(from, picture.height);
        floor.style.top = `${from * scale - (height - low)}px`;
        backdrop.push(top, el('div', 'school-room-strip school-room-deck', floor));
        view.before(...backdrop.slice(1));
      }
    }
    return { rows, ladder };
  };

  /** @type {SchoolRoomWalker} */
  let walker = null;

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
  /** Puts him where he is. Room coordinates; what the screen shows of the room is the camera's matter. */
  const place = () => {
    const x = Math.round(walker.x);
    me.dataset.row = String(walker.row);
    me.dataset.x = String(x);
    if (walker.climb) me.dataset.climb = 'yes';
    else delete me.dataset.climb;
    me.style.translate = `${(x - PUPIL.footX) * scale}px ${(Math.round(walker.y) - PUPIL.footY) * scale}px`;
  };

  // ---- The camera ----

  /** What the screen should show now: the least that has to move. @returns {[number, number]} */
  const aim = () => {
    const { scrollLeft, scrollTop } = view;
    const x = Math.round(walker.x) * scale;
    const [from, width] = [free[0], free[1] - free[0]];
    const left = Math.min(Math.max(scrollLeft, x - from - width * FREE_TO), x - from - width * FREE_FROM);
    // his floor from over its cards to under his feet
    const deck = Number.parseFloat(element.style.getPropertyValue('--deck'));
    const row = boxes.filter((box) => box.row === walker.row);
    const over = Math.min(...row.map(({ top }) => top)) - header.offsetHeight - 10;
    const under = (walker.part.rows[walker.row].y + UNDER_FEET) * scale - size.height + deck;
    const floor = walker.row ? Math.min(Math.max(scrollTop, under), over) : Infinity;
    // on a long ladder he is still far from that floor: the picture stays with him
    const feet = Math.round(walker.y);
    const highest = (feet - PUPIL.footY) * scale - header.offsetHeight;
    const lowest = (feet + UNDER_FEET) * scale - size.height + deck;
    const top = Math.max(lowest, Math.min(highest, floor));
    return [Math.max(0, Math.min(world.offsetWidth - size.width, left)), Math.max(0, Math.min(world.offsetHeight - size.height, top))];
  };
  /** It goes with him for `seconds`; without them it glides there by itself, Infinity = it is there at once. */
  const follow = (seconds = 0) => {
    if (!element.dataset.scrolls) return;
    const [left, top] = aim();
    if (!seconds) {
      view.scrollTo({ left, top, behavior: calm() ? 'instant' : 'smooth' });
      return;
    }
    const far = CAMERA * ROOM_SPEED * scale * seconds;
    const near = (/** @type {number} */ from, /** @type {number} */ to) => from + Math.max(-far, Math.min(far, to - from));
    view.scrollTo({ left: near(view.scrollLeft, left), top: near(view.scrollTop, top), behavior: 'instant' });
  };

  /** The nearest game that is not wholly on the screen in this direction. */
  const hiddenAt = (/** @type {string} */ way) => {
    const { scrollLeft, scrollTop } = view;
    const head = header.offsetHeight;
    const deck = Number.parseFloat(element.style.getPropertyValue('--deck'));
    const isHidden = (/** @type {typeof boxes[number]} */ { left, right, top, bottom }) =>
      ({
        left: left - scrollLeft < free[0] - 4,
        right: right - scrollLeft > free[1] + 4,
        up: top - scrollTop < head - 4,
        down: bottom - scrollTop > size.height - deck + 4,
      })[way];
    const hidden = boxes.filter(isHidden);
    if (!hidden.length) return null;
    const isLast = way === 'left' || way === 'down';
    const row = hidden.map((box) => box.row)[isLast ? hidden.length - 1 : 0];
    const own = hidden.filter((box) => box.row === row);
    if (way === 'left' || way === 'right') return own.at(isLast ? -1 : 0);
    // over or under him
    return own.find(({ left, right }) => left <= walker.x * scale && right >= walker.x * scale) ?? own[0];
  };
  const more = ['left', 'right', 'up', 'down'].map((way) => {
    const button = el('button', 'school-frame school-btn is-sand school-room-more', icon('play', scale));
    button.setAttribute('type', 'button');
    button.setAttribute('aria-label', text.more);
    button.dataset.way = way;
    button.tabIndex = -1; // the keyboard has Tab and the arrows
    onTap(button, () => button.click());
    button.addEventListener('click', () => {
      const box = hiddenAt(way);
      if (!box) return;
      onJump();
      standAt(walker, walker.part, box.card.dataset.slug);
      place();
      select();
      follow();
    });
    return button;
  });
  /** Only those that lead somewhere are on the page. */
  const showMore = () => {
    const axis = element.dataset.scrolls;
    const low = size.height - Number.parseFloat(element.style.getPropertyValue('--deck'));
    for (const button of more) {
      const { way } = button.dataset;
      const isSide = way === 'left' || way === 'right';
      if (axis !== (isSide ? 'x' : 'y') || (!isSide && floors() < 2) || !hiddenAt(way)) {
        button.remove();
        continue;
      }
      if (!button.parentNode) element.append(button);
      const { offsetWidth: w, offsetHeight: h } = button;
      const edge = w / 2 + 8;
      // beside the cards; on a lying phone over the walking buttons and over 🔁
      const middle = (boxes[0].top + boxes[0].bottom) / 2;
      const at = isSide
        ? [way === 'left' ? edge : size.width - edge, isLow ? boxes[0].top + h / 2 + 2 : middle]
        : [size.width / 2, way === 'up' ? header.offsetHeight + h / 2 + 8 : low - h / 2 - 8];
      [button.style.left, button.style.top] = at.map((value) => `${Math.round(value)}px`);
    }
  };
  view.addEventListener('scroll', showMore, { passive: true });
  // a mouse wheel turns only up and down
  view.addEventListener(
    'wheel',
    ({ deltaX, deltaY, deltaMode }) => {
      if (element.dataset.scrolls === 'x' && !deltaX) view.scrollLeft += deltaY * (deltaMode ? 30 : 1);
    },
    { passive: true },
  );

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
      // a very low screen: the title of his card can be read
      if (card && isLow) grid.scrollTop = Math.min(card.offsetTop, card.offsetTop + card.offsetHeight - grid.clientHeight);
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
    if (stopAt(walker)?.id !== slug) {
      onJump();
      standAt(walker, walker.part, slug);
    }
    walker.control = control;
    place();
    select(false);
    follow();
  });

  /** He has moved by himself for `seconds`; without them he has come to rest. */
  const moved = (/** @type {number} */ seconds = 0) => {
    place();
    select();
    follow(seconds);
  };
  /** ← or →: a step of `seconds`, without them a hop. False = a wall. */
  const go = (/** @type {SchoolRoomStep} */ step, /** @type {number} */ seconds = 0) => {
    moved(step === 'wall' ? 0 : seconds);
    return step !== 'wall';
  };

  const spot = () => /** @type {RoomSpot} */ ({ id: stopAt(walker)?.id ?? null, control: walker.control });

  /** New data: the same games keep their cards, only changed ones are filled again; he and the focus stay where they are. */
  const update = (/** @type {SchoolGame[]} */ next) => {
    const active = /** @type {HTMLElement | null} */ (document.activeElement);
    const wasInGrid = grid.contains(active);
    const here = spot();
    const before = games;
    games = next;
    if (before.length === games.length && games.every((game, i) => game.slug === before[i].slug)) {
      games.forEach((game, i) => {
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
    } else {
      standAt(walker, part, here.id);
      follow(Infinity);
    }
    showMore();
    restoreControl(here);
    place();
    selected = '';
    select(wasInGrid && !element.contains(document.activeElement));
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
      follow(Infinity);
      showMore();
      select();
    },
    spot,
    pose,
    /** ← or → held for `seconds`. False = he has come to a wall. */
    walk: (/** @type {'left' | 'right'} */ key, /** @type {number} */ seconds) => go(stepInRoom(walker, key, seconds), seconds),
    /** ← or → was let go: he goes on to the game where he comes to rest. False = he is there. */
    rest: (/** @type {'left' | 'right'} */ key, /** @type {string | null} */ base, /** @type {number} */ seconds) =>
      go(restInRoom(walker, key, base, seconds), seconds),
    /** The game where that will be. */
    restsAt: (/** @type {'left' | 'right'} */ key, /** @type {string | null} */ base) => restStop(walker, key, base)?.id ?? null,
    /** Reduced motion: the next game at once. False = a wall. */
    hop(/** @type {'left' | 'right'} */ key) {
      const hasMoved = go(hopInRoom(walker, key));
      pose(0);
      return hasMoved;
    },
    /**
     * One press of ↑ or ↓. climb = he is on his way to the other floor (goOn); exit = he goes out of the room.
     * @returns {'moved' | 'wall' | 'climb' | 'exit'}
     */
    climb(/** @type {'up' | 'down'} */ key) {
      const result = climbInRoom(walker, key);
      if (result !== 'exit') {
        place();
        select();
      }
      return result;
    },
    isClimbing: () => !!walker.climb,
    /** He goes on over the ladder for `seconds`. False = he has arrived. */
    goOn(/** @type {number} */ seconds) {
      if (!walker.climb) return false;
      const isOnWay = !!advanceClimb(walker, seconds);
      place();
      follow(isOnWay ? seconds : 0);
      return isOnWay;
    },
    /** Nothing moves any more: he stands at the game he was going to. */
    stop() {
      endClimb(walker);
      place();
      follow();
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
