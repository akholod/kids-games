// KG-24, stage 2: album, awards, profile, the toasts at the end of a round, the start button on a lying phone, the dialogs.
// Expected values: .pi/plan-restyle.md and the task of the stage. The games themselves: school-look.spec, back-button.spec.
import { test, expect, open, backButton, leaveDialog, purse, readableSigns, TO_SCHOOL } from './helpers.mjs';
import { chooseTables, examPlayer, playPenaltyRound } from './drivers.mjs';
import { door, feet, hud, ready, school } from './school-helpers.mjs';

test.use({ home: 'school', timezoneId: 'Europe/Madrid' });

const twoFrames = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
const scrollOf = (page) => page.evaluate(() => Math.round(document.querySelector('.school-view').scrollLeft));

// ---------- the way back ----------

test('from the far end of the yard to the album or the awards and back: the same place on the map', async ({ page, tap }) => {
  // the ark stands away from the middle: a map that starts anew would show another part of the yard
  await school(page, { spot: 'ark', motion: false, stop: false });
  const at = { feet: await feet(page), scroll: await scrollOf(page) };
  for (const [name, leave] of [
    ['album', () => tap(page.locator('.kf-back.home-back'))],
    ['album', () => page.keyboard.press('Escape')],
    ['awards', () => page.goBack()],
  ]) {
    await tap(hud(page, name));
    await expect(page.locator(`#panel-${name}`)).toBeVisible();
    await page.evaluate(() => scrollTo({ top: 400, behavior: 'instant' })); // the page's own scroll does not move the map
    await leave();
    await ready(page);
    await expect(page.locator('#school')).toBeVisible();
    expect(await feet(page), name).toEqual(at.feet);
    expect(await scrollOf(page), name).toBe(at.scroll);
    await expect(door(page, 'ark')).toBeInViewport();
  }
});

test('the profile: «До школи» and the browser’s back lead to the school', { tag: '@laptop' }, async ({ page }) => {
  await school(page, { stop: false, motion: false });
  for (const leave of [() => backButton(page).click(), () => page.goBack()]) {
    await page.evaluate(() => {
      location.href = 'profile/';
    });
    await expect(page.locator('#pc-kit')).toBeVisible();
    await expect(backButton(page)).toHaveAccessibleName(TO_SCHOOL.uk);
    await leave();
    await ready(page);
    expect(new URL(page.url()).pathname).toBe('/');
  }
});

// ---------- the header ----------

for (const [lang, titles] of [
  ['uk', { '#album': 'Альбом', '#creatures': 'Альбом', '#starwars': 'Альбом', '#awards': 'Досягнення', profile: 'Мій профіль' }],
  ['es', { '#album': 'Álbum', '#creatures': 'Álbum', '#starwars': 'Álbum', '#awards': 'Logros', profile: 'Mi perfil' }],
])
  test(`${lang}: album, awards and profile: one way back, the title on the sign, nothing wider than the screen`, {
    tag: '@laptop',
  }, async ({ page }) => {
    await readableSigns(page);
    const bad = [];
    for (const [at, title] of Object.entries(titles)) {
      await page.goto('about:blank');
      await page.goto(at === 'profile' ? `/profile/?parent&lang=${lang}` : `/?parent&lang=${lang}${at}`);
      const back = page.locator('.site-header .kf-back');
      await expect(back).toHaveCount(1);
      await expect(back).toHaveAccessibleName(TO_SCHOOL[lang]);
      await expect(page.locator('.kf-board .kf-sign')).toBeVisible();
      const words = () => page.evaluate(() => document.querySelector('.kf-board canvas')?.dataset.words);
      await expect.poll(words, { message: `${at}: the words of the sign` }).toBe(title.toLocaleUpperCase('uk'));
      for (const [width, height] of [
        [1366, 657],
        [1280, 650],
        [815, 240],
        [392, 685],
        [360, 560],
      ]) {
        await page.setViewportSize({ width, height });
        await twoFrames(page);
        const got = await page.evaluate(() => {
          const { width: w, height: h } = document.querySelector('.site-header .kf-back').getBoundingClientRect();
          const { scrollWidth, clientWidth } = document.documentElement;
          const out = [...document.querySelectorAll('.site-header :is(a, button, .coin-pill, .kf-sign)')]
            .filter((el) => el.checkVisibility())
            .filter((el) => el.getBoundingClientRect().left < 0 || el.getBoundingClientRect().right > innerWidth + 0.5);
          return { side: Math.min(w, h), more: scrollWidth - clientWidth, out: out.map((el) => el.className || el.id) };
        });
        if (got.side < 44 || got.more > 0 || got.out.length) bad.push(`${at} at ${width}x${height}: ${JSON.stringify(got)}`);
      }
      await page.setViewportSize({ width: 1280, height: 800 });
    }
    expect(bad).toEqual([]);
  });

// ---------- toasts at the end of a round ----------

/** From now on: what the toasts of a finish screen lie over, frame by frame, and how many there were. */
const watchToasts = (page, sel) =>
  page.evaluate((targets) => {
    window.__toasts = { texts: [], over: [] };
    const look = () => {
      for (const toast of document.querySelectorAll('.kf-toast')) {
        const t = toast.getBoundingClientRect();
        if (!window.__toasts.texts.includes(toast.textContent)) window.__toasts.texts.push(toast.textContent);
        for (const el of document.querySelectorAll(targets)) {
          const words = document.createRange(); // a title is as wide as its board: only its words count
          words.selectNodeContents(el);
          const r = (el.matches('h1') ? words : el).getBoundingClientRect();
          const isOver =
            el.checkVisibility() && r.left < t.right - 1 && r.right > t.left + 1 && r.top < t.bottom - 1 && r.bottom > t.top + 1;
          const name = `«${toast.textContent}» over ${el.id || el.className || el.tagName}`;
          if (isOver && !window.__toasts.over.includes(name)) window.__toasts.over.push(name);
        }
      }
      requestAnimationFrame(look);
    };
    look();
  }, sel);
const toasts = (page) => page.evaluate(() => window.__toasts);

const FINISHES = {
  'penalty-multiply': async (page, tap) => {
    await chooseTables(page, [7]);
    await playPenaltyRound(page, tap);
  },
  'sociales-planeta': async (page, tap) => {
    await page.evaluate(() => __sp.startStation('curiosidades'));
    await examPlayer('__sp').playSession(page, tap);
  },
};
for (const [width, height] of [
  [392, 685],
  [1366, 657],
])
  for (const [slug, play] of Object.entries(FINISHES))
    test(`${width}x${height}, ${slug}: the toasts of the finish cover no title, score or button and take no press`, {
      tag: '@laptop',
    }, async ({ page, tap }) => {
      await page.setViewportSize({ width, height });
      await open(page, `/games/${slug}/`);
      await watchToasts(page, '#finish :is(h1, .kf-score, .score-pill, button, .btn)');
      await play(page, tap);
      await expect(page.locator('#finish')).toBeVisible();
      // on the day when the gift of the map belongs to this game there is one toast more, and they wait for each other
      await expect.poll(async () => (await toasts(page)).texts.join(), { timeout: 15_000 }).toContain('Перший матч');
      // a press through the toast while it is there
      await expect(page.locator('.kf-toast').first()).toBeVisible();
      const swallowed = await page.evaluate(() => {
        const inside = (el, x, y) => document.elementFromPoint(x, y)?.closest('.kf-toast-stack') && el;
        const back = document.querySelector('.site-header .kf-back').getBoundingClientRect();
        const toast = document.querySelector('.kf-toast').getBoundingClientRect();
        return [
          inside('the way back', back.x + back.width / 2, back.y + back.height / 2),
          inside('the toast itself', toast.x + toast.width / 2, toast.y + toast.height / 2),
        ].filter(Boolean);
      });
      expect(swallowed).toEqual([]);
      await expect(page.locator('.kf-toast')).toHaveCount(0, { timeout: 15_000 }); // all of them have been seen
      expect((await toasts(page)).over).toEqual([]);
    });

for (const [width, most] of [
  [392, 1],
  [1366, 2],
])
  test(`${width} px: five toasts at once: ${most} at a time, in their order, none is lost`, { tag: '@laptop' }, async ({ page }) => {
    await page.setViewportSize({ width, height: 685 });
    await page.clock.install();
    await open(page, '/games/penalty-multiply/');
    const words = ['one', 'two', 'three', 'four', 'five'];
    await page.evaluate((list) => {
      for (const text of list) KFUI.toast(text);
    }, words);
    const seen = [];
    for (let i = 0; i < 60; i++) {
      const now = await page.locator('.kf-toast').allTextContents();
      expect(now.length).toBeLessThanOrEqual(most);
      for (const text of now) if (!seen.includes(text)) seen.push(text);
      await page.clock.runFor(250);
    }
    expect(seen).toEqual(words);
    await expect(page.locator('.kf-toast')).toHaveCount(0);
  });

// ---------- lying phones ----------

/** The start button at this part of the page's scroll (0 = the top, 1 = the end). */
const startAt = async (page, part) => {
  await page.evaluate((to) => scrollTo({ top: to * (document.documentElement.scrollHeight - innerHeight), behavior: 'instant' }), part);
  await twoFrames(page);
  return page
    .locator('.kf-start')
    .filter({ visible: true })
    .evaluate((el) => {
      const r = el.getBoundingClientRect();
      const covered = [...el.closest('main').querySelectorAll('button, a, input, select, summary, [role]')]
        .filter((other) => other !== el && !el.contains(other) && !other.contains(el) && other.checkVisibility())
        .filter((other) => {
          const o = other.getBoundingClientRect();
          return o.width && o.left < r.right - 1 && o.right > r.left + 1 && o.top < r.bottom - 1 && o.bottom > r.top + 1;
        })
        .map((other) => other.id || other.className);
      return {
        isWhole: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth,
        isBig: Math.min(r.width, r.height) >= 44,
        isOnTop: el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
        covered,
      };
    });
};
const FREE = { isWhole: true, isBig: true, isOnTop: true, covered: [] };

for (const [width, height] of [
  [815, 240],
  [740, 360],
])
  test(`${width}x${height}: the start button of every simple game is in view, wherever the page is scrolled, and covers nothing`, {
    tag: '@laptop',
  }, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const slug of ['penalty-multiply', 'column-math', 'goalkeeper', 'football-quiz', 'coach-simon']) {
      await open(page, `/games/${slug}/`);
      await expect(page.locator('.kf-start').filter({ visible: true }), slug).toHaveCount(1);
      for (const part of [0, 0.5, 1]) {
        expect(await startAt(page, part), `${slug}, scrolled to ${part}`).toEqual(FREE);
      }
    }
  });

// ---------- the dialogs ----------

/** The dialog lies inside the screen; `close` and every other control can be brought into view and pressed in the middle. */
const expectDialogFits = async (page, dialog, close, what) => {
  await expect(dialog, what).toBeVisible();
  await expect(dialog.locator(close), what).toBeVisible();
  await twoFrames(page);
  const got = await dialog.evaluate((d) => {
    const box = d.getBoundingClientRect();
    const lost = [...d.querySelectorAll('button, a[href], input')]
      .filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
      .filter((el) => {
        el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        const r = el.getBoundingClientRect();
        return !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      });
    return {
      isInside: box.top >= -0.5 && box.left >= -0.5 && box.bottom <= innerHeight + 0.5 && box.right <= innerWidth + 0.5,
      isWide: d.scrollWidth > d.clientWidth + 1,
      lost: lost.map((el) => el.id || el.dataset.digit || el.className),
    };
  });
  expect(got, what).toEqual({ isInside: true, isWide: false, lost: [] });
};

const NEWS = [0, 1, 2, 3].map((ago) => ({
  id: `t-${ago}`,
  date: new Date(Date.now() - ago * 864e5).toISOString().slice(0, 10),
  sites: ['uk', 'es'],
  icon: '🎉',
  link: '#creatures',
  uk: { title: `Нова велика гра номер ${ago}`, text: 'Довгий текст новини, щоб картка мала два рядки на вузькому екрані телефона.' },
  es: { title: `Juego ${ago}`, text: 'Un texto largo.' },
}));

for (const [width, height] of [
  [360, 560],
  [815, 240],
  [1366, 657],
])
  test.describe(`${width}x${height}`, () => {
    test.beforeEach(({ page }) => page.setViewportSize({ width, height }));

    test('login, new player and the PIN keypad fit the screen', { tag: '@laptop' }, async ({ page }) => {
      await open(page, '/');
      await ready(page);
      await page.evaluate(() => KFCatalog.player());
      const dialog = page.locator('#login-dialog');
      await expectDialogFits(page, dialog, '#login-close', 'who plays');
      await page.locator('#players .player-add').click();
      await expect(page.locator('#step-new')).toBeVisible();
      await expectDialogFits(page, dialog, '#new-close', 'new player');
      await page.locator('#new-back').click();
      await page.locator('#players .player:not(.player-add)').first().click();
      await expect(page.locator('#keypad')).toBeVisible();
      await expectDialogFits(page, dialog, '#pin-close', 'PIN');
      for (const digit of '1234') await page.locator(`#keypad [data-digit="${digit}"]`).click();
      await expect.poll(() => page.evaluate(() => KF.auth.user?.name)).toBeTruthy();
    });

    test('the exchanger and a card (football, creature) fit the screen', { tag: '@laptop' }, async ({ page }) => {
      await page.goto('/?parent#album');
      await page.evaluate(() => {
        KF.answer('word-match', true);
        return KF.auth.login(1, '1234');
      });
      const note = page.locator('#trade-note[open]');
      for (const what of ['invitation', 'award']) {
        await expectDialogFits(page, note, '.tn-foot .btn:last-child', what);
        await note.locator('.tn-foot .btn').last().click();
      }
      await expect(page.locator('dialog[open]')).toHaveCount(0);
      await page.locator('#col-football [data-trade-open]').click();
      const trade = page.locator('#trade-dialog');
      await expect(page.locator('#tr-body .tr-how')).toBeVisible();
      await expectDialogFits(page, trade, '#tr-close', 'exchanger');
      await page.locator('#tr-tab-friends').click();
      await expect(page.locator('#tr-body button.tr-row').first()).toBeVisible();
      await expectDialogFits(page, trade, '#tr-close', 'friends');
      await page.locator('#tr-close').click();
      for (const kind of ['football', 'creatures']) {
        await page.evaluate((col) => {
          let id = KF.CARDS.find((c) => c.cat === 'legend').id;
          if (col === 'football') for (let i = 0; i < 2; i++) KF.giveCard(id);
          else {
            KF.openPack(col);
            [id] = Object.keys(KF.get()[col]);
          }
          window.__album.openDetail(id, col);
        }, kind);
        await expectDialogFits(page, page.locator('#card-dialog'), '#detail-close', `${kind} card`);
        await page.locator('#detail-close').click();
      }
    });

    test('the news and the leave questions fit the screen', { tag: '@laptop' }, async ({ page, tap }) => {
      await page.route('**/shared/news.js', (route) =>
        route.fulfill({ contentType: 'text/javascript', body: `window.KF_NEWS = ${JSON.stringify(NEWS)};` }),
      );
      await open(page, '/');
      await expect(page.locator('#news-list .news-item')).toHaveCount(4);
      await expectDialogFits(page, page.locator('#news-dialog'), '#news-ok', 'news');

      await open(page, '/games/penalty-multiply/');
      await chooseTables(page, [7]);
      await page.locator('#start').click();
      const [a, b] = (await page.textContent('#question')).match(/\d+/g).map(Number);
      await page.locator(`#goal button[data-value="${a * b}"]`).click();
      if ((await purse(page)) < 1) await page.evaluate(() => KF.earn('penalty-multiply', 1));
      await backButton(page).click();
      await expectDialogFits(page, leaveDialog(page), '[data-no]', 'leave a simple game');
      await leaveDialog(page).locator('[data-no]').click();

      await open(page, '/games/sociales-planeta/');
      await tap(page.locator('#exam-btn'));
      const sp = examPlayer('__sp');
      await sp.answerTask(page, tap);
      await sp.next(page, tap);
      await backButton(page).click();
      await expect(page.locator('#quit-purse')).toBeVisible();
      await expectDialogFits(page, page.locator('#quit-dlg'), '#quit-no', 'leave a unit');
    });
  });
