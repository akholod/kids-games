// An open room of the school and the pupil who walks in it (home/room.js, home/school.js). Expected values: .pi/plan-room-mobile.md
// (KG-23: phones, floors, the ladder; «M3» in a title = its point 3), .pi/plan-room-walk.md (KG-21; a bare number = its point) and
// .pi/plan-long-room.md (KG-22: more than four games in one room; «L5» = its point 5).
// The rules of walking themselves are unit tests (tests/unit/room-walk.test.mjs).
// `laptop` walks with the keys, `phone` with real fingers on the walking buttons; time is the page's own stopped clock.
// Covered in school.spec: Esc, Back and «Назад» close the room; Ctrl + click and the middle button open a new tab.
import { test, expect, expectNoCyrillic } from './helpers.mjs';
import {
  arrow,
  door,
  doors,
  during,
  feet,
  fingersOf,
  goIn as action,
  hud,
  ready,
  room,
  routeGames,
  school,
  seen,
  steps,
  turnTo,
} from './school-helpers.mjs';

test.use({ home: 'school', timezoneId: 'Europe/Madrid' });

const LIBRARY = ['lengua-mundo', 'lengua-poemas', 'chytanka', 'dictado'];
const more = (i) => `new-library-${i}`; // routeGames
const link = (page, slug, control = 'play') => room(page).locator(`[data-slug="${slug}"] [data-focus="${control}"]`);
/** The button at an edge of a long room: left, right, up, down. */
const edge = (page, way) => room(page).locator(`.school-room-more[data-way="${way}"]`);
const review = (page) => page.locator('#school .school-room-review');
const me = (page) => room(page).locator('.school-me');
/** Opens the room he stands at; `spot` in school() has put him there. */
const enter = async (page, isMobile) => {
  if (isMobile) await action(page).tap();
  else await page.keyboard.press('Enter');
  await expect(room(page)).toBeVisible();
};
const libraryOf = async (page, isMobile, options = {}) => {
  await school(page, { spot: 'library', ...options });
  await enter(page, isMobile);
};
/** The library with eight games. */
const EIGHT = [...LIBRARY, more(1), more(2), more(3), more(4)];
const longRoom = async (page, isMobile, options) => {
  await routeGames(page, { add: { library: 4 } });
  await libraryOf(page, isMobile, options);
  await expect(room(page).locator('.school-game')).toHaveCount(8);
};
/** The room scrolls in the browser's own time, not in that of the page's clock: waits until it has come to rest. */
const settled = async (page) => {
  let last = '';
  for (let same = 0, i = 0; same < 3; i++) {
    expect(i, 'the room never stops scrolling').toBeLessThan(100);
    const at = await page.locator('.school-room-view').evaluate((view) => `${view.scrollLeft} ${view.scrollTop}`);
    same = at === last ? same + 1 : 0;
    last = at;
    await page.waitForTimeout(30);
  }
};

/** The same arrows for both projects. `again` = a held key repeats itself; a finger just stays. */
const arrowsOf = async (page, isMobile) => {
  const key = (direction) => `Arrow${direction[0].toUpperCase()}${direction.slice(1)}`;
  const fingers = isMobile ? await fingersOf(page) : null;
  const walk = {
    page,
    fingers,
    down: (direction) => (fingers ? fingers.down(1, arrow(page, direction)) : page.keyboard.down(key(direction))),
    up: (direction) => (fingers ? fingers.up(1) : page.keyboard.up(key(direction))),
    async again(direction, ms = 1000) {
      for (let time = 0; time < ms; time += 100) {
        if (!fingers) await page.keyboard.down(key(direction));
        await page.clock.runFor(100);
      }
    },
    /** A short press; then he has the time to come to rest. */
    async press(direction, rest = 2500) {
      await walk.down(direction);
      await page.clock.runFor(50);
      await walk.up(direction);
      await page.clock.runFor(rest);
    },
  };
  return walk;
};

/** What is selected, where he is, and where he should stand at that game: on the ground under the middle of its card (M2). */
const now = (page) =>
  page.evaluate(() => {
    const map = document.querySelector('.school-scene > canvas');
    const scale = Number.parseFloat(map.style.width) / map.width;
    const cards = [...document.querySelectorAll('.school-game.is-here')];
    const pupil = document.querySelector('.school-me');
    const active = document.activeElement;
    const card = cards[0]?.getBoundingClientRect();
    const box = pupil.getBoundingClientRect();
    const { scrollLeft, scrollTop } = document.querySelector('.school-room-view'); // everything here is in room coordinates
    const feet = (box.top + scrollTop) / scale + 43;
    return {
      here: cards.map((c) => c.dataset.slug),
      focus: `${active.closest('[data-slug]')?.dataset.slug} ${active.dataset.focus}`,
      row: Number(pupil.dataset.row),
      x: Number(pupil.dataset.x),
      isClimbing: pupil.dataset.climb === 'yes',
      drawn: (box.left + scrollLeft) / scale + 17, // his feet in the picture
      feet,
      stand: card && ((card.left + card.right) / 2 + scrollLeft) / scale,
      under: card && feet - (card.bottom + scrollTop) / scale,
    };
  });
const expectAt = async (page, slug, { control = 'play', why = slug } = {}) => {
  const { here, focus, x, drawn, stand, under, isClimbing } = await now(page);
  expect({ here, focus, isClimbing }, why).toEqual({ here: [slug], focus: `${slug} ${control}`, isClimbing: false });
  expect(Math.abs(x - stand), `${why}: he stands at ${x}, the game at ${stand}`).toBeLessThanOrEqual(2);
  expect(Math.abs(drawn - x), `${why}: drawn at ${drawn}, not ${x}`).toBeLessThanOrEqual(1);
  expect(under > 0 && under < 60, `${why}: his feet are ${under} px under the card`).toBe(true);
};
const expectNoFrames = async (page, why) => expect((await during(page, 1000)).frames, why).toBe(0);

/** From now on links do not lead away: their addresses are collected, one for every click. */
const catchOpens = (page) =>
  page.evaluate(() => {
    window.__opens = [];
    addEventListener('click', (event) => {
      const a = event.target.closest('a[href]');
      if (!a) return;
      event.preventDefault();
      const { pathname, search } = new URL(a.href);
      window.__opens.push(pathname.slice(1) + search);
    });
  });
const opens = (page) => page.evaluate(() => window.__opens);
const mistakes = async (page, slug, count) => {
  await page.evaluate(([s, n]) => Array.from({ length: n }, (_, i) => KF.mistake(s, `t/${i}`, 'w')), [slug, count]);
  await page.clock.runFor(50);
};

// ---------- 1–3. walking ----------

test.describe('laptop: the keys', () => {
  test.skip(({ isMobile }) => isMobile, 'a keyboard');

  test('1, 2: a short press = the next game exactly, quick presses add up, Enter opens the selected game', async ({ page, isMobile }) => {
    await libraryOf(page, isMobile);
    const walk = await arrowsOf(page, isMobile);
    await expect(page.locator('.kf-pad')).toHaveCount(0); // 7
    await expectAt(page, LIBRARY[0]);
    await walk.press('right');
    await expectAt(page, LIBRARY[1]);
    await expectNoFrames(page, 'he stands');
    for (let i = 0; i < 2; i++) {
      await walk.down('right');
      await page.clock.runFor(50);
      await walk.up('right');
      await page.clock.runFor(50);
    }
    await page.clock.runFor(2500);
    await expectAt(page, LIBRARY[3], { why: 'two quick presses' });
    await walk.press('left');
    await expectAt(page, LIBRARY[2]);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/games\/chytanka\/$/);
  });

  test('1, 2: a held arrow passes the games one by one; at both ends he stays and nothing moves', async ({ page, isMobile }) => {
    await libraryOf(page, isMobile);
    const walk = await arrowsOf(page, isMobile);
    for (const [direction, order] of [
      ['right', LIBRARY],
      ['left', [...LIBRARY].reverse()],
    ]) {
      const passed = [];
      await walk.down(direction);
      for (let time = 0; time < 5000; time += 100) {
        await page.clock.runFor(100);
        const { here, focus } = await now(page);
        expect(here).toHaveLength(1);
        expect(focus).toBe(`${here[0]} play`);
        if (passed.at(-1) !== here[0]) passed.push(here[0]);
      }
      expect(passed).toEqual(order);
      await expectNoFrames(page, `${direction}: held against the wall`);
      await walk.up(direction);
      await page.clock.runFor(2500);
      await expectAt(page, order[3], { why: `${direction}: the last one` });
      await walk.press(direction);
      await expectAt(page, order[3], { why: `${direction}: a press at the very end` });
      await expectNoFrames(page, `${direction}: he stands`);
    }
    // a longer press ends at the game he has come to, not at the end
    await walk.down('right');
    while ((await now(page)).here[0] !== LIBRARY[2]) await page.clock.runFor(50);
    await walk.up('right');
    await page.clock.runFor(2500);
    await expectAt(page, LIBRARY[2], { why: 'let go at the third' });
  });

  test('6: Enter that opened the room and is still held starts no game', async ({ page }) => {
    await school(page, { spot: 'library' });
    await catchOpens(page);
    // Chrome never follows a link on a repeated Enter, other browsers may: every repeat has to be cancelled
    await page.evaluate(() => {
      window.__repeats = [];
      addEventListener('keydown', (event) => event.repeat && window.__repeats.push(event.defaultPrevented));
    });
    for (let i = 0; i < 8; i++) {
      await page.keyboard.down('Enter');
      await page.clock.runFor(50);
    }
    await expect(room(page)).toBeVisible();
    expect(await opens(page)).toEqual([]);
    expect(await page.evaluate(() => window.__repeats)).toEqual(Array(7).fill(true));
    await page.keyboard.up('Enter');
    await page.keyboard.press('Enter');
    expect(await opens(page)).toEqual(['games/lengua-mundo/']);
  });

  test('3, L8: Tab goes through every control in the order of the games, stays inside, he and the camera go along', async ({
    page,
    isMobile,
  }) => {
    await routeGames(page, { add: { library: 4 } });
    await school(page, { spot: 'library' });
    await mistakes(page, LIBRARY[1], 2);
    await enter(page, isMobile);
    await expect(edge(page, 'right')).toBeVisible(); // for a mouse only
    const controls = room(page).locator('a, button:not(.school-room-more)').filter({ visible: true });
    await expect(controls).toHaveCount(1 + 8 + 1); // eight games, 🔁, «Назад»
    const focused = () => controls.evaluateAll((all) => all.indexOf(document.activeElement));
    const start = await focused();
    await expectAt(page, LIBRARY[0]);
    const order = [];
    for (const [press, way] of [
      ['Tab', 1],
      ['Shift+Tab', -1],
    ])
      for (let i = 1; i <= 10; i++) {
        await page.keyboard.press(press);
        expect(await focused(), `${press} ${i}`).toBe((start + way * i + 10) % 10);
        const [slug, control] = (await now(page)).focus.split(' ');
        if (slug === 'undefined') continue;
        await expectAt(page, slug, { control });
        await expectWhole(page, slug);
        if (press === 'Tab' && control === 'play') order.push(slug);
      }
    expect(order).toEqual([...EIGHT.slice(1), EIGHT[0]]);
  });
});

const TOUCH = {
  'standing tablet': [820, 1180],
  'lying tablet': [1180, 820],
  'standing phone': [392, 685],
  'lying phone': [815, 240],
};

test.describe('touch: the walking buttons', () => {
  test.skip(({ isMobile }) => !isMobile, 'a touch screen');

  for (const [name, [width, height]] of Object.entries(TOUCH)) {
    const hasLadder = height > width;
    test(`2, 6, 7, M2–M6: ${name}: the same buttons, they walk him${hasLadder ? ' and up the ladder' : ''}, «Грати» opens`, async ({
      page,
      isMobile,
    }) => {
      await page.setViewportSize({ width, height });
      await school(page, { spot: 'library' });
      await mistakes(page, LIBRARY[1], 3);
      const pad = page.locator('.kf-pad');
      const place = async () => {
        const { x, y, width: w, height: h } = await action(page).boundingBox();
        return { pad: await pad.boundingBox(), action: [x + w, y + h].map(Math.round) }; // the button is as wide as its word
      };
      for (const one of [pad, action(page)]) await one.evaluate((el) => (el.dataset.same = 'yes'));
      await expect(action(page)).toHaveText('Зайти');
      const onTheMap = await place();
      await enter(page, isMobile);
      expect(await place()).toEqual(onTheMap);
      for (const one of [pad, action(page)]) await expect(one).toHaveAttribute('data-same', 'yes');
      await expect(action(page)).toHaveText('Грати');
      await expect(room(page)).toHaveAttribute('data-floors', hasLadder ? '2' : '1');

      const walk = await arrowsOf(page, isMobile);
      /** He is at this game and 🔁 has a button of its own exactly when the game has mistakes (M6). */
      const at = async (i, row, why) => {
        await expectAt(page, LIBRARY[i], { why });
        expect((await now(page)).row, why).toBe(row);
        await expect(action(page), why).toHaveText('Грати');
        if (i === 1) await expect(review(page), why).toBeVisible();
        else await expect(review(page), why).toBeHidden();
      };
      await at(0, 0, 'the first game');
      if (hasLadder) {
        for (const [direction, i, row] of [
          ['right', 1, 0],
          ['right', 1, 0], // a wall: the other floor is up the ladder
          ['up', 3, 1], // also from a game with 🔁
          ['up', 3, 1], // the highest floor
          ['left', 2, 1],
          ['left', 2, 1],
          ['down', 0, 0],
        ]) {
          await walk.press(direction);
          await at(i, row, `${direction} to ${LIBRARY[i]}`);
        }
        await expectNoFrames(page, 'he stands');

        // the way: the game above is selected at once, he climbs, an opposite press turns him round
        const { feet: ground } = await now(page);
        await walk.down('up');
        const first = await now(page);
        expect({ here: first.here, focus: first.focus }).toEqual({ here: [LIBRARY[2]], focus: `${LIBRARY[2]} play` });
        await expect(me(page)).toHaveAttribute('data-climb', 'yes');
        for (let i = 0; i < 60 && (await now(page)).feet > ground - 20; i++) await page.clock.runFor(50);
        const { feet: high, isClimbing } = await now(page);
        expect(isClimbing && high < ground, 'he is on the ladder').toBe(true);
        const body = await me(page).boundingBox();
        const [left, right] = [await link(page, LIBRARY[0]).boundingBox(), await link(page, LIBRARY[1]).boundingBox()];
        const middle = (left.x + left.width + right.x) / 2;
        expect(Math.abs(body.x + body.width / 2 - middle), 'the ladder is between the cards').toBeLessThan(6);
        await walk.up('up');
        await walk.press('down');
        await at(0, 0, 'turned round');
        // ← → wait for the end of the ladder
        await walk.down('up');
        await page.clock.runFor(600);
        await walk.up('up');
        await walk.press('right');
        await page.clock.runFor(1500);
        await at(3, 1, '→ on the ladder');
        // one press = one floor, however long
        await walk.down('down');
        await page.clock.runFor(3500);
        await walk.up('down');
        await at(1, 0, '↓ held');
        // a finger that slides from an arrow to ↑ holds that arrow no more
        await walk.press('left');
        await walk.down('right');
        await page.clock.runFor(50);
        await walk.fingers.move(1, arrow(page, 'up'));
        await page.clock.runFor(50);
        await walk.up('up');
        await page.clock.runFor(3500);
        await at(2, 1, 'from → to ↑ with one finger');
        await walk.press('right');
        await walk.press('down');
        await at(1, 0, 'down again');
      } else {
        for (const i of [1, 2, 3, 3]) {
          await walk.press('right');
          await at(i, 0, `right to ${LIBRARY[i]}`);
        }
        await expectNoFrames(page, 'he stands');
        await walk.press('left');
        await walk.press('left');
        await walk.press('up');
        await at(1, 0, '↑ selects no 🔁 here');
      }

      // 🔁 is right above «Грати» and opens the review of this game
      await expect(review(page)).toHaveText('3');
      const [above, below] = [await review(page).boundingBox(), await action(page).boundingBox()];
      expect(above.y + above.height, 'above «Грати»').toBeLessThanOrEqual(below.y + 1);
      expect(Math.abs(above.x + above.width - below.x - below.width), 'one under the other').toBeLessThanOrEqual(6);
      await catchOpens(page);
      await review(page).tap();
      expect(await opens(page)).toEqual([`games/${LIBRARY[1]}/?fallos`]);

      // a second finger while an arrow is held: the game he is at, once
      await walk.down('left');
      await walk.fingers.down(2, review(page));
      await walk.fingers.up(2);
      expect((await opens(page)).slice(1), '🔁 with a second finger').toEqual([`games/${LIBRARY[1]}/?fallos`]);
      await page.clock.runFor(200);
      const [slug] = (await now(page)).here;
      await walk.fingers.down(2, action(page));
      await walk.fingers.up(2);
      await walk.up('left');
      await page.clock.runFor(1000);
      expect((await opens(page)).slice(2)).toEqual([`games/${slug}/`]);
    });
  }

  test('6: the action button opens the selected game', async ({ page, isMobile }) => {
    await libraryOf(page, isMobile);
    const walk = await arrowsOf(page, isMobile);
    await walk.press('right');
    await action(page).tap();
    await expect(page).toHaveURL(/\/games\/lengua-poemas\/$/);
  });
});

test('M3–M7: a standing window with keys: Tab in the order of the games, ↑ is the ladder and not 🔁, a dialog on the ladder', {
  tag: '@laptop',
}, async ({ page, isMobile }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await school(page, { spot: 'library' });
  await mistakes(page, LIBRARY[0], 2);
  await enter(page, isMobile);
  const walk = await arrowsOf(page, isMobile);
  await expect(page.locator('.kf-pad')).toHaveCount(0);
  await expect(review(page)).toBeHidden();
  await expectAt(page, LIBRARY[0]);
  const order = [];
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab');
    order.push((await now(page)).focus);
  }
  expect(order).toEqual([`${LIBRARY[0]} review`, ...LIBRARY.slice(1).map((slug) => `${slug} play`)]);
  await link(page, LIBRARY[0]).focus();

  await walk.down('up');
  await page.clock.runFor(700);
  await expect(me(page)).toHaveAttribute('data-climb', 'yes');
  await page.evaluate(() => document.getElementById('ask-dialog').showModal());
  await page.clock.runFor(100); // the frame that was asked for already
  await expect(me(page)).not.toHaveAttribute('data-climb', 'yes');
  expect((await now(page)).here, 'he is where he was going').toEqual([LIBRARY[2]]);
  await expectNoFrames(page, 'under the dialog');
  await walk.up('up');
  await page.evaluate(() => document.getElementById('ask-dialog').close());
  await link(page, LIBRARY[2]).focus(); // the dialog had it
  await page.clock.runFor(500);
  await expectAt(page, LIBRARY[2]);
  await walk.press('down');
  await expectAt(page, LIBRARY[0]);

  // → held before ↑: it leads on when he is up; let go on the ladder, it does not
  for (const [held, goal, back] of [
    [3500, LIBRARY[3], ['down', 'left']],
    [300, LIBRARY[2], ['down']],
  ]) {
    await walk.down('right');
    await page.clock.runFor(50);
    await walk.down('up');
    await page.clock.runFor(held);
    await walk.up('right');
    await walk.up('up');
    await page.clock.runFor(3500);
    await expectAt(page, goal, { why: `→ held for ${held} ms` });
    for (const direction of back) await walk.press(direction);
    await expectAt(page, LIBRARY[0]);
  }
  await walk.down('down');
  await expect(room(page)).toHaveCount(0);
  await walk.up('down');
});

// ---------- KG-22. more than four games: one long room ----------

/** The card is wholly in the part of the screen that nothing covers, a moment later at the latest (the camera glides). */
const expectWhole = (page, slug) =>
  expect
    .poll(() => page.evaluate((id) => window.__room.cards().find((card) => card.slug === id).cut, slug), {
      message: `${slug} is wholly on the screen`,
    })
    .toBeLessThanOrEqual(1);

/**
 * window.__room: what the screen shows of the room, CSS px. The free part of the screen = under the header; standing: over the walking
 * buttons; a lying phone: between them and the action button.
 * film() writes every frame down from now on.
 */
test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    const $ = (selector) => document.querySelector(selector);
    const rect = (el) => el.getBoundingClientRect();
    const isSeen = (el) => !!el?.checkVisibility();
    const api = {
      isTall: () => innerHeight > innerWidth,
      free() {
        const [pad, action] = [$('.kf-pad'), $('.kf-pad-action')];
        const isLow = $('.school').matches('.is-compact') && !api.isTall();
        return {
          l: isLow && isSeen(pad) ? rect(pad).right : 0,
          r: isLow && isSeen(action) ? rect(action).left : innerWidth,
          t: rect($('.school-room-head > *')).bottom,
          b: api.isTall() && isSeen(pad) ? rect(pad).top : innerHeight,
        };
      },
      /** Every card; cut = how much of it lies outside the free part. */
      cards() {
        const { l, t, r, b } = api.free();
        return [...document.querySelectorAll('.school-game')].map((el) => {
          const { left, top, right, bottom } = rect(el);
          const out = { left: l - left, right: right - r, up: t - top, down: bottom - b };
          return { el, slug: el.dataset.slug, left, top, right, bottom, out, cut: Math.max(0, ...Object.values(out)) };
        });
      },
      /** His body: 30 px up from his feet, 8 to each side. */
      him() {
        const map = $('.school-scene > canvas');
        const scale = Number.parseFloat(map.style.width) / map.width;
        const { left, top } = rect($('.school-me'));
        return { l: left + 9 * scale, r: left + 25 * scale, t: top + 13 * scale, b: top + 43 * scale };
      },
      film() {
        const frames = [];
        window.__film = frames;
        const shoot = () => {
          const { scrollLeft: x, scrollTop: y, scrollWidth, clientWidth } = $('.school-room-view');
          const here = $('.school-game.is-here')?.dataset.slug;
          frames.push({ here, x, y, isAtEnd: x < 1 || x > scrollWidth - clientWidth - 1, him: api.him(), free: api.free() });
        };
        shoot();
        const frame = window.requestAnimationFrame;
        window.requestAnimationFrame = (run) =>
          frame.call(window, (time) => {
            run(time);
            if ($('.school-room-view')) shoot();
          });
      },
    };
    window.__room = api;
  }),
);

/** A frame of 1/60 s may move the picture so far, CSS px: he walks 150 scene px a second, the picture may be faster to catch him up. */
const JUMP = 45;
/** The frames since film() or the last call: he was never off the screen, the picture never jumped. Returns the games he was at, in order. */
const developed = async (page, why) => {
  const frames = await page.evaluate(() => window.__film.splice(0, window.__film.length - 1));
  expect(frames.length, `${why}: he moved`).toBeGreaterThan(20);
  const games = [];
  const bad = new Map();
  const note = (what, i, value) => bad.has(what) || bad.set(what, `${what} in frame ${i} of ${frames.length}: ${value}`);
  frames.forEach(({ here, x, y, isAtEnd, him, free }, i) => {
    if (games.at(-1) !== here) games.push(here);
    const width = page.viewportSize().width;
    if (him.l < 0 || him.r > width || him.t < free.t || him.b > free.b + 1) note('he is off the screen', i, JSON.stringify({ him, free }));
    const before = frames[i - 1];
    if (before && Math.hypot(x - before.x, y - before.y) > JUMP) note('the picture jumps', i, `${before.x}, ${before.y} → ${x}, ${y}`);
    // sideways he stays in the middle third unless the room ends there
    const third = (free.r - free.l) / 3;
    const middle = (him.l + him.r) / 2;
    if (!isAtEnd && (middle < free.l + third - 4 || middle > free.r - third + 4)) note('he is out of the middle third', i, middle);
  });
  expect([...bad.values()], why).toEqual([]);
  return games;
};
const film = (page) => page.evaluate(() => window.__room.film());

test('L1, L3: 1366x657: five games fit: no scroll, no buttons at the edges, no pages', { tag: '@laptop' }, async ({ page, isMobile }) => {
  await page.setViewportSize({ width: 1366, height: 657 });
  await routeGames(page, { add: { library: 1 } });
  await libraryOf(page, isMobile);
  for (const width of [1366, 1280]) {
    await turnTo(page, width, 657);
    await page.clock.runFor(500);
    await expect(room(page).locator('.school-game')).toHaveCount(5);
    await expect(room(page)).not.toHaveAttribute('data-scrolls', /.*/);
    await expect(room(page).locator('.school-room-more')).toHaveCount(0);
    await expect(room(page)).not.toContainText(/Ще ігри|1 з 2/);
    for (const { slug, cut, left, right } of await page.evaluate(() => window.__room.cards().map(({ el, ...card }) => card))) {
      expect(cut, `${slug} at ${width}`).toBeLessThanOrEqual(1);
      expect(right - left, `${slug} at ${width}: readable`).toBeGreaterThanOrEqual(226);
    }
  }
});

test('L3, L5–L7: eight games in a row: → from the first to the last and ← back: he is always seen, the picture goes with him', async ({
  page,
  isMobile,
}) => {
  await page.setViewportSize(isMobile ? { width: 815, height: 240 } : { width: 1366, height: 657 });
  await longRoom(page, isMobile);
  const walk = await arrowsOf(page, isMobile);
  await expect(room(page)).toHaveAttribute('data-scrolls', 'x');
  await expect(room(page)).toHaveAttribute('data-floors', '1');
  // a piece of the next card tells that there is more
  const atEdge = () =>
    page.evaluate(() => window.__room.cards().filter((card) => card.left < innerWidth - 20 && card.right > innerWidth).length);
  if (!isMobile) expect(await atEdge(), 'a piece of the next card').toBe(1);
  const widths = await page.evaluate(() => window.__room.cards().map(({ left, right }) => right - left));
  expect(Math.min(...widths), 'readable').toBeGreaterThanOrEqual(isMobile ? 128 : 226);
  await film(page);
  for (const [direction, order, there, back] of [
    ['right', EIGHT, 'right', 'left'],
    ['left', [...EIGHT].reverse(), 'left', 'right'],
  ]) {
    await expect(edge(page, there)).toBeVisible();
    await expect(edge(page, back)).toHaveCount(0);
    await walk.down(direction);
    await page.clock.runFor(11_000);
    await expectNoFrames(page, `${direction}: held against the wall`);
    await walk.up(direction);
    await page.clock.runFor(2000);
    expect(await developed(page, direction)).toEqual(order);
    await expectAt(page, order[7]);
    await expectWhole(page, order[7]);
    await expect(edge(page, there), 'nothing more there').toHaveCount(0);
    await expect(edge(page, back)).toBeVisible();
    await expectNoFrames(page, 'he stands');
    expect(await problems(page)).toEqual([]);
  }
  // game by game; where he stops nothing covers him or his game
  for (const slug of EIGHT.slice(1)) {
    await walk.press('right');
    await expectAt(page, slug);
    expect(await problems(page), slug).toEqual([]);
  }
  expect(await developed(page, 'short presses')).toEqual(EIGHT);
});

test('L6, L8: a lying phone: the edge buttons bring every game, he stands at it, a tap opens it', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a touch screen');
  await page.setViewportSize({ width: 815, height: 240 });
  await longRoom(page, isMobile);
  await catchOpens(page);
  const reached = new Set();
  for (const [way, last] of [
    ['right', EIGHT[7]],
    ['left', EIGHT[0]],
  ]) {
    for (let i = 0; await edge(page, way).isVisible(); i++) {
      expect(i, 'the button leads on').toBeLessThan(8);
      const [nearest] = await page.evaluate((to) => {
        const hidden = window.__room.cards().filter(({ out }) => out[to] > 4);
        return (to === 'left' ? hidden.reverse() : hidden).map(({ slug }) => slug);
      }, way);
      await edge(page, way).tap();
      await expectWhole(page, nearest);
      await settled(page);
      await expectAt(page, nearest, { why: `${way} ${i + 1}` });
      expect(await problems(page), nearest).toEqual([]);
      await link(page, nearest).tap();
      expect((await opens(page)).at(-1)).toBe(`games/${nearest}/`);
      for (const slug of await page.evaluate(() =>
        window.__room.cards().flatMap(({ el, slug: id, cut, left, right, top, bottom }) => {
          const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
          return cut <= 1 && el.contains(hit) ? [id] : [];
        }),
      ))
        reached.add(slug);
    }
    await expectWhole(page, last);
  }
  expect([...reached].sort()).toEqual([...EIGHT].sort());
});

test('L4: 392x685: six games: three floors, all of them on the screen at once', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a phone');
  await page.setViewportSize({ width: 392, height: 685 });
  await routeGames(page, { add: { library: 2 } });
  await libraryOf(page, isMobile);
  await expect(room(page)).toHaveAttribute('data-floors', '3');
  await expect(room(page)).not.toHaveAttribute('data-scrolls', /.*/);
  await expect(room(page).locator('.school-room-more')).toHaveCount(0);
  const cuts = await page.evaluate(() => window.__room.cards().map(({ cut }) => cut));
  expect(cuts).toHaveLength(6);
  expect(Math.max(...cuts)).toBeLessThanOrEqual(1);
});

test('L4–L7: standing: eight games: up to the 4th floor and down again, floor by floor and by quick presses', async ({
  page,
  isMobile,
}) => {
  await page.setViewportSize(isMobile ? { width: 392, height: 685 } : { width: 820, height: 1180 });
  await longRoom(page, isMobile);
  const walk = await arrowsOf(page, isMobile);
  await expect(room(page)).toHaveAttribute('data-scrolls', 'y');
  await expect(room(page)).toHaveAttribute('data-floors', '4');
  const at = async (i, why) => {
    await expectAt(page, EIGHT[i], { why });
    expect((await now(page)).row, why).toBe(i >> 1);
    await settled(page);
    expect(await problems(page), why).toEqual([]); // his floor and one more are whole, no card is under the header or the buttons
    await expectNoFrames(page, why);
  };
  await at(0, 'at first');
  await expect(edge(page, 'up')).toBeVisible();
  await expect(edge(page, 'down')).toHaveCount(0);
  await walk.press('right');
  await film(page);
  for (const i of [3, 5, 7]) {
    await walk.press('up');
    await at(i, `↑ to ${i + 1}`);
  }
  await expect(edge(page, 'up')).toHaveCount(0);
  await expect(edge(page, 'down')).toBeVisible();
  for (const i of [5, 3, 1]) {
    await walk.press('down');
    await at(i, `↓ to ${i + 1}`);
  }
  expect(await developed(page, 'floor by floor')).toEqual([1, 3, 5, 7, 5, 3, 1].map((i) => EIGHT[i]));

  // three quick presses add up; three ↓ do not lead out
  await threeQuick(walk, 'up');
  await at(7, 'three quick ↑');
  await threeQuick(walk, 'down');
  await at(1, 'three quick ↓');
});

const threeQuick = async (walk, direction) => {
  for (let i = 0; i < 3; i++) await walk.press(direction, 60);
  await walk.page.clock.runFor(6000);
};
for (const direction of ['up', 'down'])
  test(`L5: standing: three quick presses ${direction}: the picture does not lose him on the ladder`, async ({ page, isMobile }) => {
    await page.setViewportSize(isMobile ? { width: 392, height: 685 } : { width: 820, height: 1180 });
    await longRoom(page, isMobile);
    const walk = await arrowsOf(page, isMobile);
    if (direction === 'down') await link(page, EIGHT[7]).focus();
    await settled(page);
    await film(page);
    await threeQuick(walk, direction);
    await developed(page, direction);
  });

test('L5, L6: the edge button of a laptop: the picture glides to the nearest hidden game, he stands there; ‹ and › only while needed', {
  tag: '@laptop',
}, async ({ page, isMobile }) => {
  await page.setViewportSize({ width: 1366, height: 657 });
  await longRoom(page, isMobile);
  const pictures = () =>
    page.evaluate(() => {
      const view = document.querySelector('.school-room-view');
      const seen = [view.scrollLeft];
      window.__pictures = seen;
      view.addEventListener('scroll', () => seen.push(view.scrollLeft));
    });
  await pictures();
  await expect(edge(page, 'right')).toHaveAccessibleName('Ще ігри');
  await edge(page, 'right').click();
  await expectWhole(page, EIGHT[5]); // five are whole, the sixth is cut
  await settled(page);
  await expectAt(page, EIGHT[5]);
  const seen = await page.evaluate(() => window.__pictures);
  expect(seen.length, `it glides: ${seen}`).toBeGreaterThan(4);
  await expect(edge(page, 'left')).toBeVisible();
  await edge(page, 'left').click();
  await expect(edge(page, 'right')).toBeVisible();
  while (await edge(page, 'left').isVisible()) {
    await edge(page, 'left').click();
    await settled(page);
  }
  await expectWhole(page, EIGHT[0]);
});

test('L6: an edge button or a focused card while he is still on his way: he stays at that game, now and later', async ({
  page,
  isMobile,
}) => {
  await page.setViewportSize(isMobile ? { width: 815, height: 240 } : { width: 1366, height: 657 });
  await longRoom(page, isMobile);
  const walk = await arrowsOf(page, isMobile);
  /** A short ←, and at once `act`; he was on his way to the game before. */
  const interrupt = async (act) => {
    await walk.press('left', 50);
    const { x, stand } = await now(page);
    expect(Math.abs(x - stand), 'he is on his way').toBeGreaterThan(2);
    return act();
  };
  const expectStays = async (slug, why) => {
    for (const time of [0, 3000]) {
      await page.clock.runFor(time);
      await settled(page);
      await expectAt(page, slug, { why: `${why}, ${time} ms later` });
    }
  };
  for (let i = 0; i < 2; i++) {
    await link(page, EIGHT[2]).focus();
    await settled(page);
    await page.clock.runFor(1000);
    const slug = await interrupt(async () => {
      if (i) {
        await link(page, EIGHT[4]).focus();
        return EIGHT[4];
      }
      const nearest = await page.evaluate(() => window.__room.cards().find(({ out }) => out.right > 4).slug);
      if (isMobile) await edge(page, 'right').tap();
      else await edge(page, 'right').click();
      return nearest;
    });
    await expectStays(slug, i ? 'the focus' : 'the button');
  }
});

test('L6: a wheel or a finger scrolls the room, he stays at his game and nothing opens; the next step brings the picture back', async ({
  page,
  isMobile,
}) => {
  await page.setViewportSize(isMobile ? { width: 815, height: 240 } : { width: 1366, height: 657 });
  await longRoom(page, isMobile);
  await catchOpens(page);
  const walk = await arrowsOf(page, isMobile);
  const scroll = () => page.locator('.school-room-view').evaluate((view) => view.scrollLeft);
  const { x } = await now(page);
  if (isMobile) {
    for (let i = 0; i < 3; i++) {
      await walk.fingers.down(1, [640, 140]);
      for (let to = 620; to >= 240; to -= 20) await walk.fingers.move(1, [to, 140]);
      await walk.fingers.up(1);
      await settled(page);
    }
  } else {
    await page.mouse.move(700, 350);
    for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 200);
  }
  await expect.poll(scroll).toBeGreaterThan(400);
  await settled(page);
  expect(await page.evaluate(() => window.__room.him().r), 'he is out of the picture').toBeLessThan(0);
  await expectAt(page, EIGHT[0]);
  expect((await now(page)).x).toBe(x);
  expect(await opens(page)).toEqual([]);
  await expect(edge(page, 'left')).toBeVisible();
  await walk.press('right');
  await expectAt(page, EIGHT[1]);
  await expectWhole(page, EIGHT[1]);
});

// ---------- 4. 🔁 ----------

test('4, 5: one floor without walking buttons: ↑ selects 🔁, ↓ and ← → go back to «play»; Enter opens the review', {
  tag: '@laptop',
}, async ({ page, isMobile }) => {
  await school(page, { spot: 'library' });
  await mistakes(page, LIBRARY[0], 3);
  await enter(page, isMobile);
  const walk = await arrowsOf(page, isMobile);
  await expectAt(page, LIBRARY[0]);
  for (const [away, slug] of [
    ['down', LIBRARY[0]],
    ['right', LIBRARY[1]],
  ]) {
    await walk.press('up');
    await expectAt(page, LIBRARY[0], { control: 'review' });
    await walk.press(away);
    await expectAt(page, slug);
  }
  await walk.press('left');
  // one press = one action: ↓ that stays down leads from 🔁 to «play», not on and out of the room
  await walk.press('up');
  await walk.down('down');
  await walk.again('down', 500);
  await expectAt(page, LIBRARY[0], { why: '↓ is held' });
  await walk.up('down');
  await walk.press('up');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/games\/lengua-mundo\/\?fallos$/);
});

// ---------- 5. in and out ----------

/** He stands near the stairs of the map, so ↓ and ← both lead somewhere there. */
const NEAR_STAIRS = { spot: 'library', across: 0.95 };

for (const [held, how] of [
  ['down', '↓ from the lowest floor'],
  ['left', 'Esc while ← is held'],
])
  test(`5: ${how} leads out; the arrow that is still held does not walk him on the map`, async ({ page, isMobile }) => {
    await libraryOf(page, isMobile, NEAR_STAIRS);
    const walk = await arrowsOf(page, isMobile);
    const from = await feet(page);
    await link(page, LIBRARY[1]).focus(); // the lowest floor on every screen
    await walk.down(held);
    await page.clock.runFor(50);
    if (held === 'left') await page.keyboard.press('Escape');
    await expect(room(page)).toHaveCount(0);
    await expect(door(page, 'library')).toBeFocused();
    await expect.poll(() => page.evaluate(() => history.state?.home ?? null)).not.toBe('room');
    await walk.again(held);
    expect(await feet(page), 'still held').toEqual(from);
    await walk.up(held);
    await page.clock.runFor(500);
    expect(await feet(page), 'let go').toEqual(from);
    if (isMobile) await expect(action(page)).toHaveText('Зайти');
    await walk.down(held);
    await page.clock.runFor(400);
    expect(await feet(page), 'a new press').not.toEqual(from);
    await walk.up(held);
  });

test('5: an arrow held on the map while the room opens does not walk him inside', async ({ page, isMobile }) => {
  await school(page, { spot: 'library', across: 0.3 });
  const walk = await arrowsOf(page, isMobile);
  const [from] = await feet(page);
  await walk.down('right');
  await page.clock.runFor(100);
  expect((await feet(page))[0], 'he walks on the map').toBeGreaterThan(from);
  if (isMobile) {
    await walk.fingers.down(2, action(page));
    await walk.fingers.up(2);
  } else await page.keyboard.press('Enter');
  await expect(room(page)).toBeVisible();
  await walk.again('right');
  await expectAt(page, LIBRARY[0], { why: 'still held' });
  await walk.up('right');
  await page.clock.runFor(500);
  await expectAt(page, LIBRARY[0], { why: 'let go' });
  await walk.press('right');
  await expectAt(page, LIBRARY[1], { why: 'a new press' });
});

// ---------- 8. a tap, a click ----------

test('8, M1: a press on another card, on its picture, on its edge or on 🔁 opens it at once', async ({ page, isMobile }) => {
  await school(page, { spot: 'library' });
  await mistakes(page, LIBRARY[1], 2);
  await enter(page, isMobile);
  await catchOpens(page);
  const pressOn = async (locator, [across, down] = [0.5, 0.5]) => {
    const { x, y, width, height } = await locator.boundingBox();
    const at = [x + width * across, y + height * down];
    await (isMobile ? page.touchscreen.tap(...at) : page.mouse.click(...at));
  };
  await pressOn(room(page).locator(`[data-slug="${LIBRARY[3]}"] h3`));
  await pressOn(room(page).locator(`[data-slug="${LIBRARY[2]}"] canvas`).first());
  await pressOn(link(page, LIBRARY[1], 'review')); // the clock has stood still all the time
  const wanted = ['games/dictado/', 'games/chytanka/', 'games/lengua-poemas/?fallos'];
  if (isMobile) {
    // a phone: the card itself is the button, without a word for it and without a description
    await pressOn(link(page, LIBRARY[0]), [0.06, 0.04]);
    await pressOn(link(page, LIBRARY[0]), [0.94, 0.96]);
    wanted.push('games/lengua-mundo/', 'games/lengua-mundo/');
    await expect(room(page).locator('.school-games')).not.toContainText('Грати');
    await expect(room(page).locator('.school-game p').filter({ visible: true })).toHaveCount(0);
  }
  expect(await opens(page)).toEqual(wanted);
});

// ---------- 9. reduced motion ----------

test('9, L5: reduced motion: one press = the next game at once, the picture too, without a frame', { tag: '@laptop' }, async ({
  page,
  isMobile,
}) => {
  await longRoom(page, isMobile, { motion: false });
  const walk = await arrowsOf(page, isMobile);
  /** Now, not a moment later. */
  const expectSeen = async (slug, why) => {
    await expectAt(page, slug, { why });
    expect(await page.evaluate((id) => window.__room.cards().find((card) => card.slug === id).cut, slug), why).toBeLessThanOrEqual(1);
  };
  await during(page, 0);
  for (const slug of EIGHT.slice(1)) {
    await walk.down('right'); // the clock stands still
    await expectSeen(slug, slug);
    await walk.again('right', 300);
    await expectSeen(slug, `${slug}: held`);
    await walk.up('right');
  }
  await walk.down('left');
  await expectSeen(EIGHT[6], 'back');
  await walk.up('left');
  await edge(page, 'left').click();
  const [slug] = (await now(page)).here;
  expect(EIGHT.indexOf(slug)).toBeLessThan(6);
  await expectSeen(slug, 'the edge button');
  expect((await during(page, 500)).frames).toBe(0);

  // floors: at the game over or under him at once (M7)
  await turnTo(page, 820, 1180);
  await link(page, EIGHT[1]).focus();
  await during(page, 0);
  for (const [direction, i] of [
    ['up', 3],
    ['up', 5],
    ['up', 7],
    ['left', 6],
    ['down', 4],
  ]) {
    await walk.down(direction); // the clock stands still
    await expectSeen(EIGHT[i], `${direction} to ${i + 1}`);
    await walk.up(direction);
  }
  expect((await during(page, 500)).frames).toBe(0);
});

// ---------- 10. what happens around him ----------

test('10, L9: new progress, another player, the evening, a turned screen: the same game, wholly on the screen, the same control', async ({
  page,
  isMobile,
}) => {
  if (isMobile) await page.setViewportSize({ width: 820, height: 1180 });
  await routeGames(page, { add: { library: 4 } });
  await school(page, { spot: 'library', time: '2026-10-20T19:58:00+02:00' });
  await mistakes(page, more(2), 2);
  await enter(page, isMobile);
  const control = isMobile ? 'play' : 'review'; // with the walking buttons 🔁 is a button of its own
  await link(page, more(2), control).focus();
  const same = async (why, due) => {
    await expectAt(page, more(2), { control, why });
    await expectWhole(page, more(2));
    await expect(link(page, more(2), 'review'), why).toHaveText(due);
    if (isMobile) await expect(review(page), why).toHaveText(due);
  };
  await same('at first', '2');

  await mistakes(page, more(2), 5);
  await page.evaluate(() => KF.finishGame('goalkeeper', { score: 3, max: 10 }));
  await page.clock.runFor(100);
  await same('new progress', '5');

  await page.evaluate(() => KF.auth.login(1, '1234'));
  await page.clock.runFor(100);
  await expect(hud(page, 'profile')).toHaveAttribute('aria-label', /Тестовий/);
  await same('another player', '5');

  const look = () =>
    room(page)
      .locator('.school-backdrop')
      .evaluate((canvas) => canvas.toDataURL());
  const day = await look();
  await page.clock.runFor(125_000);
  expect(await look(), 'it is evening').not.toBe(day);
  await same('the evening', '5');

  await turnTo(page, 1180, 820);
  await same('a turned screen', '5');

  if (!isMobile) return;
  // M7: turned in the middle of the ladder he stands at the game he was going to
  await turnTo(page, 820, 1180);
  const walk = await arrowsOf(page, isMobile);
  await walk.down('up');
  await page.clock.runFor(700);
  await expect(me(page)).toHaveAttribute('data-climb', 'yes');
  await walk.up('up');
  await turnTo(page, 1180, 820);
  await expectAt(page, more(4), { why: 'turned on the ladder' });
  await expectWhole(page, more(4));
});

for (const what of ['a dialog', 'a hidden tab'])
  test(`10: ${what} stops him at once; a new press works afterwards`, { tag: '@laptop' }, async ({ page, isMobile }) => {
    await libraryOf(page, isMobile);
    const walk = await arrowsOf(page, isMobile);
    const cover = (on) =>
      page.evaluate(
        ([isDialog, isOn]) => {
          const dialog = document.getElementById('ask-dialog');
          if (isDialog) return isOn ? dialog.showModal() : dialog.close();
          Object.defineProperty(document, 'hidden', { configurable: true, get: () => isOn });
          Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (isOn ? 'hidden' : 'visible') });
          return void document.dispatchEvent(new Event('visibilitychange'));
        },
        [what === 'a dialog', on],
      );
    const { x: from } = await now(page);
    await walk.down('right');
    await page.clock.runFor(150);
    await cover(true);
    const { x } = await now(page);
    expect(x, 'he walks').toBeGreaterThan(from);
    await page.clock.runFor(50); // the frame that was asked for already
    await during(page, 0);
    await walk.again('right');
    expect((await now(page)).x, 'covered').toBe(x);
    expect((await during(page, 500)).frames).toBe(0);
    await walk.up('right');
    await cover(false);
    await page.clock.runFor(500);
    await expect(room(page)).toBeVisible();
    const before = LIBRARY.indexOf((await now(page)).here[0]);
    await walk.press('right');
    await expectAt(page, LIBRARY[before + 1]);
  });

// ---------- 11. nothing is covered ----------

/** What is wrong on the screen with him at the selected game. */
const problems = (page) =>
  page.evaluate(() => {
    const roomEl = document.querySelector('.school-room');
    const isCompact = document.querySelector('.school').matches('.is-compact');
    const bad = [];
    const box = (name, el, owner = el) => {
      const { left: l, top: t, right: r, bottom: b } = el.getBoundingClientRect();
      return { name, el, owner, l, t, r, b };
    };
    const all = (selector, name) =>
      [...document.querySelectorAll(selector)]
        .filter((el) => el.checkVisibility({ visibilityProperty: true }))
        .map((el) => box(name(el), el, el.closest('.school-game') || el));
    const nameOf = (el) => {
      const name = (el.getAttribute('aria-label') || el.textContent).trim().slice(0, 40);
      return el.matches('.school-room-review') && name ? 'the button 🔁 over «play»' : name;
    };
    const controls = [
      ...all('.school-room a, .school-room button:not(.is-off)', nameOf),
      ...all('.kf-pad [data-pad]', (el) => el.dataset.pad),
    ];
    const plates = all('.school-title, .school-room-head .school-coins', (el) => `«${el.textContent.trim()}»`);
    const games = all('.school-game canvas, .school-card', (el) => `the card ${el.closest('.school-game').dataset.slug}`);
    const isOver = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
    // of a room that scrolls only his game has to be on the screen and free
    const axis = roomEl.dataset.scrolls;
    const own = document.querySelector('.school-game.is-here');
    const isNear = ({ el }) => !axis || !el.closest('.school-game') || own.contains(el);
    const things = [...controls, ...plates, ...games].filter(isNear);
    // up and down lie over the ladder and are a little wider than the gap between the cards of a phone: up to 12 px of a card's corner
    const isOnLadder = ({ el }) => el.matches('.school-room-more:is([data-way="up"], [data-way="down"])');
    const overlap = (a, b) =>
      isOver(a, b) && !((isOnLadder(a) || isOnLadder(b)) && (a.owner === own || b.owner === own) && Math.min(a.r - b.l, b.r - a.l) <= 12);
    things.forEach((a, i) => {
      if (a.l < -0.5 || a.t < -0.5 || a.r > innerWidth + 0.5 || a.b > innerHeight + 0.5) bad.push(`${a.name} is off the screen`);
      for (const b of things.slice(i + 1)) if (a.owner !== b.owner && overlap(a, b)) bad.push(`${a.name} over ${b.name}`);
    });
    for (const { name, el, l, t, r, b } of controls) {
      if (!name) bad.push(`no name: ${el.outerHTML.slice(0, 80)}`);
      if (r - l < 47.99 || b - t < 47.99) bad.push(`${name}: ${r - l} × ${b - t}`);
      if (!isNear({ el })) continue;
      const hit = document.elementFromPoint((l + r) / 2, (t + b) / 2);
      // the card of a phone is one big button, its own 🔁 may lie in the middle of it
      const isOwn = isCompact && el.dataset.focus === 'play' && el.closest('.school-game')?.contains(hit);
      if (!el.contains(hit) && !isOwn) bad.push(`${name} is under ${hit?.outerHTML.slice(0, 60)}`);
    }
    const him = window.__room.him();
    const titles = all('.school-game h3', (el) => `the title ${el.textContent}`);
    if (titles.length !== document.querySelectorAll('.school-game').length) bad.push(`${titles.length} titles`);
    // the card of a phone is one button: his hair may touch its lower edge, not its title
    const inTheWay = controls.filter(({ el }) => !(isCompact && el.closest('.school-games')));
    for (const thing of [...inTheWay, ...plates, ...titles]) if (overlap(him, thing)) bad.push(`he stands over ${thing.name}`);
    for (const { name, el } of titles) {
      const letters = Number.parseFloat(getComputedStyle(el).fontSize);
      if (letters < 13) bad.push(`${name} is too small to read`);
      // tight lines stick out 1–2 px, a lost line is much more
      if (el.scrollHeight > el.clientHeight + letters / 2 || el.scrollWidth > el.clientWidth + 1) bad.push(`${name} is cut`);
    }
    for (const { name, el } of all('.school-card, .school-game a', (one) => `the inside of ${nameOf(one)}`))
      if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) bad.push(`${name} is cut`);
    // the first games are on the lowest floor, from the left to the right; the ladder is between the cards and leads past none of them
    const cards = window.__room.cards();
    const isTall = window.__room.isTall();
    const floors = isTall ? Math.ceil(cards.length / 2) : 1;
    if (roomEl.dataset.floors !== String(floors)) bad.push(`${roomEl.dataset.floors} floors, not ${floors}`);
    cards.forEach((card, i) => {
      const isFirst = isTall ? i % 2 === 0 : !i;
      const before = cards[i - 1];
      if (!isFirst && (before.right > card.left || Math.abs(before.top - card.top) > 6)) bad.push(`game ${i + 1} is not right of ${i}`);
      const under = cards[i - 2];
      if (isFirst && i && (card.bottom > under.top || Math.abs(card.left - under.left) > 6))
        bad.push(`game ${i + 1} is not above ${i - 1}`);
    });
    // a button at an edge exactly while a game is cut there (a few px are no matter)
    for (const way of ['left', 'right', 'up', 'down']) {
      const cut = Math.max(...cards.map(({ out }) => out[way]));
      const button = document.querySelector(`.school-room-more[data-way="${way}"]`); // not in the page at all while nothing is hidden there
      const isShown = !!button;
      if (button && !button.checkVisibility()) bad.push(`the button ${way} is in the page, but not seen`);
      if (isShown && (cut <= 0 || !axis)) bad.push(`the button ${way} leads nowhere`);
      if (!isShown && axis && cut > 12) bad.push(`no button ${way}, a game is cut by ${Math.round(cut)}`);
    }
    if (axis === 'y') {
      const free = window.__room.free();
      const deck = document.querySelector('.school-room-deck').getBoundingClientRect().top;
      const pad = document.querySelector('.kf-pad');
      if (pad && deck > free.b + 10) bad.push(`the strip of the buttons begins ${deck - free.b} px under their upper edge`);
      const whole = Array.from({ length: floors }, (_, row) => cards.slice(row * 2, row * 2 + 2).every(({ cut }) => cut <= 1));
      if (!whole[cards.findIndex(({ el }) => el === own) >> 1]) bad.push('his floor is not whole');
      if (whole.filter(Boolean).length < 2) bad.push(`${whole.filter(Boolean).length} whole floors`);
      // the header and the strip of the walking buttons stay: no card can be seen or pressed there
      for (let x = 4; x < innerWidth; x += 12)
        for (let y = 2; y < innerHeight; y += 6)
          if ((y < free.t || y > deck) && document.elementsFromPoint(x, y).some((el) => el.closest('.school-game')))
            bad.push(`a card behind the ${y < free.t ? 'header' : 'walking buttons'}`);
    }
    if (him.l < 0 || him.t < 0 || him.r > innerWidth || him.b > innerHeight) bad.push('he is off the screen');
    for (const el of [document.documentElement, roomEl.querySelector('.school-games'), roomEl.querySelector('.school-room-view')]) {
      const isView = el.matches('.school-room-view');
      const [isWide, isHigh] = [el.scrollWidth > el.clientWidth + 1, el.scrollHeight > el.clientHeight + 1];
      if (isWide !== (isView && axis === 'x') || isHigh !== (isView && axis === 'y')) bad.push(`${el.className || 'the page'} scrolls`);
    }
    return [...new Set(bad)];
  });

/** Games in a room → the room. In Spanish the library has one game less: it gets new ones. */
const SIZES = [
  ['ark', 1],
  ['globe', 2],
  ['english', 3],
  ['library', 4],
  ['library', 10],
];
for (const [width, height, touch] of [
  // phones as they are with the bars of the browser (M9)
  [815, 240, true],
  [740, 260, true],
  [667, 300, true],
  [844, 390, true],
  [740, 360, true],
  [392, 685, true],
  [390, 844, true],
  [360, 560, true],
  [360, 640, true],
  [768, 1024, true],
  [820, 1180, true],
  [1180, 820, true],
  [1366, 657, false],
  [1280, 650, false],
])
  test(`11, M9: ${width}x${height}: rooms of 1, 2, 3, 4 and 10 games, uk and es: nothing covered, nothing cut, 48 px`, async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile !== touch, 'the other kind of screen');
    test.slow(); // two languages, ten rooms, he goes to every game
    await page.setViewportSize({ width, height });
    /** Every problem once, with the first place and how often. */
    const bad = new Map();
    let isInstalled = false;
    for (const lang of ['uk', 'es']) {
      const own = lang === 'es' ? 3 : 4;
      await routeGames(page, { add: { library: 4 - own } });
      if (isInstalled) {
        await page.goto(`/?parent&lang=${lang}`);
        await ready(page);
      } else await school(page, { lang, motion: false });
      isInstalled = true;
      const check = async (name) => {
        const slugs = await room(page)
          .locator('.school-game')
          .evaluateAll((cards) => cards.map((c) => c.dataset.slug));
        for (const slug of slugs) {
          await link(page, slug).evaluate((a) => a.focus({ preventScroll: true })); // the camera of the room, not the browser's own
          expect((await now(page)).here).toEqual([slug]);
          if (await room(page).getAttribute('data-scrolls')) await settled(page); // the edge buttons hear of the scroll a frame later
          for (const what of await problems(page)) {
            const places = bad.get(what) || [];
            bad.set(what, [...places, `${lang} ${name} at ${slug}`]);
          }
        }
        if (lang === 'es') await expectNoCyrillic(page, name);
      };
      for (const [id, count] of SIZES) {
        if (count === 10) {
          await routeGames(page, { add: { library: 10 - own } });
          await page.reload();
          await ready(page);
        }
        // as full as it gets: records and 🔁 everywhere
        await page.evaluate(() => {
          for (const { slug, reviewRound } of KF.siteGames()) {
            KF.finishGame(slug, { score: 7, max: 10 });
            if (reviewRound) for (let i = 0; i < 12; i++) KF.mistake(slug, `t/${i}`, 'w');
          }
        });
        await page.clock.runFor(100);
        await door(page, id)[touch ? 'tap' : 'click']();
        await expect(room(page).locator('.school-game')).toHaveCount(count);
        await check(`${count} games`);
        await page.keyboard.press('Escape');
        await expect(room(page)).toHaveCount(0);
      }
    }
    const list = [...bad].map(([what, places]) => `${what}: ${places.length} times, first ${places[0]}`);
    expect(list.slice(0, 25), `${list.length} different problems`).toEqual([]);
  });

// ---------- 3. a game that is only announced ----------

test('3, 6: a «soon» game: he can stand there, no action button, Enter does nothing', { tag: '@laptop' }, async ({ page, isMobile }) => {
  await routeGames(page, { statuses: { 'lengua-poemas': 'soon' } });
  await libraryOf(page, isMobile);
  await catchOpens(page);
  const walk = await arrowsOf(page, isMobile);
  await walk.press('right');
  const expectAtSoon = async () => {
    const { here, x, stand } = await now(page);
    expect(here).toEqual(['lengua-poemas']);
    expect(Math.abs(x - stand)).toBeLessThanOrEqual(2);
  };
  await expectAtSoon();
  const { width, height } = page.viewportSize();
  await turnTo(page, height, width); // no link holds the focus here: he has to remember the place himself (10)
  await expectAtSoon();
  await turnTo(page, width, height);
  expect(await page.evaluate(() => !!document.activeElement.closest('.school-room')), 'the focus stays in the room').toBe(true);
  if (isMobile) await expect(action(page)).toBeHidden();
  await page.keyboard.press('Enter');
  await page.clock.runFor(500);
  expect(await opens(page)).toEqual([]);
  await expect(room(page)).toBeVisible();
  await walk.press('right');
  await expectAt(page, LIBRARY[2]);
  if (isMobile) await expect(action(page)).toBeVisible();
});

// ---------- 2. sounds ----------

test('2: winter: one door, then steps on the floor, although the stadium stands in the snow', { tag: '@laptop' }, async ({
  page,
  isMobile,
}) => {
  await school(page, { spot: 'stadium', time: '2026-12-20T12:00:00+01:00' });
  const walk = await arrowsOf(page, isMobile);
  await during(page, 0);
  await enter(page, isMobile);
  await walk.down('right');
  await page.clock.runFor(1200);
  await walk.up('right');
  await page.clock.runFor(1500);
  const heard = await seen(page);
  expect(doors(heard)).toHaveLength(1);
  expect(steps(heard).length).toBeGreaterThan(2);
  expect([...new Set(steps(heard).map(({ ground }) => ground))]).toEqual(['floor']);
  await expectNoFrames(page, 'he stands');
  expect((await seen(page)).sounds, 'he stands').toEqual([]);
});
