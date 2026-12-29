// Shared by school-pad.spec and school-room.spec: the school with a stopped clock, what it draws and plays, real fingers, more games.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, open } from './helpers.mjs';

export const html = (page) => page.locator('html');
export const door = (page, id) => page.locator(`#school .school-door[data-place="${id}"]`);
export const room = (page) => page.locator('#school .school-room');
export const hud = (page, key) => page.locator(`#school [data-hud="${key}"]`);
export const arrow = (page, direction) => page.locator(`#school .kf-pad [data-pad="${direction}"]`);
export const pressed = (page) => page.locator('#school .kf-pad .is-on');
export const goIn = (page) => page.locator('#school .kf-pad-action');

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
export const seen = (page) => page.evaluate(() => ({ ...window.__seen, sounds: [...window.__seen.sounds] }));
export const feet = async (page) => (await seen(page)).feet;
/** What the page does in `ms` of its own time (the clock is stopped). */
export const during = async (page, ms) => {
  await page.evaluate(() => Object.assign(window.__seen, { frames: 0, paints: 0, pictures: 0, sounds: [] }));
  if (ms) await page.clock.runFor(ms);
  return seen(page);
};
export const steps = ({ sounds }) => sounds.filter(({ name }) => name === 'step');
export const doors = ({ sounds }) => sounds.filter(({ name }) => name === 'door');

export const ready = async (page) => {
  await expect(html(page)).toHaveAttribute('data-home', 'school');
  await expect(page.locator('#school .school-door')).toHaveCount(10);
};
/**
 * The school with a stopped clock. `spot` = where he stands (the school's own memory of this tab), `across` = how far across it (0–1),
 * `motion: false` = reduced motion.
 */
export const school = async (
  page,
  { lang, motion = true, spot = 'hall', across = 0.5, time = '2026-10-20T12:00:00+02:00', stop = true } = {},
) => {
  await page.emulateMedia({ reducedMotion: motion ? 'no-preference' : 'reduce' });
  if (stop) await page.clock.install({ time: new Date(time) });
  await page.addInitScript(watch);
  await page.addInitScript(
    (keep) => {
      if (!sessionStorage.getItem('kf-home-spot')) sessionStorage.setItem('kf-home-spot', JSON.stringify(keep));
    },
    { place: spot, across },
  );
  await open(page, '/', { lang });
  await ready(page);
  if (!stop) return;
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.clock.runFor(1000);
};

/** Another size of the screen; ends when the school has been built for it. The map is wider than the screen: its size is that of the plan. */
export const turnTo = async (page, width, height) => {
  await page.setViewportSize({ width, height });
  await expect(async () => {
    await page.clock.runFor(100); // the school waits a moment after a new size
    const [is, wanted] = await page.evaluate(async () => {
      const { layout, roomsFor } = await import('/home/places.js');
      const root = document.getElementById('school');
      const pad = !!document.querySelector('#school .kf-pad');
      const plan = layout({ width: root.clientWidth, height: root.clientHeight, dpr: devicePixelRatio, rooms: roomsFor({}), pad });
      const canvas = document.querySelector('.school-scene > canvas');
      return [
        [canvas.width, canvas.height, innerWidth, innerHeight],
        [plan.width, plan.height, root.clientWidth, root.clientHeight],
      ];
    });
    expect(is).toEqual(wanted);
    expect(is.slice(2)).toEqual([width, height]);
  }).toPass({ timeout: 5000 });
};

/** Real fingers: every one has an id; the browser gets the list of those that change. */
export const fingersOf = async (page) => {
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

/**
 * shared/kf.js with more games. `add` = how many new ones in each room, after its own; `statuses` = other statuses of real games.
 * Built from the KF_E2E_SWAP copy when there is one. Call before opening the page.
 */
export const routeGames = async (page, { add = {}, statuses = {} }) => {
  const swap = (process.env.KF_E2E_SWAP || '').split(',').find((pair) => pair.startsWith('shared/kf.js='));
  let body = fs.readFileSync(swap ? swap.split('=')[1] : fileURLToPath(new URL('../../shared/kf.js', import.meta.url)), 'utf8');
  const change = (from, to) => {
    expect(body).toMatch(from);
    body = body.replace(from, to);
  };
  for (const [slug, status] of Object.entries(statuses))
    change(new RegExp(`(slug: '${slug}',(?:(?!slug:)[\\s\\S])*?status: ')\\w+'`), `$1${status}'`);
  const extra = Object.entries(add).flatMap(([place, count]) =>
    Array.from({ length: count }, (_, i) => ({
      slug: `new-${place}-${i + 1}`,
      title: `Нова гра про подорож ${i + 1}`,
      emoji: '⚽',
      category: 'fun',
      place,
      desc: 'Готуємось до іспиту: стовпчик, множення на 10, 100, 1000 і задачі.',
      status: 'ready',
      sites: ['uk', 'es'],
      reviewRound: true,
      es: {
        title: `Juego nuevo de viajes ${i + 1}`,
        desc: 'Prepárate para el examen: columnas, multiplicar por 10, 100 y 1000 y problemas.',
      },
    })),
  );
  if (extra.length) change(/\n {2}\];(?=[\s\S]*?HOME_STATUS)/, `\n  ];\n  GAMES.push(...${JSON.stringify(extra)});`);
  await page.route('**/shared/kf.js', (route) => route.fulfill({ contentType: 'text/javascript', body }));
};
