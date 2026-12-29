// KG-18: the pointers at the edges of the map and the small map of the whole school (home/pointers.js, home/map.js, home/school.js).
// Expected values: .pi/plan-big-map.md (5, 6) and the decisions of 2026-12-29. Which pointers there are on every screen:
// tests/unit/school-pointers.test.mjs. `laptop` has a mouse and keys, `phone` real taps; the clock of the page is stopped.
import { test, expect, expectNoCyrillic } from './helpers.mjs';
import { door, during, feet, goIn, html, hud, ready, room, school, turnTo } from './school-helpers.mjs';

test.use({ home: 'school', timezoneId: 'Europe/Madrid' });

const PLACES = ['english', 'math', 'lab', 'library', 'globe', 'hall', 'stadium', 'horreo', 'ark', 'pier'];
const SIZES = {
  laptop: [
    [1280, 650],
    [1366, 657],
    [1920, 1080],
  ],
  phone: [
    [360, 640],
    [844, 390],
    [740, 360],
    [390, 844],
    [820, 1180],
    [1180, 820],
  ],
};
/** The same test on every size of a project. */
const eachSize = (title, run) => {
  for (const [project, sizes] of Object.entries(SIZES))
    for (const [width, height] of sizes)
      test(`${width}x${height}: ${title}`, async ({ page, tap }) => {
        test.skip(test.info().project.name !== project, `a size of the project ${project}`);
        await page.setViewportSize({ width, height });
        await run({ page, tap, width, height });
      });
};

const pointer = (page, to) => page.locator(`#school button.school-pointer${to ? `[data-to="${to}"]` : ''}`);
const map = (page) => page.locator('#school .school-map');
const onMap = (page, id) => map(page).locator(`button.school-map-place[data-place="${id}"]`);
const inRoom = (page, slug) => room(page).locator(`.school-game[data-slug="${slug}"] a[data-focus="play"]`);
const placeOf = (page) =>
  page.evaluate(() => {
    const [x, y] = window.__seen.feet;
    const canvas = document.querySelector('.school-scene > canvas');
    const scale = Number.parseFloat(canvas.style.width) / canvas.width;
    return [...document.querySelectorAll('.school-door')].find((el) => {
      const [left, top, w, h] = ['left', 'top', 'width', 'height'].map((side) => Number.parseFloat(el.style[side]) / scale);
      return x >= left && x <= left + w && y - 1 >= top && y - 1 <= top + h;
    })?.dataset.place;
  });
const openMap = async (page, tap) => {
  await tap(hud(page, 'map'));
  await expect(map(page)).toBeVisible();
};
/** Changes the progress; the school hears of it. */
const progress = async (page, change, arg) => {
  await page.evaluate(change, arg);
  await page.clock.runFor(200);
};
const mistakes = (page, slug, count) =>
  progress(page, ([s, n]) => Array.from({ length: n }, (_, i) => KF.mistake(s, `t/${i}`, 'w')), [slug, count]);

// ---------- the pointers ----------

eachSize('a pointer runs him to its place and the room opens; «school» brings him back and opens nothing', async ({ page, tap }) => {
  await school(page, { spot: 'pier' });
  await expect(pointer(page).first()).toBeVisible();
  await tap(pointer(page, 'school'));
  await page.clock.runFor(150);
  expect(await placeOf(page), 'he runs, he does not jump').not.toBe('hall');
  await page.clock.runFor(3000);
  expect(await placeOf(page)).toBe('hall');
  await expect(room(page)).toHaveCount(0);
  await expect(html(page)).toHaveAttribute('data-home', 'school');
  await expect(pointer(page, 'school')).toHaveCount(0);

  const first = pointer(page).first();
  const to = await first.getAttribute('data-to');
  await tap(first);
  await page.clock.runFor(150);
  await expect(room(page)).toHaveCount(0);
  await page.clock.runFor(2500);
  await expect(room(page)).toBeVisible();
  await expect(pointer(page), 'none in an open room').toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(room(page)).toHaveCount(0);
  expect(await placeOf(page)).toBe(to);
  await page.clock.runFor(500);
  await expect(pointer(page).first(), 'they are back').toBeVisible();
  await expect(pointer(page, to)).toHaveCount(0);
});

for (const motion of [false, true])
  test(`«school» opens nothing ${motion ? 'after two quick presses' : 'with reduced motion'}`, async ({ page, tap }) => {
    await school(page, { spot: 'pier', motion });
    await tap(pointer(page, 'school'));
    // the second press comes while he runs: the button is still where the finger is
    if (motion) await pointer(page, 'school').dispatchEvent('click');
    await page.clock.runFor(motion ? 3000 : 1000);
    expect(await placeOf(page)).toBe('hall');
    await expect(html(page)).toHaveAttribute('data-home', 'school');
    await expect(room(page)).toHaveCount(0);
  });

test('a browser that does not tell the end of a scroll (Safari): the pointers come after a pause', { tag: '@laptop' }, async ({ page }) => {
  await page.addInitScript(() => {
    for (const { prototype } of [HTMLElement, Document]) delete prototype.onscrollend;
    addEventListener('scrollend', (event) => event.stopImmediatePropagation(), true);
  });
  await school(page, { spot: 'hall' });
  expect(await page.evaluate(() => 'onscrollend' in document.body)).toBe(false);
  await expect(pointer(page, 'school')).toHaveCount(0);
  await page.evaluate(() => document.querySelector('.school-view').scrollTo({ left: 9999, behavior: 'instant' }));
  await page.waitForTimeout(100); // the scroll event comes with a real frame
  await page.clock.runFor(500);
  await expect(pointer(page, 'school')).toBeVisible();
});

test('🔁 on the pointers: the number of the place, «school» = all rooms together', { tag: '@laptop' }, async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 650 });
  await school(page, { spot: 'horreo' });
  await expect(pointer(page, 'school')).toBeVisible();
  await expect(pointer(page).locator('.school-due')).toHaveCount(0);
  await mistakes(page, 'naturales-animales', 2);
  await mistakes(page, 'math-exam', 3);
  await mistakes(page, 'lengua-mundo', 3);
  await mistakes(page, 'religion', 4);
  await expect(pointer(page, 'school').locator('.school-due')).toHaveText('8'); // 2 + 3 + 3, without the ark
  await expect(pointer(page, 'school')).toHaveAccessibleName('Іти: Школа. Повторити: 8');
  await page.evaluate(() => document.querySelector('.school-view').scrollTo({ left: 0, behavior: 'instant' }));
  await page.waitForTimeout(100); // the end of the scroll comes with real frames
  await page.clock.runFor(500);
  await expect(pointer(page, 'ark').locator('.school-due')).toHaveText('4');
  await expect(pointer(page, 'pier').locator('.school-due')).toHaveCount(0);
});

test('none while a room or the map is open, also when something new comes; then they are back', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await school(page, { spot: 'stadium' });
  await expect(pointer(page).first()).toBeVisible();
  for (const [what, open, close] of [
    ['a room', () => tap(door(page, 'stadium')), () => expect(room(page)).toHaveCount(0)],
    ['the map', () => openMap(page, tap), () => expect(map(page)).toHaveCount(0)],
  ]) {
    await open();
    await expect(page.locator('#school :is(.school-room, .school-map)')).toBeVisible();
    await mistakes(page, 'religion', 2); // the school is told about new progress
    await page.clock.runFor(1000);
    await expect(pointer(page), what).toHaveCount(0);
    await page.keyboard.press('Escape');
    await close();
    await page.clock.runFor(500);
    await expect(pointer(page).first(), what).toBeVisible();
  }
});

eachSize('he stands still and pointers are shown: not one frame', async ({ page }) => {
  await school(page, { spot: 'horreo' });
  await expect(pointer(page).first()).toBeVisible();
  expect((await during(page, 3000)).frames).toBe(0);
});

// ---------- the map: open and close ----------

test('the map closes with its button, Esc, a press beside it and «back» of the browser; the focus comes back', async ({ page, tap }) => {
  await school(page, { spot: 'globe' });
  const steps = await page.evaluate(() => history.length);
  const url = page.url();
  for (const [how, close] of Object.entries({
    'its button': () => tap(map(page).getByRole('button', { name: 'Назад' })),
    Esc: () => page.keyboard.press('Escape'),
    'a press beside': async () => {
      const { width, height } = page.viewportSize();
      const isTouch = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
      if (isTouch) await page.touchscreen.tap(3, height * 0.6);
      else await page.mouse.click(width - 5, height * 0.6);
    },
    'the browser': () => page.goBack(),
  })) {
    await hud(page, 'map').focus();
    await openMap(page, tap);
    await expect(map(page)).toHaveAttribute('role', 'dialog');
    await expect(map(page), how).toHaveAccessibleName('Карта');
    await expect(onMap(page, 'globe'), `${how}: the focus is where he is`).toBeFocused();
    await expect(pointer(page), 'no pointers over the map').toHaveCount(0);
    await close();
    await expect(map(page), how).toHaveCount(0);
    await expect(hud(page, 'map'), how).toBeFocused();
    await page.clock.runFor(500);
    await expect(pointer(page).first(), how).toBeVisible();
    await expect.poll(() => page.evaluate(() => history.state?.home ?? null), { message: how }).toBeNull();
  }
  expect(await page.evaluate(() => history.length), 'one step of the history at most').toBeLessThanOrEqual(steps + 1);
  expect(page.url()).toBe(url);
  expect(await placeOf(page)).toBe('globe');
  await expect(room(page)).toHaveCount(0);
});

test('key M opens the map, on a Ukrainian keyboard too; not in a room', { tag: '@laptop' }, async ({ page, isMobile }) => {
  test.skip(isMobile, 'a keyboard');
  await school(page, { spot: 'math' });
  await page.keyboard.press('KeyM');
  await expect(map(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(map(page)).toHaveCount(0);
  await page.evaluate(() =>
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ь', code: 'KeyM', bubbles: true, cancelable: true })),
  );
  await expect(map(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');
  await expect(room(page)).toBeVisible();
  await page.keyboard.press('KeyM');
  await expect(map(page)).toHaveCount(0);
});

test('while the map is open: the arrows go from place to place, he stays; Tab stays inside; Enter opens', { tag: '@laptop' }, async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'a keyboard');
  await page.setViewportSize({ width: 1280, height: 650 }); // three rooms on a floor: English, maths, the hall
  await school(page, { spot: 'hall' });
  const start = await feet(page);
  await page.keyboard.press('KeyM');
  await expect(onMap(page, 'hall')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(onMap(page, 'math')).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(onMap(page, 'library')).toBeFocused();
  await page.keyboard.down('ArrowRight');
  await page.clock.runFor(1000);
  await page.keyboard.up('ArrowRight');
  expect(await feet(page), 'he does not walk behind it').toEqual(start);
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement.closest('.school-map')), `Tab ${i + 1}`).toBe(true);
  }
  await onMap(page, 'lab').focus();
  await page.keyboard.press('Enter'); // the clock stands still: at once
  await expect(inRoom(page, 'naturales-animales')).toBeVisible();
});

for (const what of ['the map', 'a dialog'])
  test(`${what} opens while he runs: he is where he ran to, the pointers are back, he can go in`, async ({ page, tap, isMobile }) => {
    await school(page, { spot: 'hall' });
    const first = pointer(page).first();
    const to = await first.getAttribute('data-to');
    await tap(first);
    await page.clock.runFor(350);
    expect(await placeOf(page), 'he is on his way').not.toBe(to);
    if (what === 'the map') {
      if (isMobile) await openMap(page, tap);
      else await page.keyboard.press('KeyM');
      await expect(onMap(page, to)).toHaveClass(/is-here/);
      await page.clock.runFor(1000);
      await page.keyboard.press('Escape');
      await expect(map(page)).toHaveCount(0);
    } else {
      await page.evaluate(() => document.getElementById('ask-dialog').showModal());
      await page.clock.runFor(1000);
      await page.evaluate(() => document.getElementById('ask-dialog').close());
    }
    // the event «close» of a dialog is a real one: a busy computer needs a moment
    await expect(async () => {
      await page.clock.runFor(500);
      expect(await placeOf(page)).toBe(to);
    }).toPass({ timeout: 5000 });
    await expect(room(page)).toHaveCount(0);
    await expect(pointer(page).first()).toBeVisible();
    if (isMobile) await goIn(page).tap();
    else {
      await page.evaluate(() => document.activeElement.blur());
      await page.keyboard.press('Enter');
    }
    await page.clock.runFor(500);
    await expect(room(page)).toBeVisible();
  });

test('the map opened from a pointer gives the focus back to it', { tag: '@laptop' }, async ({ page, isMobile }) => {
  test.skip(isMobile, 'a keyboard');
  await school(page, { spot: 'horreo' });
  await pointer(page, 'school').focus();
  await page.keyboard.press('KeyM');
  await expect(onMap(page, 'horreo')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(pointer(page, 'school')).toBeFocused();
});

test('the map leaves the picture of the school as it was, with 🔁 on its signs', { tag: '@laptop' }, async ({ page, tap }) => {
  // no small movements: a coin outside of the view turns only when all of the scene is painted (KG-19)
  await school(page, { spot: 'lab', motion: false });
  const picture = () => page.locator('.school-scene > canvas').evaluate((canvas) => canvas.toDataURL());
  const without = await picture();
  await mistakes(page, 'math-exam', 3);
  await mistakes(page, 'naturales-animales', 2);
  const before = await picture();
  expect(before === without, '🔁 is painted').toBe(false);
  await openMap(page, tap); // the clock stands still: nothing moves by itself
  await page.keyboard.press('Escape');
  await expect(map(page)).toHaveCount(0);
  expect((await picture()) === before).toBe(true);
});

test('the open map: new progress, then a turned screen: 🔁 is new, everything can be pressed, the same focus', async ({ page, tap }) => {
  const { width, height } = page.viewportSize();
  await school(page, { spot: 'hall' });
  await openMap(page, tap);
  await onMap(page, 'ark').focus();
  await expect(onMap(page, 'lab')).not.toHaveAttribute('data-due', /./);
  await mistakes(page, 'naturales-animales', 2);
  await expect(onMap(page, 'lab')).toHaveAttribute('data-due', '2');
  await expect(onMap(page, 'ark')).toBeFocused();
  for (const [w, h] of [
    [height, width],
    [width, height],
  ]) {
    await turnTo(page, w, h);
    expect(await problems(page, '#school .school-map button'), `${w}x${h}`).toEqual({ bad: [], count: 11 });
    await expect(onMap(page, 'ark')).toBeFocused();
    expect(await page.evaluate(() => document.querySelector('.school-head').inert), 'the school behind it').toBe(true);
  }
});

test('«Enter — зайти» does not come up under the open map', { tag: '@laptop' }, async ({ page, isMobile }) => {
  test.skip(isMobile, 'a keyboard');
  const prompt = page.locator('#school .school-prompt');
  await school(page, { spot: 'hall' });
  await page.keyboard.down('ArrowLeft');
  await page.clock.runFor(900);
  await page.keyboard.up('ArrowLeft');
  await page.clock.runFor(300);
  await expect(prompt).toBeVisible();
  await page.keyboard.press('KeyM');
  await expect(prompt).toBeHidden();
  await progress(page, () => KF.finishGame('religion', { score: 3, max: 10, bonus: 0 })); // another last game
  await expect(prompt).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(prompt).toBeVisible();
});

// ---------- the map: what it shows, where it leads ----------

test('the map shows where he is, the place of the last game and 🔁', { tag: '@laptop' }, async ({ page, tap }) => {
  await school(page, { spot: 'ark' });
  await progress(page, () => KF.finishGame('sociales-clima', { score: 3, max: 10, bonus: 0 }));
  await mistakes(page, 'naturales-animales', 2);
  await mistakes(page, 'naturales-entorno', 1);
  await openMap(page, tap);
  const shown = await map(page)
    .locator('.school-map-place')
    .evaluateAll((all) =>
      all.map(({ dataset, classList }) =>
        [dataset.place, dataset.due ?? '', classList.contains('is-here'), classList.contains('is-last')].join(' '),
      ),
    );
  const wanted = PLACES.map((id) => `${id} ${id === 'lab' ? 3 : ''} ${id === 'ark'} ${id === 'globe'}`);
  expect(shown.sort()).toEqual(wanted.sort());
  await expect(onMap(page, 'lab').locator('.school-due')).toHaveText('3');
  await expect(onMap(page, 'lab')).toHaveAccessibleName('Лабораторія. Повторити: 3');
  await expect(onMap(page, 'ark')).toHaveAccessibleName('Ковчег. ти тут');
  await expect(onMap(page, 'globe')).toHaveAccessibleName('Глобус. остання гра');
});

test('a place on the map opens at once; «back» from it leads to the school, not to the map', async ({ page, tap }) => {
  await school(page, { spot: 'english' });
  for (const [id, slug] of [
    ['pier', 'island'],
    ['lab', 'naturales-animales'],
  ]) {
    await openMap(page, tap);
    await tap(onMap(page, id)); // the clock stands still
    await expect(inRoom(page, slug)).toBeVisible();
    await expect(map(page)).toHaveCount(0);
    await page.goBack();
    await expect(room(page)).toHaveCount(0);
    await expect(map(page)).toHaveCount(0);
    await expect(html(page)).toHaveAttribute('data-home', 'school');
    expect(await placeOf(page)).toBe(id);
  }
});

test('the hall on the map leads to the awards, «back» from them to the school', { tag: '@laptop' }, async ({ page, tap }) => {
  await school(page, { spot: 'ark' });
  await openMap(page, tap);
  await tap(onMap(page, 'hall'));
  await expect(html(page)).toHaveAttribute('data-home', 'awards');
  await page.goBack();
  await ready(page);
  await expect(map(page)).toHaveCount(0);
  await expect(room(page)).toHaveCount(0);
});

test('a pier that is not open yet: no pointer; on the map it only says so', { tag: '@laptop' }, async ({ page, tap }) => {
  await page.route('**/shared/kf.js', async (route) => {
    const body = await (await page.request.get('/shared/kf.js')).text();
    const changed = body.replace(/(slug: 'island',(?:(?!slug:)[\s\S])*?sites: )\[[^\]]*\]/, '$1[]');
    expect(changed).not.toBe(body);
    await route.fulfill({ contentType: 'text/javascript', body: changed });
  });
  await page.setViewportSize({ width: 1280, height: 650 });
  await school(page, { spot: 'horreo' });
  await expect(pointer(page).first()).toBeVisible();
  await expect(pointer(page, 'pier')).toHaveCount(0);
  await openMap(page, tap);
  await tap(onMap(page, 'pier'));
  await expect(page.locator('#school [role="status"]')).toContainText('Скоро відкриємо!');
  await expect(room(page)).toHaveCount(0);
  await expect(map(page)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => history.state?.home ?? null)).toBeNull();
});

test('es: the pointers and the map have no Cyrillic', { tag: '@laptop' }, async ({ page, tap }) => {
  await school(page, { lang: 'es', spot: 'horreo' });
  await progress(page, () => KF.finishGame('sociales-clima', { score: 3, max: 10, bonus: 0 }));
  await mistakes(page, 'naturales-animales', 2);
  await expect(pointer(page, 'school')).toHaveAccessibleName('Ir a: Mi cole. Repasar: 2');
  await expectNoCyrillic(page, 'pointers');
  await expect(hud(page, 'map')).toHaveAccessibleName('Mapa');
  await openMap(page, tap);
  await expect(onMap(page, 'horreo')).toHaveAccessibleName('Asturias. estás aquí');
  await expect(onMap(page, 'globe')).toHaveAccessibleName('El mundo. último juego');
  await expectNoCyrillic(page, 'map');
});

// ---------- sizes ----------

/** Buttons that are too small, off the screen, under something or over each other; also a page that scrolls. */
const problems = (page, selector) =>
  page.evaluate((what) => {
    const bad = [];
    const all = [...document.querySelectorAll(what)]
      .filter((el) => el.checkVisibility({ visibilityProperty: true }))
      .map((el) => ({ el, name: el.getAttribute('aria-label') || el.textContent, r: el.getBoundingClientRect() }));
    all.forEach(({ el, name, r }, i) => {
      if (r.width < 47.9 || r.height < 47.9) bad.push(`${name} is ${r.width} × ${r.height}`);
      if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) bad.push(`${name} is off the screen`);
      if (!el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) bad.push(`${name} cannot be pressed`);
      for (const other of all.slice(i + 1))
        if (r.left < other.r.right - 1 && other.r.left < r.right - 1 && r.top < other.r.bottom - 1 && other.r.top < r.bottom - 1)
          bad.push(`${name} covers ${other.name}`);
    });
    const { scrollWidth, clientWidth, scrollHeight, clientHeight } = document.documentElement;
    if (scrollWidth > clientWidth || scrollHeight > clientHeight) bad.push('the page scrolls');
    for (const el of document.querySelectorAll('.school-map, .school-map-table'))
      if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) bad.push(`${el.className} does not fit`);
    for (const el of document.querySelectorAll('.school-map-words b')) {
      if (Number.parseFloat(getComputedStyle(el).fontSize) < 14) bad.push(`the name ${el.textContent} is small`);
      if (el.scrollWidth > el.clientWidth + 1) bad.push(`the name ${el.textContent} is cut`);
    }
    return { bad, count: all.length };
  }, selector);

for (const lang of ['uk', 'es'])
  eachSize(`everything can be pressed: the pointers from both ends of the yard, the map (${lang})`, async ({ page, tap }) => {
    await school(page, { lang, spot: 'pier' });
    // as full as it gets
    await progress(page, () => {
      for (const { slug, reviewRound } of KF.siteGames()) {
        KF.finishGame(slug, { score: 7, max: 10, bonus: 0 });
        if (reviewRound) for (let i = 0; i < 12; i++) KF.mistake(slug, `t/${i}`, 'w');
      }
    });
    const buttons = '#school :is([data-hud], .school-pointer, .kf-pad [data-pad], .kf-pad-action)';
    await expect(pointer(page).first()).toBeVisible();
    expect((await problems(page, buttons)).bad, 'at the pier').toEqual([]);
    await tap(pointer(page, 'school'));
    await page.clock.runFor(3000);
    await expect(pointer(page).first()).toBeVisible();
    expect((await problems(page, buttons)).bad, 'in the hall').toEqual([]);
    await openMap(page, tap);
    expect(await problems(page, '#school .school-map button')).toEqual({ bad: [], count: 11 });
  });

// ---------- few presses ----------

/** Every game and its room. */
const gamesOf = (page) => page.evaluate(() => KF.siteGames().map(({ slug, place }) => ({ slug, place })));

test('from the far end any game is three presses away: the map, the place, the game', async ({ page, tap }) => {
  test.slow();
  await school(page, { spot: 'pier' });
  const games = await gamesOf(page);
  expect(games.length).toBeGreaterThan(18);
  for (const place of new Set(games.map((game) => game.place))) {
    await openMap(page, tap); // 1
    await tap(onMap(page, place)); // 2
    for (const { slug } of games.filter((game) => game.place === place)) await expect(inRoom(page, slug), slug).toBeInViewport(); // 3
    await page.keyboard.press('Escape');
    await expect(room(page)).toHaveCount(0);
    await page.clock.runFor(100);
  }
});

for (const [width, height] of SIZES.laptop)
  test(`${width}x${height}: from the first screen of a laptop any game is two presses away`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'laptops');
    test.slow();
    await page.setViewportSize({ width, height });
    await school(page, { spot: 'hall' });
    const games = await gamesOf(page);
    for (const place of new Set(games.map((game) => game.place))) {
      await page.reload(); // the first screen again
      await page.evaluate(() => sessionStorage.setItem('kf-home-spot', '{"place":"hall","across":0.5}'));
      await page.reload();
      await ready(page);
      await page.clock.runFor(1000);
      const hasPointer = await pointer(page, place).count();
      const target = hasPointer ? pointer(page, place) : door(page, place);
      const box = await target.boundingBox();
      // the middle of what is seen of it, without a scroll
      const x = (Math.max(0, box.x) + Math.min(width, box.x + box.width)) / 2;
      expect(Math.min(width, box.x + box.width) - Math.max(0, box.x), `${place} is on the first screen`).toBeGreaterThan(48);
      await page.mouse.click(x, box.y + box.height / 2); // 1
      await page.clock.runFor(2000);
      for (const { slug } of games.filter((game) => game.place === place)) await expect(inRoom(page, slug), slug).toBeInViewport(); // 2
      await page.keyboard.press('Escape');
      await expect(room(page)).toHaveCount(0);
    }
  });
