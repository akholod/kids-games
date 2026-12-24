// The walking buttons of the school on touch screens (shared/pad.js, home/) and the school's own sounds (window.KFSfx, shared/sfx.js).
// Expected values: backlog KG-16 and the owner's requirement for KG-16. Fingers are real touches (CDP). Time is the page's own stopped
// clock wherever a duration matters, so a slow computer changes nothing.
// The place of the pupil and his steps are read from the drawing calls on the scene's canvas; sounds from the calls of KFSfx.play.
import { test, expect, open, expectNoCyrillic } from './helpers.mjs';

test.use({ home: 'school', timezoneId: 'Europe/Madrid' });

const html = (page) => page.locator('html');
const door = (page, id) => page.locator(`#school .school-door[data-place="${id}"]`);
const room = (page) => page.locator('#school .school-room');
const hud = (page, key) => page.locator(`#school [data-hud="${key}"]`);
const arrow = (page, direction) => page.locator(`#school .kf-pad [data-pad="${direction}"]`);
const pressed = (page) => page.locator('#school .kf-pad .is-on');
const goIn = (page) => page.locator('#school .kf-pad-action');

/** Before any page script. `pictures`: how often the pupil's picture (34 × 46, feet at 17, 43) changed; a step = two pictures. */
const watch = () => {
  const seen = { frames: 0, paints: 0, pictures: 0, feet: null, sounds: [] };
  window.__seen = seen;
  const proto = CanvasRenderingContext2D.prototype;
  const { save, drawImage } = proto;
  const onScene = (ctx) => ctx.canvas.matches?.('.school-scene > canvas');
  let picture = null;
  proto.save = function (...a) {
    if (onScene(this)) seen.paints++;
    return save.apply(this, a);
  };
  proto.drawImage = function (...a) {
    if (onScene(this) && a.length === 3 && a[0].width === 34 && a[0].height === 46) {
      seen.feet = [a[1] + 17, a[2] + 43];
      if (picture && picture !== a[0]) seen.pictures++;
      picture = a[0];
    }
    return drawImage.apply(this, a);
  };
  const frame = window.requestAnimationFrame;
  window.requestAnimationFrame = (run) => {
    seen.frames++;
    return frame.call(window, run);
  };
  let sfx;
  Object.defineProperty(window, 'KFSfx', {
    configurable: true,
    get: () => sfx,
    set: (api) => {
      sfx = Object.create(api, {
        play: {
          value: (name, options) => {
            const played = api.play(name, options);
            seen.sounds.push({ name, ground: options?.ground, played });
            return played;
          },
        },
      });
    },
  });
};
const seen = (page) => page.evaluate(() => ({ ...window.__seen, sounds: [...window.__seen.sounds] }));
const feet = async (page) => (await seen(page)).feet;
/** What the page does in `ms` of its own time (the clock is stopped). */
const during = async (page, ms) => {
  await page.evaluate(() => Object.assign(window.__seen, { frames: 0, paints: 0, pictures: 0, sounds: [] }));
  if (ms) await page.clock.runFor(ms);
  return seen(page);
};
const steps = ({ sounds }) => sounds.filter(({ name }) => name === 'step');
const doors = ({ sounds }) => sounds.filter(({ name }) => name === 'door');

const ready = async (page) => {
  await expect(html(page)).toHaveAttribute('data-home', 'school');
  await expect(page.locator('#school .school-door')).toHaveCount(10);
};
/**
 * The school with a stopped clock. `spot` = where he stands (the school's own memory of this tab), `motion: false` = reduced motion.
 */
const school = async (page, { lang, motion = true, spot = 'hall', time = '2026-10-20T12:00:00+02:00', stop = true } = {}) => {
  await page.emulateMedia({ reducedMotion: motion ? 'no-preference' : 'reduce' });
  if (stop) await page.clock.install({ time: new Date(time) });
  await page.addInitScript(watch);
  await page.addInitScript((place) => {
    if (!sessionStorage.getItem('kf-home-spot')) sessionStorage.setItem('kf-home-spot', JSON.stringify({ place, across: 0.5 }));
  }, spot);
  await open(page, '/', { lang });
  await ready(page);
  if (!stop) return;
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.clock.runFor(1000);
};

/** Real fingers: every one has an id; the browser gets the list of those that change. */
const fingersOf = async (page) => {
  const cdp = await page.context().newCDPSession(page);
  const down = new Map();
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  const middle = async (target) => {
    if (Array.isArray(target)) return { x: target[0], y: target[1] };
    const box = await target.boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  return {
    async down(id, target) {
      down.set(id, { id, ...(await middle(target)) });
      await send('touchStart', [...down.values()]);
    },
    async move(id, target) {
      down.set(id, { id, ...(await middle(target)) });
      await send('touchMove', [...down.values()]);
    },
    async up(id) {
      const point = down.get(id);
      down.delete(id);
      await send('touchEnd', down.size ? [point] : []);
    },
    async cancel() {
      down.clear();
      await send('touchCancel', []);
    },
  };
};

/** He stands and stays there, no arrow looks pressed, nothing is drawn frame by frame. */
const expectStill = async (page, why) => {
  await page.clock.runFor(100); // the last frame
  const from = await feet(page);
  const { frames, feet: to, sounds } = await during(page, 1500);
  expect({ frames, feet: to, steps: steps({ sounds }).length }, why).toEqual({ frames: 0, feet: from, steps: 0 });
  await expect(pressed(page), why).toHaveCount(0);
};
/** A new press works: nothing is stuck. */
const expectWalks = async (page, fingers, why, direction = 'left') => {
  const [x] = await feet(page);
  await fingers.down(9, arrow(page, direction));
  await page.clock.runFor(200);
  const [now] = await feet(page);
  expect(direction === 'left' ? x - now : now - x, why).toBeGreaterThan(5);
  await fingers.up(9);
  await expectStill(page, `${why}, after it`);
};

// ---------- 1. who gets the buttons ----------

test('1: a laptop with a mouse: no walking buttons, the hint about the arrow keys', async ({ page, isMobile }) => {
  test.skip(isMobile, 'a laptop');
  await school(page, { stop: false });
  await expect(page.locator('#school .kf-pad, #school .kf-pad-action')).toHaveCount(0);
  await expect(page.locator('#school .school-hint')).toBeVisible();
  await expect(page.locator('#school .school-hint')).toContainText('Ходи стрілками');
});

// ---------- touch screens: the project «phone» (touch is the main pointer), other sizes are set here ----------

const PHONE = { width: 360, height: 740 };
const TABLET = { width: 1180, height: 820 };

test.describe('touch', () => {
  test.skip(({ isMobile }) => !isMobile, 'touch screens');

  for (const [name, size] of Object.entries({ phone: PHONE, tablet: TABLET, 'standing tablet': { width: 820, height: 1180 } }))
    test(`1: ${name}: four walking buttons, no hint about keys`, async ({ page }) => {
      await page.setViewportSize(size);
      await school(page, { stop: false });
      await expect(page.locator('#school .kf-pad')).toHaveCount(1);
      for (const direction of ['up', 'down', 'left', 'right']) await expect(arrow(page, direction)).toBeInViewport({ ratio: 1 });
      await expect(page.locator('#school .school-hint')).toHaveCount(0);
      await expect(page.locator('#school')).not.toContainText('Ходи стрілками');
    });

  // ---------- 2–4, 6: holding ----------

  for (const [name, size] of Object.entries({ phone: PHONE, tablet: TABLET }))
    test.describe(name, () => {
      test.use({ viewport: size });

      test('2: a held arrow walks him exactly like the held key; he stops on release (6: no more frames)', async ({ page }) => {
        await school(page);
        const fingers = await fingersOf(page);
        await expectStill(page, 'at first');
        const start = await feet(page);
        await fingers.down(1, arrow(page, 'left'));
        await expect(arrow(page, 'left')).toHaveClass(/\bis-on\b/);
        await expect(pressed(page)).toHaveCount(1);
        await page.clock.runFor(480);
        const byPad = await feet(page);
        expect(start[0] - byPad[0]).toBeGreaterThan(30);
        expect(byPad[1]).toBe(start[1]);
        await fingers.up(1);
        await expectStill(page, 'after the release');

        // he starts again in the same place
        await page.addInitScript(() => sessionStorage.setItem('kf-home-spot', '{"place":"hall","across":0.5}'));
        await page.reload();
        await ready(page);
        await page.clock.runFor(1000);
        expect(await feet(page)).toEqual(start);
        await page.keyboard.down('ArrowLeft');
        await page.clock.runFor(480);
        const byKey = await feet(page);
        await page.keyboard.up('ArrowLeft');
        expect(Math.abs(byKey[0] - byPad[0])).toBeLessThanOrEqual(2); // one frame
      });

      test('2: the finger slides to another arrow: he turns round without a new press', async ({ page }) => {
        await school(page);
        const fingers = await fingersOf(page);
        await fingers.down(1, arrow(page, 'left'));
        await page.clock.runFor(300);
        const [left] = await feet(page);
        await fingers.move(1, arrow(page, 'right'));
        await expect(arrow(page, 'right')).toHaveClass(/\bis-on\b/);
        await expect(pressed(page)).toHaveCount(1);
        await page.clock.runFor(300);
        const [right] = await feet(page);
        expect(right - left).toBeGreaterThan(20);
        await fingers.up(1);
        await expectStill(page, 'after the release');
      });

      const rotated = { width: size.height, height: size.width };
      /** Things that take the arrow out of his hand while the finger is still down; `after` = how to get back to the school. */
      const ENDS = {
        'a cancelled touch': { act: (page, fingers) => fingers.cancel(), lifted: true },
        'a window that loses the focus': { act: (page) => page.evaluate(() => window.dispatchEvent(new Event('blur'))) },
        'a hidden page': {
          act: (page) => page.evaluate(hide, true),
          after: (page) => page.evaluate(hide, false),
        },
        'a dialog': {
          act: (page) => page.evaluate(() => document.getElementById('ask-dialog').showModal()),
          after: (page) => page.evaluate(() => document.getElementById('ask-dialog').close()),
        },
        'the album': {
          act: (page) =>
            page.evaluate(() => {
              location.hash = '#album';
            }),
          after: async (page) => {
            await expect(html(page)).toHaveAttribute('data-home', 'album');
            await page.goBack();
            await ready(page);
          },
        },
        'a turned screen': { act: (page) => page.setViewportSize(rotated) },
        'a smaller window': { act: (page) => page.setViewportSize({ width: size.width, height: size.height - 40 }) },
        'a finger far away': { act: (page, fingers) => fingers.move(1, [size.width - 5, 60]) },
      };
      const hide = (on) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => on });
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (on ? 'hidden' : 'visible') });
        document.dispatchEvent(new Event('visibilitychange'));
      };
      for (const [what, { act, after, lifted }] of Object.entries(ENDS))
        test(`2: ${what} stops him, nothing is stuck`, async ({ page }) => {
          await school(page);
          const fingers = await fingersOf(page);
          const [x] = await feet(page);
          await fingers.down(1, arrow(page, 'left'));
          await page.clock.runFor(200);
          expect(x - (await feet(page))[0], 'he walks').toBeGreaterThan(5);
          await act(page, fingers);
          await page.clock.runFor(300);
          await expect(pressed(page)).toHaveCount(0);
          await expectStill(page, what);
          await after?.(page);
          await expectStill(page, `after ${what}, the finger is still down`);
          if (!lifted) await fingers.up(1);
          await expectStill(page, 'the finger is up');
          await expectWalks(page, fingers, `a new press after ${what}`);
        });

      test('2: two fingers: the newest arrow wins, the older one goes on when it is lifted', async ({ page }) => {
        await school(page);
        const fingers = await fingersOf(page);
        await fingers.down(1, arrow(page, 'left'));
        await page.clock.runFor(300);
        await fingers.down(2, arrow(page, 'right'));
        const [a] = await feet(page);
        await page.clock.runFor(200);
        const [b] = await feet(page);
        expect(b).toBeGreaterThan(a + 5);
        await fingers.up(2);
        await page.clock.runFor(200);
        expect((await feet(page))[0]).toBeLessThan(b - 5);
        await fingers.up(1);
        await expectStill(page, 'both are up');
      });

      // ---------- 3. «Зайти» ----------

      /** Is he in a doorless gap of his floor (the stairwell)? Read from the boxes of the rooms. */
      const atPlace = (page) =>
        page.evaluate(() => {
          const canvas = document.querySelector('.school-scene > canvas');
          const scale = Number.parseFloat(canvas.style.width) / canvas.width;
          const [x, y] = window.__seen.feet.map((n) => n * scale);
          return [...document.querySelectorAll('.school-door')].some((d) => {
            const [left, top, w, h] = ['left', 'top', 'width', 'height'].map((side) => Number.parseFloat(d.style[side]));
            // half a scene pixel: the picture stands on whole ones
            if (Math.abs(x - left) < scale || Math.abs(x - left - w) < scale) return null;
            return x > left && x < left + w && y > top && y < top + h;
          });
        });

      test('3: «Зайти» is there only at a place, and nothing else moves when it comes and goes', async ({ page }) => {
        await school(page);
        const fingers = await fingersOf(page);
        const others = () =>
          page.evaluate(() =>
            [...document.querySelectorAll('#school button:not(.kf-pad-action), #school a, #school .school-choose, #school canvas')].map(
              (el) => {
                const { x, y, width, height } = el.getBoundingClientRect();
                return [x, y, width, height].join();
              },
            ),
          );
        await expect(goIn(page)).toBeVisible(); // in the hall
        await expect(goIn(page)).toHaveText('Зайти');
        const before = await others();
        const shown = new Set();
        await fingers.down(1, arrow(page, 'left')); // from the hall over the stairs to the next room
        for (let i = 0; i < 60 && shown.size < 3; i++) {
          await page.clock.runFor(32);
          const at = await atPlace(page);
          await expect(goIn(page), `at a place: ${at}`)[at ? 'toBeVisible' : 'toBeHidden']();
          if ([...shown].at(-1) !== `${at}`) shown.add(shown.has(`${at}`) ? `${at} again` : `${at}`);
          if (!at) expect(await others()).toEqual(before);
        }
        await fingers.up(1);
        expect([...shown]).toEqual(['true', 'false', 'true again']);
        expect(await others()).toEqual(before);
      });

      test('3: «Зайти» opens the room he is at', async ({ page }) => {
        await school(page, { spot: 'lab' });
        const fingers = await fingersOf(page);
        await fingers.down(1, goIn(page));
        await fingers.up(1);
        await expect(room(page)).toHaveAccessibleName('Лабораторія');
        await page.keyboard.press('Escape');
        await expect(room(page)).toHaveCount(0);
        // a finger that slides off the button has changed its mind
        await fingers.down(1, goIn(page));
        await fingers.move(1, [size.width / 2, 100]);
        await fingers.up(1);
        await page.clock.runFor(500);
        await expect(room(page)).toHaveCount(0);
      });

      test('3: «Зайти» with a second finger while an arrow is held; the held finger does not walk on afterwards', async ({ page }) => {
        await school(page, { spot: 'lab' });
        const fingers = await fingersOf(page);
        await fingers.down(1, arrow(page, 'left'));
        await page.clock.runFor(60);
        await fingers.down(2, goIn(page));
        await fingers.up(2);
        await expect(room(page)).toHaveAccessibleName('Лабораторія');
        await expectStill(page, 'in the room');
        await page.keyboard.press('Escape');
        await expect(room(page)).toHaveCount(0);
        await expectStill(page, 'back in the school, the first finger is still down');
        await fingers.up(1);
        await expectWalks(page, fingers, 'a new press', 'right');
      });

      // ---------- 4. the rooms are still buttons ----------

      test('4: a tap on a room sends him there and opens it', async ({ page }) => {
        await school(page);
        const fingers = await fingersOf(page);
        await fingers.down(1, door(page, 'globe'));
        await fingers.up(1);
        await page.clock.runFor(200);
        await expect(room(page)).toHaveCount(0);
        expect((await seen(page)).frames).toBeGreaterThan(5);
        await page.clock.runFor(1300);
        await expect(room(page)).toHaveAccessibleName('Глобус');
      });

      test('4: a tap on a room with a second finger while an arrow is held leaves nothing stuck', async ({ page }) => {
        await school(page);
        const fingers = await fingersOf(page);
        for (const first of ['the arrow', 'the room']) {
          await fingers.down(1, arrow(page, 'left'));
          await page.clock.runFor(100);
          await fingers.down(2, door(page, 'english'));
          await page.clock.runFor(50);
          await fingers.up(first === 'the arrow' ? 1 : 2);
          await page.clock.runFor(100);
          await fingers.up(first === 'the arrow' ? 2 : 1);
          await page.clock.runFor(2000); // if the browser made a click of it, he has arrived
          if (await room(page).count()) await page.keyboard.press('Escape');
          await expect(room(page)).toHaveCount(0);
          await expectStill(page, `${first} is lifted first`);
          await expectWalks(page, fingers, `${first} first, a new press`, 'right');
        }
      });

      test('4: an arrow pressed during a run takes over', async ({ page }) => {
        await school(page);
        const fingers = await fingersOf(page);
        await fingers.down(1, door(page, 'english'));
        await fingers.up(1);
        await page.clock.runFor(100);
        const [x] = await feet(page);
        await fingers.down(1, arrow(page, 'right'));
        await page.clock.runFor(200);
        expect((await feet(page))[0]).toBeGreaterThan(x);
        await fingers.up(1);
        await page.clock.runFor(2000);
        await expect(room(page)).toHaveCount(0);
        await expectStill(page, 'after the release');
      });

      test('2: reduced motion: one press = one place', async ({ page }) => {
        await school(page, { motion: false });
        const fingers = await fingersOf(page);
        const start = await feet(page);
        await fingers.down(1, arrow(page, 'left'));
        await page.clock.runFor(1000);
        const next = await feet(page);
        expect(next[0]).toBeLessThan(start[0]);
        expect((await seen(page)).frames).toBe(0);
        await fingers.up(1);
        await fingers.down(1, arrow(page, 'right'));
        await fingers.up(1);
        expect(await feet(page)).toEqual(start);
      });
    });

  // ---------- 5. nothing is covered ----------

  /** Everything the arrows and «Зайти» lie on; also what does not fit or scrolls. */
  const problems = (page) =>
    page.evaluate(async () => {
      const { layout, roomsFor } = await import('/home/places.js');
      const root = document.getElementById('school');
      const view = document.querySelector('.school-view').getBoundingClientRect();
      const canvas = document.querySelector('.school-scene > canvas');
      const { x: left, y: top } = canvas.getBoundingClientRect();
      const plan = layout({ width: root.clientWidth, height: root.clientHeight, dpr: devicePixelRatio, rooms: roomsFor({}), pad: true });
      const rect = (name, r) => ({ name, l: r.left ?? r.x, t: r.top ?? r.y, r: r.right ?? r.x + r.w, b: r.bottom ?? r.y + r.h });
      const inScene = (name, x, y, w, h) => {
        const s = plan.scale;
        const box = rect(name, { x: left + x * s, y: top + y * s, w: w * s, h: h * s });
        // a scene that scrolls is cut by its window
        return { ...box, t: Math.max(box.t, view.top), b: Math.min(box.b, view.bottom) };
      };
      const things = [
        ...[...document.querySelectorAll('.school-door')].map((d) => {
          const r = d.getBoundingClientRect();
          return { ...rect(`the door ${d.dataset.place}`, r), t: Math.max(r.top, view.top), b: Math.min(r.bottom, view.bottom) };
        }),
        // the pupil on his way: 9 to each side of his feet, 43 up, 3 down
        ...plan.lines.map(({ id, x0, x1, y }) => inScene(`the way ${id}`, x0 - 9, y - 43, x1 - x0 + 18, 46)),
        ...plan.links.map(({ a, b, points }) => {
          const xs = points.map(([x]) => x);
          const ys = points.map(([, y]) => y);
          const [x, y] = [Math.min(...xs) - 9, Math.min(...ys)];
          return inScene(`the way ${a}–${b}`, x, y, Math.max(...xs) + 9 - x, Math.max(...ys) + 3 - y);
        }),
        ...[...document.querySelectorAll('#school [data-hud], #school .school-choose')].map((el) =>
          rect(el.dataset.hud || 'choose', el.getBoundingClientRect()),
        ),
      ];
      const action = document.querySelector('#school .kf-pad-action');
      const arrows = [...document.querySelectorAll('#school [data-pad]')];
      const bad = [];
      const buttons = [...arrows, action].map((el) => ({ el, ...rect(el.dataset.pad || 'go in', el.getBoundingClientRect()) }));
      for (const { el, name, l, t, r, b } of buttons) {
        const least = el === action ? 48 : 44;
        if (r - l < least || b - t < least) bad.push(`${name} is ${r - l} × ${b - t}`);
        if (l < 0 || t < 0 || r > innerWidth || b > innerHeight) bad.push(`${name} is off the screen`);
        for (const o of [...things, ...buttons.filter((other) => other.el !== el)])
          if (l < o.r - 0.5 && o.l < r - 0.5 && t < o.b - 0.5 && o.t < b - 0.5) bad.push(`${name} covers ${o.name}`);
        const hit = document.elementFromPoint((l + r) / 2, (t + b) / 2);
        if (getComputedStyle(el).visibility === 'visible' && !el.contains(hit)) bad.push(`${name} is under ${hit?.outerHTML.slice(0, 60)}`);
      }
      const { scrollHeight, clientHeight, scrollWidth, clientWidth } = document.documentElement;
      if (scrollHeight > clientHeight || scrollWidth > clientWidth) bad.push('the page scrolls');
      const box = document.querySelector('.school-view');
      const mayScroll = innerHeight > innerWidth && innerWidth < 560;
      if (/auto|scroll/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight && !mayScroll)
        bad.push('the scene scrolls');
      if (action.scrollWidth > action.clientWidth) bad.push(`the word ${action.textContent} does not fit`);
      return { bad, things: things.length };
    });

  for (const [width, height] of [
    [360, 640],
    [360, 740],
    [390, 844],
    [844, 390],
    [740, 360],
    [768, 1024],
    [820, 1180],
    [1180, 820],
    [800, 1280],
    [1280, 800],
  ])
    for (const lang of ['uk', 'es'])
      test(`5: ${width}x${height} (${lang}): the buttons cover no door, no sign, no way and no other button`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await school(page, { lang, stop: false, motion: false });
        await expect(goIn(page)).toBeVisible();
        const first = await problems(page);
        expect(first.bad).toEqual([]);
        expect(first.things).toBeGreaterThan(18);
        // as full as it gets: the longest name, a last game, 🔁 everywhere
        await page.evaluate(async () => {
          await KF.auth.login(1, '1234');
          for (const { slug, reviewRound } of KF.siteGames()) {
            KF.finishGame(slug, { score: 7, max: 10 });
            if (reviewRound) for (let i = 0; i < 12; i++) KF.mistake(slug, `t/${i}`, 'w');
          }
          KF.finishGame('cultura-asturiana', { score: 7, max: 10 });
        });
        await expect(hud(page, 'continue')).toBeInViewport({ ratio: 1 });
        await page.evaluate(() => {
          for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close(); // notes of the exchanger
        });
        expect((await problems(page)).bad).toEqual([]);
        // wherever he stands he is on the screen, not under the buttons
        const dismiss = () => page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close()));
        for (const id of ['ark', 'stadium', 'globe']) {
          await dismiss();
          await door(page, id).tap();
          await expect(room(page)).toBeVisible();
          await page.keyboard.press('Escape');
          await expect(room(page)).toHaveCount(0);
          const where = await page.evaluate(() => {
            const box = document.querySelector('.school-scene > canvas');
            const { x, y, width: w } = box.getBoundingClientRect();
            const scale = w / box.width;
            const [fx, fy] = window.__seen.feet;
            const view = document.querySelector('.school-view').getBoundingClientRect();
            const point = [x + fx * scale, y + fy * scale - 2];
            const over = document.elementFromPoint(...point);
            return {
              inView: point[1] > view.top && point[1] <= view.bottom,
              under: !!over?.closest('.kf-pad, .kf-pad-action, [data-hud]'),
            };
          });
          expect(where, id).toEqual({ inView: true, under: false });
        }
      });

  // ---------- 8. names ----------

  test('8: the buttons have names in both languages', async ({ page }) => {
    const names = {};
    for (const lang of ['uk', 'es']) {
      await page.goto(`/?parent&lang=${lang}`);
      await ready(page);
      names[lang] = await page.evaluate(() =>
        [...document.querySelectorAll('#school .kf-pad, #school [data-pad], #school .kf-pad-action, #school [data-hud="sound"]')].map(
          (el) => el.getAttribute('aria-label') || el.textContent.trim(),
        ),
      );
      expect(names[lang]).toHaveLength(7);
      expect(new Set(names[lang]).size, `${lang}: ${names[lang]}`).toBe(7);
      for (const name of names[lang]) expect(name).toMatch(lang === 'es' ? /^[a-záéíóúñü ]+$/i : /^[а-яіїєґ’ʼ ]+$/i);
      await expect(goIn(page)).toHaveText(lang === 'es' ? 'Entrar' : 'Зайти');
      if (lang === 'es') await expectNoCyrillic(page, 'with the walking buttons');
    }
  });

  // ---------- 7. sounds that need a finger ----------

  test('7: the walking buttons sound like the keys; «Зайти» = one door', async ({ page }) => {
    await school(page);
    const fingers = await fingersOf(page);
    await during(page, 0);
    await fingers.down(1, arrow(page, 'left'));
    await page.clock.runFor(1000);
    await fingers.up(1);
    expect(steps(await seen(page)).length).toBeGreaterThanOrEqual(4);
    expect(doors(await seen(page))).toHaveLength(0);
    await expect(goIn(page)).toBeVisible();
    await during(page, 0);
    await fingers.down(1, goIn(page));
    await fingers.up(1);
    await expect(room(page)).toBeVisible();
    expect((await during(page, 1000)).sounds).toHaveLength(0);
    // the door was heard at the press, before this second
    await page.keyboard.press('Escape');
    await during(page, 0);
    await fingers.down(1, goIn(page));
    await fingers.up(1);
    await expect(room(page)).toBeVisible();
    await page.clock.runFor(1000);
    expect((await seen(page)).sounds.map(({ name }) => name)).toEqual(['door']);
  });
});

// ---------- 7. sounds, on every screen ----------

/** Holds a key for `ms` of the page's time; returns what was heard and drawn. */
const holdKey = async (page, key, ms) => {
  await during(page, 0);
  await page.keyboard.down(key);
  await page.clock.runFor(ms);
  const heard = await seen(page);
  await page.keyboard.up(key);
  await page.clock.runFor(100);
  return heard;
};

test('7: a walk: a sound for every step; none when he stands or walks against a wall', async ({ page }) => {
  await school(page);
  const walk = await holdKey(page, 'ArrowLeft', 900);
  const heard = steps(walk).length;
  expect(walk.pictures).toBeGreaterThan(6);
  expect(Math.abs(heard - walk.pictures / 2), `${heard} sounds, ${walk.pictures} pictures`).toBeLessThanOrEqual(1);
  expect(walk.sounds.every(({ name, ground }) => name === 'step' && ground === 'floor')).toBe(true);
  expect((await during(page, 2000)).sounds, 'he stands').toEqual([]);
  await page.keyboard.down('ArrowLeft');
  await page.clock.runFor(4000); // to the wall
  const at = await feet(page);
  const wall = await during(page, 2000);
  expect(wall.feet).toEqual(at);
  expect(wall.sounds, 'against the wall').toEqual([]);
  await page.keyboard.up('ArrowLeft');
  expect((await holdKey(page, 'ArrowLeft', 1000)).sounds, 'a new press against the wall').toEqual([]);
});

test('7: a run: a sound for every second step, then one door', async ({ page }) => {
  await school(page, { spot: 'stadium' });
  await during(page, 0);
  await door(page, 'globe').click();
  await page.clock.runFor(850);
  const run = await seen(page);
  await expect(room(page)).toHaveCount(0);
  const heard = steps(run).length;
  expect(run.pictures).toBeGreaterThan(8);
  expect(heard).toBeGreaterThanOrEqual(2);
  // a turn to or from the stairs is one more picture without a step; every single step would be `pictures / 2`
  const counts = `${heard} sounds, ${run.pictures} pictures`;
  expect(heard, counts).toBeLessThanOrEqual(run.pictures / 4 + 1);
  expect(heard, counts).toBeGreaterThanOrEqual(run.pictures / 4 - 2);
  expect(doors(run)).toHaveLength(0);
  await page.clock.runFor(1500);
  await expect(room(page)).toBeVisible();
  expect(doors(await seen(page))).toHaveLength(1);
});

test('7: one door for one opening: at once, by the second press, and not again when the room is drawn anew', async ({ page }) => {
  await school(page);
  await during(page, 0);
  await door(page, 'globe').click();
  await page.clock.runFor(60);
  await door(page, 'globe').click();
  await expect(room(page)).toBeVisible();
  await page.evaluate(() => KF.auth.login(1, '1234')); // another player: the room is made again
  await page.clock.runFor(500);
  await expect(hud(page, 'profile')).toHaveAttribute('aria-label', /Тестовий/);
  const { width, height } = page.viewportSize();
  await page.setViewportSize({ width: width + 20, height });
  await page.clock.runFor(500);
  await expect(room(page)).toBeVisible();
  expect(doors(await seen(page))).toHaveLength(1);
  await page.keyboard.press('Escape');
  await page.clock.runFor(500);
  expect(doors(await seen(page)), 'closing is silent').toHaveLength(1);
});

for (const [season, time, ground] of [
  ['with snow', '2026-12-20T12:00:00+01:00', 'snow'],
  ['the last day of snow', '2027-02-15T12:00:00+01:00', 'snow'],
  ['without snow', '2027-02-16T12:00:00+01:00', 'floor'],
])
  test(`7: ${season}: outside he steps on the ${ground}, inside always on the floor`, async ({ page }) => {
    await school(page, { spot: 'stadium', time });
    const outside = steps(await holdKey(page, 'ArrowRight', 500));
    expect(outside.length).toBeGreaterThan(1);
    expect([...new Set(outside.map((step) => step.ground))]).toEqual([ground]);
    await door(page, 'math').click();
    await page.clock.runFor(1500);
    await page.keyboard.press('Escape');
    await expect(room(page)).toHaveCount(0);
    const inside = steps(await holdKey(page, 'ArrowRight', 500));
    expect(inside.length).toBeGreaterThan(1);
    expect([...new Set(inside.map((step) => step.ground))]).toEqual(['floor']);
  });

test('7: reduced motion: at most one step for a press, none for a press that leads nowhere, only the door for a room', async ({ page }) => {
  await school(page, { motion: false });
  expect((await holdKey(page, 'ArrowLeft', 1000)).sounds.map(({ name }) => name)).toEqual(['step']);
  for (let i = 0; i < 4; i++) await holdKey(page, 'ArrowLeft', 50); // to the end of the floor
  expect((await holdKey(page, 'ArrowLeft', 1000)).sounds).toEqual([]);
  await during(page, 0);
  await door(page, 'globe').click();
  await expect(room(page)).toBeVisible();
  await page.clock.runFor(1000);
  expect((await seen(page)).sounds.map(({ name }) => name)).toEqual(['door']);
});

// ---------- 7. the sound button ----------

const SOUND = { uk: ['Вимкнути звук', 'Увімкнути звук'], es: ['Quitar el sonido', 'Activar el sonido'] };

for (const lang of ['uk', 'es'])
  test(`7: the sound button: silence, its name, the same state on the other pages (${lang})`, async ({ page, tap }) => {
    const [mute, unmute] = SOUND[lang];
    await school(page, { lang, stop: false, motion: false });
    const shared = page.locator('.site-header .kf-sound');
    const opened = async (id) => {
      await during(page, 0);
      await tap(door(page, id));
      await expect(room(page)).toBeVisible();
      const heard = doors(await seen(page)).map(({ played }) => played);
      await page.keyboard.press('Escape');
      await expect(room(page)).toHaveCount(0);
      return heard;
    };
    await expect(hud(page, 'sound')).toHaveAccessibleName(mute);
    expect(await opened('lab')).toEqual([true]);
    const loud = await hud(page, 'sound')
      .locator('canvas')
      .evaluate((c) => c.toDataURL());

    await tap(hud(page, 'sound'));
    await expect(hud(page, 'sound')).toHaveAccessibleName(unmute);
    expect(
      await hud(page, 'sound')
        .locator('canvas')
        .evaluate((c) => c.toDataURL()),
    ).not.toBe(loud);
    expect(await page.evaluate(() => [KFSfx.muted, localStorage.getItem('kf-sfx-muted')])).toEqual([true, '1']);
    expect(await opened('math')).toEqual([false]);

    // the album has the button of the whole site
    await tap(hud(page, 'album'));
    await expect(shared).toHaveAccessibleName(unmute);
    await tap(shared);
    await expect(shared).toHaveAccessibleName(mute);
    await page.goBack();
    await ready(page);
    await expect(hud(page, 'sound')).toHaveAccessibleName(mute);
    expect(await opened('ark')).toEqual([true]);

    // a game and the way back
    await tap(hud(page, 'sound'));
    await page.goto('/games/math-exam/');
    await expect(shared).toHaveText('🔇');
    await page.goto('/');
    await ready(page);
    await expect(hud(page, 'sound')).toHaveAccessibleName(unmute);
  });

test('7: a change in another tab changes the button', async ({ page, context }) => {
  await school(page, { stop: false, motion: false });
  const other = await context.newPage();
  await other.goto('/profile/?parent');
  await other.evaluate(() => KFSfx.setMuted(true));
  await expect(hud(page, 'sound')).toHaveAccessibleName('Увімкнути звук');
  await other.close();
});

test.describe('7: without sfx.js', () => {
  test.use({ expectedErrors: /Failed to load resource.*\/shared\/sfx\.js/ });
  test('the school works without sounds and without the sound button', async ({ page }) => {
    await page.route('**/shared/sfx.js', (route) => route.fulfill({ status: 404, body: 'not found' }));
    await school(page);
    expect(await page.evaluate(() => typeof window.KFSfx)).toBe('undefined');
    await expect(hud(page, 'sound')).toHaveCount(0);
    const from = await feet(page);
    const walk = await holdKey(page, 'ArrowLeft', 500);
    expect(from[0] - walk.feet[0]).toBeGreaterThan(30);
    await door(page, 'globe').click();
    await page.clock.runFor(1500);
    await expect(room(page)).toHaveAccessibleName('Глобус');
  });
});
