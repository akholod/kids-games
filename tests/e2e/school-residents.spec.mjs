// KG-20: the residents of «Моя школа» talk in speech bubbles (home/residents-art.js, home/school.js). Expected values:
// .pi/plan-residents.md. What they say and in which order: tests/unit/school-residents.test.mjs; where they stand on every plan:
// tests/unit/school-residents-place.test.mjs. `laptop` walks with the keys and clicks, `phone` with real fingers; the clock is stopped.
import { test, expect, coins, expectNoCyrillic } from './helpers.mjs';
import { arrow, door, during, feet, fingersOf, hud, ready, room, school, seen } from './school-helpers.mjs';

test.use({ home: 'school', timezoneId: 'Europe/Madrid' });

const ALL = ['stadium', 'english', 'math', 'lab', 'library', 'globe', 'horreo', 'ark'];
const CYRILLIC = /\p{Script=Cyrillic}/u;

const resident = (page, id) => page.locator(`#school button.school-resident[data-resident="${id}"]`);
const bubble = (page) => page.locator('#school .school-bubble').filter({ visible: true });
const words = (page) => bubble(page).locator('.school-bubble-text');
const goThere = (page) => bubble(page).locator('button.school-bubble-go');
const status = (page) => page.locator('#school [role="status"]');

/** Every bubble that has been on the screen since the page was opened, also one that is gone already: { who, text }. */
const recordBubbles = (page) =>
  page.addInitScript(() => {
    window.__bubbles = [];
    let last = null;
    const look = () => {
      const shown = [...document.querySelectorAll('.school-bubble')].find((box) => box.checkVisibility());
      const now = shown ? `${shown.dataset.who}|${shown.querySelector('.school-bubble-text')?.textContent}` : null;
      if (now && now !== last) window.__bubbles.push(now);
      last = now;
    };
    new MutationObserver(look).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  });
const spoken = (page) => page.evaluate(() => window.__bubbles.map((line) => line.split('|')[0]));

/** The school with a stopped clock (school-helpers); he stands at `spot`. */
const start = async (page, options) => {
  await recordBubbles(page);
  await school(page, options);
};
const speaks = async (page, tap, id) => {
  await tap(resident(page, id));
  await expect(bubble(page)).toHaveCount(1);
  await expect(bubble(page)).toHaveAttribute('data-who', id);
  return words(page).textContent();
};

/** Holds an arrow for `ms`: a key or a finger on the walking buttons. */
const walk = async (page, isMobile, direction, ms) => {
  if (isMobile) {
    const fingers = await fingersOf(page);
    await fingers.down(1, arrow(page, direction));
    await page.clock.runFor(ms);
    await fingers.up(1);
  } else {
    const key = `Arrow${direction[0].toUpperCase()}${direction.slice(1)}`;
    await page.keyboard.down(key);
    await page.clock.runFor(ms);
    await page.keyboard.up(key);
  }
  await page.clock.runFor(300);
};

/** A quiet school: every game has been played, but `fresh`; `due` = a game with tasks to review. */
const history = async (page, { fresh = [], due = null }) => {
  await page.evaluate(
    ([untouched, review]) => {
      for (const { slug } of KF.siteGames()) if (!untouched.includes(slug)) KF.finishGame(slug, { score: 1, max: 10, bonus: 0 });
      if (review) for (const key of ['a/1', 'a/2']) KF.mistake(review, key, 'w');
    },
    [fresh, due],
  );
  await page.clock.runFor(100);
};

// ---------- when he speaks ----------

test('he speaks once when the pupil has walked to him and stopped; again only after a new arrival', async ({ page, isMobile }) => {
  await start(page, { spot: 'hall' });
  await walk(page, isMobile, 'left', 2500); // the English room is next to the hall, he stops at its wall
  expect(await spoken(page)).toEqual(['english']);
  await expect(bubble(page)).toHaveAttribute('data-kind', 'chat');
  await expect(bubble(page)).toHaveAttribute('data-who', 'english');
  await page.clock.runFor(30_000);
  expect(await spoken(page), 'he stands there').toEqual(['english']);
  await walk(page, isMobile, 'right', 150);
  expect(await spoken(page), 'a few steps in the same room are no arrival').toEqual(['english']);
  await walk(page, isMobile, 'right', 2500);
  await walk(page, isMobile, 'left', 6000);
  expect(await spoken(page)).toContain('english');
  expect((await spoken(page)).filter((who) => who === 'english')).toHaveLength(2);
});

test('nobody calls after a pupil who walks past', { tag: '@laptop' }, async ({ page, isMobile }) => {
  test.skip(isMobile, 'a standing phone has no place to walk past on one line with an end behind it');
  await start(page, { spot: 'hall' });
  await page.keyboard.down('ArrowRight');
  await page.clock.runFor(8000); // past the stadium and the hórreo to the end of the yard, where nobody lives (KG-18)
  await page.keyboard.up('ArrowRight');
  await page.clock.runFor(300);
  expect(await spoken(page)).toEqual([]);
  await walk(page, false, 'left', 800); // back to the last place, and he stops there
  expect(await spoken(page)).toEqual(['horreo']);
});

test('reduced motion: he speaks after a press of an arrow too', { tag: '@laptop' }, async ({ page, isMobile }) => {
  await start(page, { spot: 'hall', motion: false });
  await walk(page, isMobile, 'left', 50);
  expect(await spoken(page)).toEqual(['english']);
});

test('silence on load, after a reload, and when a door is tapped', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page, { spot: 'lab' });
  await page.clock.runFor(5000);
  expect(await spoken(page), 'on load').toEqual([]);
  await page.reload();
  await ready(page);
  await page.clock.runFor(5000);
  expect(await spoken(page), 'back from another page').toEqual([]);

  await tap(door(page, 'globe'));
  await page.clock.runFor(1500);
  await expect(room(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(room(page)).toHaveCount(0);
  await page.clock.runFor(3000);
  expect(await spoken(page), 'on the way to a door, in the room and after it').toEqual([]);
});

test('a tap on him: he speaks, no room opens, the pupil stays; every tap another line, the screen reader hears it', async ({
  page,
  tap,
}) => {
  await start(page, { spot: 'hall' });
  await history(page, {}); // nothing to advise: only greetings
  const before = await feet(page);
  const lines = [];
  for (let i = 0; i < 4; i++) {
    lines.push(await speaks(page, tap, 'horreo'));
    await expect(status(page)).toContainText(lines[i]);
    await page.clock.runFor(1600); // longer than any run to a door
  }
  expect(new Set(lines).size, lines.join(' / ')).toBe(4);
  await expect(room(page)).toHaveCount(0);
  expect(await feet(page)).toEqual(before);
  await expect(page).toHaveURL(/\/\?parent$/);
});

test('one bubble at a time: the next resident takes the word', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page);
  for (const id of ['horreo', 'ark', 'library']) await speaks(page, tap, id); // counts the bubbles
  expect(await spoken(page)).toEqual(['horreo', 'ark', 'library']);
});

// ---------- hints lead ----------

/** Taps until he gives a hint. Greetings and hints take turns, so the second line is one. */
const hintOf = async (page, tap, id) => {
  await speaks(page, tap, id);
  await expect(goThere(page), 'a greeting leads nowhere').toHaveCount(0);
  await speaks(page, tap, id);
};
const openedBy = async (page, tap, slug) => {
  await tap(goThere(page));
  await page.clock.runFor(1500);
  await expect(room(page).locator(`.school-game[data-slug="${slug}"]`)).toBeVisible();
  await expect(bubble(page)).toHaveCount(0);
};

test('a review is waiting: the button of the hint has the name of the room and opens it', async ({ page, tap }) => {
  await start(page);
  await history(page, { due: 'naturales-animales' });
  await hintOf(page, tap, 'horreo');
  await expect(bubble(page)).toHaveAttribute('data-kind', 'due');
  await expect(goThere(page)).toHaveAttribute('data-to', 'lab');
  await expect(goThere(page)).toHaveText(/^\s*Лабораторія\s*→\s*$/);
  await openedBy(page, tap, 'naturales-animales');
});

test('a game never played: the button opens its room', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page);
  await history(page, { fresh: ['religion'] });
  await hintOf(page, tap, 'stadium');
  await expect(bubble(page)).toHaveAttribute('data-kind', 'fresh');
  await expect(goThere(page)).toHaveAttribute('data-to', 'ark');
  await expect(goThere(page)).toHaveText(/^\s*Ковчег\s*→\s*$/);
  await openedBy(page, tap, 'religion');
});

test('a hint about his own place: «Зайти →» goes in', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page);
  await history(page, { due: 'naturales-animales' });
  await hintOf(page, tap, 'lab');
  await expect(goThere(page)).toHaveAttribute('data-to', 'lab');
  await expect(goThere(page)).toHaveText(/^\s*Зайти\s*→\s*$/);
  await openedBy(page, tap, 'naturales-animales');
});

// ---------- the bubble goes away ----------

/** A point of the scene where there is nothing to press. */
const emptySpot = (page) =>
  page.evaluate(() => {
    const { left, top, right, bottom } = document.querySelector('.school-view').getBoundingClientRect();
    for (let y = top + 6; y < bottom; y += 6)
      for (let x = left + 6; x < right; x += 6) {
        const hit = document.elementFromPoint(x, y);
        if (hit?.closest('.school-scene') && !hit.closest('button, a, .school-bubble')) return { x, y };
      }
    throw new Error('no empty spot in the scene');
  });

test('it goes away: he walks on, Esc, a tap elsewhere, a room, the album', async ({ page, tap, isMobile }) => {
  await start(page, { spot: 'hall' });
  await speaks(page, tap, 'horreo');
  if (isMobile) {
    const fingers = await fingersOf(page);
    await fingers.down(1, arrow(page, 'left'));
    await page.clock.runFor(100);
    await expect(bubble(page), 'he walks').toHaveCount(0);
    await fingers.up(1);
  } else {
    await page.keyboard.down('ArrowLeft');
    await page.clock.runFor(100);
    await expect(bubble(page), 'he walks').toHaveCount(0);
    await page.keyboard.up('ArrowLeft');
  }
  await page.clock.runFor(300);

  await speaks(page, tap, 'horreo');
  await page.keyboard.press('Escape');
  await expect(bubble(page), 'Esc').toHaveCount(0);

  await speaks(page, tap, 'horreo');
  const { x, y } = await emptySpot(page);
  if (isMobile) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await expect(bubble(page), 'a tap elsewhere').toHaveCount(0);

  await speaks(page, tap, 'horreo');
  await tap(door(page, 'math'));
  await page.clock.runFor(1500);
  await expect(room(page)).toBeVisible();
  await expect(bubble(page), 'a room').toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(room(page)).toHaveCount(0);
  await expect(bubble(page), 'after the room').toHaveCount(0);

  await speaks(page, tap, 'horreo');
  await tap(hud(page, 'album'));
  await expect(page.locator('html')).toHaveAttribute('data-home', 'album');
  await tap(page.locator('.home-back'));
  await ready(page);
  await expect(bubble(page), 'after the album').toHaveCount(0);
});

test('it goes away by itself after about 8 seconds; a new line starts the time again', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page);
  await speaks(page, tap, 'horreo');
  await page.clock.runFor(6000);
  await expect(bubble(page)).toHaveCount(1);
  await speaks(page, tap, 'horreo');
  await page.clock.runFor(6500);
  await expect(bubble(page), 'the second line has its own 8 seconds').toHaveCount(1);
  await page.clock.runFor(3500);
  await expect(bubble(page)).toHaveCount(0);
});

test('it waits while the mouse or the focus is on it', { tag: '@laptop' }, async ({ page, tap, isMobile }) => {
  test.skip(isMobile, 'a mouse and a keyboard');
  await start(page);
  await history(page, { fresh: ['religion'] });
  await hintOf(page, tap, 'horreo');
  await words(page).hover();
  await page.clock.runFor(20_000);
  await expect(bubble(page), 'the mouse is on it').toHaveCount(1);
  await page.mouse.move(2, 2);
  await page.clock.runFor(10_000);
  await expect(bubble(page), 'the mouse has left').toHaveCount(0);

  // the only hint there is comes again after some greetings
  for (let i = 0; i < 4 && !(await goThere(page).count()); i++) await speaks(page, tap, 'horreo');
  await goThere(page).focus();
  await page.clock.runFor(20_000);
  await expect(bubble(page), 'the focus is on it').toHaveCount(1);
});

// ---------- the keyboard ----------

test('Enter opens the place where the pupil stands while somebody is speaking', { tag: '@laptop' }, async ({ page, tap, isMobile }) => {
  test.skip(isMobile, 'a keyboard');
  await start(page, { spot: 'hall' });
  await walk(page, false, 'left', 2500);
  await expect(bubble(page)).toHaveAttribute('data-who', 'english');
  // «Enter — зайти» can be read, over his head or in the bubble
  await expect(page.locator('#school :is(.school-prompt, .school-bubble) kbd').filter({ visible: true })).toHaveText(['Enter']);
  await page.keyboard.press('Enter');
  await expect(room(page).locator('.school-game[data-slug="english-animals"]')).toBeVisible();
  await expect(bubble(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(room(page)).toHaveCount(0);

  // the pupil walks again (the focus leaves the door), then the cow is clicked and answers from the yard
  await walk(page, false, 'left', 50);
  await speaks(page, tap, 'horreo');
  await page.keyboard.press('Enter');
  await page.clock.runFor(1500);
  await expect(room(page).locator('.school-game[data-slug="english-animals"]'), 'after a click on somebody else').toBeVisible();
});

// ---------- languages ----------

for (const lang of ['uk', 'es'])
  test(`${lang}: the frog speaks English, the others the language of the site; everybody has a name`, { tag: '@laptop' }, async ({
    page,
    tap,
  }) => {
    test.slow(); // sixteen lines
    await start(page, { lang });
    await history(page, { fresh: ['religion'], due: 'naturales-animales' });
    const names = [];
    for (const id of ALL) {
      names.push(await resident(page, id).getAttribute('aria-label'));
      const own = id === 'english' ? 'en' : lang;
      for (let i = 0; i < 2; i++) {
        const text = await speaks(page, tap, id); // a greeting, then a hint
        await expect(words(page)).toHaveAttribute('lang', own);
        if (own === 'uk') expect(text).toMatch(CYRILLIC);
        else expect(text).not.toMatch(CYRILLIC);
        if (lang === 'es') await expectNoCyrillic(page, `${id}: ${text}`);
      }
      await expect(goThere(page)).toHaveCount(1);
      await page.keyboard.press('Escape'); // his bubble may lie over the next one
    }
    expect(new Set(names.filter((name) => name?.trim())).size, names.join(', ')).toBe(ALL.length);
  });

// ---------- nothing is kept but what was said ----------

test('the real site: talking changes neither the progress nor the coins and asks the network for nothing', { tag: '@laptop' }, async ({
  page,
  tap,
  isMobile,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install({ time: new Date('2026-10-20T12:00:00+02:00') });
  await page.goto('/');
  await ready(page);
  await page.waitForLoadState('networkidle');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  expect(await page.evaluate(() => KF.TEST_MODE)).toBe(false);
  const kept = () =>
    page.evaluate(() => ({
      local: { ...localStorage },
      state: JSON.stringify(KF.get()),
      session: Object.keys(sessionStorage).filter((key) => !key.startsWith('kf-home-')),
    }));
  const before = [await kept(), await coins(page)];
  const requests = [];
  page.on('request', (request) => requests.push(request.url()));
  await walk(page, isMobile, 'left', 2500);
  await expect(bubble(page)).toHaveCount(1);
  for (const id of ['horreo', 'horreo', 'ark']) await speaks(page, tap, id);
  await page.clock.runFor(10_000);
  expect([await kept(), await coins(page)]).toEqual(before);
  // the icon of the tab is fetched by the browser itself, some time after the page has loaded
  expect(requests.filter((url) => !url.endsWith('/favicon-32.png'))).toEqual([]);
});

test('after a reload he goes on, he does not begin again', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page);
  await history(page, {});
  const first = await speaks(page, tap, 'horreo');
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('kf-home-said')).used.horreo)).toHaveLength(1);
  await page.reload(); // the same dice from the beginning: without a memory it would be the same line
  await ready(page);
  await page.clock.runFor(1000);
  expect(await speaks(page, tap, 'horreo')).not.toBe(first);
});

for (const broken of [
  '{oops',
  'null',
  '5',
  '"x"',
  '[]',
  '{}',
  '{"used":null}',
  '{"used":{"horreo":7},"hint":"","hinted":true}',
  '{"used":{"horreo":["x",99]},"hint":3,"hinted":false}',
])
  test(`broken kf-home-said does no harm: ${broken}`, { tag: '@laptop' }, async ({ page, tap }) => {
    await page.addInitScript((value) => sessionStorage.setItem('kf-home-said', value), broken);
    await start(page);
    for (let i = 0; i < 3; i++) expect((await speaks(page, tap, 'horreo')).length).toBeGreaterThan(5);
    await tap(door(page, 'ark'));
    await page.clock.runFor(1500);
    await expect(room(page)).toBeVisible();
  });

// ---------- a resident breaks down ----------

test.describe('an error', () => {
  test.use({ expectedErrors: /a broken resident/ });
  for (const [file, name] of [
    ['residents-art.js', 'drawResident'],
    ['residents-art.js', 'residentBox'],
    ['residents-art.js', 'residentTapBox'],
    ['residents.js', 'speak'],
  ])
    test(`in ${name}() leaves the school as it is`, { tag: '@laptop' }, async ({ page, tap }) => {
      await page.route(`**/home/${file}`, (route) =>
        route.fulfill({
          contentType: 'text/javascript',
          body: `export * from '/home/${file}?real'; export const ${name} = () => { throw new Error('a broken resident'); };`,
        }),
      );
      await start(page);
      if (name === 'speak') await tap(resident(page, 'horreo'));
      await tap(door(page, 'math'));
      await page.clock.runFor(1500);
      await expect(room(page).locator('.school-game[data-slug="math-exam"]')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(room(page)).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.dataset.home)).toBe('school');
    });
});

// ---------- sizes ----------

/** What the bubble that is shown now does wrong; `id` = who speaks, the pupil stands at his place. */
const problems = (page, id, lang) =>
  page.evaluate(
    async ([who, language]) => {
      const [{ layout, roomsFor, PLACES }, { residentBox }, { drawSchool }] = await Promise.all(
        ['places', 'residents-art', 'scene'].map((name) => import(`/home/${name}.js`)),
      );
      const root = document.getElementById('school');
      const canvas = document.querySelector('.school-scene > canvas');
      const { x: left, y: top } = canvas.getBoundingClientRect();
      const pad = !!document.querySelector('#school .kf-pad');
      const plan = layout({ width: root.clientWidth, height: root.clientHeight, dpr: devicePixelRatio, rooms: roomsFor({}), pad });
      const titleOf = (place) => PLACES[place].title[language].toLocaleUpperCase(language);
      const { signs } = drawSchool(plan, { titleOf, winter: false, tree: false, pierOpen: true });
      const rect = (el) => {
        const { left: l, top: t, right: r, bottom: b } = el.getBoundingClientRect();
        return { l, t, r, b };
      };
      const onScreen = ({ x, y, w, h }) => ({
        l: left + x * plan.scale,
        t: top + y * plan.scale,
        r: left + (x + w) * plan.scale,
        b: top + (y + h) * plan.scale,
      });
      const overlap = (a, b) => a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;
      const round = (box) => Object.values(box).map(Math.round).join(' ');
      const [feetX, feetY] = window.__seen.feet;
      const box = document.querySelector('.school-bubble');
      const me = rect(box);
      const bad = [];
      if (me.l < 0 || me.t < 0 || me.r > innerWidth || me.b > innerHeight) bad.push(`the bubble leaves the screen: ${round(me)}`);
      const things = {
        'the resident': onScreen(residentBox(plan, who)),
        'the sign': onScreen(signs[who]),
        'the pupil': onScreen({ x: feetX - 9, y: feetY - 30, w: 18, h: 30 }),
      };
      const prompt = document.querySelector('.school-prompt');
      if (prompt?.checkVisibility()) things['«Enter»'] = rect(prompt);
      for (const el of document.querySelectorAll('#school .school-pointer')) things[`the pointer ${el.dataset.to}`] = rect(el);
      for (const [name, thing] of Object.entries(things))
        if (overlap(me, thing)) bad.push(`the bubble ${round(me)} covers ${name} ${round(thing)}`);
      const hit = (el) => {
        const { l, t, r, b } = rect(el);
        return el.contains(document.elementFromPoint((l + r) / 2, (t + b) / 2));
      };
      for (const button of document.querySelectorAll('#school [data-hud], #school .kf-pad [data-pad]'))
        if (button.checkVisibility() && !hit(button)) bad.push(`${button.dataset.hud || button.dataset.pad} cannot be pressed`);
      const text = box.querySelector('.school-bubble-text');
      if (box.scrollWidth > box.clientWidth + 1 || text.scrollWidth > text.clientWidth + 1) bad.push('the words do not fit');
      const go = box.querySelector('.school-bubble-go');
      if (go) {
        const g = rect(go);
        if (matchMedia('(pointer: coarse)').matches && g.b - g.t < 44) bad.push(`the button is ${g.b - g.t} px high`);
        if (g.l < 0 || g.t < 0 || g.r > innerWidth || g.b > innerHeight) bad.push(`the button leaves the screen: ${round(g)}`);
        if (!hit(go)) bad.push('the button cannot be pressed');
      }
      return bad;
    },
    [id, lang],
  );

for (const [width, height, touch] of [
  [360, 640, true],
  [844, 390, true],
  [768, 1024, true],
  [1180, 820, true],
  [1280, 650, false],
  [1366, 657, false],
  [1920, 1080, false],
])
  for (const lang of ['uk', 'es'])
    test(`${width}x${height} (${lang}): every bubble is on the screen and covers neither him, nor his sign, nor the pupil`, async ({
      page,
      tap,
      isMobile,
    }) => {
      test.skip(isMobile !== touch, touch ? 'touch screens' : 'laptops');
      test.slow(); // eight places
      await page.setViewportSize({ width, height });
      await start(page, { lang, motion: false, spot: 'hall' });
      await history(page, { fresh: ['religion'], due: 'naturales-animales' });
      await page.keyboard.press('ArrowLeft'); // who uses the keys gets «Enter — зайти» too
      const bad = [];
      for (const id of ALL) {
        await tap(door(page, id)); // without motion he is there at once
        await expect(room(page)).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(room(page)).toHaveCount(0);
        await page.clock.runFor(100);
        const buttons = [];
        for (let i = 0; i < 2; i++) {
          await speaks(page, tap, id);
          buttons.push(await goThere(page).count());
          bad.push(...(await problems(page, id, lang)).map((what) => `${id}, ${buttons[i] ? 'a hint' : 'a greeting'}: ${what}`));
        }
        expect(buttons.sort(), `${id}: a greeting and a hint`).toEqual([0, 1]);
        await page.keyboard.press('Escape');
        await expect(bubble(page)).toHaveCount(0);
      }
      expect(bad).toEqual([]);
    });

for (const [width, height, touch] of [
  [360, 640, true],
  [844, 390, true],
  [1280, 800, false],
])
  for (const ms of [2500, 1000])
    test(`${width}x${height}: the same after a walk of ${ms} ms, wherever in the room the pupil has stopped`, async ({
      page,
      isMobile,
    }) => {
      test.skip(isMobile !== touch, touch ? 'touch screens' : 'laptops');
      await page.setViewportSize({ width, height });
      await start(page, { spot: 'hall' });
      await walk(page, isMobile, 'left', ms);
      const [who] = await spoken(page);
      expect(ALL).toContain(who);
      await expect(bubble(page)).toHaveAttribute('data-who', who);
      expect(await problems(page, who, 'uk')).toEqual([]);
    });

for (const [width, height] of [
  [360, 640],
  [844, 390],
  [1280, 800],
])
  test(`${width}x${height}: he can be pressed and lies over no door of another place`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await start(page);
    await expect(page.locator('#school .school-resident')).toHaveCount(ALL.length);
    const bad = [];
    for (const id of ALL) {
      // the yard is wider than the screen (KG-18): the view goes there first, then what lies at its edges comes to rest
      await resident(page, id).evaluate((button) => button.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'instant' }));
      await page.waitForTimeout(60); // the scroll event comes with a real frame, the clock of the page is stopped
      await page.clock.runFor(500);
      bad.push(
        ...(await resident(page, id).evaluate((button) => {
          const { resident: own } = button.dataset;
          const wrong = [];
          if (button.tabIndex !== -1) wrong.push(`${own} is in the way of Tab`);
          const r = button.getBoundingClientRect();
          const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          if (!button.contains(hit)) wrong.push(`${own} is covered by ${hit?.outerHTML.slice(0, 80)}`);
          for (const other of document.querySelectorAll('.school-door')) {
            const d = other.getBoundingClientRect();
            if (other.dataset.place !== own && r.left < d.right - 1 && d.left < r.right - 1 && r.top < d.bottom - 1 && d.top < r.bottom - 1)
              wrong.push(`${own} lies over the door ${other.dataset.place}`);
          }
          return wrong;
        })),
      );
    }
    expect(bad).toEqual([]);
  });

test('a line said from afar: the pointers make room for the bubble', async ({ page, tap, isMobile }) => {
  test.skip(!isMobile, 'a low lying phone has the least room');
  await page.setViewportSize({ width: 740, height: 360 });
  await start(page, { lang: 'es', spot: 'hall', motion: false });
  await expect(page.locator('#school .school-pointer').first()).toBeVisible();
  for (let i = 0; i < 4; i++) {
    const line = await speaks(page, tap, 'stadium');
    const over = await page.evaluate(() => {
      const box = document.querySelector('.school-bubble').getBoundingClientRect();
      return [...document.querySelectorAll('#school .school-pointer')]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.left < box.right - 1 && r.right > box.left + 1 && r.top < box.bottom - 1 && r.bottom > box.top + 1;
        })
        .map((el) => el.dataset.to);
    });
    expect(over, line).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(bubble(page)).toHaveCount(0);
  }
});

// ---------- sounds ----------

const talks = ({ sounds }) => sounds.filter(({ name }) => name === 'talk');

test('one line = one short soft «talk»; muted = none', { tag: '@laptop' }, async ({ page, tap, isMobile }) => {
  await start(page, { spot: 'hall' });
  await page.keyboard.press('Shift'); // the first gesture opens the sound
  await during(page, 0);
  await walk(page, isMobile, 'left', 2500);
  expect(talks(await seen(page)), 'he has walked there').toHaveLength(1);
  for (const id of ['horreo', 'horreo', 'ark']) {
    await during(page, 100);
    await speaks(page, tap, id);
    await page.clock.runFor(3000);
    const { sounds } = await seen(page);
    expect(sounds.map(({ name, played }) => [name, played])).toEqual([['talk', true]]);
  }
  const { talk, win, seconds } = await page.evaluate(async () => {
    const samples = async (name) => {
      const buffer = await KFSfx.render(name);
      const data = buffer.getChannelData(0);
      const top = data.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
      return { top, seconds: (data.findLastIndex((v) => Math.abs(v) > top / 100) + 1) / buffer.sampleRate };
    };
    const own = await samples('talk');
    return { talk: own.top, seconds: own.seconds, win: (await samples('win')).top };
  });
  expect(talk).toBeGreaterThan(0.01);
  expect(talk, `win is ${win}`).toBeLessThan(win);
  expect(seconds).toBeLessThanOrEqual(0.25);

  await page.evaluate(() => KFSfx.setMuted(true));
  await during(page, 100);
  await speaks(page, tap, 'horreo');
  expect(talks(await seen(page)).filter(({ played }) => played)).toEqual([]);
});

// ---------- painting ----------

/** The pictures the resident of a place shows in `ms`, looked at every 50 ms: how many different ones. */
const picturesOf = async (page, id, ms) => {
  await page.evaluate(async (place) => {
    const [{ layout, roomsFor }, { residentBox }] = await Promise.all(['places', 'residents-art'].map((n) => import(`/home/${n}.js`)));
    const root = document.getElementById('school');
    const pad = !!document.querySelector('#school .kf-pad');
    const plan = layout({ width: root.clientWidth, height: root.clientHeight, dpr: devicePixelRatio, rooms: roomsFor({}), pad });
    const { x, y, w, h } = residentBox(plan, place);
    window.__look = () => document.querySelector('.school-scene > canvas').getContext('2d').getImageData(x, y, w, h).data.join();
  }, id);
  const shown = new Set();
  for (let time = 0; time <= ms; time += 50) {
    shown.add(await page.evaluate(() => window.__look()));
    if (time < ms) await page.clock.runFor(50);
  }
  return shown.size;
};

test('he moves only while he talks: two seconds later nothing is painted for him', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page, { spot: 'hall' });
  expect(await picturesOf(page, 'english', 1000), 'he stands').toBe(1);
  await speaks(page, tap, 'english');
  const talking = await picturesOf(page, 'english', 1200);
  expect(talking, 'he talks').toBeGreaterThanOrEqual(2);
  await page.clock.runFor(800);
  expect(await picturesOf(page, 'english', 1000), 'he has finished').toBe(1);
  expect((await during(page, 1000)).frames).toBe(0);
  // the small movements of the school end 20 s after the last touch: then nothing at all is left
  await page.clock.runFor(20_000);
  expect(await during(page, 5000)).toMatchObject({ frames: 0, paints: 0 });
});

test('reduced motion: not a frame and not a repaint for a line, also when the bubble goes away', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await start(page, { spot: 'hall', motion: false });
  await during(page, 0);
  await speaks(page, tap, 'english');
  expect(await seen(page)).toMatchObject({ frames: 0, paints: 0 });
  expect(await during(page, 12_000)).toMatchObject({ frames: 0, paints: 0 });
  await expect(bubble(page)).toHaveCount(0);
});
