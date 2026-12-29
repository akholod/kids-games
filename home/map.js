// The map: the whole world on one screen, a button on every place. mapLayout() decides where things are: pure, no DOM. A big screen shows the
// picture of the scene as it is; on a small one its names could not be read, so it is cut into tiles: the rooms on their floors, the
// yard beside or under them. The picture is the live canvas of the scene, nothing is drawn a second time.
import { dueTag } from './pointers.js';
import { crisp, el, icon } from './ui.js';

/** @typedef {{ x: number, y: number, w: number, h: number }} Box */

/** The row with «back» and the title; around the sheet; the paper around the picture. CSS px. */
const SIZES = {
  regular: { head: 86, edge: 16, paper: 10 },
  compact: { head: 66, edge: 11, paper: 6 },
};
/** The smallest room of the picture: a long name and the pupil under it. */
const ROOM_W = 122;
const ROOM_H = 60;
/** Between two tiles; between the school and the yard. */
const GAP = 8;
const BLOCK_GAP = 14;
/** The yard as tiles, by rows. */
const YARD = [
  ['stadium', 'horreo'],
  ['ark', 'pier'],
];

/**
 * Where everything is on the sheet, CSS px from its upper left corner (inside the paper).
 * @param {{ plan: SchoolPlan, width: number, height: number, tiles?: boolean }} screen of the school, CSS px; tiles: never the picture
 * @returns {{ kind: 'picture' | 'tiles', scale: number, w: number, h: number, places: Record<string, Box>, blocks: Box[] }}
 *   scale = CSS px per scene px (picture); blocks = the school and the yard (tiles)
 */
export const mapLayout = ({ plan, width, height, tiles = false }) => {
  const { head, edge, paper } = SIZES[plan.compact ? 'compact' : 'regular'];
  const w = width - (edge + paper) * 2;
  const h = height - head - edge - paper * 2;
  const scale = Math.min(w / plan.width, h / plan.height);
  if (!tiles && plan.room.w * scale >= ROOM_W && plan.room.h * scale >= ROOM_H) {
    const places = Object.fromEntries(
      Object.values(plan.places).map((spot) => [spot.id, { x: spot.x * scale, y: spot.y * scale, w: spot.w * scale, h: spot.h * scale }]),
    );
    return { kind: 'picture', scale, w: plan.width * scale, h: plan.height * scale, places, blocks: [] };
  }

  // the cells of the school from the top floor down, as they are built
  const cells = Object.values(plan.places).filter(({ kind }) => kind === 'room' || kind === 'hall');
  const columns = [...new Set([...cells, ...plan.empty].map((cell) => cell.x))].sort((a, b) => a - b);
  const floors = [...new Set(cells.map((cell) => cell.y))].sort((a, b) => a - b);
  const isStanding = height > width;
  const across = isStanding ? columns.length : columns.length + 2;
  // never higher than wide: a tile is a picture with a name
  const tileW = (w - (isStanding ? 0 : BLOCK_GAP - GAP) - GAP * (across - 1)) / across;
  const lines = isStanding ? floors.length + YARD.length : floors.length;
  const most = (h - (isStanding ? BLOCK_GAP - GAP : 0) - GAP * (lines - 1)) / lines;
  const tileH = Math.min(most, tileW);
  const step = tileH + GAP;
  /** @type {Record<string, Box>} */
  const places = {};
  for (const { id, x, y } of cells) places[id] = { x: columns.indexOf(x) * (tileW + GAP), y: floors.indexOf(y) * step, w: tileW, h: tileH };
  const school = { x: 0, y: 0, w: columns.length * (tileW + GAP) - GAP, h: floors.length * step - GAP };
  const yard = isStanding
    ? { x: 0, y: school.h + BLOCK_GAP, w: school.w, h: YARD.length * step - GAP }
    : { x: school.w + BLOCK_GAP, y: 0, w: tileW * 2 + GAP, h: school.h };
  const [yardW, yardH] = [(yard.w - GAP) / 2, (yard.h - GAP) / 2];
  YARD.forEach((row, j) =>
    row.forEach((id, i) => {
      places[id] = { x: yard.x + i * (yardW + GAP), y: yard.y + j * (yardH + GAP), w: yardW, h: yardH };
    }),
  );
  return { kind: 'tiles', scale: 0, w, h: isStanding ? yard.y + yard.h : school.h, places, blocks: [school, yard] };
};

/**
 * The nearest place in the direction of an arrow key.
 * @param {Record<string, Box>} places @param {string} from @param {SchoolKey} key @returns {string | null}
 */
export const placeBeside = (places, from, key) => {
  const middle = (/** @type {Box} */ { x, y, w, h }) => [x + w / 2, y + h / 2];
  const [x0, y0] = middle(places[from]);
  let best = null;
  let least = Number.POSITIVE_INFINITY;
  for (const [id, box] of Object.entries(places)) {
    const [dx, dy] = middle(box).map((value, i) => value - [x0, y0][i]);
    const [ahead, aside] = key === 'left' || key === 'right' ? [dx, dy] : [dy, dx];
    const way = key === 'left' || key === 'up' ? -ahead : ahead;
    if (id === from || way < 8 || Math.abs(aside) > way * 2.5) continue;
    const cost = way + Math.abs(aside) * 2;
    if (cost < least) [best, least] = [id, cost];
  }
  return best;
};

/** From the floor of a room, scene px: its edge and the tallest resident. */
const RESIDENT_H = 35;

/** The part of the scene for a tile: the place without its painted board, as wide and as high as the tile wants. @returns {Box} */
const cutOf = (
  /** @type {Box} */ place,
  /** @type {Box | undefined} */ sign,
  /** @type {number} */ ratio,
  /** @type {boolean} */ isRoom,
  /** @type {number} */ width,
) => {
  let { y, h } = place;
  if (sign) {
    const end = sign.y + sign.h;
    if (sign.y + sign.h / 2 < place.y + place.h / 2) [y, h] = [end, place.y + place.h - end];
    else h = sign.y - place.y;
  }
  let { x, w } = place;
  if (w / h > ratio) {
    x += (w - h * ratio) / 2;
    w = h * ratio;
  } else {
    // a low tile: where everybody stands, from the head down; outside the middle
    const less = w / ratio;
    y = isRoom ? Math.min(y + h - RESIDENT_H, y + h - less - 4) : y + (h - less) / 2;
    h = less;
  }
  return { x: Math.max(0, Math.min(width - w, x)), y: Math.max(0, y), w, h };
};

/** A canvas of w × h CSS px with a part of the picture: whole pixels first, made smaller smoothly, so that all of them look the same. */
const pictureOf = (/** @type {CanvasImageSource} */ world, /** @type {Box} */ part, /** @type {number} */ w, /** @type {number} */ h) => {
  const canvas = document.createElement('canvas');
  const times = Math.max(1, Math.min(8, Math.ceil((w * devicePixelRatio) / part.w)));
  canvas.width = Math.round(part.w * times);
  canvas.height = Math.round(part.h * times);
  canvas.className = 'school-map-picture';
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { width: `${w}px`, height: `${h}px` });
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(world, part.x, part.y, part.w, part.h, 0, 0, canvas.width, canvas.height);
  }
  return canvas;
};

/**
 * @param {{
 *   plan: SchoolPlan, size: { width: number, height: number }, world: HTMLCanvasElement | null, signs: Record<string, Box>,
 *   order: string[], titleOf: (id: string) => string, text: any, due: Record<string, number>, here: string, last: string | null,
 *   face: () => HTMLElement, onPick: (id: string) => void, onClose: () => void,
 * }} options world: the picture of the scene, null = no canvas; order: of the buttons for Tab; here, last: places; face: the pupil's portrait
 */
export const createMap = ({ plan, size, world, signs, order, titleOf, text, due, here, last, face, onPick, onClose }) => {
  const { compact } = plan;
  const px = crisp(compact ? 2 : 3);
  const layout = mapLayout({ plan, ...size, tiles: !world });
  const { kind, scale, places } = layout;

  const element = el('div', `school-map is-${kind}`);
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-modal', 'true');
  element.setAttribute('aria-label', text.map);

  const back = el('button', 'school-frame school-btn is-red', icon('back', px), compact ? null : text.back);
  back.setAttribute('type', 'button');
  back.setAttribute('aria-label', text.back);
  back.addEventListener('click', onClose);
  const header = el('header', 'school-room-head', back, el('h2', 'school-plate school-title', text.map));

  const sheet = el('div', 'school-map-sheet');
  Object.assign(sheet.style, { width: `${layout.w}px`, height: `${layout.h}px` });
  if (kind === 'picture') sheet.append(pictureOf(world, { x: 0, y: 0, w: plan.width, h: plan.height }, layout.w, layout.h));
  for (const [i, box] of layout.blocks.entries()) sheet.append(put(el('i', `school-map-block ${i ? 'is-yard' : 'is-school'}`), box));

  for (const id of order) {
    const box = places[id];
    const isHere = id === here;
    const isLast = id === last;
    const name = el('b', '', titleOf(id));
    const played = () => icon('play', crisp(1.5));
    const words = el(
      'span',
      'school-map-words',
      name,
      isHere ? el('small', '', text.here) : isLast ? el('small', '', played(), text.last) : null,
    );
    const label = el('span', 'school-map-name', isHere ? face() : null, words, isHere && isLast ? played() : null);
    const place = put(el('button', 'school-map-place'), box);
    if (kind === 'picture') {
      // over the painted board, which is too small to be read here
      const sign = signs[id] ?? { x: plan.places[id].x, y: plan.places[id].y + 1, w: plan.places[id].w, h: 14 };
      label.style.left = `${(sign.x + sign.w / 2) * scale - box.x}px`;
      // a name of two lines grows into its own place, not over the next one
      const isUpper = sign.y - plan.places[id].y < plan.places[id].h / 2;
      if (isUpper) label.style.top = `${sign.y * scale - box.y}px`;
      else label.style.bottom = `${box.y + box.h - (sign.y + sign.h) * scale}px`;
      if (signs[id]) Object.assign(label.style, { minWidth: `${sign.w * scale + 4}px`, minHeight: `${sign.h * scale + 2}px` });
    } else if (world) {
      const h = box.h - NAME_H;
      place.append(
        pictureOf(
          world,
          cutOf(plan.places[id], signs[id], box.w / h, plan.places[id].kind !== 'yard' && plan.places[id].kind !== 'quay', plan.width),
          box.w,
          h,
        ),
      );
    }
    place.append(label);
    place.setAttribute('type', 'button');
    place.dataset.place = id;
    if (isHere) place.setAttribute('aria-current', 'location');
    place.classList.toggle('is-here', isHere);
    place.classList.toggle('is-last', isLast);
    if (due[id]) {
      place.dataset.due = String(due[id]);
      (kind === 'picture' ? label : place).append(dueTag(due[id]));
    }
    place.setAttribute(
      'aria-label',
      [titleOf(id), isHere && text.here, isLast && text.last, due[id] && text.review(due[id])].filter(Boolean).join('. '),
    );
    place.addEventListener('click', () => onPick(id));
    sheet.append(place);
  }
  const table = el('div', 'school-map-table', el('div', 'school-map-paper', sheet));
  element.append(header, table);
  element.addEventListener('click', ({ target }) => {
    if (target === element || target === table || target === header) onClose();
  });

  const buttonOf = (/** @type {string} */ id) =>
    /** @type {HTMLElement | null} */ (sheet.querySelector(`.school-map-place[data-place="${id}"]`));
  /** The place that has the focus. */
  const current = () => /** @type {HTMLElement | null} */ (document.activeElement)?.closest('.school-map-place');
  return {
    element,
    /** The place with the focus, for a map that is built again. @returns {string | null} */
    spot: () => /** @type {HTMLElement | null} */ (current())?.dataset.place ?? null,
    focus: (/** @type {string} */ id) => (buttonOf(id) ?? back).focus({ preventScroll: true }),
    /** An arrow key: the next place in that direction. */
    move(/** @type {SchoolKey} */ key) {
      const from = /** @type {HTMLElement | null} */ (current())?.dataset.place;
      const next = from ? placeBeside(places, from, key) : here;
      if (next) buttonOf(next)?.focus({ preventScroll: true });
    },
  };
};

/** The name under the picture of a tile, CSS px, as in school.css. */
const NAME_H = 38;

const put = (/** @type {HTMLElement} */ part, /** @type {Box} */ { x, y, w, h }) => {
  Object.assign(part.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
  return part;
};
