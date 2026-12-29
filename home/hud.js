// The buttons and plates around the scene. They are fixed to the edges of the screen and know nothing about the scene behind them:
//   top left     who plays (one button: portrait, name, ▾) and the coins
//   top right    where to go: album, awards; the sound
//   bottom left  how to get about: the map, and the walking buttons (shared/pad.js; the map is in their empty corner) or a line about
//                the arrow keys
//   bottom right what to do: «continue», «go in»
// Two kinds of things only. A button is light, raised and has a picture (.school-frame). Everything that only tells something is
// flat light text on a dark plate (.school-plate) and cannot be pressed. The sizes are in school.css; places.js keeps their rows free.
import { crisp, el, icon, portrait, smallPicture } from './ui.js';

/** From this width «album» and «awards» have words beside their pictures. */
const WORDS_FROM = 800;
/** From this width there is room for the word «map» beside the line about the arrow keys. */
const MAP_WORD_FROM = 900;
/** From this width there is room for that line beside the map and «continue». */
const HINT_FROM = { regular: 800, compact: 640 };

/**
 * @typedef {{ name: string, isGuest: boolean, kit: KFKit, look: SchoolLook }} HudPlayer
 * @param {{
 *   compact: boolean, width: number, text: any, lang: SchoolLang, handlers: Partial<SchoolHandlers>,
 *   state: HudPlayer & { coins: number, albumNews: number, sound: boolean, last: SchoolGame | null },
 *   hint: boolean, action?: HTMLElement | null, onMap: () => void,
 * }} options width: of the screen; hint: show «walk with the arrows»; action: the «go in» button of the walking buttons, null = there are none
 */
export const createHud = ({ compact, width, text, lang, handlers, state, hint, action = null, onMap }) => {
  const iconPx = crisp(compact ? 2 : 3);
  const picturePx = crisp(2);
  /** Height of every button without its outline, as in school.css. */
  const rowHeight = compact ? 48 : 60;
  const words = !compact && width >= WORDS_FROM;
  let { sound } = state;

  const button = (
    /** @type {string} */ key,
    /** @type {string} */ iconName,
    /** @type {string} */ label,
    /** @type {boolean} */ showLabel,
    /** @type {() => void} */ act,
  ) => {
    const b = el('button', `school-frame school-btn${showLabel ? '' : ' is-icon'}`, icon(iconName, iconPx), showLabel ? label : null);
    b.setAttribute('type', 'button');
    b.setAttribute('aria-label', label);
    b.title = showLabel ? '' : label;
    b.dataset.hud = key;
    b.addEventListener('click', act);
    return b;
  };

  // who plays, and the coins beside the button: a number, not a button
  const face = el('span', 'school-face');
  const name = el('span', 'school-name');
  const open = el('button', 'school-frame school-player', face, name, icon('open', iconPx));
  open.setAttribute('type', 'button');
  open.dataset.hud = 'profile';
  open.addEventListener('click', () => handlers.onProfile?.());
  const coins = el('span', '');
  const purse = el('p', 'school-plate school-coins', icon('coin', picturePx), coins);
  purse.setAttribute('aria-hidden', 'true'); // the name of the button says it too
  let nameOfButton = '';
  const nameWho = () => open.setAttribute('aria-label', `${nameOfButton}. ${text.coins(coins.textContent)}`);

  const album = button('album', 'album', text.album, words, () => handlers.onAlbum?.());
  const awards = button('awards', 'awards', text.awards, words, () => handlers.onAwards?.());
  const soundButton = handlers.onSound ? button('sound', 'soundOn', text.mute, false, () => handlers.onSound(!sound)) : null;
  const news = el('span', 'school-news');
  album.append(news);

  // «continue»: a link to the last game; a newcomer has none, the pupil himself tells him what to do (school.js)
  const next = el('div', 'school-next');
  /** @type {HTMLAnchorElement | null} */
  let link = null;
  let shownSlug = '';
  const setLast = (/** @type {SchoolGame | null} */ game) => {
    if (!game?.playable) {
      link = null;
      shownSlug = '';
      next.replaceChildren();
      return;
    }
    if (!link) {
      link = /** @type {HTMLAnchorElement} */ (el('a', 'school-frame school-continue'));
      link.dataset.hud = 'continue';
      next.replaceChildren(link);
    }
    link.href = game.href;
    link.setAttribute('aria-label', `${text.continue}: ${game.title}`);
    if (shownSlug === `${game.slug} ${game.title}`) return;
    shownSlug = `${game.slug} ${game.title}`;
    const [w, h] = [compact ? 48 : 76, rowHeight].map((size) => Math.ceil(size / picturePx));
    link.replaceChildren(
      el('span', 'school-thumb', smallPicture(game, picturePx, w, h)),
      el('span', 'school-words', el('b', '', text.continue), el('span', '', game.title)),
      ...(compact ? [] : [icon('play', iconPx)]),
    );
  };

  const header = el(
    'header',
    'school-head',
    el('div', 'school-who', open, purse),
    el('div', `school-places${words ? ' has-words' : ''}`, album, awards, soundButton),
  );

  /** @type {HTMLElement | null} */
  let walkHint = null;
  if (hint && width >= HINT_FROM[compact ? 'compact' : 'regular']) {
    const key = (/** @type {string} */ sign) => el('kbd', '', sign);
    walkHint = el('p', 'school-plate school-hint', el('span', 'school-keys', key('←'), key('→'), key('↑'), key('↓')), text.walk);
  }
  // beside the walking buttons (school.js puts it there), else the first one in the corner
  const map = button('map', 'map', text.map, !action && !compact && width >= MAP_WORD_FROM, onMap);
  map.classList.add('is-map', 'is-sand');
  map.setAttribute('aria-keyshortcuts', 'm');
  if (!action) map.title = `${text.map} (M)`;
  const footer = el('footer', 'school-foot', action ? null : map, walkHint, next, action);

  const hud = {
    header,
    footer,
    /** The button of the map: in the footer, or free to be placed when there are walking buttons. */
    map,
    setPlayer(/** @type {HudPlayer} */ player) {
      const side = Math.ceil(rowHeight / picturePx);
      face.replaceChildren(portrait(player.kit, player.look, picturePx, side));
      // a guest sees what the button does: the same words are the title of the dialog it opens
      const shown = player.isGuest ? text.who : player.name;
      name.replaceChildren(el('span', '', shown));
      // two lines, smaller letters; a very long word gets the smallest ones
      name.classList.toggle('is-long', shown.length > 8);
      name.classList.toggle(
        'is-wide',
        shown.split(' ').some((word) => word.length > 9),
      );
      nameOfButton = player.isGuest ? `${text.who} ${player.name}` : text.profile(player.name);
      nameWho();
    },
    setCoins(/** @type {number} */ value) {
      coins.textContent = String(value);
      nameWho();
    },
    /** A coin has just come in: the purse answers with a small jump. */
    cheer() {
      purse.animate(
        [
          { transform: 'none' },
          { transform: 'scale(1.16)', offset: 0.3 },
          { transform: 'scale(.97)', offset: 0.65 },
          { transform: 'none' },
        ],
        { duration: 340, easing: 'ease-out' },
      );
    },
    /** The red number of the exchanger; it never covers the word. */
    setAlbumNews(/** @type {number} */ n) {
      news.hidden = !(n > 0);
      news.textContent = n > 99 ? '99+' : String(n);
      album.setAttribute('aria-label', n > 0 ? `${text.album}. ${text.trade(n)}` : text.album);
    },
    setSound(/** @type {boolean} */ on) {
      sound = on;
      if (!soundButton) return;
      // the name says what a press does, the picture what is on now
      soundButton.replaceChildren(icon(on ? 'soundOn' : 'soundOff', iconPx));
      soundButton.title = on ? text.mute : text.unmute;
      soundButton.setAttribute('aria-label', soundButton.title);
    },
    setLast,
    /** He walks already: the hint has done its work. */
    hideHint() {
      walkHint?.remove();
      walkHint = null;
    },
  };
  hud.setPlayer(state);
  hud.setCoins(state.coins);
  hud.setAlbumNews(state.albumNews);
  hud.setSound(state.sound);
  setLast(state.last);
  footer.dataset.lang = lang;
  return hud;
};
