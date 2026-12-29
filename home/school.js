// The home screen «Моя школа» / «Mi cole»: a school seen from inside, a pupil in the player's shirt who walks to the rooms, games
// behind the doors. mountSchool() knows nothing about the site's progress core: data comes in, clicks go out (home/main.js).
//
// Every place is a real button over the canvas, every game a real link: without a canvas the school still works.
// Nothing is painted while nothing moves, the tab is hidden, a dialog is open or the player has not touched anything for a while.
import { createPad, wantsPad } from '../shared/pad.js';
import { createCamera, moveCamera, startFrom } from './camera.js';
import { findsOnWay, findTapBox, placeFinds } from './finds.js';
import { createHud } from './hud.js';
import { createMap } from './map.js';
import { createPainter } from './painter.js';
import { layout, PLACES, roomsFor } from './places.js';
import { createPointers, SCHOOL } from './pointers.js';
import { usableKit, usableLook } from './pupil.js';
import { nothingSaid, RESIDENTS, speak } from './residents.js';
import { residentTapBox } from './residents-art.js';
import { createRoom } from './room.js';
import { GIFT_MS, showCoin, showGift } from './show.js';
import { createTalk } from './talk.js';
import { TEXT } from './text.js';
import { crisp, el, icon, playSound, portrait } from './ui.js';
import {
  advanceRun,
  arriveAt,
  createWalker,
  hopWithKey,
  keepPlace,
  linkUnder,
  placeAt,
  positionOf,
  settle,
  startRun,
  stepWithKey,
  stopRun,
} from './walk.js';

/** Where the pupil stood, for the way back from a game. */
const SPOT_KEY = 'kf-home-spot';
const WALKED_KEY = 'kf-home-walked';
const STARTED_KEY = 'kf-home-started';
/** What the residents have said in this tab. */
const SAID_KEY = 'kf-home-said';
/** Small movements: 7 pictures a second, only for this long after the last touch. */
const TICK_MS = 140;
const AWAKE_MS = 20_000;
/** A door opens this long after he has arrived. */
const DOOR_MS = 160;
/** Buttons are at least this big, CSS px. */
const TAP_PX = 48;
/** If the browser gives no animation frames, the room opens anyway. */
const RUN_LIMIT_MS = 1600;

/** @type {Record<string, SchoolKey>} */
const ARROWS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };

/** @type {SchoolData} */
const NOTHING = {
  lang: 'uk',
  places: {},
  last: null,
  player: null,
  coins: 0,
  finds: [],
  albumNews: 0,
  sound: true,
  season: 'none',
  evening: false,
  tree: false,
  paused: false,
};

const remember = (/** @type {string} */ key, /** @type {unknown} */ value) => {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // private mode: he starts from the hall next time
  }
};
const recall = (/** @type {string} */ key) => {
  try {
    return JSON.parse(sessionStorage.getItem(key));
  } catch {
    return null;
  }
};

/** What was said before, unless somebody broke it. @returns {SchoolSaid} */
const recallSaid = () => {
  const kept = recall(SAID_KEY);
  const isObject = (/** @type {unknown} */ value) => !!value && typeof value === 'object' && !Array.isArray(value);
  const isWhole =
    isObject(kept) &&
    isObject(kept.used) &&
    Object.values(kept.used).every((list) => Array.isArray(list) && list.every(Number.isInteger)) &&
    typeof kept.hint === 'string' &&
    typeof kept.hinted === 'boolean';
  return isWhole ? kept : nothingSaid();
};

/**
 * Shows the school inside `root` (it fills the element) and returns the handle.
 * @param {HTMLElement} root @param {SchoolOptions} [options] data and handlers, see types/school.d.ts
 * @returns {SchoolHandle}
 */
export const mountSchool = (root, options = {}) => {
  /** @type {SchoolData} */
  let data = { ...NOTHING };
  for (const key of Object.keys(NOTHING)) if (options[key] !== undefined) data[key] = options[key];

  const life = new AbortController();
  const { signal } = life;
  const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = () => options.reducedMotion ?? calmQuery.matches;
  /** A real mouse or touchpad comes with a real keyboard. Not any-hover: an iPad says yes to it. */
  const hasMouse = matchMedia('(hover: hover) and (pointer: fine)');
  const touchFirst = wantsPad();
  const padWanted = () => options.pad ?? touchFirst.matches;

  const element = el('div', 'school');
  const view = el('div', 'school-view');
  const scene = el('div', 'school-scene');
  scene.tabIndex = -1;
  const canvas = document.createElement('canvas');
  canvas.className = 'school-px';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d', { alpha: false });
  const prompt = el('div', 'school-prompt');
  prompt.setAttribute('aria-hidden', 'true');
  const status = el('div', 'school-status');
  status.setAttribute('role', 'status');
  const pointers = createPointers({ onGo: (to) => (to === SCHOOL ? go('hall', false) : go(to)) });
  view.append(scene, pointers.element); // a finger on a pointer moves the picture, too
  element.append(view, status);
  root.append(element);

  /** @type {SchoolPlan | null} */
  let plan = null;
  /** @type {ReturnType<typeof createPainter> | null} */
  let painter = null;
  /** @type {ReturnType<typeof createHud> | null} */
  let hud = null;
  /** @type {SchoolWalker | null} */
  let walker = null;
  /** @type {{ id: string, view: ReturnType<typeof createRoom> } | null} */
  let room = null;
  /** The open map; `opener` = the control that had the focus before. @type {{ view: ReturnType<typeof createMap>, opener: string | null } | null} */
  let map = null;

  // ---- Data in the shape the parts need ----

  const text = () => TEXT[data.lang] || TEXT.uk;
  /** The pier waits for its first game. */
  const isClosed = (/** @type {string} */ id) => id === 'pier' && !data.places.pier?.length;
  const titleOf = (/** @type {string} */ id) => (isClosed(id) ? text().soon : PLACES[id].title[data.lang] || PLACES[id].title.uk);
  const signOf = (/** @type {string} */ id) => titleOf(id).toLocaleUpperCase(data.lang);
  /** Games of a place; games of places nobody knows are in the hall, so that no game is ever lost. @returns {SchoolGame[]} */
  const gamesOf = (/** @type {string} */ id) => {
    const own = data.places[id] || [];
    if (id !== 'hall') return own;
    return [
      ...own,
      ...Object.keys(data.places)
        .filter((other) => !Object.hasOwn(PLACES, other))
        .flatMap((other) => data.places[other] || []),
    ];
  };
  const dueByPlace = () =>
    Object.fromEntries(
      Object.keys(PLACES).map((id) => [
        id,
        gamesOf(id).reduce((sum, game) => sum + (game.playable && game.reviewHref ? Math.max(0, game.due || 0) : 0), 0),
      ]),
    );
  const player = () => ({
    name: data.player?.name || text().guest,
    isGuest: !data.player,
    kit: usableKit(data.player?.kit),
    look: usableLook(data.player?.look),
  });
  const light = () => ({ evening: data.evening, winter: data.season === 'winter', tree: data.tree });

  // ---- Painting ----

  /** Time of the current step, for the legs. */
  let stride = 0;
  let moving = false;
  /** The place that is lit up on the canvas. @type {string | null} */
  let chosen = null;
  /** The pupil's last rectangle. */
  let lastBox = null;

  const viewNow = () => {
    const [x, y] = positionOf(walker);
    const phase = Math.floor(stride) % 4;
    const turned = moving && !(phase & 1) ? (phase ? 2 : 1) : 0;
    return {
      x,
      y,
      dir: walker.face,
      phase: walker.face === 'side' ? (moving ? phase + 1 : 0) : turned,
      flip: walker.flip,
      onPath: linkUnder(walker)?.kind === 'path',
      chosen,
    };
  };
  const paint = (/** @type {import('./painter.js').Box[]} */ boxes) => {
    if (ctx) painter.paint(ctx, boxes, viewNow());
  };
  /** Under the open sky, by his feet. */
  const isOutside = () => {
    const [x, y] = positionOf(walker);
    const { x: left, width, ground } = plan.building;
    return plan.shape === 'tall' ? y > ground : x > left + width;
  };
  const stepSound = () => playSound('step', { ground: !room && data.season === 'winter' && isOutside() ? 'snow' : 'floor' });

  /** Repaints the pupil's old and new spot, and a room only when it lights up or goes dark. */
  const redraw = () => {
    const box = painter.pupilBox(viewNow());
    const boxes = lastBox ? [lastBox, box] : [box];
    const here = placeAt(walker);
    const want = plan.places[walker.goal] ? walker.goal : here;
    if (want !== chosen) {
      for (const id of [chosen, want]) if (id) boxes.push(painter.choiceBox(id));
      chosen = want;
    }
    pad?.showAction(!!here);
    lastBox = box;
    paint(boxes);
  };

  /** Which part of the scene the screen shows. @type {SchoolCamera} */
  let camera = null;
  const showView = () => {
    const [left, top] = [camera.x * plan.scale, camera.y * plan.scale];
    if (Math.abs(view.scrollLeft - left) >= 0.5) view.scrollLeft = left;
    if (Math.abs(view.scrollTop - top) >= 0.5) view.scrollTop = top;
  };
  /** The camera goes on for `seconds`, or it is there at once. True = it is still on its way. */
  const follow = (seconds = Number.POSITIVE_INFINITY) => {
    const isMoving = moveCamera(camera, plan, positionOf(walker), calm() ? Number.POSITIVE_INFINITY : seconds);
    showView();
    return isMoving;
  };
  /** Before a walk: a finger, or the focus on a door, may have moved the picture. */
  const findView = () => startFrom(camera, view.scrollLeft / plan.scale, view.scrollTop / plan.scale);
  /** What is seen now, scene px. */
  const seen = () => ({ x: view.scrollLeft / plan.scale, y: view.scrollTop / plan.scale, ...plan.view });

  // ---- Sleep and wake ----

  /** Something covers the school, or nobody can see it. */
  const covered = () => document.hidden || data.paused || !plan || !root.clientWidth || !!document.querySelector('dialog[open]');

  let ticking = 0;
  let ticks = 0;
  let touched = 0;
  const tick = () => {
    ticking = 0;
    if (covered() || room || map) return;
    if (calm() || performance.now() - touched > AWAKE_MS) {
      paint(painter.rest());
      return;
    }
    paint(painter.tick(++ticks, seen()));
    ticking = window.setTimeout(tick, TICK_MS);
  };
  /** The player is here: the small movements go on. */
  const stayAwake = () => {
    touched = performance.now();
    if (!ticking && !room && !map && !calm() && !covered()) ticking = window.setTimeout(tick, TICK_MS);
  };

  /** Pictures for the next walk are made between other work, one by one. */
  let warming = 0;
  const prepare = () => {
    const jobs = painter.preparations();
    const later = window.requestIdleCallback || ((/** @type {any} */ run) => window.setTimeout(() => run({ timeRemaining: () => 8 }), 40));
    const work = (/** @type {{ timeRemaining: () => number }} */ deadline) => {
      warming = 0;
      do jobs.shift()?.();
      while (jobs.length && deadline.timeRemaining() > 6);
      if (jobs.length) warming = later(work);
    };
    stopPreparing();
    warming = later(work);
  };
  const stopPreparing = () => {
    if (warming) (window.cancelIdleCallback || window.clearTimeout)(warming);
    warming = 0;
  };

  // ---- Walking ----

  /** Arrow keys held now, the newest last. @type {Set<SchoolKey>} */
  const held = new Set();
  /** Arrow keys that are down on a real keyboard, whatever they do. @type {Set<SchoolKey>} */
  const down = new Set();
  /** Those of them that were pressed before a room opened or closed: their repeats mean nothing here. @type {Set<SchoolKey>} */
  const stale = new Set();
  /** In a room: the last ← or → and the game where its press began. After it is let go he goes on to a game. */
  let across = /** @type {{ key: 'left' | 'right', base: string | null, waits?: boolean } | null} */ (null);
  let frameId = 0;
  let frameTime = 0;
  let doorTimer = 0;
  let runGuard = 0;

  // ---- The residents ----

  let said = recallSaid();
  /** The place he has been at since he came there: its resident speaks once per arrival, not again after a few steps inside. */
  let visited = /** @type {string | null} */ (null);
  /** The words of the bubble for screen readers. */
  const heard = el('span', 'school-door-name');
  const talk = createTalk({
    onGo: (to) => go(to),
    onSpeaker: (place) => paint(painter.setSpeaker(place)),
    onOver: () => endTalk(),
  });
  /** The bubble goes; what it had displaced comes back. */
  const endTalk = () => {
    if (hideTalk()) settleDown();
  };
  const hideTalk = () => {
    heard.remove();
    return talk.hide();
  };

  /** What a bubble may not cover, CSS px of the scene; `id` = a resident's place or a gift. */
  const aroundSpeaker = (/** @type {string} */ id, /** @type {string | null} */ to) => {
    const { scale } = plan;
    const css = (/** @type {import('./painter.js').Box} */ { x, y, w, h }) => ({ x: x * scale, y: y * scale, w: w * scale, h: h * scale });
    const origin = scene.getBoundingClientRect();
    const onScene = (/** @type {Element} */ part, /** @type {number} */ margin) => {
      const { left, top, width, height } = part.getBoundingClientRect();
      return { x: left - origin.left - margin, y: top - origin.top - margin, w: width + margin * 2, h: height + margin * 2 };
    };
    const [x, y] = positionOf(walker);
    const gift = plan.finds[id];
    const speaker = css(gift ?? painter.residents[id]);
    const { [id]: sign, ...signs } = painter.signs;
    return {
      speaker,
      free: [
        css(gift ?? tapBoxes[id]),
        css({ x: x - 11, y: y - 31, w: 22, h: 33 }),
        ...(sign ? [css(sign)] : []),
        ...(prompt.hidden || prompt.classList.contains('is-speech') ? [] : [onScene(prompt, 5)]),
        ...hudParts().map((part) => onScene(part, 9)),
      ],
      movable: [...pointers.element.children].map((pointer) => onScene(pointer, 9)),
      better: [
        ...Object.values(signs),
        ...painter.tags(), // he may be talking about one
        ...Object.values(plan.finds).filter((find) => find.id !== id),
        ...Object.keys(tapBoxes)
          .filter((other) => other !== id)
          .map((other) => tapBoxes[other]),
        ...(to && to !== id ? [painter.signs[to] ?? plan.places[to]] : []), // where the hint leads counts twice
      ].map(css),
      screen: onScene(view, -8),
    };
  };

  /** Everything that lies over the view at the edges of the screen, but the pointers. */
  const hudParts = () =>
    [...hud.header.querySelectorAll('a, button, .school-coins'), ...hud.footer.children, ...(pad ? [pad.element, hud.map] : [])].filter(
      (part) => part.getClientRects().length,
    );

  /** The resident of a place says his next line. The school goes on without him if anything is wrong. */
  const letSpeak = (/** @type {string} */ id) => {
    if (room || map || covered() || !painter.residents[id]) return;
    try {
      const places = Object.fromEntries(Object.keys(plan.places).map((place) => [place, gamesOf(place)]));
      const next = speak(id, { lang: data.lang, places, said });
      if (!next) return;
      said = next.said;
      remember(SAID_KEY, said);
      showBubble(id, next.line, next.line.to === id);
    } catch (error) {
      hideTalk();
      console.warn('The resident is silent:', error);
    }
  };

  /** The words of a resident, or about a gift; `isHere` = the button leads in where he is. */
  const showBubble = (/** @type {string} */ id, /** @type {SchoolLineSaid} */ line, /** @type {boolean} */ isHere) => {
    const { bottom: end } = view.getBoundingClientRect();
    const box = talk.show(scene, id, line, `${isHere ? text().go : titleOf(line.to ?? id)} →`, aroundSpeaker(id, line.to), calm());
    if (prompt.classList.contains('is-speech')) prompt.hidden = true; // one bubble at a time
    const over = scene.getBoundingClientRect().top + box.y + box.h + 8 - end;
    if (plan.scrolls && over > 0) view.scrollTop += over;
    heard.lang = line.lang;
    heard.textContent = line.text;
    status.append(heard);
    playSound('talk');
    showPointers(); // the bubble may need the room of one
  };

  /** After a walk with the arrows: he stands at a place now. */
  const lookAround = () => {
    const here = placeAt(walker);
    if (room || map || held.size || walker.run || doorTimer || opening) return;
    const gift = giftHere();
    if (gift && gift.id !== told) {
      told = gift.id;
      visited = here;
      tellGift(gift);
      return;
    }
    if (!here || here === visited) return;
    visited = here;
    letSpeak(here);
  };

  // ---- Coins and gifts ----

  /** The gift he stands at has been explained. @type {string | null} */
  let told = null;
  /** The closed gift he stands at. */
  const giftHere = () => {
    if (walker.link || walker.run) return undefined;
    const isNear = (/** @type {SchoolFindSpot} */ { line, stand, place }) =>
      line === walker.line && (Math.abs(stand - walker.x) <= 12 || (calm() && placeAt(walker) === place));
    return Object.values(plan.finds).find((find) => find.kind === 'gift' && !find.ready && isNear(find));
  };
  /** Which game opens it, and the way there. */
  const tellGift = (/** @type {SchoolFindSpot} */ { id, title, place }) => {
    if (covered()) return;
    showBubble(id, { who: null, kind: 'gift', text: text().giftWaits(title), lang: data.lang, to: place }, placeAt(walker) === place);
  };

  /** A gift is opening on the map: the card comes when this timer is over. */
  let opening = 0;
  /** The lid flies off, then the card is shown (home/main.js). He waits beside it. */
  const openGift = (/** @type {SchoolFindSpot} */ find) => {
    halt();
    forgetKeys(); // an arrow that is still held does not lead him away
    visited = placeAt(walker);
    if (!calm() && ctx) showGift(scene, find, { scale: plan.scale, evening: data.evening });
    clearTimeout(opening);
    opening = window.setTimeout(
      () => {
        opening = 0;
        options.onGift?.(find.id);
        if (!covered()) settleDown();
      },
      calm() || !ctx ? 0 : GIFT_MS,
    );
  };

  /** It is his: it leaves the map at once, whoever was faster. */
  const take = (/** @type {string} */ id) => {
    const find = plan.finds[id];
    if (!find || (find.kind === 'gift' && (!find.ready || opening))) return; // one gift at a time
    const isHis = options.onFind?.(id) ?? false;
    data = { ...data, finds: data.finds.filter((other) => other.id !== id) };
    showFinds();
    if (!isHis) return;
    playSound(find.kind === 'coin' ? 'coin' : 'unlock');
    whisper(find.kind === 'coin' ? '+1 🪙' : text().gift);
    if (find.kind === 'gift') openGift(find);
    else {
      if (ctx) showCoin(scene, find, { scale: plan.scale, evening: data.evening, calm: calm() });
      if (!calm()) hud.cheer();
    }
  };
  /**
   * Along the way he went. On a run to a door a gift stays: it opens something that would cover the room. What he runs to waits until he
   * is there: a goal that is gone would never end the run.
   */
  const takeOnWay = (/** @type {[number, number][]} */ way, onlyCoins = false) => {
    for (const id of findsOnWay(plan, way)) if (id !== walker.goal && (!onlyCoins || plan.finds[id]?.kind === 'coin')) take(id);
  };

  /** The finds of the data on the map: pictures and buttons. */
  const showFinds = () => {
    plan.finds = placeFinds(plan, data.finds);
    paint(painter.setFinds(plan.finds));
    for (const button of scene.querySelectorAll('.school-find')) button.remove();
    if (ctx) prompt.before(...makeFinds());
  };
  /** Real buttons over them. The keyboard does not need them: he walks there. */
  const makeFinds = () =>
    Object.values(plan.finds).map((find) => {
      const { id, kind } = find;
      const { scale } = plan;
      const button = el('button', 'school-find');
      button.setAttribute('type', 'button');
      button.setAttribute('aria-label', text()[kind]);
      button.tabIndex = -1;
      Object.assign(button.dataset, { find: id, kind });
      const { x, y, w, h } = findTapBox(plan, find, Math.ceil(TAP_PX / scale));
      Object.assign(button.style, { left: `${x * scale}px`, top: `${y * scale}px`, width: `${w * scale}px`, height: `${h * scale}px` });
      button.addEventListener('mousedown', (event) => event.preventDefault());
      button.addEventListener('click', () => go(id, false));
      return button;
    });

  /** Their tap areas, scene px. @type {Record<string, import('./painter.js').Box>} */
  let tapBoxes = {};
  /** Before the first painting: a resident without a tap area is not there at all. */
  const measureResidents = () => {
    tapBoxes = {};
    for (const id of Object.keys(painter.residents)) {
      try {
        tapBoxes[id] = residentTapBox(plan, id, Math.ceil(TAP_PX / plan.scale));
      } catch (error) {
        delete painter.residents[id];
        console.warn(`No resident at ${id}:`, error);
      }
    }
  };

  /** Real buttons over the residents. The keyboard does not need them: they speak when the pupil comes. */
  const makeResidents = () =>
    Object.entries(tapBoxes).map(([id, { x, y, w, h }]) => {
      const { scale } = plan;
      const resident = el('button', 'school-resident');
      resident.setAttribute('type', 'button');
      resident.setAttribute('aria-label', text().residents[RESIDENTS[id]]);
      resident.tabIndex = -1;
      resident.dataset.resident = id;
      Object.assign(resident.style, { left: `${x * scale}px`, top: `${y * scale}px`, width: `${w * scale}px`, height: `${h * scale}px` });
      // the focus stays where it is: Enter goes on meaning the place the pupil is at
      resident.addEventListener('mousedown', (event) => event.preventDefault());
      resident.addEventListener('click', () => {
        stayAwake();
        if (!moving) letSpeak(id);
      });
      return resident;
    });

  /** One frame of walking, on the map and in an open room. */
  const frame = (/** @type {number} */ now) => {
    frameId = 0;
    // a run keeps to the clock even when frames are slow; with the arrows he never jumps far
    const seconds = Math.min(walker.run ? 0.25 : 0.05, frameTime ? (now - frameTime) / 1000 : 0.016);
    if (!frameTime && !room) findView();
    frameTime = now;
    const from = positionOf(walker);
    const ahead = walker.run ? [...walker.run.points] : [];
    const goal = walker.goal;
    const arrived = room ? null : advanceRun(walker, seconds);
    if (goal && !room) {
      const passed = ahead.slice(0, ahead.length - (walker.run?.points.length ?? 0));
      takeOnWay([from, ...passed.map(({ x, y }) => /** @type {[number, number]} */ ([x, y])), positionOf(walker)], true);
    }
    if (arrived) {
      if (runOpens) reach(arrived, DOOR_MS);
      else standAt(arrived);
      return;
    }
    if (covered()) {
      endRun();
      return;
    }
    const key = [...held].at(-1);
    const wasMoving = moving;
    if (room && across) moving = key ? room.view.walk(across.key, seconds) : room.view.rest(across.key, across.base, seconds);
    else if (room)
      moving = room.view.goOn(seconds); // over the ladder
    else moving = !!walker.run || (!!key && stepWithKey(walker, key, seconds));
    if (moving && !room && !goal) takeOnWay([from, positionOf(walker)]);
    if (moving) {
      hideTalk();
      // a foot comes down at every even number; he starts with a foot in the air, so the first step is heard soon
      if (!wasMoving) stride = walker.run ? 3 : 1;
      const step = Math.floor(stride / 2);
      stride += Math.min(0.24, (walker.run ? 13 : 10) * seconds);
      const next = Math.floor(stride / 2);
      if (next !== step && !(walker.run && next % 2)) stepSound(); // a run: every second step
    }
    let isGliding = false;
    if (room) room.view.pose(moving ? (Math.floor(stride) % 4) + 1 : 0);
    else {
      redraw();
      isGliding = follow(seconds);
      pointers.follow(camera, pupilOnScreen(camera));
      if (placeAt(walker) !== visited) visited = null;
      if (told && giftHere()?.id !== told) told = null;
    }
    // a key held against a wall moves nothing: no frames until another key (two frames of the same time are not a wall)
    if (moving || isGliding || (key && seconds <= 0)) frameId = requestAnimationFrame(frame);
    else {
      if (!key) across = null;
      standStill();
    }
  };
  const walkOn = () => {
    if (covered()) letGo();
    else if (!frameId) frameId = requestAnimationFrame(frame);
  };
  /** No arrow is held any more, whatever the fingers do. */
  const letGo = () => {
    held.clear();
    pad?.cancel();
  };
  const standStill = () => {
    frameTime = 0;
    settleDown();
    lookAround();
  };
  /** He stands and the camera has come to rest: what hangs around him and at the edges of the screen. */
  const settleDown = () => {
    if (opening) return;
    showPrompt();
    showPointers();
  };
  /** Stops everything that moves him. */
  const halt = () => {
    cancelAnimationFrame(frameId);
    clearTimeout(doorTimer);
    clearTimeout(runGuard);
    frameId = frameTime = doorTimer = runGuard = 0;
    letGo();
    hideTalk();
    across = null;
    moving = false;
    prompt.hidden = true;
    room?.view.stop();
  };

  /** Something covers the school in the middle of a run: he is simply there, and the coin he ran to is his. A gift waits beside him. */
  const endRun = () => {
    const { goal } = walker;
    halt();
    if (!goal) return;
    arriveAt(walker, goal);
    if (plan.finds[goal]?.kind === 'coin') take(goal);
  };

  /** He is at the place: it opens, after a moment if `delay` is given. */
  const reach = (/** @type {string} */ id, /** @type {number} */ delay) => {
    halt();
    arriveAt(walker, id);
    visited = id;
    redraw();
    follow();
    if (delay) doorTimer = window.setTimeout(() => enter(id), delay);
    else enter(id);
  };

  /** He is at the place and only stands there; the camera glides to him. */
  const standAt = (/** @type {string} */ id) => {
    halt();
    arriveAt(walker, id);
    visited = placeAt(walker);
    told = null;
    take(id);
    redraw();
    if (calm() || !ctx) {
      follow();
      settleDown();
      lookAround();
    } else walkOn();
  };

  /** What the run is for: the place opens at its end, or not. */
  let runOpens = true;
  /** A press on a place: he runs there and it opens; a second press opens it at once. `opens` false = he only goes there. */
  const go = (/** @type {string} */ id, opens = true) => {
    stayAwake();
    hasStarted();
    if (room || map || opening || !(plan.places[id] || plan.finds[id])) return;
    const arrive = () => (opens ? reach(id, 0) : standAt(id));
    if (walker.goal === id || doorTimer || calm() || !ctx || covered()) {
      arrive();
      return;
    }
    if (placeAt(walker) === id) {
      halt();
      if (opens) enter(id);
      else standAt(id);
      return;
    }
    halt();
    if (!startRun(walker, id)) {
      arrive();
      return;
    }
    runOpens = opens;
    runGuard = window.setTimeout(arrive, RUN_LIMIT_MS);
    walkOn();
  };

  // ---- Places ----

  const doors = () => /** @type {HTMLElement[]} */ ([...scene.querySelectorAll('.school-door')]);
  const doorOf = (/** @type {string} */ id) => doors().find((door) => door.dataset.place === id);

  let statusTimer = 0;
  const say = (/** @type {string} */ words) => {
    clearTimeout(statusTimer);
    status.replaceChildren(el('p', 'school-plate school-toast', words));
    statusTimer = window.setTimeout(() => status.replaceChildren(), 2200);
  };

  /** Only for screen readers: the eyes have seen it. */
  const whisper = (/** @type {string} */ words) => {
    clearTimeout(statusTimer);
    status.replaceChildren(el('span', 'school-door-name', words));
    statusTimer = window.setTimeout(() => status.replaceChildren(), 2200);
  };

  /** Opens a place. The hall without games leads to the awards, a pier without games is not ready yet. */
  const enter = (/** @type {string} */ id) => {
    doorTimer = 0;
    remember(SPOT_KEY, keepPlace(walker));
    if (isClosed(id)) say(text().soonOpen);
    else if (id === 'hall' && !gamesOf(id).length) options.onAwards?.();
    else openRoom(id, 0);
    if (!room) settleDown();
  };

  /** `at` = the game he stands at, when the room is built again. */
  const openRoom = (/** @type {string} */ id, /** @type {number} */ page, at = null) => {
    const isNew = room?.id !== id;
    halt();
    if (isNew) forgetKeys();
    clearTimeout(ticking);
    ticking = 0;
    pointers.clear();
    room?.view.element.remove();
    const view = createRoom({
      id,
      title: titleOf(id),
      text: text(),
      lang: data.lang,
      games: gamesOf(id),
      gifts: data.finds.filter(({ kind, ready }) => kind === 'gift' && !ready).map(({ slug }) => slug),
      page,
      plan,
      size: { width: root.clientWidth, height: root.clientHeight },
      light: light(),
      player: player(),
      coins: data.coins,
      action: pad?.action ?? null,
      onSelect: nameAction,
      onAwards: id === 'hall' ? () => options.onAwards?.() : null,
      onClose: closeRoom,
    });
    room = { id, view };
    setInert(true);
    element.classList.add('has-room');
    element.insertBefore(view.element, status);
    view.show(at);
    if (!isNew) return;
    playSound('door');
    options.onRoom?.(id);
  };

  /** Back to the school: the same spot, the focus on the door. */
  const closeRoom = () => {
    if (!room) return;
    const { id } = room;
    halt();
    forgetKeys();
    room.view.element.remove();
    room = null;
    setInert(false);
    element.classList.remove('has-room');
    if (pad) hud.footer.append(pad.action);
    nameAction();
    redraw();
    follow();
    doorOf(id)?.focus({ preventScroll: true });
    settleDown();
    stayAwake();
    options.onRoom?.(null);
  };

  /** While a room or the map is open, the school behind it cannot be reached. The walking buttons work in a room, too. */
  const setInert = (/** @type {boolean} */ on) => {
    for (const part of [view, hud?.header, hud?.footer, hud?.map]) if (part) part.inert = on;
    if (pad) pad.element.inert = on && !!map;
  };

  // ---- The pointers ----

  /** The pupil and the board over him, CSS px of the screen; `at` = the corner of the view, scene px. */
  const pupilOnScreen = (/** @type {{ x: number, y: number }} */ at) => {
    const [x, y] = positionOf(walker);
    const { scale } = plan;
    return { x: (x - 12 - at.x) * scale, y: (y - 34 - at.y) * scale, w: 24 * scale, h: 36 * scale };
  };

  /** Buttons at the edges for the places that are not seen. Only while he and the camera stand still. */
  const showPointers = () => {
    if (!plan || room || map || frameId || walker.run || doorTimer || covered()) return;
    const origin = element.getBoundingClientRect();
    const onScreen = (/** @type {Element} */ part) => {
      const { left, top, width, height } = part.getBoundingClientRect();
      return { x: left - origin.left, y: top - origin.top, w: width, h: height };
    };
    const at = seen();
    const { scale } = plan;
    const here = placeAt(walker);
    const onView = (/** @type {import('./painter.js').Box} */ { x, y, w, h }) => ({
      x: (x - at.x) * scale,
      y: (y - at.y) * scale,
      w: w * scale,
      h: h * scale,
    });
    const resident = tapBoxes[talk.place() ?? here];
    const over = [talk.element(), prompt.hidden ? null : prompt].filter((part) => part !== null);
    const due = dueByPlace();
    pointers.show(
      {
        plan,
        camera: at,
        signs: painter.signs,
        screen: { w: view.clientWidth, h: view.clientHeight },
        covered: hudParts().map(onScreen),
        here,
        skip: Object.keys(plan.places).filter(isClosed),
        keep: [pupilOnScreen(at), ...over.map(onScreen), ...(resident ? [onView(resident)] : [])],
        better: Object.values(tapBoxes).map(onView),
      },
      (to) => {
        const name = to === SCHOOL ? text().toRooms : titleOf(to);
        // the school: everything that waits in its rooms
        const rooms = Object.values(plan.places).filter(({ kind }) => kind === 'room' || kind === 'hall');
        const n = to === SCHOOL ? rooms.reduce((sum, { id }) => sum + due[id], 0) : due[to];
        return { name, due: n, label: [text().goTo(name), ...(n ? [text().review(n)] : [])].join('. ') };
      },
    );
  };

  // ---- The map ----

  /** The scene without its small tags and brackets: the map has bigger ones. */
  const cleanPicture = () => {
    const due = dueByPlace();
    const brackets = chosen ? [painter.choiceBox(chosen)] : [];
    const finds = painter.setFinds({}); // they are to be found, not looked up
    painter.paint(ctx, [...painter.setDue({}), ...finds, ...brackets], { ...viewNow(), chosen: null });
    const picture = document.createElement('canvas');
    picture.width = plan.width;
    picture.height = plan.height;
    picture.getContext('2d').drawImage(canvas, 0, 0);
    paint([...painter.setDue(due), ...painter.setFinds(plan.finds), ...brackets]);
    return picture;
  };

  /** Builds the map; `focus` = the place that gets the focus. */
  const showMap = (/** @type {string | null} */ opener, /** @type {string | null} */ focus = null) => {
    map?.view.element.remove();
    const last = data.last && Object.keys(plan.places).find((id) => gamesOf(id).some(({ slug }) => slug === data.last.slug));
    const here = keepPlace(walker).place;
    const { kit, look } = player();
    const side = crisp(1.5);
    const mapView = createMap({
      plan,
      size: { width: root.clientWidth, height: root.clientHeight },
      world: ctx ? cleanPicture() : null,
      signs: painter.signs,
      order: placesInOrder().map(({ id }) => id),
      titleOf,
      text: text(),
      due: dueByPlace(),
      here,
      last: last ?? null,
      face: () => portrait(kit, look, side, Math.round(30 / side)),
      onPick: pickOnMap,
      onClose: () => closeMap(),
    });
    map = { view: mapView, opener };
    setInert(true);
    element.insertBefore(mapView.element, status);
    mapView.focus(focus ?? here);
  };

  const openMap = () => {
    if (!plan || room || map || opening || covered()) return;
    const opener = focusName(); // it may be a pointer
    endRun();
    redraw();
    follow();
    forgetKeys();
    clearTimeout(ticking);
    ticking = 0;
    pointers.clear();
    showMap(opener);
    playSound('page');
    options.onRoom?.('map');
  };

  /** Back to the school, the focus where it was; `tells` false = something else opens now. */
  const closeMap = (tells = true) => {
    if (!map) return;
    const { opener } = map;
    forgetKeys();
    map.view.element.remove();
    map = null;
    setInert(false);
    settleDown();
    const back = /** @type {HTMLElement | null} */ (opener && element.querySelector(opener));
    (back ?? scene).focus({ preventScroll: true });
    stayAwake();
    if (tells) options.onRoom?.(null);
  };

  /** A press on the map: he is there at once and it opens. */
  const pickOnMap = (/** @type {string} */ id) => {
    closeMap(false);
    hasStarted();
    reach(id, 0);
    if (isClosed(id)) options.onRoom?.(null); // nothing has opened
  };

  /** Keys that are down now do nothing until they are pressed again. */
  const forgetKeys = () => {
    for (const key of down) stale.add(key);
  };

  /** The action button: «go in» on the map; in a room «play», `play` = the link into his game, null = it cannot be played. */
  const nameAction = (/** @type {HTMLAnchorElement | null} */ play = undefined) => {
    if (!pad) return;
    const px = crisp(plan.compact ? 2 : 3);
    if (play === undefined) pad.setAction(text().go, icon('door', px));
    else {
      if (play) pad.setAction(text().play, icon('play', px), play.getAttribute('aria-label'));
      pad.showAction(!!play);
    }
  };

  /** The player has used the arrows in this tab: from now on «Enter» makes sense to him. */
  let walked = !!recall(WALKED_KEY);

  /** The player has moved the pupil in this tab: he needs no advice any more. */
  let started = !!recall(STARTED_KEY);
  const hasStarted = () => {
    if (started) return;
    started = true;
    remember(STARTED_KEY, true);
  };

  /** A newcomer who has not moved yet: the pupil says what to do. */
  const showAdvice = () => {
    const { hall } = plan.places;
    prompt.className = 'school-prompt is-speech';
    prompt.replaceChildren(text().start);
    prompt.hidden = false;
    const { scale } = plan;
    const [x, y] = positionOf(walker);
    prompt.style.left = '0';
    prompt.style.maxWidth = `${(hall.w + plan.stairs.w) * scale - 10}px`;
    const width = prompt.offsetWidth;
    // it may hang over the stairs, not over the signs in the yard
    const left = Math.max(8, Math.min((hall.x + hall.w) * scale - width - 6, x * scale - width / 2));
    prompt.style.left = `${left}px`;
    prompt.style.top = `${(y - 45) * scale - prompt.offsetHeight}px`; // the tail ends over his hair
    prompt.style.setProperty('--tail', `${x * scale - left}px`);
  };

  /** What hangs over his head: the advice, or «Enter — go in» for those who walk with the keyboard. */
  const showPrompt = () => {
    const id = placeAt(walker);
    if (id === 'hall' && !started && !data.last && !room && !map) {
      if (talk.place()) prompt.hidden = true;
      else showAdvice();
      return;
    }
    if (!id || room || map || held.size || walker.run || doorTimer || plan.compact || !walked) {
      prompt.hidden = true;
      return;
    }
    prompt.className = 'school-prompt';
    prompt.style.maxWidth = '';
    const verb = id === 'hall' && !gamesOf(id).length ? text().look : text().enter;
    prompt.replaceChildren(...(isClosed(id) ? [text().soonOpen] : [el('kbd', '', 'Enter'), `— ${verb}`]));
    prompt.hidden = false;
    const spot = plan.places[id];
    const [x, y] = positionOf(walker);
    const w = prompt.offsetWidth / plan.scale;
    const isRoom = spot.kind === 'room' || spot.kind === 'hall';
    // over his head; in low rooms beside him, or the board with the name would be covered
    const above = !isRoom || spot.h >= 70;
    let left = above ? Math.max(spot.x + 2, Math.min(spot.x + spot.w - w - 2, x - w / 2)) : x + 12;
    if (!above && left + w > spot.x + spot.w && x - 12 - w > 2) left = x - 12 - w;
    left = Math.max(2, Math.min(plan.width - w - 3, left));
    let top = y - (above ? 48 : 25);
    // not over the resident: over his head
    const h = prompt.offsetHeight / plan.scale;
    const resident = painter.residents[id];
    if (resident && left < resident.x + resident.w && left + w > resident.x && top < resident.y + resident.h && top + h > resident.y)
      top = resident.y - h - 1;
    prompt.style.left = `${left * plan.scale}px`;
    prompt.style.top = `${top * plan.scale}px`;
  };

  const nameDoors = () => {
    const due = dueByPlace();
    for (const door of doors()) {
      const { place: id } = door.dataset;
      const empty = !gamesOf(id).length;
      const words = [titleOf(id)];
      if (id === 'hall' && empty) words[0] = `${titleOf(id)}: ${text().awards}`;
      if (isClosed(id)) words[0] = text().soonOpen;
      if (due[id]) words.push(text().review(due[id]));
      door.setAttribute('aria-label', words.join('. '));
      /** @type {HTMLElement} */ (door.firstElementChild).textContent = words.join('. ');
    }
  };

  /** The rooms, then the yard; top to bottom, left to right. */
  const placesInOrder = () =>
    Object.values(plan.places).sort(
      (a, b) => Number(a.kind === 'yard' || a.kind === 'quay') - Number(b.kind === 'yard' || b.kind === 'quay') || a.y - b.y || a.x - b.x,
    );

  /** Real buttons over the places. */
  const makeDoors = () => {
    const { scale } = plan;
    return placesInOrder().map((spot) => {
      const door = el('button', 'school-door', el('span', 'school-door-name'));
      door.setAttribute('type', 'button');
      door.dataset.place = spot.id;
      Object.assign(door.style, {
        left: `${spot.x * scale}px`,
        top: `${spot.y * scale}px`,
        width: `${spot.w * scale}px`,
        height: `${spot.h * scale}px`,
      });
      door.addEventListener('click', () => go(spot.id));
      return door;
    });
  };

  // ---- Building the screen ----

  /** The control that has the focus, by name: it survives a rebuild. */
  const focusName = () => {
    const active = /** @type {HTMLElement | null} */ (document.activeElement);
    if (!active || !element.contains(active)) return null;
    if (active.dataset.place) return `.school-door[data-place="${active.dataset.place}"]`;
    if (active.matches('.school-pointer')) return `.school-pointer[data-to="${active.dataset.to}"]`;
    if (active.dataset.hud) return `[data-hud="${active.dataset.hud}"]`;
    if (active.dataset.focus) {
      const slug = /** @type {HTMLElement | null} */ (active.closest('[data-slug]'))?.dataset.slug;
      return `${slug ? `[data-slug="${slug}"]` : '.school-pager'} [data-focus="${active.dataset.focus}"]`;
    }
    return active === scene ? '.school-scene' : null;
  };

  /** The walking buttons of a touch screen. They live as long as the school; a plan without them takes them away. @type {KFPad | null} */
  let pad = null;
  const placePad = () => {
    if (!plan.pad) {
      pad?.destroy();
      pad = null;
      element.style.removeProperty('--pad-w');
      return;
    }
    const { shape, arrow, line, width, height, margin, deck } = plan.pad;
    pad ??= createPad({ labels: text().pad, onChange: onPad, action: text().go, onAction: act });
    pad.resize({ shape, arrow, line });
    pad.rename(text().pad);
    nameAction();
    pad.action.remove();
    for (const [name, px] of Object.entries({ w: width, h: height, m: margin, deck, a: arrow, l: line }))
      element.style.setProperty(`--pad-${name}`, `${px}px`);
  };

  let builtFor = '';
  /** Everything from scratch: another size, language, season or number of rooms. The pupil, the open room and the focus stay. */
  const build = () => {
    const { clientWidth: width, clientHeight: height } = root;
    if (!width || !height) return;
    builtFor = `${width} ${height} ${devicePixelRatio}`;
    const keep = walker ? keepPlace(walker) : (options.spot ?? recall(SPOT_KEY) ?? undefined);
    const focus = focusName();
    const openedMap = map && { opener: map.opener, focus: map.view.spot() };
    const open = room && { id: room.id, page: room.view.page(), at: room.view.spot() };
    halt();
    plan = layout({ width, height, dpr: devicePixelRatio, rooms: roomsFor(data.places), pad: padWanted() });
    plan.finds = placeFinds(plan, data.finds);
    if (walker) settle(walker, plan, keep);
    else {
      walker = createWalker(plan, keep);
      visited = placeAt(walker);
    }

    const { kit, look } = player();
    painter = createPainter({ plan, titleOf: signOf, ...light(), pierOpen: !isClosed('pier'), kit, look, due: dueByPlace() });
    painter.setFinds(plan.finds);
    measureResidents();
    element.className = `school is-${plan.shape}${plan.compact ? ' is-compact' : ''}${plan.scrolls ? ' is-scrolling' : ''}${plan.pad ? ' has-pad' : ''}${ctx ? '' : ' is-plain'}`;
    element.style.setProperty('--u', `${Math.max(2, Math.round(plan.scale))}px`);
    canvas.width = plan.width;
    canvas.height = plan.height;
    Object.assign(canvas.style, { width: `${plan.width * plan.scale}px`, height: `${plan.height * plan.scale}px` });
    scene.style.width = canvas.style.width;
    scene.style.height = canvas.style.height;
    scene.replaceChildren(canvas, ...makeDoors(), ...(ctx ? [...makeResidents(), ...makeFinds()] : []), prompt);
    nameDoors();

    placePad();
    hud?.header.remove();
    hud?.footer.remove();
    hud?.map.remove();
    hud = createHud({
      compact: plan.compact,
      width,
      text: text(),
      lang: data.lang,
      handlers: options,
      state: { ...player(), coins: data.coins, albumNews: data.albumNews, sound: data.sound, last: data.last },
      hint: hasMouse.matches && !plan.pad && !walked,
      action: pad?.action,
      onMap: openMap,
    });
    view.before(hud.header);
    view.after(hud.footer);
    if (pad) hud.footer.after(pad.element, hud.map); // in the empty corner of the arrows

    chosen = lastBox = null;
    redraw();
    paint([painter.all]);
    camera = createCamera(plan, positionOf(walker));
    showView();
    if (open) {
      if (plan.places[open.id]) openRoom(open.id, open.page, open.at);
      else {
        room.view.element.remove();
        room = null;
        setInert(false);
      }
    }
    pointers.clear();
    settleDown();
    if (openedMap) showMap(openedMap.opener, openedMap.focus);
    const again = !openedMap && focus && /** @type {HTMLElement | null} */ (element.querySelector(focus));
    if (again && (!room || room.view.element.contains(again))) again.focus({ preventScroll: true });
    prepare();
    stayAwake();
  };

  // ---- Input ----

  /** No control has the focus. Safari leaves it on a dialog that is closed already: nobody can see that one. */
  const nothingFocused = () => {
    const active = document.activeElement;
    return !active || active === document.body || active === scene || !active.getClientRects().length;
  };

  /** Arrows belong to the school only when nothing else could want them. */
  const ownsKeys = (/** @type {KeyboardEvent} */ event) => {
    const free = nothingFocused() || element.contains(document.activeElement);
    return free && !event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.altKey && !covered();
  };

  /** Tab turns around at the ends instead of leaving the room or the map. */
  const roomTab = (/** @type {KeyboardEvent} */ event, /** @type {HTMLElement} */ layer) => {
    const controls = /** @type {HTMLElement[]} */ ([...layer.querySelectorAll(':is(a, button):not([tabindex="-1"])')]);
    const active = document.activeElement;
    const inRoom = layer.contains(active);
    const side = event.shiftKey ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
    if (inRoom && controls.some((control) => active.compareDocumentPosition(control) & side)) return;
    event.preventDefault();
    controls.at(event.shiftKey ? -1 : 0)?.focus();
  };

  /** The other keys of an open room; the arrows walk (pressInRoom). */
  const roomKey = (/** @type {KeyboardEvent} */ event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeRoom();
    } else if (event.key === 'Tab') roomTab(event, room.view.element);
    // Enter that opened the room and is still down must not start the first game
    else if (event.key === 'Enter' && event.repeat) event.preventDefault();
  };

  /** The keys of the open map: the arrows go from place to place, he does not walk. */
  const mapKey = (/** @type {KeyboardEvent} */ event) => {
    const key = ARROWS[event.key];
    if (event.key === 'Tab') roomTab(event, map.view.element);
    else if (key) {
      event.preventDefault();
      if (!stale.has(key)) map.view.move(key);
    } else if (event.key === 'Escape' || event.code === 'KeyM') {
      event.preventDefault();
      if (!event.repeat) closeMap();
    } else if (event.key === 'Enter' && event.repeat) event.preventDefault();
  };

  const onKeyDown = (/** @type {KeyboardEvent} */ event) => {
    const key = ARROWS[event.key];
    if (key) down.add(key);
    if (!event.repeat) stale.delete(key);
    if (!plan || !ownsKeys(event)) return;
    if (map) {
      mapKey(event);
      return;
    }
    if (!key) {
      if (room) {
        roomKey(event);
        return;
      }
      if (event.key === 'Escape' && talk.place()) {
        event.preventDefault();
        endTalk();
        return;
      }
      // the key, not the letter: the keyboard may be Ukrainian
      if (event.code === 'KeyM' && !event.repeat) {
        event.preventDefault();
        openMap();
        return;
      }
      if ((event.key !== 'Enter' && event.key !== ' ') || event.repeat || !nothingFocused()) return;
      if (enterHere()) event.preventDefault();
      return;
    }
    event.preventDefault();
    if (!walked) {
      walked = true;
      remember(WALKED_KEY, true);
      hud.hideHint();
    }
    if (!event.repeat) (room ? pressInRoom : press)(key);
    // a key that is still down walks on after something has stopped him, but one press of ↑ or ↓ in a room is one action
    else if (!held.has(key) && !stale.has(key) && !calm() && !(room && (key === 'up' || key === 'down'))) (room ? pressInRoom : press)(key);
  };

  /** The action button. */
  const act = () => {
    if (!room) enterHere();
    else if (!covered()) room.view.open();
  };

  /** Goes in where he stands: Enter and the button «Зайти». False when he is not at a place. */
  const enterHere = () => {
    if (!plan || room || map || opening || covered() || doorTimer) return false;
    const here = placeAt(walker);
    if (!here) return false;
    stayAwake();
    hasStarted();
    halt();
    enter(here);
    return true;
  };

  /** An arrow is held from now on: a key or a button on the screen. */
  const press = (/** @type {SchoolKey} */ key) => {
    stayAwake();
    hasStarted();
    if (opening) return; // he waits for the card
    // he walks now, so Enter must mean the place he is at, not the button that had the focus
    if (!nothingFocused()) scene.focus({ preventScroll: true });
    if (calm()) {
      const from = positionOf(walker);
      if (hopWithKey(walker, key)) {
        takeOnWay([from, positionOf(walker)]);
        // he stops only at places: what lies in one is his
        for (const find of Object.values(plan.finds)) if (find.place === placeAt(walker)) take(find.id);
        hideTalk();
        stepSound();
      }
      if (placeAt(walker) !== visited) visited = null;
      told = null;
      redraw();
      follow();
      settleDown();
      lookAround();
      return;
    }
    if (walker.run) {
      stopRun(walker);
      clearTimeout(runGuard);
    }
    clearTimeout(doorTimer);
    doorTimer = 0;
    held.delete(key);
    held.add(key);
    prompt.hidden = true;
    walkOn();
  };
  /** The same in an open room: ← → walk along the games, ↑ ↓ climb to the other floor, go to 🔁 or out. */
  const pressInRoom = (/** @type {SchoolKey} */ key) => {
    stayAwake();
    if (key === 'up' || key === 'down') {
      const result = room.view.climb(key);
      if (result === 'exit') closeRoom();
      if (result !== 'climb') return;
      if (calm()) {
        room.view.stop();
        stepSound();
        return;
      }
      // an arrow that is still held leads on when he is up (release)
      across = held.size ? { key: /** @type {'left' | 'right'} */ ([...held].at(-1)), base: room.view.spot().id, waits: true } : null;
      walkOn();
    } else if (calm()) {
      if (room.view.hop(key)) stepSound();
    } else {
      const isTurn = across?.key !== key;
      // quick presses add up: the next one counts from where the last one leads
      if (isTurn || !held.size) across = { key, base: (!isTurn && room.view.restsAt(key, across.base)) || room.view.spot().id };
      held.delete(key);
      held.add(key);
      walkOn();
    }
  };
  const release = (/** @type {SchoolKey} */ key) => {
    if (!held.delete(key) || !plan) return;
    if (room) {
      const other = [...held].at(-1);
      if (across && (other === 'left' || other === 'right') && other !== across.key) across = { key: other, base: room.view.spot().id };
      // it was let go before he was up, or the finger has slid from it to ↑: he stays at the game over him
      else if (!held.size && across?.waits && room.view.isClimbing()) across = null;
      walkOn();
    } else if (held.size) walkOn();
    else if (!frameId) {
      settleDown();
      lookAround();
    }
  };

  /** The arrow of the pad that is held. @type {KFPadDirection | null} */
  let padKey = null;
  const onPad = (/** @type {KFPadDirection | null} */ next) => {
    const before = padKey;
    padKey = next;
    if (next && !map && !covered()) (room ? pressInRoom : press)(next);
    if (before) release(before);
  };

  const listen = (/** @type {EventTarget} */ target, /** @type {string} */ type, /** @type {(event: any) => void} */ run) =>
    target.addEventListener(type, run, { signal });
  listen(document, 'keydown', onKeyDown);
  listen(document, 'keyup', (/** @type {KeyboardEvent} */ event) => {
    const key = ARROWS[event.key];
    down.delete(key);
    stale.delete(key);
    release(key);
  });
  listen(window, 'blur', () => held.clear());
  listen(element, 'pointerdown', stayAwake);
  listen(element, 'focusin', stayAwake);
  // a tap elsewhere ends the talk; so does a dialog, which takes the focus when it opens
  listen(view, 'pointerdown', (/** @type {PointerEvent} */ { target }) => {
    const part = /** @type {Element} */ (target);
    if (!talk.contains(part) && !part.closest('.school-resident, .school-find')) endTalk();
  });
  listen(document, 'focusin', (/** @type {FocusEvent} */ { target }) => {
    if (/** @type {Element} */ (target).closest?.('dialog')) hideTalk();
  });
  // A finger, a wheel or the focus moves the picture: what is seen now needs no pointer, the others come when it stands still.
  /** Safari has learned it lately; without it a pause means the end. */
  const tellsScrollEnd = 'onscrollend' in view;
  let scrollTimer = 0;
  const onScrollEnd = () => {
    clearTimeout(scrollTimer);
    showPointers();
  };
  listen(view, 'scroll', () => {
    if (!plan || room || map || frameId) return;
    const at = seen();
    pointers.follow(at, pupilOnScreen(at));
    if (tellsScrollEnd) return;
    clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(onScrollEnd, 160);
  });
  listen(view, 'scrollend', onScrollEnd);
  listen(window, 'pagehide', () => walker && remember(SPOT_KEY, keepPlace(walker)));

  /** Leaving in the middle of a run: he is simply there when the player comes back. */
  const fallAsleep = () => {
    clearTimeout(ticking);
    ticking = 0;
    if (!walker) return;
    endRun();
  };
  const wakeUp = () => {
    if (covered()) return;
    if (!room && !map) {
      redraw();
      follow();
      settleDown();
    }
    stayAwake();
  };
  listen(document, 'visibilitychange', () => (document.hidden ? fallAsleep() : wakeUp()));
  listen(calmQuery, 'change', () => {
    if (calm() && walker?.goal) (runOpens ? (/** @type {string} */ id) => reach(id, 0) : standAt)(walker.goal);
    else if (calm() && room) halt();
    else stayAwake();
  });

  // a mouse or a touchpad was connected, or taken away
  for (const query of [touchFirst, hasMouse]) listen(query, 'change', () => plan && build());

  let resizeTimer = 0;
  const observer = new ResizeObserver(() => {
    const now = `${root.clientWidth} ${root.clientHeight} ${devicePixelRatio}`;
    if (now === builtFor) return;
    clearTimeout(resizeTimer);
    if (plan) resizeTimer = window.setTimeout(build, 60);
    else build();
  });
  observer.observe(root);
  build();

  // ---- The handle ----

  return {
    update(next) {
      const before = data;
      data = { ...data };
      for (const key of Object.keys(NOTHING)) if (next[key] !== undefined) data[key] = next[key];
      const differs = (/** @type {keyof SchoolData} */ key) =>
        next[key] !== undefined && JSON.stringify(before[key]) !== JSON.stringify(data[key]);
      if (!plan) return;
      const pierChanged = !before.places.pier?.length !== isClosed('pier');
      const roomsChanged = roomsFor(before.places).join() !== roomsFor(data.places).join();
      if (differs('lang') || differs('season') || differs('tree') || roomsChanged || pierChanged) {
        build();
        if (next.paused !== undefined) (data.paused ? fallAsleep : wakeUp)();
        return;
      }
      if (differs('coins')) {
        hud.setCoins(data.coins);
        room?.view.setCoins(data.coins);
      }
      if (differs('finds')) {
        if (data.finds.every(({ id }) => id !== walker.goal) && plan.finds[walker.goal]) stopRun(walker);
        if (plan.finds[talk.place()]) hideTalk();
        showFinds();
      }
      if (differs('albumNews')) hud.setAlbumNews(data.albumNews);
      if (differs('sound')) hud.setSound(data.sound);
      if (differs('last')) {
        hud.setLast(data.last);
        if (!moving) settleDown();
      }
      if (differs('player')) {
        hud.setPlayer(player());
        painter.setPlayer(player().kit, player().look);
        redraw();
      }
      if (differs('evening')) {
        painter.setEvening(data.evening);
        paint([painter.all]);
      }
      if (differs('places')) {
        paint(painter.setDue(dueByPlace()));
        nameDoors();
        room?.view.update(gamesOf(room.id));
        if (!moving) showPointers();
      }
      if (map && ['last', 'player', 'evening', 'places'].some((key) => differs(/** @type {keyof SchoolData} */ (key))))
        showMap(map.opener, map.view.spot());
      if (room && (differs('evening') || differs('player'))) {
        const focus = focusName();
        openRoom(room.id, room.view.page(), room.view.spot());
        /** @type {HTMLElement | null} */ (focus && element.querySelector(focus))?.focus({ preventScroll: true });
      }
      if (differs('evening') || differs('player')) prepare();
      // also without a change: «something was closed, look again»
      if (next.paused !== undefined) (data.paused ? fallAsleep : wakeUp)();
    },

    openPlace(id) {
      if (id === 'map') {
        if (!map) openMap();
        return !!map;
      }
      if (!plan?.places[id]) return false;
      closeMap(false);
      if (room?.id === id) return true;
      if (room) closeRoom();
      reach(id, 0);
      return true;
    },

    closePlace() {
      closeRoom();
      closeMap();
    },

    destroy() {
      if (walker) remember(SPOT_KEY, keepPlace(walker));
      life.abort();
      observer.disconnect();
      if (walker) halt();
      stopPreparing();
      for (const timer of [ticking, statusTimer, resizeTimer, scrollTimer, opening]) clearTimeout(timer);
      pad?.destroy();
      element.remove();
      plan = null;
    },
  };
};
