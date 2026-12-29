// The home screen «Моя школа» / «Mi cole» on the real page (home/, the gate in index.html, KFCatalog in catalog.js).
// Expected values: .pi/plan-school.md and backlog KG-4 / KG-13; the rooms of the games are written out here on purpose.
// The scene is a canvas: what it shows is read by watching the drawing calls of the page (`watch`), not through private objects.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect, open, coins, expectNoCyrillic } from './helpers.mjs';
import { routeGames } from './school-helpers.mjs';

test.use({ home: 'school', timezoneId: 'Europe/Madrid' });

/** The games in the rooms. */
const ROOMS = {
  stadium: ['goalkeeper', 'penalty-multiply', 'football-quiz', 'coach-simon'],
  math: ['math-exam', 'column-math'],
  english: ['word-match', 'english-animals', 'english-bedroom'],
  globe: ['sociales-planeta', 'sociales-clima'],
  lab: ['naturales-entorno', 'naturales-animales'],
  library: ['lengua-mundo', 'lengua-poemas', 'chytanka', 'dictado'],
  horreo: ['cultura-asturiana'],
  ark: ['religion'],
};
const UK_ONLY = ['goalkeeper', 'chytanka'];
const roomsOf = (lang) =>
  Object.fromEntries(Object.entries(ROOMS).map(([id, slugs]) => [id, slugs.filter((slug) => lang !== 'es' || !UK_ONLY.includes(slug))]));

const html = (page) => page.locator('html');
const door = (page, id) => page.locator(`#school .school-door[data-place="${id}"]`);
const room = (page) => page.locator('#school .school-room');
const card = (page, slug) => room(page).locator(`.school-game[data-slug="${slug}"]`);
const hud = (page, key) => page.locator(`#school [data-hud="${key}"]`);
const back = (page) => page.locator('.home-back');

/** Before any page script: counts what is painted on the scene and where the pupil's picture (34 × 46, feet at 17, 43) goes. */
const watch = () => {
  const seen = { paints: 0, pixels: 0, frames: 0, flakes: 0, feet: null };
  window.__seen = seen;
  const proto = CanvasRenderingContext2D.prototype;
  const { save, rect, drawImage, fillRect } = proto;
  const onScene = (ctx) => ctx.canvas.matches?.('.school-scene > canvas');
  // one save() = one repaint, its rect()s = the repainted area
  proto.save = function (...a) {
    if (onScene(this)) {
      seen.paints++;
      seen.flakes = 0;
    }
    return save.apply(this, a);
  };
  proto.rect = function (...a) {
    if (onScene(this)) seen.pixels += a[2] * a[3];
    return rect.apply(this, a);
  };
  proto.fillRect = function (...a) {
    if (onScene(this)) seen.flakes++;
    return fillRect.apply(this, a);
  };
  proto.drawImage = function (...a) {
    if (onScene(this) && a.length === 3 && a[0].width === 34 && a[0].height === 46) seen.feet = [a[1] + 17, a[2] + 43];
    return drawImage.apply(this, a);
  };
  const frame = window.requestAnimationFrame;
  window.requestAnimationFrame = (run) => {
    seen.frames++;
    return frame.call(window, run);
  };
};
const seen = (page) => page.evaluate(() => ({ ...window.__seen }));
const resetSeen = (page) => page.evaluate(() => Object.assign(window.__seen, { paints: 0, pixels: 0, frames: 0 }));
/** The place under the pupil's feet; null = between places or at the very edge of one (a yard place starts 4 scene px inside its button). */
const pupilAt = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector('.school-scene > canvas');
    if (!canvas || !window.__seen.feet) return null;
    const scale = Number.parseFloat(canvas.style.width) / canvas.width;
    const [x, y] = window.__seen.feet.map((n) => n * scale);
    const here = [...document.querySelectorAll('.school-door')].find((d) => {
      const [left, top, w, h] = ['left', 'top', 'width', 'height'].map((side) => Number.parseFloat(d.style[side]));
      const edge = 6 * scale;
      return x >= left + edge && x <= left + w - edge && y - 1 >= top && y - 1 <= top + h;
    });
    return here?.dataset.place ?? null;
  });

const ready = async (page) => {
  await expect(html(page)).toHaveAttribute('data-home', 'school');
  await expect(page.locator('#school .school-door')).toHaveCount(10); // 5 rooms, the hall, stadium, house, ark, pier
};
/** The school in test mode; `motion` = the pupil walks (the config asks for reduced motion). */
const school = async (page, { lang, motion = false } = {}) => {
  if (motion) await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(watch);
  await open(page, '/', { lang });
  await ready(page);
};
/** Stops the page's clock: from here time goes only with page.clock.runFor(). */
const stopClock = async (page) => {
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2000));
};
/** Holds an arrow and sees him go; presses again when he stands (the suspected bug «two frames with the same time», see c). */
const holdArrow = async (page, key) => {
  const from = JSON.stringify((await seen(page)).feet);
  await expect(async () => {
    await page.keyboard.up(key);
    await page.keyboard.down(key);
    await page.waitForTimeout(150);
    const [x, y] = (await seen(page)).feet;
    const [x0, y0] = JSON.parse(from);
    expect(Math.hypot(x - x0, y - y0), `${key}: he walks`).toBeGreaterThan(5);
  }).toPass({ timeout: 5000, intervals: [50] });
};
const isFocused = (locator) => expect(locator).toBeFocused();

// ---------- a. the gate ----------

/** Everything the page asks for from home/. */
const homeRequests = (page) => {
  const urls = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/home/')) urls.push(request.url());
  });
  return urls;
};
const expectList = async (page, count) => {
  await expect(page.locator('#games-list .game-card')).toHaveCount(count);
  await expect(page.locator('#games-list .game-card').first()).toBeVisible();
  await expect(html(page)).not.toHaveAttribute('data-home', /.*/);
  await expect(page.locator('#school, .home-back')).toHaveCount(0);
};

test('a: the kids (no ?parent) get the school at once; the first paint already waits for it', async ({ page }) => {
  await page.goto('/', { waitUntil: 'commit' });
  await expect(html(page)).toHaveAttribute('data-home', /wait|school/);
  await ready(page);
  expect(await page.evaluate(() => [KF.TEST_MODE, KF.HOME_ON])).toEqual([false, true]);
  await expect(page.locator('.home-test')).toHaveCount(0);
  await expect(page.locator('.hero, .site-header, #games-list').filter({ visible: true })).toHaveCount(0);
});

test('a: ?home=list, the way back: the list, nothing of the school and no request to home/', { tag: '@laptop' }, async ({ page, tap }) => {
  const urls = homeRequests(page);
  await page.goto('/?home=list');
  await page.waitForLoadState('networkidle');
  await expectList(page, 20);
  expect(urls).toEqual([]);
  await expect(page.locator('link[href^="home/"]')).toHaveCount(0);
  expect(await page.evaluate(() => [KF.HOME_ON, typeof KFCatalog])).toEqual([false, 'undefined']);
  await tap(page.locator('#tab-album'));
  await expect(page.locator('#album .tile').first()).toBeVisible();
});

test('a: ?parent shows the school in the sandbox, also after a reload without the word; ?parent=off = the school of the kids', {
  tag: '@laptop',
}, async ({ page }) => {
  await school(page);
  await expect(page.locator('.hero, .site-header, #games-list').filter({ visible: true })).toHaveCount(0);
  await page.goto('/');
  await ready(page);
  await page.goto('/?parent=off');
  await ready(page);
  expect(await page.evaluate(() => KF.TEST_MODE)).toBe(false);
});

test('a: ?parent&home=list keeps the list in this tab, ?home=school drops it', { tag: '@laptop' }, async ({ page }) => {
  await page.goto('/?parent&home=list');
  await expectList(page, 20);
  await page.goto('/');
  await expectList(page, 20);
  await page.goto('/?home=school');
  await ready(page);
});

test.describe('a: something does not load', () => {
  test.use({ expectedErrors: /Failed to load resource.*\/home\// });
  for (const file of ['main.js', 'scene.js', 'text.js', 'school.css'])
    test(`home/${file} is missing: the list appears and works`, { tag: '@laptop' }, async ({ page, tap }) => {
      await page.route(`**/home/${file}`, (route) => route.fulfill({ status: 404, body: 'not found' }));
      await page.goto('/?parent');
      await expectList(page, 20);
      await tap(page.locator('#tab-album'));
      await expect(page.locator('#album .tile').first()).toBeVisible();
      await tap(page.locator('#tab-games'));
      await tap(page.locator('#games-list a[href="games/math-exam/"]'));
      await expect(page).toHaveURL(/\/games\/math-exam\/$/);
    });
});

test('a: an error inside the school brings the list back', { tag: '@laptop' }, async ({ page }) => {
  await page.route('**/home/hud.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: "export const createHud = () => { throw new Error('broken'); };" }),
  );
  await page.goto('/?parent');
  await expectList(page, 20);
});

test('a: an error inside the school after a direct link to the album: «До школи» brings the list', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await page.route('**/home/hud.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: "export const createHud = () => { throw new Error('broken'); };" }),
  );
  await page.goto('/?parent#album');
  await expect(html(page)).toHaveAttribute('data-home', 'album');
  await tap(back(page));
  await expectList(page, 20);
  // the list goes on working like without a school
  await tap(page.locator('#tab-awards'));
  await expect(page.locator('#panel-awards')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#panel-awards')).toBeVisible();
});

test('a: a module that never answers: the list after some seconds, and the late school does not come over it', { tag: '@laptop' }, async ({
  page,
}) => {
  let release = () => {};
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route('**/home/main.js', async (route) => {
    await gate;
    await route.fallback();
  });
  await page.clock.install();
  await page.goto('/?parent', { waitUntil: 'commit' });
  await page.waitForFunction(() => window.KFCatalog && document.documentElement.dataset.home === 'wait');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000)); // a busy computer needs this second to get here
  await page.clock.runFor(5000); // catalog.js gives it 6 s; the gate of index.html would show the list after 8 s
  await expectList(page, 20);
  release();
  await page.evaluate(() => import('/home/main.js').then(() => {})); // now it has loaded with everything it needs
  await page.waitForTimeout(500);
  await expectList(page, 20);
});

// ---------- b. every game is in its room ----------

for (const lang of ['uk', 'es'])
  test(`b: every game of the site is in exactly one room, with the right link (${lang})`, async ({ page, tap }) => {
    await school(page, { lang });
    const wanted = roomsOf(lang);
    expect(Object.values(wanted).flat()).toHaveLength(lang === 'es' ? 17 : 19);
    const titles = await page.evaluate(() => Object.fromEntries(KF.siteGames().map((g) => [g.slug, g.title])));
    const found = {};
    for (const id of Object.keys(wanted)) {
      await tap(door(page, id));
      await expect(room(page)).toBeVisible();
      const shown = [];
      for (;;) {
        shown.push(
          ...(await room(page)
            .locator('.school-game')
            .evaluateAll((cards) =>
              cards.map((c) => ({
                slug: c.dataset.slug,
                href: c.querySelector('a[data-focus="play"]')?.getAttribute('href'),
                title: c.querySelector('h3')?.textContent,
              })),
            )),
        );
        const next = room(page).locator('.school-pager [data-focus="play"]');
        if (!(await next.count())) break;
        await tap(next);
      }
      found[id] = shown.map(({ slug }) => slug);
      for (const { slug, href, title } of shown) {
        expect(href, slug).toBe(`games/${slug}/`);
        expect(title, slug).toBe(titles[slug]);
        expect((await page.request.get(`/${href}`)).status(), href).toBe(200);
      }
      if (lang === 'es') await expectNoCyrillic(page, `in the room ${id}`);
      await page.keyboard.press('Escape');
      await expect(room(page)).toHaveCount(0);
    }
    const sorted = (rooms) => Object.fromEntries(Object.entries(rooms).map(([id, slugs]) => [id, [...slugs].sort()]));
    expect(sorted(found)).toEqual(sorted(wanted));
  });

test('b: a room with one game opens as a room; the game starts from its card', async ({ page, tap }) => {
  await school(page);
  await tap(door(page, 'ark'));
  await expect(room(page)).toBeVisible();
  await expect(page).toHaveURL(/\/\?parent$/);
  await expect(room(page).locator('.school-game')).toHaveCount(1);
  await tap(card(page, 'religion').locator('a[data-focus="play"]'));
  await expect(page).toHaveURL(/\/games\/religion\/$/);
});

test('b: the hall leads to the awards; a pier without a game has no room', async ({ page, tap }) => {
  await routeStatuses(page, { island: null });
  await school(page);
  await expect(door(page, 'pier')).toContainText('Скоро');
  await tap(door(page, 'pier'));
  await expect(page.locator('#school [role="status"]')).toContainText('Скоро відкриємо!');
  await expect(room(page)).toHaveCount(0);
  await tap(door(page, 'hall'));
  await expect(html(page)).toHaveAttribute('data-home', 'awards');
});

/** shared/kf.js with other statuses of games (null = a game of no site at all); `released` = the school is for everyone. */
const routeStatuses = async (page, statuses, { released = false } = {}) => {
  const swap = (process.env.KF_E2E_SWAP || '').split(',').find((pair) => pair.startsWith('shared/kf.js='));
  let body = fs.readFileSync(swap ? swap.split('=')[1] : fileURLToPath(new URL('../../shared/kf.js', import.meta.url)), 'utf8');
  const change = (from, to) => {
    expect(body).toMatch(from);
    body = body.replace(from, to);
  };
  for (const [slug, status] of Object.entries(statuses))
    if (status) change(new RegExp(`(slug: '${slug}',(?:(?!slug:)[\\s\\S])*?status: ')\\w+'`), `$1${status}'`);
    else change(new RegExp(`(slug: '${slug}',(?:(?!slug:)[\\s\\S])*?sites: )\\[[^\\]]*\\]`), '$1[]');
  if (released) change(/const HOME_STATUS = [^\n]*;/, "const HOME_STATUS = 'ready';");
  await page.route('**/shared/kf.js', (route) => route.fulfill({ contentType: 'text/javascript', body }));
};
const SOON_BETA = { 'naturales-entorno': 'soon', 'column-math': 'beta' };

test('b: test mode: a «soon» game has no link, a beta game is marked', { tag: '@laptop' }, async ({ page, tap }) => {
  await routeStatuses(page, SOON_BETA);
  await school(page);
  await tap(door(page, 'lab'));
  await expect(card(page, 'naturales-entorno')).toContainText('Скоро');
  await expect(card(page, 'naturales-entorno').locator('a, button')).toHaveCount(0);
  await expect(card(page, 'naturales-animales').locator('a[data-focus="play"]')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await tap(door(page, 'math'));
  await expect(card(page, 'column-math').locator('.school-beta')).toHaveText('Проба');
  await expect(card(page, 'math-exam').locator('.school-beta')).toHaveCount(0);
});

test('b: once released, the kids see no beta game and cannot start a «soon» one', { tag: '@laptop' }, async ({ page, tap }) => {
  await routeStatuses(page, SOON_BETA, { released: true });
  await page.goto('/');
  await ready(page);
  expect(await page.evaluate(() => KF.TEST_MODE)).toBe(false);
  await expect(page.locator('.home-test')).toHaveCount(0);
  await tap(door(page, 'lab'));
  await expect(card(page, 'naturales-entorno')).toContainText('Скоро');
  await expect(card(page, 'naturales-entorno').locator('a, button')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await tap(door(page, 'math'));
  await expect(room(page).locator('.school-game')).toHaveCount(1);
  await expect(card(page, 'math-exam')).toBeVisible();
});

for (const [lang, sign, title] of [
  ['uk', 'Острів', 'Острів знань'],
  ['es', 'La isla', 'La isla del saber'],
])
  test(`b: the pier with the island (${lang}): a room with one card, into the game and back, no record after a round`, {
    tag: '@laptop',
  }, async ({ page, tap }) => {
    await school(page, { lang });
    await expect(door(page, 'pier')).toContainText(sign);
    await page.evaluate(() => {
      for (const slug of ['island', 'religion']) {
        KF.roundStart(slug);
        KF.finishGame(slug, { score: 6, max: 8, bonus: 0 });
      }
    });
    await page.reload();
    await ready(page);
    await tap(door(page, 'ark'));
    await expect(card(page, 'religion').locator('.school-record')).toContainText('6'); // another game has one
    await page.keyboard.press('Escape');

    await tap(door(page, 'pier'));
    await expect(room(page)).toContainText(sign);
    await expect(room(page).locator('.school-game')).toHaveCount(1);
    await expect(card(page, 'island').locator('h3')).toContainText(title);
    await expect(card(page, 'island').locator('.school-record')).toHaveText('');
    if (lang === 'es') await expectNoCyrillic(page, 'at the pier');
    await page.keyboard.press('Escape');
    await expect(room(page)).toHaveCount(0);
    await tap(door(page, 'pier'));
    await tap(card(page, 'island').locator('a[data-focus="play"]'));
    await expect(page).toHaveURL(/\/games\/island\/$/);
    await expect(page.locator('#isl')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
    await tap(page.locator('#isl-back'));
    await ready(page);
  });

test('b: once the school is released, the kids find «Скоро» at the pier while the island is a beta', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await routeStatuses(page, { island: 'beta' }, { released: true });
  await page.goto('/');
  await ready(page);
  await expect(door(page, 'pier')).toContainText('Скоро');
  await tap(door(page, 'pier'));
  await expect(page.locator('#school [role="status"]')).toContainText('Скоро відкриємо!');
  await expect(room(page)).toHaveCount(0);
});

// ---------- c. walking to a room ----------

test('c: a press: he walks there and the room is open within 1.5 s', async ({ page, tap }) => {
  await page.clock.install();
  await school(page, { motion: true });
  await stopClock(page);
  // the farthest places of this screen, one after another
  for (const id of ['globe', 'ark', 'english']) {
    await tap(door(page, id));
    await page.clock.runFor(200);
    await expect(room(page), `${id}: he does not fly`).toHaveCount(0);
    expect((await seen(page)).frames).toBeGreaterThan(0);
    await page.clock.runFor(1300);
    await expect(room(page), id).toBeVisible();
    expect(await pupilAt(page)).toBe(id);
    await page.keyboard.press('Escape');
    await expect(room(page)).toHaveCount(0);
    await page.clock.runFor(200);
  }
});

test('c: the second press opens at once', async ({ page, tap }) => {
  await page.clock.install();
  await school(page, { motion: true });
  await stopClock(page);
  await tap(door(page, 'globe'));
  await page.clock.runFor(100);
  await expect(room(page)).toHaveCount(0);
  await tap(door(page, 'globe')); // the clock stands still
  await expect(room(page)).toBeVisible();
  await expect(card(page, 'sociales-planeta')).toBeVisible();
  expect(await pupilAt(page)).toBe('globe');
});

test('c: another door on the way: the last one wins', async ({ page, tap }) => {
  await school(page, { motion: true });
  await tap(door(page, 'globe'));
  await tap(door(page, 'lab'));
  await expect(card(page, 'naturales-entorno')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1600); // nothing of the first run is left
  await expect(room(page)).toHaveCount(0);
});

const laptopOnly = () => test.skip(({ isMobile }) => isMobile, 'a keyboard and a mouse');

test.describe('c: keyboard and mouse', () => {
  laptopOnly();

  /** Holds an arrow until he is at a place. */
  const walkTo = async (page, key, id) => {
    await holdArrow(page, key);
    await expect.poll(() => pupilAt(page), { intervals: [20] }).toBe(id);
    await page.keyboard.up(key);
  };

  // Chrome may give two animation frames the same time (about 1 key press in 10 on a busy computer): a step of 0 s is not a wall.
  test('two animation frames with the same time do not stop him while the arrow is held', async ({ page }) => {
    await page.addInitScript(() => {
      const frame = window.requestAnimationFrame;
      let count = 0;
      let time = 0;
      window.requestAnimationFrame = (run) =>
        frame.call(window, (now) => {
          if (count++ % 2 === 0) time = now;
          run(time);
        });
    });
    await school(page, { motion: true });
    await page.keyboard.down('ArrowLeft');
    await expect.poll(() => pupilAt(page), { intervals: [20], timeout: 3000 }).toBe('english');
  });

  test('arrows walk, Enter opens the place he is at', async ({ page }) => {
    await school(page, { motion: true });
    expect(await pupilAt(page)).toBe('hall');
    await walkTo(page, 'ArrowLeft', 'english');
    await page.keyboard.press('Enter');
    await expect(card(page, 'word-match')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(room(page)).toHaveCount(0);
    await walkTo(page, 'ArrowRight', 'stadium');
    await page.keyboard.press('Enter');
    await expect(card(page, 'goalkeeper')).toBeVisible();
  });

  test('on foot to the pier: Enter opens its room, Esc leads back to the yard', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('kf-home-spot', '{"place":"ark","across":0.5}'));
    await school(page, { motion: true });
    await walkTo(page, 'ArrowRight', 'pier');
    await page.keyboard.press('Enter');
    await isFocused(card(page, 'island').locator('a[data-focus="play"]'));
    const { feet } = await seen(page); // on a busy computer he may have come to the very end of the quay
    await page.keyboard.press('Escape');
    await expect(room(page)).toHaveCount(0);
    await isFocused(door(page, 'pier'));
    expect((await seen(page)).feet).toEqual(feet);
  });

  test('reduced motion: one press of an arrow = the next place', async ({ page }) => {
    await school(page);
    await page.keyboard.press('ArrowRight');
    expect(await pupilAt(page)).toBe('stadium');
    await page.keyboard.press('ArrowUp'); // the first path to the quay; on a lying screen the ark is right of it (KG-18)
    expect(['ark', null]).toContain(await pupilAt(page));
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => pupilAt(page)).toBe('ark');
    await page.keyboard.press('Enter');
    await expect(card(page, 'religion')).toBeVisible();
  });

  test('in a room the focus is on the first game, → goes to the next game, Tab stays inside', async ({ page }) => {
    await school(page);
    await door(page, 'math').focus();
    await page.keyboard.press('Enter');
    await isFocused(card(page, 'math-exam').locator('a[data-focus="play"]'));
    await page.keyboard.press('ArrowRight');
    await isFocused(card(page, 'column-math').locator('a[data-focus="play"]'));
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement.closest('.school-room'))).toBe(true);
    }
  });

  for (const [how, press] of [
    ['Ctrl + click', { modifiers: ['ControlOrMeta'] }],
    ['the middle button', { button: 'middle' }],
  ])
    test(`${how} opens a game in a new tab, the school stays`, async ({ page, context }) => {
      await school(page);
      await door(page, 'globe').click();
      const opened = context.waitForEvent('page');
      await card(page, 'sociales-clima').locator('a[data-focus="play"]').click(press);
      const tab = await opened;
      await expect(tab).toHaveURL(/\/games\/sociales-clima\/$/);
      await tab.close();
      await expect(page).toHaveURL(/\/\?parent$/);
      await expect(card(page, 'sociales-clima')).toBeVisible();
    });
});

for (const [how, close] of [
  ['Esc', (page) => page.keyboard.press('Escape')],
  ['the browser’s Back', (page) => page.goBack()],
  ['«Назад»', (page, tap) => tap(room(page).getByRole('button', { name: 'Назад' }))],
])
  test(`c: ${how} closes the room, the focus returns to its door, its step of the history is gone`, async ({ page, tap }) => {
    await school(page);
    await tap(hud(page, 'awards')); // a step before, to come back to
    await expect(html(page)).toHaveAttribute('data-home', 'awards');
    await page.goBack();
    await ready(page);
    for (const id of ['library', 'lab']) {
      await tap(door(page, id));
      await expect(room(page)).toBeVisible();
      await close(page, tap);
      await expect(room(page)).toHaveCount(0);
      await isFocused(door(page, id));
      await expect(html(page)).toHaveAttribute('data-home', 'school');
      await expect.poll(() => page.evaluate(() => history.state?.home ?? null)).not.toBe('room');
    }
  });

test('c: back from a game he stands in the same room', async ({ page, tap }) => {
  await school(page);
  await tap(door(page, 'globe'));
  await tap(card(page, 'sociales-planeta').locator('a[data-focus="play"]'));
  await expect(page).toHaveURL(/\/games\/sociales-planeta\/$/);
  await page.goBack();
  await ready(page);
  await expect(card(page, 'sociales-planeta')).toBeVisible(); // the browser's Back: the room is open again
  await page.keyboard.press('Escape');
  await expect(room(page)).toHaveCount(0);
  expect(await pupilAt(page)).toBe('globe');

  await tap(door(page, 'horreo'));
  await tap(card(page, 'cultura-asturiana').locator('a[data-focus="play"]'));
  await expect(page).toHaveURL(/\/games\/cultura-asturiana\/$/);
  await page.evaluate(() => {
    location.href = '../../'; // the «back to catalog» link of every game
  });
  await ready(page);
  await expect(room(page)).toHaveCount(0);
  expect(await pupilAt(page)).toBe('horreo');
});

// ---------- d. «Грати далі» ----------

/** The speech bubble of the pupil for a newcomer. */
const advice = (page) => page.locator('#school .school-prompt.is-speech');
/** Rounds finished at given moments, oldest first. */
const played = async (page, slugs) => {
  for (const [i, slug] of slugs.entries()) {
    await page.clock.setFixedTime(new Date(Date.UTC(2026, 10, 3, 10, i)));
    await page.evaluate((s) => KF.finishGame(s, { score: 5, max: 10 }), slug);
  }
};

test('d: nothing played yet: no link; the pupil says what to do until the first move, once in a tab', async ({ page, tap }) => {
  await school(page);
  await expect(hud(page, 'continue')).toHaveCount(0);
  await expect(page.locator('#school .school-next')).toHaveText('');
  await expect(advice(page)).toHaveText('Натисни на кімнату!');
  await tap(door(page, 'math'));
  await expect(room(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(room(page)).toHaveCount(0);
  await expect(advice(page).filter({ visible: true })).toHaveCount(0);
  await page.reload();
  await ready(page);
  await expect(advice(page).filter({ visible: true })).toHaveCount(0);
});

test('d: who has a last game gets «Грати далі» and no advice', async ({ page }) => {
  await school(page);
  await page.evaluate(() => KF.finishGame('dictado', { score: 5, max: 10 }));
  await page.reload();
  await ready(page);
  await expect(hud(page, 'continue')).toBeVisible();
  await expect(advice(page).filter({ visible: true })).toHaveCount(0);
});

test('d: the buttons around the scene stand in rows: same height, same line, equal gaps', async ({ page }) => {
  await school(page);
  await page.evaluate(() => KF.finishGame('dictado', { score: 5, max: 10 }));
  await page.reload();
  await ready(page);
  const [player, album, awards, sound] = await Promise.all(
    [page.locator('#school .school-player'), ...['album', 'awards', 'sound'].map((name) => hud(page, name))].map((b) => b.boundingBox()),
  );
  for (const box of [album, awards, sound]) {
    expect(Math.abs(box.y - player.y)).toBeLessThan(1);
    expect(Math.abs(box.height - player.height)).toBeLessThan(1);
  }
  expect(Math.abs(album.width - awards.width)).toBeLessThan(1);
  expect(Math.abs(awards.x - album.x - album.width - (sound.x - awards.x - awards.width))).toBeLessThan(1);
});

test('d: «Грати далі» is the game played last and opens it at once', async ({ page, tap }) => {
  await school(page, { motion: true });
  await played(page, ['math-exam', 'religion', 'dictado']);
  await expect(hud(page, 'continue')).toHaveAttribute('href', 'games/dictado/');
  await played(page, ['math-exam', 'dictado', 'religion']);
  await expect(hud(page, 'continue')).toHaveAttribute('href', 'games/religion/');
  await expect(hud(page, 'continue')).toContainText('Ноїв ковчег');
  await page.reload();
  await ready(page);
  await expect(hud(page, 'continue')).toBeInViewport({ ratio: 1 });
  await tap(hud(page, 'continue'));
  await expect(page).toHaveURL(/\/games\/religion\/$/);
});

test('d: a game this site does not have, or one that cannot be played now, is passed over', { tag: '@laptop' }, async ({ page }) => {
  await routeStatuses(page, { religion: 'soon' });
  await school(page);
  await played(page, ['column-math', 'dictado', 'goalkeeper', 'religion']);
  await expect(hud(page, 'continue')).toHaveAttribute('href', 'games/goalkeeper/');
  await page.goto('/?parent&lang=es');
  await ready(page);
  await expect(hud(page, 'continue')).toHaveAttribute('href', 'games/dictado/');
  await expect(hud(page, 'continue')).toContainText('Seguir jugando');
});

// ---------- e. 🔁 ----------

/** Mistakes of today: unfixed ones wait for a review. */
const mistakes = (page, slug, keys) => page.evaluate(([s, all]) => all.forEach((key) => KF.mistake(s, key, 'w')), [slug, keys]);
const review = (page, slug) => card(page, slug).locator('a[data-focus="review"]');

test('e: 🔁 on the doors and the cards = the tasks to review, the link leads to ?fallos', async ({ page, tap }) => {
  await school(page);
  await mistakes(page, 'naturales-animales', ['a/1', 'a/2', 'a/3']);
  await mistakes(page, 'naturales-entorno', ['b/1']);
  await mistakes(page, 'religion', ['c/1', 'c/2']);
  await mistakes(page, 'dictado', ['d/1']); // has no review round
  await page.evaluate(() => KF.mistake('religion', 'c/3', 'r')); // a right answer only
  await expect(door(page, 'lab')).toHaveAccessibleName('Лабораторія. Повторити: 4');
  await expect(door(page, 'ark')).toHaveAccessibleName('Ковчег. Повторити: 2');
  await expect(door(page, 'library')).toHaveAccessibleName('Бібліотека');
  const due = await page.evaluate(() => {
    const today = new Date().toISOString().slice(0, 10);
    return Object.fromEntries(
      KF.siteGames().map((g) => [g.slug, g.reviewRound ? KFMistakes.reviewRows(KF.mistakes(g.slug), today).length : 0]),
    );
  });
  expect(due).toMatchObject({ 'naturales-animales': 3, 'naturales-entorno': 1, religion: 2, 'math-exam': 0 });
  for (const [id, slugs] of Object.entries(ROOMS)) {
    await tap(door(page, id));
    for (const slug of slugs) {
      await expect(card(page, slug)).toBeVisible(); // no room has a second page today
      if (due[slug]) {
        await expect(review(page, slug)).toHaveText(String(due[slug]));
        await expect(review(page, slug)).toHaveAttribute('href', `games/${slug}/?fallos`);
      } else await expect(review(page, slug)).toHaveCount(0);
    }
    await page.keyboard.press('Escape');
    await expect(room(page)).toHaveCount(0);
  }
  await tap(door(page, 'ark'));
  await tap(review(page, 'religion'));
  await expect(page).toHaveURL(/\/games\/religion\/\?fallos$/);
});

test('e: a game whose rounds differ in length shows the best score alone, the others «of how many» with stars', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await open(page, '/');
  await page.evaluate(() => {
    KF.finishGame('column-math', { score: 7, max: 12, bonus: 0 });
    KF.finishGame('column-math', { score: 1, max: 6, bonus: 0 });
    KF.finishGame('math-exam', { score: 6, max: 8, bonus: 0 });
    KF.finishGame('math-exam', { score: 1, max: 1, bonus: 0 });
    KF.finishGame('penalty-multiply', { score: 8, max: 12, bonus: 0 });
  });
  await page.reload();
  await ready(page);
  const record = (slug) => card(page, slug).locator('.school-record');
  await tap(door(page, 'math'));
  for (const [slug, best] of [
    ['column-math', 7],
    ['math-exam', 6],
  ]) {
    await expect(record(slug)).toHaveText(`Рекорд: ${best}`);
    await expect(record(slug).locator('canvas, svg, img')).toHaveCount(0);
  }
  await page.keyboard.press('Escape');
  await tap(door(page, 'stadium'));
  await expect(record('penalty-multiply')).toHaveText('8 / 12');
  await expect(record('penalty-multiply')).toHaveAccessibleName('Рекорд: 8 з 12');
});

test('e: new progress updates the open room in place: same room, same focus', { tag: '@laptop' }, async ({ page, tap }) => {
  await school(page);
  await tap(door(page, 'lab'));
  await expect(room(page)).toBeVisible();
  const play = card(page, 'naturales-entorno').locator('a[data-focus="play"]');
  await play.focus();
  await room(page).evaluate((el) => {
    el.dataset.same = 'yes';
  });
  await mistakes(page, 'naturales-animales', ['a/1', 'a/2']);
  await expect(review(page, 'naturales-animales')).toHaveText('2');
  await isFocused(play);
  // the card with the focus changes itself
  await mistakes(page, 'naturales-entorno', ['b/1']);
  await expect(review(page, 'naturales-entorno')).toHaveText('1');
  await isFocused(play);
  await expect(room(page)).toHaveAttribute('data-same', 'yes');
});

test('e: new progress does not move the focus or the pupil in the school', { tag: '@laptop' }, async ({ page, tap }) => {
  await school(page);
  await tap(door(page, 'math'));
  await page.keyboard.press('Escape');
  await isFocused(door(page, 'math'));
  await door(page, 'math').evaluate((el) => {
    el.dataset.same = 'yes';
  });
  await mistakes(page, 'math-exam', ['llevadas.1.v1']);
  await page.evaluate(() => KF.finishGame('dictado', { score: 1, max: 10 }));
  await expect(door(page, 'math')).toHaveAccessibleName('Математика. Повторити: 1');
  await expect(hud(page, 'continue')).toHaveAttribute('href', 'games/dictado/');
  await isFocused(door(page, 'math'));
  await expect(door(page, 'math')).toHaveAttribute('data-same', 'yes');
  expect(await pupilAt(page)).toBe('math');
});

// ---------- f. album and awards ----------

for (const [name, panel] of [
  ['album', '#panel-album'],
  ['awards', '#panel-awards'],
])
  for (const [how, leave] of [
    ['«До школи»', (page, tap) => tap(back(page))],
    ['Esc', (page) => page.keyboard.press('Escape')],
    ['Back', (page) => page.goBack()],
  ])
    test(`f: ${name} opens from the school, ${how} leads back, the focus returns to the button`, async ({ page, tap }) => {
      await school(page);
      await hud(page, name).focus();
      await tap(hud(page, name));
      await expect(html(page)).toHaveAttribute('data-home', name);
      await expect(page.locator(panel)).toBeVisible();
      await expect(page.locator('#school')).toBeHidden();
      await expect(page.locator('#games-list')).toBeHidden();
      await expect(back(page)).toBeInViewport();
      await expect(back(page)).toHaveText(/До школи/);
      await leave(page, tap);
      await ready(page);
      await expect(page.locator('#school')).toBeVisible();
      await expect(page.locator(panel)).toBeHidden();
      await isFocused(hud(page, name));
      expect(new URL(page.url()).hash).toBe('');
    });

for (const [hash, name, shown] of [
  ['#album', 'album', '#col-football'],
  ['#football', 'album', '#col-football'],
  ['#creatures', 'album', '#col-creatures'],
  ['#starwars', 'album', '#col-starwars'],
  ['#awards', 'awards', '#achievement-grid'],
])
  test(`f: the link ${hash} opens its page, «До школи» shows the school`, { tag: '@laptop' }, async ({ page, tap }) => {
    await page.goto(`/?parent${hash}`);
    await expect(html(page)).toHaveAttribute('data-home', name);
    await expect(page.locator(shown)).toBeVisible();
    await expect(page.locator(`#school, .tabs, .hero`).filter({ visible: true })).toHaveCount(0);
    await tap(back(page));
    await ready(page);
    expect(new URL(page.url()).hash).toBe('');
  });

test('f: a new player in the exchanger: «До ігор» leads to the school', { tag: '@laptop' }, async ({ page, tap }) => {
  await school(page);
  await login(page, tap);
  await tap(hud(page, 'album'));
  await tap(page.locator('#col-football [data-trade-open]'));
  await tap(page.locator('#trade-dialog').getByRole('button', { name: /До ігор/ }));
  await ready(page);
  await expect(page.locator('#school')).toBeVisible();
  await expect(page.locator('#games-list')).toBeHidden();
  expect(new URL(page.url()).hash).toBe('');
});

test('f: Esc closes the open player menu first, the next one leads to the school', { tag: '@laptop' }, async ({ page, tap }) => {
  await school(page);
  await login(page, tap);
  await tap(hud(page, 'album'));
  await tap(page.locator('#who-btn'));
  await expect(page.locator('#who-menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#who-menu')).toBeHidden();
  await expect(html(page)).toHaveAttribute('data-home', 'album');
  await page.keyboard.press('Escape');
  await ready(page);
});

test('f: a pack from the album costs 10 coins, the school shows what is left', { tag: '@laptop' }, async ({ page, tap }) => {
  await school(page);
  await expect(hud(page, 'profile')).toHaveAccessibleName(/Монети: 100$/);
  await tap(hud(page, 'album'));
  await tap(page.locator('#open-pack'));
  await tap(page.locator('#pack-skip'));
  await expect(page.locator('#pack-summary')).toBeVisible();
  expect(await coins(page)).toBe(90);
  // Esc belongs to the dialog first
  await page.keyboard.press('Escape');
  await expect(page.locator('#pack-dialog')).toBeHidden();
  await expect(html(page)).toHaveAttribute('data-home', 'album');
  await tap(back(page));
  await ready(page);
  await expect(hud(page, 'profile')).toHaveAccessibleName(/Монети: 90$/);
  await expect(page.locator('#school .school-who .school-coins')).toHaveText('90');
});

// ---------- g. the player ----------

/** Colours of a small picture, as #rrggbb. */
const colorsOf = (locator) =>
  locator.evaluate((canvas) => {
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    const found = new Set();
    for (let i = 0; i < data.length; i += 4)
      if (data[i + 3]) found.add(`#${[data[i], data[i + 1], data[i + 2]].map((n) => n.toString(16).padStart(2, '0')).join('')}`);
    return [...found];
  });
const face = (page) => page.locator('#school .school-face canvas');
const typePin = async (page, tap, pin) => {
  for (const digit of pin) await tap(page.locator(`#keypad [data-digit="${digit}"]`));
};
const login = async (page, tap) => {
  await tap(hud(page, 'profile'));
  await expect(page.locator('#step-pick')).toBeVisible();
  await tap(page.locator('#players .player:not(.player-add)').first());
  await typePin(page, tap, '1234');
  await expect(page.locator('#login-dialog')).toBeHidden();
};
const BLUE = '#2f7de1'; // shared/kit.js
const YELLOW = '#f2b632';
const GREEN = '#18a06a';
const PINK = '#e85b9a';

test('g: a guest signs in from the school: his name and his shirt', async ({ page, tap }) => {
  await school(page);
  await expect(hud(page, 'profile')).toHaveAccessibleName('Хто грає? Гість. Монети: 100');
  await login(page, tap);
  await ready(page);
  await expect(hud(page, 'profile')).toHaveAccessibleName(/^Мій профіль: Тестовий гравець\./);
  expect(await colorsOf(face(page))).toEqual(expect.arrayContaining([BLUE, YELLOW])); // k:stripes:blue:yellow:1
});

test('g: a player gets «profile / another player»; a new shirt from the profile is on him in the school', async ({ page, tap }) => {
  await school(page);
  await login(page, tap);
  await tap(hud(page, 'profile'));
  await expect(page.locator('#ask-dialog')).toBeVisible();
  await expect(page.locator('#ask-title')).toHaveText('Тестовий гравець');
  await expect(page.locator('#ask-yes')).toHaveText('Мій профіль');
  await expect(page.locator('#ask-no')).toHaveText('Інший гравець');
  await tap(page.locator('#ask-yes'));
  await expect(page).toHaveURL(/\/profile\/$/);
  await tap(page.locator('#kit-basic [data-pattern="halves"]'));
  await tap(page.locator('#kit-c1 [data-color="green"]'));
  await tap(page.locator('#kit-c2 [data-color="pink"]'));
  await tap(page.locator('#kit-save'));
  await expect.poll(() => page.evaluate(() => KF.auth.user.avatar)).toMatch(/^k:halves:green:pink:/);
  await page.goto('/');
  await ready(page);
  const colors = await colorsOf(face(page));
  expect(colors).toEqual(expect.arrayContaining([GREEN, PINK]));
  expect(colors).not.toContain(YELLOW);
});

test('g: «another player» signs out and asks who plays', { tag: '@laptop' }, async ({ page, tap }) => {
  await school(page);
  await login(page, tap);
  await tap(hud(page, 'profile'));
  await tap(page.locator('#ask-no'));
  await expect(page.locator('#step-pick')).toBeVisible();
  expect(await page.evaluate(() => KF.auth.user)).toBeNull();
  await tap(page.locator('#login-close'));
  await expect(hud(page, 'profile')).toHaveAccessibleName(/Гість/);
  await tap(door(page, 'lab'));
  await expect(room(page)).toBeVisible();
});

test('g: a new player ends up in the school in the chosen shirt', async ({ page, tap }) => {
  await school(page);
  await tap(hud(page, 'profile'));
  await tap(page.locator('#add-player'));
  await page.locator('#new-name').fill('Марко');
  await tap(page.locator('#new-colors [data-color="green"]'));
  await tap(page.locator('#new-avatars button', { hasText: '🦊' }));
  await tap(page.locator('#new-next'));
  await typePin(page, tap, '2468');
  await expect(page.locator('#pin-title')).toHaveText(/Повтори/);
  await typePin(page, tap, '2468');
  await expect(page.locator('#login-dialog')).toBeHidden();
  await ready(page);
  await expect(hud(page, 'profile')).toHaveAccessibleName(/^Мій профіль: Марко\./);
  expect(await colorsOf(face(page))).toContain(GREEN);
  await tap(door(page, 'lab'));
  await expect(room(page)).toBeVisible();
});

// ---------- h. a dialog over the school ----------

const routeNews = (page) =>
  page.route('**/shared/news.js', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.KF_NEWS = ${JSON.stringify([
        {
          id: 't-link',
          date: new Date().toISOString().slice(0, 10),
          sites: ['uk', 'es'],
          icon: '🐲',
          link: '#creatures',
          uk: { title: 'Тест: істоти', text: 'Нова колекція.' },
          es: { title: 'Prueba: criaturas', text: 'Colección nueva.' },
        },
      ])};`,
    }),
  );

/** While `dialog` is open the arrows do not walk and nothing is painted; after `close` both work again. */
const expectSleepUnder = async (page, dialog, close) => {
  await expect(dialog).toBeVisible();
  await page.waitForTimeout(300); // the last tick before the dialog
  const { feet } = await seen(page);
  await resetSeen(page);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(700);
  await page.keyboard.up('ArrowLeft');
  expect(await seen(page)).toMatchObject({ feet, paints: 0 });
  await expect(dialog).toBeVisible();
  await close();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect.poll(async () => (await seen(page)).paints, { message: 'small movements again' }).toBeGreaterThan(1);
  await holdArrow(page, 'ArrowLeft');
  expect((await seen(page)).feet[0], 'he walks again').toBeLessThan(feet[0] - 5);
  await page.keyboard.up('ArrowLeft');
};

test('h: «what’s new» over the school: no walking, no painting; then everything works', async ({ page, tap }) => {
  await routeNews(page);
  await school(page, { motion: true });
  await expectSleepUnder(page, page.locator('#news-dialog'), () => tap(page.locator('#news-ok')));
});

test('h: a note of the exchanger over the school: the same', async ({ page, tap }) => {
  await school(page, { motion: true });
  await page.evaluate(async () => {
    KF.answer('word-match', true); // only players who have played may trade
    await KF.auth.login(1, '1234');
  });
  const note = page.locator('#trade-note');
  await expectSleepUnder(page, note, async () => {
    await tap(note.locator('.tn-foot .btn-light')); // declines the invitation, then the card that came
    await expect(note.locator('.tn-item')).toBeVisible();
    await tap(note.locator('.tn-foot .btn:not(.btn-light)'));
  });
});

test('h: news lead from the school to the album and back', { tag: '@laptop' }, async ({ page, tap }) => {
  await routeNews(page);
  await school(page);
  await tap(page.locator('#news-list a.news-item'));
  await expect(html(page)).toHaveAttribute('data-home', 'album');
  await expect(page.locator('#col-creatures')).toBeVisible();
  await tap(back(page));
  await ready(page);
});

// ---------- i. rotation ----------

test('i: a turned tablet keeps the pupil in his room and an open room open', async ({ page, tap }) => {
  test.skip(test.info().project.name !== 'laptop', 'one tablet is enough');
  const stand = { width: 820, height: 1180 };
  const lie = { width: 1180, height: 820 };
  const shape = async (name) => expect(page.locator('#school > .school')).toHaveClass(new RegExp(`\\bis-${name}\\b`));
  await page.setViewportSize(stand);
  await school(page);
  await shape('tall');
  for (const id of ['globe', 'ark', 'english', 'stadium']) {
    await tap(door(page, id));
    await page.keyboard.press('Escape');
    expect(await pupilAt(page)).toBe(id);
    await page.setViewportSize(lie);
    await shape('mid');
    expect(await pupilAt(page), 'lying').toBe(id);
    await isFocused(door(page, id));
    await page.setViewportSize(stand);
    await shape('tall');
    expect(await pupilAt(page), 'standing again').toBe(id);
  }
  await tap(door(page, 'library'));
  await card(page, 'dictado').locator('a[data-focus="play"]').focus();
  await page.setViewportSize(lie);
  await shape('mid');
  await expect(card(page, 'dictado')).toBeVisible();
  await isFocused(card(page, 'dictado').locator('a[data-focus="play"]'));
  await page.keyboard.press('Escape');
  await expect(room(page)).toHaveCount(0);
  expect(await pupilAt(page)).toBe('library');
});

// ---------- j. evening, snow, tree ----------

/** Mean brightness of the scene and the picture of the hall. */
const sceneNow = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector('.school-scene > canvas');
    const ctx = canvas.getContext('2d');
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2];
    const { style } = document.querySelector('.school-door[data-place="hall"]');
    const scale = Number.parseFloat(canvas.style.width) / canvas.width;
    const [x, y, w, h] = ['left', 'top', 'width', 'height'].map((side) => Math.round(Number.parseFloat(style[side]) / scale));
    return {
      light: sum / (data.length / 4) / 3,
      flakes: window.__seen.flakes,
      hall: ctx.getImageData(x, y, w, h).data.join(),
    };
  });
const atMoment = async (page, moment) => {
  await page.clock.install({ time: new Date(moment) });
  await school(page);
  return sceneNow(page);
};

test('j: 19:59 → 20:00: it gets dark without a reload, 6:59 → 7:00: light again', { tag: '@laptop' }, async ({ page }) => {
  // the coins on the map are others after midnight UTC (KG-19): here both days have none, only the light changes
  await page.addInitScript(() => {
    const none = { set: '', got: {} };
    sessionStorage.setItem('kf-progress-test', JSON.stringify({ v: 1, coins: 100, finds: { '2026-10-20': none, '2026-10-21': none } }));
  });
  const day = await atMoment(page, '2026-10-20T19:59:00+02:00');
  await page.clock.runFor(30_000);
  expect((await sceneNow(page)).light).toBe(day.light);
  await page.clock.runFor(45_000);
  const evening = await sceneNow(page);
  expect(evening.light).toBeLessThan(day.light * 0.8);
  await page.clock.fastForward('10:58:00');
  expect((await sceneNow(page)).light).toBe(evening.light);
  await page.clock.fastForward('02:00');
  await expect.poll(async () => (await sceneNow(page)).light).toBe(day.light); // painted with a later frame
});

test('j: 15 → 16 February: the snow is gone without a reload', { tag: '@laptop' }, async ({ page }) => {
  expect((await atMoment(page, '2027-02-15T23:59:00+01:00')).flakes).toBeGreaterThan(0);
  await page.clock.runFor(30_000);
  expect((await sceneNow(page)).flakes).toBeGreaterThan(0);
  await page.clock.runFor(45_000);
  expect((await sceneNow(page)).flakes).toBe(0);
});

test('j: 7 → 8 January: the tree is gone from the hall, the snow stays', { tag: '@laptop' }, async ({ page, context }) => {
  const other = await context.newPage();
  const without = await atMoment(other, '2027-01-12T23:30:00+01:00');
  await other.close();
  const withTree = await atMoment(page, '2027-01-07T23:59:00+01:00');
  expect(withTree.hall).not.toBe(without.hall);
  await page.clock.runFor(75_000);
  const after = await sceneNow(page);
  expect(after.hall === without.hall).toBe(true);
  expect(after.flakes).toBeGreaterThan(0);
});

// ---------- k. without movement, without a canvas ----------

test('k: reduced motion: no walk, the room opens at once', { tag: '@laptop' }, async ({ page, tap }) => {
  await page.clock.install();
  await school(page);
  await stopClock(page);
  await resetSeen(page);
  await tap(door(page, 'ark')); // the clock stands still
  await expect(card(page, 'religion')).toBeVisible();
  expect(await pupilAt(page)).toBe('ark');
  await page.keyboard.press('Escape');
  await expect(room(page)).toHaveCount(0);
  await resetSeen(page);
  await page.clock.runFor(3000);
  expect(await seen(page)).toMatchObject({ frames: 0, paints: 0 }); // and nothing moves by itself
});

test('k: no canvas: the doors, the rooms, the album and «continue» still work', async ({ page, tap }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page, '/');
  await ready(page);
  for (const [id, slug] of [
    ['globe', 'sociales-clima'],
    ['ark', 'religion'],
  ]) {
    await expect(door(page, id)).toContainText(id === 'ark' ? 'Ковчег' : 'Глобус');
    await tap(door(page, id));
    await expect(card(page, slug)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(room(page)).toHaveCount(0);
  }
  await tap(hud(page, 'album'));
  await expect(page.locator('#panel-album')).toBeVisible();
  await tap(back(page));
  await ready(page);
  await tap(door(page, 'math'));
  await tap(card(page, 'column-math').locator('a[data-focus="play"]'));
  await expect(page).toHaveURL(/\/games\/column-math\/$/);
});

// ---------- l. sizes, names, language ----------

/** What is wrong with the controls: too small, covered, nameless. What is on the map is looked at after the view has moved to it. */
const badControls = (page) =>
  page.evaluate(async () => {
    const inside = document.querySelector('.school-room') || document.getElementById('school');
    const view = document.querySelector('.school-view');
    const { scrollLeft, scrollTop } = view;
    const bad = [];
    // the pointers at the edges come and go with the view: they have their own tests
    for (const el of inside.querySelectorAll('a, button:not(.school-pointer)')) {
      const [x, y] = [view.scrollLeft, view.scrollTop];
      if (view.contains(el)) el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' });
      if (view.scrollLeft !== x || view.scrollTop !== y) await new Promise((resolve) => setTimeout(resolve, 400));
      const { left, top, width, height } = el.getBoundingClientRect();
      const name = (el.getAttribute('aria-label') || el.textContent).trim();
      const which = name || el.outerHTML.slice(0, 80);
      if (!name) bad.push(`${which}: no name`);
      if (width < 47.99 || height < 47.99) bad.push(`${which}: ${width} × ${height}`);
      const hit = document.elementFromPoint(left + width / 2, top + height / 2);
      if (!hit || !el.contains(hit)) bad.push(`${which}: covered by ${hit?.outerHTML.slice(0, 60)}`);
    }
    view.scrollTo({ left: scrollLeft, top: scrollTop, behavior: 'instant' });
    return bad;
  });
/** Nothing can be scrolled: not the page, not the games of a room. Only the map is wider than the screen (KG-18), but not higher. */
const expectNoScroll = async (page, name) => {
  const extra = await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('.school-view, .school-games')].map((el) => {
      const { overflowX, overflowY } = getComputedStyle(el);
      const isMap = el.matches('.school-view');
      // the scene ends with a part of its last pixel (< 6 px)
      const rest = (overflow, px) => ((isMap || /hidden|clip/.test(overflow)) && px < 6 ? 0 : px);
      return {
        what: el.className || 'page',
        down: rest(overflowY, el.scrollHeight - el.clientHeight),
        aside: isMap ? 0 : rest(overflowX, el.scrollWidth - el.clientWidth),
      };
    }),
  );
  for (const { what, down, aside } of extra) expect(Math.max(down, aside), `${name}: ${what}`).toBeLessThanOrEqual(1);
};

for (const [width, height] of [
  [1366, 657],
  [1280, 650],
  [1180, 820],
  [820, 1180],
])
  for (const lang of ['uk', 'es'])
    test(`l: ${width}x${height} (${lang}): no scroll, every control is named and at least 48 px`, async ({ page }) => {
      test.skip(test.info().project.name !== 'laptop', 'the sizes are set here');
      await page.setViewportSize({ width, height });
      await page.addInitScript(watch);
      await open(page, '/', { lang });
      await ready(page);
      // as full as it gets: a last game, records and 🔁 everywhere
      await page.evaluate(() => {
        for (const { slug, reviewRound } of KF.siteGames()) {
          KF.finishGame(slug, { score: 7, max: 10 });
          if (reviewRound) for (let i = 0; i < 12; i++) KF.mistake(slug, `t/${i}`, 'w');
        }
      });
      await expect(door(page, 'ark')).toHaveAccessibleName(/12$/);
      await expect(hud(page, 'continue')).toBeInViewport({ ratio: 1 });
      await expectNoScroll(page, 'school');
      expect(await badControls(page)).toEqual([]);
      if (lang === 'es') await expectNoCyrillic(page, 'in the school');
      for (const id of Object.keys(ROOMS)) {
        await door(page, id).click();
        await expect(room(page)).toBeVisible();
        await expectNoScroll(page, id);
        expect(await badControls(page), id).toEqual([]);
        if (lang === 'es') await expectNoCyrillic(page, `in the room ${id}`);
        await page.keyboard.press('Escape');
        await expect(room(page)).toHaveCount(0);
      }
      await hud(page, 'album').click();
      const box = await back(page).boundingBox();
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(48);
      if (lang === 'es') await expectNoCyrillic(page, 'in the album');
    });

// KG-4: «ten new games do not make the first screen longer»
for (const [width, height] of [
  [1280, 650],
  [1180, 820],
  [820, 1180],
])
  test(`l: ${width}x${height}: ten more games in the rooms change nothing on the map`, async ({ page }) => {
    test.skip(test.info().project.name !== 'laptop', 'the sizes are set here');
    await page.setViewportSize({ width, height });
    const boxes = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('#school .school-scene > canvas, #school .school-door, #school [data-hud]')].map((el) => {
          const { x, y, width: w, height: h } = el.getBoundingClientRect();
          return [el.dataset.place || el.dataset.hud || 'map', x, y, w, h].join(' ');
        }),
      );
    await open(page, '/');
    await ready(page);
    const before = await boxes();
    const count = await page.evaluate(() => KF.siteGames().length);
    await routeGames(page, { add: { library: 4, math: 3, stadium: 2, ark: 1 } });
    await page.reload();
    await ready(page);
    expect(await page.evaluate(() => KF.siteGames().length)).toBe(count + 10);
    expect(await boxes()).toEqual(before);
    await expectNoScroll(page, 'the map');
    await door(page, 'ark').click();
    await expect(room(page).locator('.school-game')).toHaveCount(2); // they are really there
  });

for (const [width, height] of [
  [360, 740],
  [844, 390],
])
  test(`l: a phone ${width}x${height}: buttons without words still have names, all of them at least 48 px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await school(page);
    await mistakes(page, 'math-exam', ['a']);
    const wrong = () =>
      page.evaluate(() =>
        [...(document.querySelector('.school-room') || document.getElementById('school')).querySelectorAll('a, button')]
          .map((el) => ({ name: (el.getAttribute('aria-label') || el.innerText).trim(), box: el.getBoundingClientRect(), el }))
          .filter(({ name, box }) => !name || box.width < 47.99 || box.height < 47.99)
          .map(({ name, box, el }) => `${name || el.outerHTML.slice(0, 80)}: ${box.width} × ${box.height}`),
      );
    expect(await wrong()).toEqual([]);
    await expect(hud(page, 'awards')).toHaveAccessibleName('Досягнення');
    await door(page, 'math').click();
    await expect(review(page, 'math-exam')).toBeVisible();
    expect(await wrong()).toEqual([]);
  });

test('l: es: the hint, the pier and the way back are Spanish', { tag: '@laptop' }, async ({ page, tap }) => {
  await routeStatuses(page, { island: null });
  await school(page, { lang: 'es' });
  await expect(advice(page)).toHaveText('¡Toca una clase!');
  await expect(door(page, 'pier')).toContainText('Pronto');
  await tap(door(page, 'pier'));
  await expect(page.locator('#school [role="status"]')).toContainText('¡Pronto abrimos!');
  await expectNoCyrillic(page, 'at the pier');
  await tap(hud(page, 'awards'));
  await expect(back(page)).toHaveText(/A la escuela/);
  await expectNoCyrillic(page, 'on the awards');
});

// ---------- m. painting ----------

/** What the page does in `ms` of its own time, however slow this computer is. */
const during = async (page, ms) => {
  await resetSeen(page);
  await page.clock.runFor(ms);
  return seen(page);
};

test('m: standing still: no animation frames, at most 8 small repaints a second, none after 20 s', async ({ page, tap }) => {
  await page.clock.install({ time: new Date('2026-12-20T12:00:00+01:00') }); // with snow
  await school(page, { motion: true });
  await stopClock(page);
  await page.clock.runFor(1000);
  // scene px of what is seen: the world is much bigger, and only what is seen is painted (KG-18)
  const view = await page.evaluate(() => {
    const canvas = document.querySelector('.school-scene > canvas');
    const { clientWidth, clientHeight } = document.querySelector('.school-view');
    return (clientWidth * clientHeight) / (Number.parseFloat(canvas.style.width) / canvas.width) ** 2;
  });
  await page.locator('#school .school-next').dispatchEvent('pointerdown'); // the player is here
  const still = await during(page, 2000);
  expect(still.frames).toBe(0);
  expect(still.paints).toBeGreaterThan(0);
  expect(still.paints).toBeLessThanOrEqual(16);
  expect(still.pixels / still.paints).toBeLessThan(view * 0.15);
  await page.clock.runFor(20_000);
  expect(await during(page, 5000)).toMatchObject({ frames: 0, paints: 0 });

  // a walk has frames, one small repaint each, and ends
  await resetSeen(page);
  await tap(door(page, 'globe'));
  await page.clock.runFor(300);
  const walk = await seen(page);
  expect(walk.frames).toBeGreaterThan(5);
  expect(walk.paints).toBeLessThanOrEqual(walk.frames + 4); // + the small movements
  expect(walk.pixels / walk.paints).toBeLessThan(view * 0.25);
  await page.clock.runFor(1300);
  await expect(room(page)).toBeVisible();
  expect(await during(page, 3000), 'behind an open room').toMatchObject({ frames: 0, paints: 0 });
});

test('m: nothing is painted behind the album, behind a dialog and in a hidden tab', { tag: '@laptop' }, async ({ page, tap }) => {
  await page.clock.install({ time: new Date('2026-12-20T12:00:00+01:00') });
  await school(page, { motion: true });
  await stopClock(page);
  const awake = async (name) => {
    await page.locator('#school .school-next').dispatchEvent('pointerdown');
    expect((await during(page, 1000)).paints, `${name}: it lives again`).toBeGreaterThan(0);
  };
  await awake('at first');

  await tap(hud(page, 'album'));
  await expect(html(page)).toHaveAttribute('data-home', 'album');
  await page.clock.runFor(1000);
  expect(await during(page, 2000), 'album').toMatchObject({ frames: 0, paints: 0 });
  await tap(back(page));
  await ready(page);
  await awake('after the album');

  await tap(hud(page, 'profile'));
  await expect(page.locator('#login-dialog')).toBeVisible();
  await page.clock.runFor(1000);
  expect(await during(page, 2000), 'dialog').toMatchObject({ frames: 0, paints: 0 });
  await tap(page.locator('#login-close'));
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await awake('after the dialog');

  const hide = (on) =>
    page.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
      document.dispatchEvent(new Event('visibilitychange'));
    }, on);
  await tap(door(page, 'globe')); // hidden in the middle of a walk
  await page.clock.runFor(100);
  await hide(true);
  expect(await during(page, 3000), 'hidden').toMatchObject({ frames: 0, paints: 0 });
  await hide(false);
  await expect(room(page)).toHaveCount(0);
  await awake('visible again');
  expect(await pupilAt(page)).toBe('globe');
});
