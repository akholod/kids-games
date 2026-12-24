// An opened room: its games as cards with plain links, four on a page. Built from data; update() touches changed cards only.
import { playerColors, drawPupil } from './pupil.js';
import { Pixels } from './pixel.js';
import { drawInterior } from './scene.js';
import { el, gamePicture, icon, pixelImage, playSound, shortText } from './ui.js';

export const PER_PAGE = 4;

/** 0–3 stars for a record. */
export const starsFor = (/** @type {number} */ best, /** @type {number} */ max) => {
  if (!(best > 0) || !(max > 0)) return 0;
  const share = best / max;
  if (share >= 0.9) return 3;
  return share >= 0.6 ? 2 : 1;
};

/**
 * @typedef {object} RoomOptions
 * @property {string} id
 * @property {string} title
 * @property {any} text the dictionary of the language
 * @property {SchoolLang} lang
 * @property {SchoolGame[]} games
 * @property {number} page
 * @property {SchoolPlan} plan
 * @property {{ width: number, height: number }} size CSS px
 * @property {{ evening: boolean, winter: boolean, tree: boolean }} light
 * @property {{ kit: KFKit, look: SchoolLook }} player
 * @property {number} coins
 * @property {(() => void) | null} onAwards the hall only
 * @property {() => void} onClose
 */

/**
 * @param {RoomOptions} options
 * @returns {{ element: HTMLElement, page: () => number, update: (games: SchoolGame[]) => void, setCoins: (coins: number) => void, focusFirst: () => void }}
 */
export const createRoom = (options) => {
  const { id, title, text, lang, plan, size, light, player, onAwards, onClose } = options;
  const { scale, compact, shape } = plan;
  let { games } = options;
  let page = 0;

  const element = el('section', 'school-room');
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-modal', 'true');
  element.setAttribute('aria-label', title);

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
  const me = new Pixels(34, 46);
  me.lighting = true;
  drawPupil(me, 17, 43, player.kit, player.look, 'side', 0);
  const pupil = pixelImage(me, scale, { evening: light.evening, colors: playerColors(player.kit, player.look) });
  pupil.classList.add('school-me');
  element.append(header, grid, pager, pupil);

  const pages = () => Math.max(1, Math.ceil(games.length / PER_PAGE));
  const shown = () => games.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);

  /** The background depends on the page buttons, so it may change with the number of games. */
  let backdropPaged = null;
  const drawBackdrop = () => {
    const paged = pages() > 1;
    if (paged === backdropPaged) return;
    backdropPaged = paged;
    element.querySelector('.school-backdrop')?.remove();
    const picture = drawInterior(id, Math.ceil(size.width / scale), Math.ceil(size.height / scale), {
      shape,
      compact,
      winter: light.winter,
      tree: light.tree,
      paged,
    });
    const canvas = pixelImage(picture, scale, { evening: light.evening });
    canvas.classList.add('school-backdrop');
    element.prepend(canvas);
  };

  const makeCard = (/** @type {SchoolGame} */ game) => {
    const card = el('li', 'school-game');
    card.dataset.slug = game.slug;
    fillCard(card, game, { text, lang, scale });
    return card;
  };

  const drawPager = () => {
    pager.replaceChildren();
    pager.hidden = pages() < 2;
    if (pager.hidden) return;
    const button = (
      /** @type {string} */ name,
      /** @type {string} */ label,
      /** @type {number} */ to,
      /** @type {boolean} */ iconFirst,
    ) => {
      const words = el('span', '', label);
      const b = el('button', 'school-frame school-btn is-sand', ...(iconFirst ? [icon(name, scale), words] : [words, icon(name, scale)]));
      b.setAttribute('type', 'button');
      b.dataset.focus = name;
      b.addEventListener('click', () => {
        page = to;
        playSound('page');
        draw();
        focusFirst();
      });
      return b;
    };
    if (page) pager.append(button('back', text.previous, page - 1, true));
    pager.append(el('span', 'school-plate school-page', text.page(page + 1, pages())));
    if (page + 1 < pages()) pager.append(button('play', text.next, page + 1, false));
  };

  const setCount = () => {
    count.textContent = games.length ? text.games(games.length) : '';
  };

  const draw = () => {
    page = Math.min(page, pages() - 1);
    element.dataset.count = String(shown().length || 1);
    element.classList.toggle('is-paged', pages() > 1);
    setCount();
    drawBackdrop();
    grid.replaceChildren(...(games.length ? shown().map(makeCard) : [emptyCard(text, scale)]));
    grid.scrollTop = 0;
    drawPager();
  };

  const focusFirst = () => {
    const first = /** @type {HTMLElement | null} */ (grid.querySelector('a')) || back;
    first.focus({ preventScroll: true });
  };

  /** New data: the same games keep their cards, only changed ones are filled again; the focus stays on the same control. */
  const update = (/** @type {SchoolGame[]} */ next) => {
    const before = shown();
    games = next;
    page = Math.min(page, pages() - 1);
    const now = shown();
    const active = element.contains(document.activeElement) ? /** @type {HTMLElement} */ (document.activeElement) : null;
    const slug = /** @type {HTMLElement | null} */ (active?.closest('[data-slug]'))?.dataset.slug;
    const control = active?.dataset.focus;
    const same = before.length === now.length && now.every((game, i) => game.slug === before[i].slug);
    if (!same) draw();
    else {
      setCount();
      if (pages() > 1 || !pager.hidden) drawPager();
      now.forEach((game, i) => {
        if (JSON.stringify(game) !== JSON.stringify(before[i]))
          fillCard(/** @type {HTMLElement} */ (grid.children[i]), game, { text, lang, scale });
      });
    }
    if (!active || element.contains(document.activeElement)) return;
    const home = slug ? [...grid.children].find((card) => /** @type {HTMLElement} */ (card).dataset.slug === slug) : pager;
    const again = /** @type {HTMLElement | null} */ (home?.querySelector(`[data-focus="${control}"]`) || home?.querySelector('a, button'));
    if (again) again.focus({ preventScroll: true });
    else focusFirst();
  };

  const setCoins = (/** @type {number} */ value) => {
    coins.textContent = String(value);
    purse.setAttribute('aria-label', text.coins(value));
  };

  page = options.page;
  setCoins(options.coins);
  draw();
  return { element, page: () => page, update, setCoins, focusFirst };
};

/** Picture, title, a short line, the record and the links of one game. */
const fillCard = (/** @type {HTMLElement} */ card, /** @type {SchoolGame} */ game, { text, lang, scale }) => {
  const title = el('h3', '', game.title);
  const body = el('div', 'school-frame school-card', title);
  const line = shortText(game, lang);
  if (line) body.append(el('p', '', line));
  if (game.beta) title.append(' ', el('span', 'school-beta', text.beta));
  if (!game.playable) {
    body.classList.add('is-soon');
    body.append(el('strong', '', text.soon));
    card.replaceChildren(gamePicture(game, scale), body);
    return;
  }
  body.append(recordLine(game, text, scale));

  const play = /** @type {HTMLAnchorElement} */ (el('a', 'school-frame school-btn is-green school-play', icon('play', scale), text.play));
  play.href = game.href;
  play.dataset.focus = 'play';
  play.setAttribute('aria-label', `${text.play}: ${game.title}`);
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
