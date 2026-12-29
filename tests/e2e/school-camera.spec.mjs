// KG-18: the yard is wider than the screen, the view goes with the pupil (home/camera.js, home/school.js). Expected values:
// .pi/plan-big-map.md («Engine»). The rules of the camera on every plan are unit tests (tests/unit/school-camera.test.mjs); here is
// the real scroll container. `laptop` has keys and a mouse, `phone` real fingers; the page's clock is stopped.
import { test, expect } from './helpers.mjs';
import { arrow, door, during, fingersOf, ready, room, school, turnTo } from './school-helpers.mjs';

test.use({ home: 'school', timezoneId: 'Europe/Madrid' });

const SIZES = {
  laptop: [
    [1280, 650],
    [1180, 820],
    [1920, 1080],
  ],
  phone: [
    [360, 640],
    [844, 390],
    [820, 1180],
  ],
};
/** The same test on every size of a project. */
const eachSize = (title, run) => {
  for (const [project, sizes] of Object.entries(SIZES))
    for (const [width, height] of sizes)
      test(`${width}x${height}: ${title}`, async ({ page, tap, isMobile }) => {
        test.skip(test.info().project.name !== project, `a size of the project ${project}`);
        await page.setViewportSize({ width, height });
        await run({ page, tap, isMobile, width, height });
      });
};

/** Where the view is and what is seen; CSS px, `him` = the middle of his body from the corner of the view. */
const look = (page) =>
  page.evaluate(() => {
    const view = document.querySelector('.school-view');
    const canvas = view.querySelector('canvas');
    const window_ = view.getBoundingClientRect();
    const map = canvas.getBoundingClientRect();
    const scale = map.width / canvas.width;
    const [x, y] = window.__seen.feet;
    const rooms = ['english', 'math', 'lab', 'library', 'globe', 'hall'].filter((id) => {
      const box = document.querySelector(`.school-door[data-place="${id}"]`).getBoundingClientRect();
      const { left, top, right, bottom } = window_;
      return box.left >= left - 1 && box.right <= right + 1 && box.top >= top - 1 && box.bottom <= bottom + 1;
    });
    return {
      left: view.scrollLeft,
      top: view.scrollTop,
      end: view.scrollWidth - view.clientWidth,
      him: [map.left - window_.left + x * scale, map.top - window_.top + (y - 15) * scale],
      feet: [x, y],
      size: [view.clientWidth, view.clientHeight],
      rooms: rooms.length,
      page: [scrollX, scrollY],
      isTall: !!document.querySelector('.school.is-tall'),
    };
  });
const expectOnScreen = async (page, why) => {
  const { him, size, page: scrolled } = await look(page);
  const [[x, y], [w, h]] = [him, size];
  expect(x > 10 && x < w - 10 && y > 10 && y < h - 10, `${why}: he is at ${him.map(Math.round)} of ${size}`).toBe(true);
  // he is not under a button of the edges, nor under a pointer that has stayed there while he walked
  const over = await page.evaluate(([px, py]) => {
    const { left, top } = document.querySelector('.school-view').getBoundingClientRect();
    const hit = document.elementFromPoint(left + px, top + py)?.closest('.kf-pad button, .kf-pad-action, [data-hud]');
    if (hit) return hit.outerHTML.slice(0, 80);
    const canvas = document.querySelector('.school-scene > canvas');
    const scale = canvas.getBoundingClientRect().width / canvas.width;
    // his body: 9 to each side, from the middle 15 down to his feet and 15 up
    const him = { l: left + px - 9 * scale, r: left + px + 9 * scale, t: top + py - 15 * scale, b: top + py + 15 * scale };
    const pointer = [...document.querySelectorAll('#school .school-pointer')].find((el) => {
      const r = el.getBoundingClientRect();
      return r.left < him.r - 1 && r.right > him.l + 1 && r.top < him.b - 1 && r.bottom > him.t + 1;
    });
    return pointer ? `the pointer ${pointer.dataset.to}` : null;
  }, him);
  expect(over, `${why}: he is under a button`).toBeNull();
  expect(scrolled, `${why}: the page itself never scrolls`).toEqual([0, 0]);
};

/** The arrow keys, or a finger on the walking buttons. */
const legsOf = async (page, isMobile) => {
  const key = (direction) => `Arrow${direction[0].toUpperCase()}${direction.slice(1)}`;
  const fingers = isMobile ? await fingersOf(page) : null;
  const down = (direction) => (fingers ? fingers.down(1, arrow(page, direction)) : page.keyboard.down(key(direction)));
  const up = (direction) => (fingers ? fingers.up(1) : page.keyboard.up(key(direction)));
  return {
    down,
    up,
    async press(direction, ms) {
      await down(direction);
      await page.clock.runFor(ms);
      await up(direction);
    },
    /** Walks until `isThere(feet)`; he has to be on the screen all the way. */
    async walk(direction, isThere) {
      await down(direction);
      for (let time = 0; !isThere((await look(page)).feet); time += 50) {
        expect(time, `${direction}: he never comes there`).toBeLessThan(12_000);
        await page.clock.runFor(50);
        if (time % 400 === 0) await expectOnScreen(page, `${direction}, after ${time} ms`);
      }
      await up(direction);
    },
  };
};
/** A standing screen: the steps to the yard begin at the door of the hall. */
const toDoor = async (page, legs, door) => {
  const [x] = (await look(page)).feet;
  await legs.walk(door < x ? 'left' : 'right', ([now]) => Math.abs(now - door) < 8);
};
const planOf = (page) =>
  page.evaluate(async () => {
    const { layout, roomsFor } = await import('/home/places.js');
    const root = document.getElementById('school');
    const pad = !!document.querySelector('#school .kf-pad');
    return layout({ width: root.clientWidth, height: root.clientHeight, dpr: devicePixelRatio, rooms: roomsFor({}), pad });
  });

eachSize(
  'he walks to the end of the yard and back: the view goes with him, in the school all of it is seen',
  async ({ page, isMobile }) => {
    await school(page, { spot: 'hall' });
    const plan = await planOf(page);
    const { building, door: out, links, lines, shape } = plan;
    const [path] = links.find(({ kind }) => kind === 'path').points[0];
    const isTall = shape === 'tall';
    const legs = await legsOf(page, isMobile);
    const first = await look(page);
    expect(first).toMatchObject({ left: 0, rooms: 6 });

    const yard = lines.find(({ id }) => id === (isTall ? 'yard' : 'floor0'));
    if (isTall) {
      await toDoor(page, legs, out.x);
      await legs.walk('down', ([, y]) => y >= yard.y - 1);
    }
    await legs.walk('right', ([x]) => x >= yard.x1 - 1);
    await page.clock.runFor(1500);
    await expectOnScreen(page, 'at the end');
    const end = await look(page);
    expect(end.end).toBeGreaterThan(300);
    expect(end.end - end.left, 'the end of the yard is seen').toBeLessThan(8);

    if (isTall) {
      await legs.walk('left', ([x]) => Math.abs(x - path) < 8);
      await legs.walk('up', ([, y]) => y < building.ground);
    } else await legs.walk('left', ([x]) => x < building.x + building.width - 30);
    await page.clock.runFor(1500);
    await expectOnScreen(page, 'back in the school');
    expect(await look(page)).toMatchObject({ left: 0, rooms: 6 });
  },
);

/** Moves the picture to the beginning of the map like a player: with the wheel of a mouse or with a finger. */
const dragToSchool = async (page, isMobile) => {
  const { width, height } = page.viewportSize();
  if (!isMobile) {
    await page.mouse.move(width / 2, height / 2);
    // a busy Chrome may lose a wheel event that comes right after the page has opened
    await expect(async () => {
      await page.mouse.wheel(-width * 2, 0);
      await expect.poll(async () => (await look(page)).left, { timeout: 1000 }).toBeLessThan(9);
    }).toPass({ timeout: 6000 });
    return;
  }
  const fingers = await fingersOf(page);
  const { left: before } = await look(page);
  const y = height * 0.42;
  // never past the beginning: Chrome would take that swipe for «back»
  for (let left = before; left > 8; left = (await look(page)).left) {
    const far = Math.min(width * 0.6, left + 12); // the first pixels only tell a drag from a tap
    await fingers.down(7, [width * 0.3, y]);
    for (let step = 1; step <= 10; step++) await fingers.move(7, [width * 0.3 + (far * step) / 10, y]);
    await page.waitForTimeout(100); // no swing after the finger is up
    await fingers.up(7);
    await expect.poll(async () => (await look(page)).left).toBeLessThan(left);
  }
};

eachSize('a finger or the wheel moves the picture and it stays; his next step brings it back to him', async ({ page, isMobile }) => {
  await school(page, { spot: 'horreo' });
  const before = await look(page);
  await dragToSchool(page, isMobile);
  await expect.poll(async () => (await look(page)).left, { message: 'the picture has moved' }).toBeLessThan(9);
  const isOut = async () => {
    const { him, size } = await look(page);
    return him[0] > size[0];
  };
  expect(await isOut(), 'he is out of the view').toBe(true);
  await page.clock.runFor(3000);
  expect(await isOut(), 'nothing pulls it back while he stands').toBe(true);

  const legs = await legsOf(page, isMobile);
  await legs.down('left');
  await page.clock.runFor(34);
  expect((await look(page)).left, 'it glides, it does not jump').toBeLessThan(before.left * 0.5);
  await legs.up('left');
  await page.clock.runFor(1500);
  await expectOnScreen(page, 'after a step');
  expect(Math.abs((await look(page)).left - before.left)).toBeLessThan(60);
});

test('Tab to a door outside the view: it is seen', { tag: '@laptop' }, async ({ page, isMobile }) => {
  test.skip(isMobile, 'a keyboard');
  await page.setViewportSize({ width: 1280, height: 650 });
  await school(page, { spot: 'hall' });
  for (const [before, id] of [
    ['hall', 'ark'],
    ['ark', 'pier'],
    ['stadium', 'horreo'],
  ]) {
    await door(page, before).evaluate((el) => {
      el.focus({ preventScroll: true });
      document.querySelector('.school-view').scrollTo({ left: 0, behavior: 'instant' });
    });
    await expect(door(page, id), `${id} is outside`).not.toBeInViewport();
    await page.keyboard.press('Tab');
    await expect(door(page, id)).toBeFocused();
    await expect(door(page, id), id).toBeInViewport({ ratio: 0.99 });
  }
});

eachSize('out of the door the view glides to its place, then not one frame more', async ({ page, isMobile }) => {
  await school(page, { spot: 'hall', across: 0.9 });
  expect((await during(page, 1000)).frames, 'at first').toBe(0);
  const { building, door: out, shape } = await planOf(page);
  const legs = await legsOf(page, isMobile);
  if (shape === 'tall') {
    await toDoor(page, legs, out.x);
    await legs.walk('down', ([, y]) => y > building.ground + 40);
  } else await legs.walk('right', ([x]) => x > building.x + building.width);
  await page.clock.runFor(1500);
  await expectOnScreen(page, 'he has stopped');
  const { left, top } = await look(page);
  const { frames } = await during(page, 3000);
  expect(frames).toBe(0);
  expect(await look(page)).toMatchObject({ left, top });
});

test('the glide goes on after he has stopped, step by step', { tag: '@laptop' }, async ({ page, isMobile }) => {
  test.skip(isMobile, 'one screen is enough');
  await page.setViewportSize({ width: 1280, height: 650 });
  await school(page, { spot: 'hall', across: 0.9 });
  const { building } = await planOf(page);
  const legs = await legsOf(page, false);
  await legs.walk('right', ([x]) => x > building.x + building.width);
  const way = [];
  for (let i = 0; i < 24; i++) {
    way.push((await look(page)).left);
    await page.clock.runFor(50);
  }
  const whole = way.at(-1) - way[0];
  expect(whole, `${way}`).toBeGreaterThan(60);
  way.slice(1).forEach((left, i) => {
    expect(left, `${way}`).toBeGreaterThanOrEqual(way[i]);
    expect(left - way[i], `${way}`).toBeLessThan(whole * 0.5);
  });
});

eachSize('reduced motion: the view is there at once, without a frame', async ({ page, isMobile }) => {
  await school(page, { spot: 'stadium', motion: false });
  await expectOnScreen(page, 'at first');
  const legs = await legsOf(page, isMobile);
  await during(page, 0);
  await legs.down('right'); // the clock stands still
  await legs.up('right');
  const after = await look(page);
  expect(after.feet[0]).toBeGreaterThan(300);
  await expectOnScreen(page, 'one press: the hórreo');
  expect((await during(page, 0)).frames).toBe(0);
  await page.clock.runFor(2000);
  expect(await look(page)).toMatchObject({ left: after.left, top: after.top });
});

test('reduced motion: out of the school with one press, the stadium is seen at once', { tag: '@laptop' }, async ({ page, isMobile }) => {
  test.skip(isMobile, 'on a lying screen the stadium is half outside the first view');
  await page.setViewportSize({ width: 1280, height: 650 });
  await school(page, { spot: 'hall', motion: false });
  await expect(door(page, 'stadium')).not.toBeInViewport({ ratio: 0.99 });
  await page.keyboard.press('ArrowRight'); // the clock stands still
  await expect(door(page, 'stadium')).toBeInViewport({ ratio: 0.99 });
  await expectOnScreen(page, 'at the stadium');
  await page.keyboard.press('ArrowLeft');
  expect(await look(page), 'back in the school').toMatchObject({ left: 0, rooms: 6 });
});

eachSize('a room at the end of the yard is closed: he is on the screen, wherever the picture was', async ({ page, tap, isMobile }) => {
  await school(page, { spot: 'hall' });
  await tap(door(page, 'pier')); // brings the door into the view, he is far away
  await page.clock.runFor(2500);
  await expect(room(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(room(page)).toHaveCount(0);
  await expectOnScreen(page, 'at the pier');
  await tap(door(page, 'english'));
  await page.clock.runFor(2500);
  await expect(room(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(room(page)).toHaveCount(0);
  await expectOnScreen(page, 'in the school');
  expect(await look(page)).toMatchObject({ left: 0 });
  expect(isMobile).toBe(test.info().project.name === 'phone');
});

for (const spot of ['pier', 'horreo', 'globe'])
  eachSize(`a turned screen keeps him on the screen: ${spot}`, async ({ page, width, height }) => {
    await school(page, { spot });
    await expectOnScreen(page, 'at first');
    await turnTo(page, height, width);
    await expectOnScreen(page, 'turned');
    await turnTo(page, width, height);
    await expectOnScreen(page, 'turned back');
  });

test('back from another page he is on the screen', async ({ page }) => {
  await school(page, { spot: 'pier' });
  await page.reload();
  await ready(page);
  await page.clock.runFor(500);
  await expectOnScreen(page, 'at the pier');
});

// Review of KG-18, F1: in some windows a moving thing of the yard was outside of the world, and the school did not open.
test('half of a wide screen: the school opens in it, and stays when the window gets narrower', { tag: '@laptop' }, async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'a window of a laptop');
  await page.setViewportSize({ width: 960, height: 950 });
  await school(page, { spot: 'ark' });
  await expectOnScreen(page, 'opened in half a screen');

  await turnTo(page, 1920, 950);
  await turnTo(page, 960, 950);
  await expectOnScreen(page, 'made narrower');
  await door(page, 'math').click();
  await page.clock.runFor(2500);
  await expect(room(page)).toBeVisible();
});

for (const [width, height] of [
  [720, 660],
  [560, 500],
  [960, 950],
])
  for (const lang of ['uk', 'es'])
    test(`${width}x${height} (${lang}): everything in the rows at the top and at the bottom is on the screen, nothing overlaps`, async ({
      page,
      isMobile,
    }) => {
      test.skip(isMobile, 'a window of a laptop');
      await page.setViewportSize({ width, height });
      await school(page, { lang });
      const problems = () =>
        page.evaluate(() => {
          const parts = [
            ...document.querySelectorAll('#school :is(.school-head, .school-foot) :is(a, button, .school-coins, .school-hint)'),
          ]
            .filter((el) => el.checkVisibility())
            .map((el) => ({ name: el.dataset.hud || el.className, r: el.getBoundingClientRect() }));
          const bad = parts
            .filter(({ r }) => r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight)
            .map(({ name, r }) => `${name} is off the screen: ${Math.round(r.left)}–${Math.round(r.right)}`);
          parts.forEach((a, i) => {
            for (const b of parts.slice(i + 1))
              if (a.r.left < b.r.right - 1 && b.r.left < a.r.right - 1 && a.r.top < b.r.bottom - 1 && b.r.top < a.r.bottom - 1)
                bad.push(`${a.name} overlaps ${b.name}`);
          });
          return { bad, names: parts.map(({ name }) => name) };
        });
      expect((await problems()).bad, 'a newcomer').toEqual([]);
      await page.evaluate(() => KF.finishGame('cultura-asturiana', { score: 7, max: 10, bonus: 0 })); // «continue» takes its place
      await page.clock.runFor(200);
      const { bad, names } = await problems();
      expect(bad, 'with a last game').toEqual([]);
      expect(names).toEqual(expect.arrayContaining(['profile', 'album', 'awards', 'sound', 'map', 'continue']));
    });
