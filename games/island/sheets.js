// The cards over the island: what to play, the reward of a round, a new level of the town, the decorations for coins, «first to the school»,
// and the small card of a wish.
// A sheet takes the keyboard: nothing under it can be reached until it is closed.
// @ts-check

import { subjectName } from '../../shared/mixer/round.js';
import { KINDS } from './kinds.js';
import { icon } from './icons.js';
import { picture } from './pictures.js';
import { nameOf, softName, T, wishText } from './texts.js';
import { portrait } from './view2d.js';

/** @type {Record<MixSubject | 'all', string>} */
const SIGNS = {
  all: '🎲',
  math: '🧮',
  english: '💬',
  lengua: '📖',
  naturales: '🌿',
  sociales: '🌍',
  cultura: '🐄',
  religion: '🕊️',
};

/** The picture of a thing, `px` wide on the screen. `id` = which one: every house has its own look. */
export const photo = (/** @type {IslandThing} */ thing, /** @type {number} */ px, id = '') => {
  const canvas = portrait(thing, px * 2, id);
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.width = canvas.style.height = `${px}px`;
  return KFG.h('span', { class: 'isl-photo' }, canvas);
};

/** ms: a second tap this soon is the same tap (a double tap does not buy twice). */
const TWICE = 450;

/**
 * @param {HTMLElement} root
 * @param {HTMLElement[]} under what cannot be used meanwhile
 */
export const createSheets = (root, under) => {
  const { h } = KFG;
  /** @type {(() => void) | null} */
  let closeNow = null;

  /**
   * @param {{ id: string, title: string, kids: KFGKid[], onClose?: () => void, focus?: HTMLElement }} o
   *   onClose: it may be left without an answer (✕, Esc, a press beside it)
   */
  const open = ({ id, title, kids, onClose, focus }) => {
    closeNow?.();
    const back = /** @type {HTMLElement | null} */ (document.activeElement);
    const leave = () => {
      close();
      onClose?.();
      if (back?.isConnected) back.focus({ preventScroll: true });
    };
    const heading = h('h2', { id: `${id}-title`, tabindex: '-1', text: title });
    const card = h(
      'section',
      { class: 'isl-sheet', id, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': `${id}-title` },
      heading,
      onClose &&
        h('button', { type: 'button', class: 'isl-key isl-x', 'aria-label': T('close'), title: T('close'), onclick: leave }, icon('drop')),
      kids,
    );
    const shade = h(
      'div',
      { class: 'isl-shade', onpointerdown: (/** @type {Event} */ e) => e.target === shade && onClose && leave() },
      card,
    );
    const onKey = (/** @type {KeyboardEvent} */ e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const buttons = /** @type {HTMLElement[]} */ ([...card.querySelectorAll('.isl-choices button')]);
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (e.key === 'Escape' && onClose) leave();
      else if (digit && buttons[Number(digit[1]) - 1] && !e.repeat) buttons[Number(digit[1]) - 1].click();
      else if (/^Arrow/.test(e.key) && buttons.length) {
        const at = buttons.indexOf(/** @type {HTMLElement} */ (document.activeElement));
        const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
        buttons[at < 0 ? (step > 0 ? 0 : buttons.length - 1) : (at + step + buttons.length) % buttons.length].focus();
      } else if (e.repeat && (e.key === 'Enter' || e.key === ' ')) {
        // Enter still held from the round must not choose
      } else return;
      // the page listens too: once the sheet is closed, the same key would mean something there
      e.stopPropagation();
      e.preventDefault();
    };
    const close = () => {
      closeNow = null;
      document.removeEventListener('keydown', onKey, true);
      for (const el of under) el.inert = false;
      shade.remove();
    };
    closeNow = close;
    document.addEventListener('keydown', onKey, true);
    for (const el of under) el.inert = true;
    root.append(shade);
    (focus ?? heading).focus({ preventScroll: true });
    return { card, close };
  };

  return {
    get isOpen() {
      return !!closeNow;
    },

    /** @param {MixSubject[]} subjects @param {(subject: MixSubject | null) => void} onPick @param {() => void} onClose left without a choice */
    choose(subjects, onPick, onClose) {
      const button = (/** @type {MixSubject | null} */ subject) =>
        h(
          'button',
          {
            type: 'button',
            class: `isl-subject${subject ? '' : ' is-all'}`,
            'data-subject': subject ?? 'all',
            onclick: () => {
              sheet.close();
              onPick(subject);
            },
          },
          h('span', { class: 'isl-sign', 'aria-hidden': 'true', text: SIGNS[subject ?? 'all'] }),
          subject ? subjectName(subject) : T('all'),
        );
      const all = button(null);
      const sheet = open({
        id: 'isl-choose',
        title: T('choose'),
        kids: [h('div', { class: 'isl-choices isl-subjects' }, all, subjects.map(button))],
        onClose,
        focus: all,
      });
    },

    toSchool(/** @type {() => void} */ onClose) {
      const link = h('a', { class: 'btn', id: 'isl-school', href: '../../' }, T('school'));
      // two of those the mixer takes tasks from: after a game of another kind the child would only meet this card again
      const [one, two] = ['column-math', 'english-animals'].map((slug) => KF.siteGames().find((game) => game.slug === slug)?.title ?? '');
      open({
        id: 'isl-none',
        title: T('noneTitle'),
        kids: [h('p', { class: 'isl-words', text: T('none', { one, two }) }), h('div', { class: 'isl-buttons' }, link)],
        onClose,
        focus: link,
      });
    },

    /**
     * Three buildings to choose from. No way past it: the choice waits, also after a reload. id: the one the chosen building will have.
     * @param {{ kinds: IslandThing[], idOf: (kind: IslandThing) => string, wanted: (need: IslandNeed) => boolean, isNew: (kind: IslandThing) => boolean, result: HTMLElement | null, roads: number }} o
     *   isNew: the child has never had such a building
     * @param {(kind: IslandThing) => void} onPick
     */
    offer({ kinds, idOf, wanted, isNew, result, roads }, onPick) {
      const cards = kinds.map((kind) => {
        const { gives, home, span, subject } = KINDS[kind];
        const isWanted = !!gives && wanted(gives);
        return h(
          'button',
          {
            type: 'button',
            class: `isl-card${isWanted ? ' is-wanted' : ''}`,
            'data-thing': kind,
            onclick: () => {
              sheet.close();
              onPick(kind);
            },
          },
          isNew(kind) && h('span', { class: 'isl-tag is-new', text: T('isNew') }),
          span && h('span', { class: 'isl-tag is-big' }, h('i', { 'aria-hidden': 'true' }), T('isBig')),
          photo(kind, 116, idOf(kind)),
          h('b', { text: softName(kind) }),
          h(
            'span',
            { class: 'isl-gives' },
            gives
              ? [picture(gives), T(isWanted ? 'wanted' : `gives.${gives}`)]
              : home
                ? [picture('heart'), T('gives.family')]
                : subject && [h('span', { class: 'isl-sign', 'aria-hidden': 'true', text: SIGNS[subject] }), subjectName(subject)],
          ),
        );
      });
      const sheet = open({
        id: 'isl-offer',
        title: T('offer'),
        kids: [result, h('div', { class: 'isl-choices isl-cards' }, cards), roads > 0 && roadLine(roads)],
      });
      return sheet;
    },

    /**
     * A small present, or (thing: null) only the coins and roads of the round.
     * @param {{ thing: IslandThing | null, id: string, title: string, text: string, result: HTMLElement | null, roads: number }} o
     * @param {() => void} onTake
     */
    gift({ thing, id, title, text, result, roads }, onTake) {
      const take = h('button', {
        type: 'button',
        class: 'btn',
        id: 'isl-take',
        onclick: () => {
          sheet.close();
          onTake();
        },
        text: T(thing ? 'take' : 'goOn'),
      });
      const sheet = open({
        id: 'isl-gift',
        title,
        kids: [
          result,
          thing && h('div', { class: 'isl-present', 'data-thing': thing }, photo(thing, 132, id), h('b', { text: nameOf(thing) })),
          h('p', { class: 'isl-words', text }),
          roads > 0 && roadLine(roads),
          h('div', { class: 'isl-buttons' }, take),
        ],
      });
      return sheet.card;
    },

    /**
     * The town has grown. @param {{ level: number, kinds: IslandThing[] }} o kinds: the buildings a round may bring from now on
     * @param {() => void} onDone
     */
    grown({ level, kinds }, onDone) {
      const done = h('button', {
        type: 'button',
        class: 'btn',
        id: 'isl-hooray',
        onclick: () => {
          sheet.close();
          onDone();
        },
        text: T('hooray'),
      });
      const sheet = open({
        id: 'isl-grown',
        title: T(`grown.${level}`),
        kids: [
          h('p', { class: 'isl-words', text: T('more') }),
          h(
            'ul',
            { class: 'isl-fresh' },
            kinds.map((kind) =>
              h(
                'li',
                { class: KINDS[kind].span ? 'is-big' : '', 'data-thing': kind, title: nameOf(kind) },
                photo(kind, KINDS[kind].span ? 128 : 60),
                h('span', { class: 'isl-hidden', text: nameOf(kind) }),
              ),
            ),
          ),
          h('div', { class: 'isl-buttons' }, done),
        ],
      });
      sheet.card.dataset.level = String(level);
      return sheet;
    },

    /**
     * Decorations for coins. The sheet stays open: one thing after another goes into the bag.
     * @param {{ kinds: IslandThing[], coins: () => number, inBag: (kind: IslandThing) => number,
     *   buy: (kind: IslandThing) => 'done' | 'poor' | 'full', onClose: () => void }} o buy: takes the coins and gives the thing, or neither
     */
    decor({ kinds, coins, inBag, buy, onClose }) {
      const line = h('p', { class: 'isl-line', role: 'status' });
      let last = { kind: /** @type {IslandThing | null} */ (null), at: 0 };
      const tiles = kinds.map((kind) => {
        const { price } = KINDS[kind];
        const count = h('span', { class: 'isl-count' });
        const cost = h('span', { class: 'isl-price' });
        const el = h(
          'button',
          {
            type: 'button',
            class: 'isl-good',
            'data-thing': kind,
            'data-price': String(price),
            onclick: (/** @type {MouseEvent} */ e) => {
              if (last.kind === kind && e.timeStamp - last.at < TWICE) return;
              last = { kind, at: e.timeStamp };
              const got = buy(kind);
              line.textContent = got === 'full' ? T('full') : '';
              if (got === 'done') {
                window.KFSfx?.play('coin');
                KFG.restart(count, 'is-more');
              } else KFG.shake(el);
              draw();
            },
          },
          photo(kind, 72),
          count,
          h('b', { text: nameOf(kind) }),
          cost,
        );
        return { kind, price, el, count, cost };
      });
      const draw = () => {
        const wallet = coins();
        for (const { kind, price, el, count, cost } of tiles) {
          const [n, missing] = [inBag(kind), price - wallet];
          count.textContent = String(n);
          count.hidden = !n;
          el.setAttribute('aria-disabled', String(missing > 0));
          cost.textContent = missing > 0 ? T('missing', { n: missing }) : `${price} 🪙`;
          el.setAttribute('aria-label', T('decorItem', { name: nameOf(kind), price, n }) + (missing > 0 ? `. ${cost.textContent}` : ''));
        }
      };
      draw();
      const sheet = open({
        id: 'isl-decor',
        title: T('decor'),
        kids: [
          h(
            'div',
            { class: 'isl-choices isl-goods' },
            tiles.map((t) => t.el),
          ),
          line,
        ],
        onClose,
      });
      return { ...sheet, draw };
    },
  };
};

const roadLine = (/** @type {number} */ n) => KFG.h('p', { class: 'isl-roads' }, photo('road', 40), T('roads', { n }));

/**
 * The small card beside a bubble: what the family wants and what can be done about it.
 * @param {{ wish: IslandWish, thing: IslandThing, canPut: boolean, onPut: () => void, onPlay: () => void }} o thing: the building that helps
 */
export const wishCard = ({ wish, thing, canPut, onPut, onPlay }) => {
  const { h } = KFG;
  const put = h('button', { type: 'button', class: 'btn', id: 'isl-wish-put', onclick: onPut, text: T('put') });
  const play = h('button', {
    type: 'button',
    class: `btn${canPut ? ' btn-light' : ''}`,
    id: 'isl-wish-play',
    onclick: onPlay,
    text: T('play'),
  });
  return h(
    'section',
    { class: 'isl-wish', id: 'isl-wish', role: 'group', 'aria-label': wishText(wish.need), 'data-need': wish.need },
    photo(thing, 72),
    h('p', { text: wishText(wish.need) }),
    h('div', { class: 'isl-buttons' }, canPut && put, play),
  );
};
