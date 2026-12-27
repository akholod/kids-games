// KG-21: the pupil walks inside an open room of the school (home/room.js, home/school.js). Expected values: .pi/plan-room-walk.md;
// the numbers in the titles are its points. The rules of walking themselves are unit tests (tests/unit/room-walk.test.mjs).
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
} from './school-helpers.mjs';

test.use({ home: 'school', timezoneId: 'Europe/Madrid' });

const LIBRARY = ['lengua-mundo', 'lengua-poemas', 'chytanka', 'dictado'];
const more = (i) => `new-library-${i}`; // routeGames
const link = (page, slug, control = 'play') => room(page).locator(`[data-slug="${slug}"] [data-focus="${control}"]`);
const pageButton = (page, name) => room(page).locator(`.school-pager [data-focus="${name}"]`);
const part = (page) => room(page).locator('.school-page');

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

/** What is selected, where he is, and where he should stand at that game: under its middle, on a phone beside its picture. */
const now = (page) =>
  page.evaluate(() => {
    const map = document.querySelector('.school-scene > canvas');
    const scale = Number.parseFloat(map.style.width) / map.width;
    const cards = [...document.querySelectorAll('.school-game.is-here')];
    const me = document.querySelector('.school-me');
    const active = document.activeElement;
    const card = cards[0]?.getBoundingClientRect();
    const left = document.querySelector('.school').matches('.is-compact')
      ? cards[0]?.firstElementChild.getBoundingClientRect().right
      : card?.left;
    return {
      here: cards.map((c) => c.dataset.slug),
      focus: `${active.closest('[data-slug]')?.dataset.slug} ${active.dataset.focus}`,
      row: Number(me.dataset.row),
      x: Number(me.dataset.x),
      drawn: me.getBoundingClientRect().left / scale + 17, // his feet in the picture
      stand: card && (left + card.right) / 2 / scale,
    };
  });
const expectAt = async (page, slug, { control = 'play', why = slug } = {}) => {
  const { here, focus, x, drawn, stand } = await now(page);
  expect({ here, focus }, why).toEqual({ here: [slug], focus: `${slug} ${control}` });
  expect(Math.abs(x - stand), `${why}: he stands at ${x}, the game at ${stand}`).toBeLessThanOrEqual(2);
  expect(Math.abs(drawn - x), `${why}: drawn at ${drawn}, not ${x}`).toBeLessThanOrEqual(1);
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
      window.__opens.push(a.getAttribute('href'));
    });
  });
const opens = (page) => page.evaluate(() => window.__opens);
const mistakes = async (page, slug, count) => {
  await page.evaluate(([s, n]) => Array.from({ length: n }, (_, i) => KF.mistake(s, `t/${i}`, 'w')), [slug, count]);
  await page.clock.runFor(50);
};

/** Another size of the screen; ends when the school has been built for it. */
const turnTo = async (page, width, height) => {
  const map = page.locator('.school-scene > canvas');
  await page.setViewportSize({ width, height });
  await expect(async () => {
    await page.clock.runFor(100); // the school waits a moment after a new size
    expect(Math.abs((await map.evaluate((canvas) => Number.parseFloat(canvas.style.width))) - width)).toBeLessThan(6);
  }).toPass({ timeout: 5000 });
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
    const controls = room(page).locator('a, button');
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

const TOUCH = { 'standing tablet': [820, 1180], 'lying tablet': [1180, 820], 'standing phone': [390, 844], 'lying phone': [844, 390] };

test.describe('touch: the walking buttons', () => {
  test.skip(({ isMobile }) => !isMobile, 'a touch screen');

  for (const [name, [width, height]] of Object.entries(TOUCH)) {
    const twoRows = height > width;
    test(`2, 5, 6, 7: ${name}: the same buttons in the same place, they walk him${twoRows ? ' from row to row' : ''}, the action button opens`, async ({
      page,
      isMobile,
    }) => {
      await page.setViewportSize({ width, height });
      await school(page, { spot: 'library' });
      const pad = page.locator('.kf-pad');
      const place = async () => {
        const { x, y, width: w, height: h } = await action(page).boundingBox();
        return { pad: await pad.boundingBox(), action: [x + w, y + h].map(Math.round) }; // the button is as wide as its word
      };
      for (const part of [pad, action(page)]) await part.evaluate((el) => (el.dataset.same = 'yes'));
      await expect(action(page)).toHaveText('Зайти');
      const onTheMap = await place();
      await enter(page, isMobile);
      expect(await place()).toEqual(onTheMap);
      for (const part of [pad, action(page)]) await expect(part).toHaveAttribute('data-same', 'yes');
      await expect(action(page)).toHaveText('Грати');

      const walk = await arrowsOf(page, isMobile);
      await expectAt(page, LIBRARY[0]);
      for (const [i, slug] of LIBRARY.entries()) {
        if (i) await walk.press('right');
        await expectAt(page, slug);
        expect((await now(page)).row, slug).toBe(twoRows ? i >> 1 : 0);
      }
      await expectNoFrames(page, 'he stands');
      if (twoRows) {
        for (const [direction, slug, row] of [
          ['up', LIBRARY[1], 0],
          ['up', LIBRARY[1], 0], // the wall
          ['down', LIBRARY[3], 1],
          ['left', LIBRARY[2], 1],
          ['left', LIBRARY[1], 0],
        ]) {
          await walk.press(direction);
          await expectAt(page, slug, { why: `${direction} to ${slug}` });
          expect((await now(page)).row).toBe(row);
        }
        // one press = one row, however long
        await walk.press('up');
        await walk.down('down');
        await page.clock.runFor(1500);
        expect((await now(page)).row).toBe(1);
        await walk.up('down');
        await expect(room(page)).toBeVisible();
      }

      // a second finger while an arrow is held: the game he is at, once
      await link(page, LIBRARY[0]).evaluate((a) => a.focus());
      await catchOpens(page);
      await walk.down('right');
      await page.clock.runFor(200);
      const [slug] = (await now(page)).here;
      await walk.fingers.down(2, action(page));
      await walk.fingers.up(2);
      await walk.up('right');
      await page.clock.runFor(1000);
      expect(await opens(page)).toEqual([`games/${slug}/`]);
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

  await expect(part(page)).toHaveText('1 з 3');
  await link(page, LIBRARY[3]).focus();
  const fromLeft = await over('right', '2 з 3');
  await expectAt(page, more(1));
  expect(fromLeft.row).toBe(0);
  expect(fromLeft.x, 'from the left end').toBeLessThan(await standsAt());

  const fromRight = await over('left', '1 з 3');
  await expectAt(page, LIBRARY[3]);
  expect(fromRight.row, 'the lowest row').toBe((await now(page)).row);
  expect(fromRight.x, 'from the right end').toBeGreaterThan(await standsAt());

  await walk.press('right');
  await expectAt(page, more(1), { why: 'a short press leads over the end too' });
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

test('4, 5: ↑ selects 🔁, ↓ and ← → go back to «play»; the action button (Enter) opens the review', async ({ page, isMobile }) => {
  await school(page, { spot: 'library' });
  await mistakes(page, LIBRARY[0], 3);
  await enter(page, isMobile);
  const walk = await arrowsOf(page, isMobile);
  const expectAction = async (text) => {
    if (isMobile) await expect(action(page)).toHaveText(text);
  };
  await expectAt(page, LIBRARY[0]);
  await expectAction('Грати');
  for (const [away, slug] of [
    ['down', LIBRARY[0]],
    ['right', LIBRARY[1]],
  ]) {
    await walk.press('up');
    await expectAt(page, LIBRARY[0], { control: 'review' });
    await expectAction('3');
    if (isMobile) await expect(action(page)).toHaveAccessibleName(/Повторити: 3/);
    await walk.press(away);
    await expectAt(page, slug);
    await expectAction('Грати');
  }
  await walk.press('left');
  // one press = one action: ↓ that stays down leads from 🔁 to «play», not on and out of the room
  await walk.press('up');
  await walk.down('down');
  await walk.again('down', 500);
  await expectAt(page, LIBRARY[0], { why: '↓ is held' });
  await walk.up('down');
  await walk.press('up');
  if (isMobile) await action(page).tap();
  else await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/games\/lengua-mundo\/\?fallos$/);
});

// ---------- 5. in and out ----------

/** He stands near the stairs of the map, so ↓ and ← both lead somewhere there. */
const NEAR_STAIRS = { spot: 'library', across: 0.95 };

for (const [held, how] of [
  ['down', '↓ from the lowest row'],
  ['left', 'Esc while ← is held'],
])
  test(`5: ${how} leads out; the arrow that is still held does not walk him on the map`, async ({ page, isMobile }) => {
    await libraryOf(page, isMobile, NEAR_STAIRS);
    const walk = await arrowsOf(page, isMobile);
    const from = await feet(page);
    await link(page, LIBRARY[3]).focus(); // the lowest row on every screen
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

test('8: a press on another card, on its picture or on 🔁 opens it at once', async ({ page, isMobile }) => {
  await school(page, { spot: 'library' });
  await mistakes(page, LIBRARY[1], 2);
  await enter(page, isMobile);
  await catchOpens(page);
  const pressOn = async (locator) => {
    const { x, y, width, height } = await locator.boundingBox();
    const at = [x + width / 2, y + height / 2];
    await (isMobile ? page.touchscreen.tap(...at) : page.mouse.click(...at));
  };
  await pressOn(room(page).locator(`[data-slug="${LIBRARY[3]}"] h3`));
  await pressOn(room(page).locator(`[data-slug="${LIBRARY[2]}"] > canvas`));
  await pressOn(link(page, LIBRARY[1], 'review')); // the clock has stood still all the time
  expect(await opens(page)).toEqual(['games/dictado/', 'games/chytanka/', 'games/lengua-poemas/?fallos']);
});

// ---------- 9. reduced motion ----------

test('9: reduced motion: one press = the next game at once, over the parts too, without a frame', async ({ page, isMobile }) => {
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
});

// ---------- 10. what happens around him ----------

test('10: new progress, another player, the evening, a turned screen: same part, same game, same control', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 820, height: 1180 });
  await routeGames(page, { add: { library: 6 } });
  await school(page, { spot: 'library', time: '2026-10-20T19:58:00+02:00' });
  await mistakes(page, more(2), 2);
  await enter(page, isMobile);
  await pageButton(page, 'play')[isMobile ? 'tap' : 'click']();
  await link(page, more(2), 'review').focus();
  const same = async (why, due) => {
    await expect(part(page), why).toHaveText('2 з 3');
    await expectAt(page, more(2), { control: 'review', why });
    await expect(link(page, more(2), 'review'), why).toHaveText(due);
    if (isMobile) await expect(action(page), why).toHaveText(due);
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
});

for (const what of ['a dialog', 'a hidden tab'])
  test(`10: ${what} stops him at once; a new press works afterwards`, async ({ page, isMobile }) => {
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
    const map = document.querySelector('.school-scene > canvas');
    const scale = Number.parseFloat(map.style.width) / map.width;
    const bad = [];
    const box = (name, el, owner = el) => {
      const { left: l, top: t, right: r, bottom: b } = el.getBoundingClientRect();
      return { name, el, owner, l, t, r, b };
    };
    const all = (selector, name) =>
      [...document.querySelectorAll(selector)].map((el) => box(name(el), el, el.closest('.school-game') || el));
    const nameOf = (el) => (el.getAttribute('aria-label') || el.textContent).trim().slice(0, 40);
    const controls = [
      ...all('.school-room a, .school-room button:not(.is-off)', nameOf),
      ...all('.kf-pad [data-pad]', (el) => el.dataset.pad),
    ];
    const plates = all('.school-title, .school-room-head .school-coins, .school-page', (el) => `«${el.textContent.trim()}»`);
    const games = all('.school-game > canvas, .school-card', (el) => `the card ${el.closest('.school-game').dataset.slug}`);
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
      if (!el.contains(hit)) bad.push(`${name} is under ${hit?.outerHTML.slice(0, 60)}`);
    }
    // his body: 30 px up from his feet, 8 to each side
    const { left, top } = document.querySelector('.school-me').getBoundingClientRect();
    const him = { l: left + 9 * scale, r: left + 25 * scale, t: top + 13 * scale, b: top + 43 * scale };
    const titles = all('.school-card h3', (el) => `the title ${el.textContent}`);
    for (const thing of [...controls, ...plates, ...titles]) if (overlap(him, thing)) bad.push(`he stands over ${thing.name}`);
    if (him.l < 0 || him.t < 0 || him.r > innerWidth || him.b > innerHeight) bad.push('he is off the screen');
    for (const el of [document.documentElement, roomEl.querySelector('.school-games')])
      if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) bad.push(`${el.className || 'the page'} scrolls`);
    return bad;
  });

/** Games in a room → the room and how many new ones it needs. In Spanish the library has one game less. */
const SIZES = [
  ['ark', 1],
  ['globe', 2],
  ['library', 4],
  ['library', 10],
];
for (const [width, height, touch] of [
  [360, 640, true],
  [390, 844, true],
  [844, 390, true],
  [768, 1024, true],
  [820, 1180, true],
  [1180, 820, true],
  [1366, 657, false],
  [1280, 650, false],
])
  for (const lang of ['uk', 'es'])
    test(`11: ${width}x${height} (${lang}): rooms of 1, 2, 4 and 10 games: nothing covered, no scroll, 48 px`, async ({
      page,
      isMobile,
    }) => {
      test.skip(isMobile !== touch, 'the other kind of screen');
      await page.setViewportSize({ width, height });
      const own = lang === 'es' ? 3 : 4;
      const add = { library: 4 - own };
      await routeGames(page, { add });
      await school(page, { lang, motion: false });
      const check = async (name) => {
        for (const slug of await room(page)
          .locator('.school-game')
          .evaluateAll((cards) => cards.map((c) => c.dataset.slug))) {
          await link(page, slug).evaluate((a) => a.focus());
          expect((await now(page)).here).toEqual([slug]);
          expect.soft(await problems(page), `${name}, at ${slug}`).toEqual([]);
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
        await check(`${count} games`);
        for (let next = 2; next <= Math.ceil(count / 4); next++) {
          await pageButton(page, 'play')[touch ? 'tap' : 'click']();
          await check(`${count} games, part ${next}`);
        }
        await page.keyboard.press('Escape');
        await expect(room(page)).toHaveCount(0);
      }
    });

// ---------- 3. a game that is only announced ----------

test('3, 6: a «soon» game: he can stand there, no action button, Enter does nothing', async ({ page, isMobile }) => {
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

test('2: winter: one door, then steps on the floor, although the stadium stands in the snow', async ({ page, isMobile }) => {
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
