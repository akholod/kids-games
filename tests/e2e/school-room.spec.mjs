// An open room of the school and the pupil who walks in it (home/room.js, home/school.js). Expected values: .pi/plan-room-mobile.md
// (KG-23: phones, floors, the ladder; «M3» in a title = its point 3) and .pi/plan-room-walk.md (KG-21; a bare number = its point).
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
const pageButton = (page, name) => room(page).locator(`.school-pager [data-focus="${name}"]`);
const part = (page) => room(page).locator('.school-page');
const review = (page) => page.locator('#school .school-room-review');
const me = (page) => room(page).locator('.school-me');
/** Two floors with a ladder: a standing screen and more than two games in the part. */
const isTwoFloors = (page, count = 4) => {
  const { width, height } = page.viewportSize();
  return height > width && count > 2;
};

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

/** The same arrows for both projects. `again` = a held key repeats itself; a finger just stays. */
const arrowsOf = async (page, isMobile) => {
  const key = (direction) => `Arrow${direction[0].toUpperCase()}${direction.slice(1)}`;
  const fingers = isMobile ? await fingersOf(page) : null;
  const walk = {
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
    async press(direction) {
      await walk.down(direction);
      await page.clock.runFor(50);
      await walk.up(direction);
      await page.clock.runFor(2500);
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
    const feet = box.top / scale + 43;
    return {
      here: cards.map((c) => c.dataset.slug),
      focus: `${active.closest('[data-slug]')?.dataset.slug} ${active.dataset.focus}`,
      row: Number(pupil.dataset.row),
      x: Number(pupil.dataset.x),
      isClimbing: pupil.dataset.climb === 'yes',
      drawn: box.left / scale + 17, // his feet in the picture
      feet,
      stand: card && (card.left + card.right) / 2 / scale,
      under: card && feet - card.bottom / scale,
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

  test('3: Tab goes through every control, stays inside, and he is at the card it comes to', async ({ page, isMobile }) => {
    await routeGames(page, { add: { library: 2 } });
    await school(page, { spot: 'library' });
    await mistakes(page, LIBRARY[1], 2);
    await enter(page, isMobile);
    const controls = room(page).locator('a, button').filter({ visible: true });
    await expect(controls).toHaveCount(1 + 4 + 1 + 1); // «Назад», four games, 🔁, the next part
    const focused = () => controls.evaluateAll((all) => all.indexOf(document.activeElement));
    const start = await focused();
    expect(start).toBe(1);
    for (const [press, way] of [
      ['Tab', 1],
      ['Shift+Tab', -1],
    ])
      for (let i = 1; i <= 7; i++) {
        await page.keyboard.press(press);
        expect(await focused(), `${press} ${i}`).toBe((start + way * i + 7) % 7);
        const [slug, control] = (await now(page)).focus.split(' ');
        if (slug !== 'undefined') await expectAt(page, slug, { control });
      }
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

// ---------- 2. the parts of a room ----------

test('2, 8: over the end of a part he comes into the next one from the other side; the page buttons work', async ({ page, isMobile }) => {
  await routeGames(page, { add: { library: 6 } });
  await libraryOf(page, isMobile);
  const walk = await arrowsOf(page, isMobile);
  /** Holds an arrow until another part has come; returns where he is there. */
  const over = async (direction, to) => {
    await walk.down(direction);
    for (let i = 0; i < 100 && (await part(page).textContent()) !== to; i++) await page.clock.runFor(32);
    await expect(part(page)).toHaveText(to);
    const { x, row } = await now(page);
    await walk.up(direction);
    await page.clock.runFor(2500);
    return { x, row };
  };
  const standsAt = async () => (await now(page)).x;
  // he stays on his floor: with a ladder the fourth game is upstairs, and so is the third one of the next part (M5)
  const [floor, next] = isTwoFloors(page) ? [1, more(3)] : [0, more(1)];

  await expect(part(page)).toHaveText('1 з 3');
  await link(page, LIBRARY[3]).focus();
  const fromLeft = await over('right', '2 з 3');
  await expectAt(page, next);
  expect(fromLeft.row).toBe(floor);
  expect(fromLeft.x, 'from the left end').toBeLessThan(await standsAt());

  const fromRight = await over('left', '1 з 3');
  await expectAt(page, LIBRARY[3]);
  expect(fromRight.row, 'the same floor').toBe(floor);
  expect(fromRight.x, 'from the right end').toBeGreaterThan(await standsAt());

  await walk.press('right');
  await expectAt(page, next, { why: 'a short press leads over the end too' });
  await walk.down('right');
  await page.clock.runFor(9000);
  await expect(part(page), 'held: on through the parts').toHaveText('3 з 3');
  await expectNoFrames(page, 'the end of the last part');
  await walk.up('right');
  await page.clock.runFor(2500);
  await expectAt(page, more(6));

  for (const [button, to, first] of [
    ['back', '2 з 3', more(1)],
    ['play', '3 з 3', more(5)],
  ]) {
    await pageButton(page, button)[isMobile ? 'tap' : 'click']();
    await expect(part(page)).toHaveText(to);
    await expectAt(page, first, { why: `the page button to ${to}` });
  }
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

test('9: reduced motion: one press = the next game at once, over the parts too, without a frame', { tag: '@laptop' }, async ({
  page,
  isMobile,
}) => {
  await routeGames(page, { add: { library: 1 } });
  await libraryOf(page, isMobile, { motion: false });
  const walk = await arrowsOf(page, isMobile);
  await during(page, 0);
  for (const slug of [...LIBRARY.slice(1), more(1)]) {
    await walk.down('right'); // the clock stands still
    await expectAt(page, slug);
    await walk.again('right', 300);
    await expectAt(page, slug, { why: `${slug}: held` });
    await walk.up('right');
  }
  await walk.down('left');
  await expectAt(page, LIBRARY[3]);
  await walk.up('left');
  expect((await during(page, 500)).frames).toBe(0);

  // two floors: at the game over or under him at once (M7)
  await turnTo(page, 820, 1180);
  await during(page, 0);
  for (const [direction, slug] of [
    ['down', LIBRARY[1]],
    ['up', LIBRARY[3]],
    ['left', LIBRARY[2]],
  ]) {
    await walk.down(direction); // the clock stands still
    await expectAt(page, slug, { why: `${direction} to ${slug}` });
    await walk.up(direction);
  }
  expect((await during(page, 500)).frames).toBe(0);
});

// ---------- 10. what happens around him ----------

test('10: new progress, another player, the evening, a turned screen: same part, same game, same control', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 820, height: 1180 });
  await routeGames(page, { add: { library: 6 } });
  await school(page, { spot: 'library', time: '2026-10-20T19:58:00+02:00' });
  await mistakes(page, more(2), 2);
  await enter(page, isMobile);
  await pageButton(page, 'play')[isMobile ? 'tap' : 'click']();
  const control = isMobile ? 'play' : 'review'; // with the walking buttons 🔁 is a button of its own
  await link(page, more(2), control).focus();
  const same = async (why, due) => {
    await expect(part(page), why).toHaveText('2 з 3');
    await expectAt(page, more(2), { control, why });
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
    const map = document.querySelector('.school-scene > canvas');
    const scale = Number.parseFloat(map.style.width) / map.width;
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
    const plates = all('.school-title, .school-room-head .school-coins, .school-page', (el) => `«${el.textContent.trim()}»`);
    const games = all('.school-game canvas, .school-card', (el) => `the card ${el.closest('.school-game').dataset.slug}`);
    const overlap = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
    const things = [...controls, ...plates, ...games];
    things.forEach((a, i) => {
      if (a.l < -0.5 || a.t < -0.5 || a.r > innerWidth + 0.5 || a.b > innerHeight + 0.5) bad.push(`${a.name} is off the screen`);
      for (const b of things.slice(i + 1)) if (a.owner !== b.owner && overlap(a, b)) bad.push(`${a.name} over ${b.name}`);
    });
    for (const { name, el, l, t, r, b } of controls) {
      if (!name) bad.push(`no name: ${el.outerHTML.slice(0, 80)}`);
      if (r - l < 47.99 || b - t < 47.99) bad.push(`${name}: ${r - l} × ${b - t}`);
      const hit = document.elementFromPoint((l + r) / 2, (t + b) / 2);
      // the card of a phone is one big button, its own 🔁 may lie in the middle of it
      const isOwn = isCompact && el.dataset.focus === 'play' && el.closest('.school-game')?.contains(hit);
      if (!el.contains(hit) && !isOwn) bad.push(`${name} is under ${hit?.outerHTML.slice(0, 60)}`);
    }
    // his body: 30 px up from his feet, 8 to each side
    const { left, top } = document.querySelector('.school-me').getBoundingClientRect();
    const him = { l: left + 9 * scale, r: left + 25 * scale, t: top + 13 * scale, b: top + 43 * scale };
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
    const cards = [...document.querySelectorAll('.school-game')].map((el) => el.getBoundingClientRect());
    const isTall = innerHeight > innerWidth;
    const floors = isTall && cards.length > 2 ? 2 : 1;
    if (roomEl.dataset.floors !== String(floors)) bad.push(`${roomEl.dataset.floors} floors, not ${floors}`);
    cards.forEach((card, i) => {
      const before = cards[i - 1];
      const isUpstairs = floors === 2 && i === 2;
      if (i && !isUpstairs && (before.right > card.left || Math.abs(before.top - card.top) > 6))
        bad.push(`game ${i + 1} is not right of ${i}`);
      if (isUpstairs && (card.bottom > cards[0].top || Math.abs(card.left - cards[0].left) > 6)) bad.push('game 3 is not above game 1');
    });
    if (him.l < 0 || him.t < 0 || him.r > innerWidth || him.b > innerHeight) bad.push('he is off the screen');
    for (const el of [document.documentElement, roomEl.querySelector('.school-games')])
      if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) bad.push(`${el.className || 'the page'} scrolls`);
    return bad;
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
  test(`11, M9: ${width}x${height}: rooms of 1, 2, 3, 4 and 10 games, uk and es: nothing covered, nothing cut, no scroll, 48 px`, async ({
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
          await link(page, slug).evaluate((a) => a.focus());
          expect((await now(page)).here).toEqual([slug]);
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
        await expect(room(page).locator('.school-game')).toHaveCount(Math.min(4, count));
        // of ten games the second part: it has both page buttons
        if (count === 10) await pageButton(page, 'play')[touch ? 'tap' : 'click']();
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
