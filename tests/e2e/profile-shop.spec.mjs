// The profile: club shirts (try on, free choice, buying, prizes) and the pupil's look. Expected values: .pi/plan-shirts-contract.md.
// ?parent = the demo player (PIN 1234, k:stripes:blue:yellow:1, 100 coins) in a per-tab sandbox without a network.
// Prices: oviedo, gijon 30 (std); barcelona, mallorca 60 (rare).
import { test, expect, open, coins, expectNoCyrillic } from './helpers.mjs';

const OLD = 'k:stripes:blue:yellow:1';
const CLUBS = {
  laliga: 'madrid-white barcelona madrid-stripes bilbao sevilla-green san-sebastian villarreal sevilla-white vigo'.split(' '),
  segunda: 'oviedo gijon mallorca granada castellon cadiz valladolid eibar'.split(' '),
  premier: 'london-red liverpool-red london-blue manchester-sky manchester-red london-white newcastle birmingham liverpool-blue'.split(' '),
};
const leagueOf = (id) => Object.keys(CLUBS).find((league) => CLUBS[league].includes(id));

const $ = (page) => ({
  go: page.locator('#club-go'),
  save: page.locator('#kit-save'),
  bar: page.locator('#kit-bar'),
  line: page.locator('#bar-line'),
  link: page.locator('#bar-link'),
  dialog: page.locator('#club-dialog'),
  title: page.locator('#club-title'),
  text: page.locator('#club-text'),
  sum: page.locator('#club-sum dd'),
  err: page.locator('#club-err'),
  yes: page.locator('#club-yes'),
  no: page.locator('#club-no'),
  login: page.locator('#club-link'),
  tile: (id) => page.locator(`#kit-clubs [data-club="${id}"]`),
  tag: (id) => page.locator(`#kit-clubs [data-club="${id}"] .tag`),
});
const avatar = (page) => page.evaluate(() => KF.auth.user?.avatar);
const wardrobe = (page) => page.evaluate(() => [KF.get().clubShirts, KF.get().freeClub]);

/** The profile of the logged-in demo player. `state` = { coins, stats, achievements } to start with; `gift: false` = the free choice is used up. */
const start = async (page, { lang, state = {}, gift = false } = {}) => {
  await open(page, '/profile/', { lang });
  await page.evaluate(
    async ([s, keepGift]) => {
      await KF.auth.login(1, '1234');
      if (!keepGift) await KF.acquireClub('cadiz', { mode: 'free', expectedPrice: 30 });
      Object.assign(KF.get().stats, s.stats);
      Object.assign(KF.get().achievements, s.achievements);
      KF.addCoins((s.coins ?? 100) - KF.get().coins);
    },
    [state, gift],
  );
  await page.goto('/profile/');
  await spy(page);
};

/** Counts the calls that matter. `__hold(name, when)` keeps the next answer until `__free()`: 'before' or 'after' the work is done;
 * `__fail(name, error, act)` answers the next call with an error, `act` = what has happened to the progress meanwhile. */
const spy = (page) =>
  page.evaluate(() => {
    const calls = { acquire: [], equip: [], coins: [] };
    window.__calls = calls;
    const plans = { acquire: [], equip: [] };
    window.__hold = (name, when) => {
      plans[name].push(async (real) => {
        const gate = new Promise((open) => {
          window.__free = open;
        });
        if (when === 'before') await gate;
        const answer = await real();
        if (when === 'after') await gate;
        return answer;
      });
    };
    window.__fail = (name, error, act) =>
      plans[name].push(async () => {
        if (act?.spend) KF.addCoins(-act.spend);
        if (act?.gift) await buy.call(KF, act.gift, { mode: 'free', expectedPrice: 30 });
        if (error === 'throw') throw new Error('boom');
        return { ok: false, error };
      });
    const run = (name, args, real) => {
      calls[name].push(args);
      const plan = plans[name].shift();
      return plan ? plan(real) : real();
    };
    const buy = KF.acquireClub;
    const wear = KF.auth.setAvatar;
    KF.acquireClub = (id, opts) => run('acquire', [id, opts.mode, opts.expectedPrice], () => buy.call(KF, id, opts));
    KF.auth.setAvatar = (value) => run('equip', value, () => wear.call(KF.auth, value));
    KF.on('coins', (n) => calls.coins.push(n));
  });
const calls = (page) => page.evaluate(() => window.__calls);

const tryOn = async (page, tap, id) => {
  await tap(page.locator(`#shelf-${leagueOf(id)}`));
  await tap($(page).tile(id));
  await expect($(page).tile(id)).toHaveAttribute('aria-checked', 'true');
};
/** The dialog ignores a press right after it changes (a double tap); a child who reads takes longer. */
const reads = (page) => page.waitForTimeout(450);
const ask = async (page, tap, id) => {
  await tryOn(page, tap, id);
  await tap($(page).go);
  await expect($(page).dialog).toBeVisible();
  await reads(page);
};
/** One purchase of oviedo for 30 in all: one request, one debit, the shirt is there. */
const expectOneSale = async (page) => {
  expect((await calls(page)).acquire).toEqual([['oviedo', 'buy', 30]]);
  expect((await calls(page)).coins).toEqual([-30]);
  expect(await coins(page)).toBe(70);
  expect(await wardrobe(page)).toEqual([['cadiz', 'oviedo'], 'cadiz']);
};
const expectNoSale = async (page) => {
  expect((await calls(page)).acquire).toEqual([]);
  expect(await coins(page)).toBe(100);
  expect(await wardrobe(page)).toEqual([['cadiz'], 'cadiz']);
  expect(await avatar(page)).toBe(OLD);
};

/** Do the big shirt of the card, the portrait on it, the pupil of the bar and of the mirror show this shirt and look? + the pictures themselves. */
const drawn = (page, shirt, look = 'l:short:brown:s2:0') =>
  page.evaluate(
    async ([a, l]) => {
      const art = await import('/profile/look.js');
      const [kit, face] = [KFKit.parse(a), KFKit.parseLook(l)];
      const plain = (svg) => svg?.innerHTML.replace(/kfk\d+/g, 'kfk');
      const px = (selector) => document.querySelector(`${selector} canvas`)?.toDataURL();
      const card = plain(document.querySelector('#pc-kit svg'));
      return {
        card: card === plain(KFKit.svg(kit, { animate: true })),
        portrait: px('#pc-face') === art.portrait(kit, face).toDataURL(),
        pupil: px('#bar-pupil') === art.pupil(kit, face).toDataURL(),
        mirror: px('#look-front') === art.pupil(kit, face).toDataURL(),
        pictures: [card, px('#bar-pupil')],
      };
    },
    [shirt, look],
  );
const expectDrawn = (page, shirt, look) =>
  expect
    .poll(
      async () => {
        const { pictures, ...same } = await drawn(page, shirt, look);
        return same;
      },
      `${shirt} ${look || ''}`,
    )
    .toEqual({ card: true, portrait: true, pupil: true, mirror: true });

// ---------- 1. Trying on ----------

test('try on: each of the 26 shirts is on the card, the portrait and the pupil at once; nothing is paid or kept', async ({ page, tap }) => {
  test.setTimeout(90_000);
  await start(page);
  const pictures = [new Set(), new Set()];
  for (const [league, ids] of Object.entries(CLUBS)) {
    await tap(page.locator(`#shelf-${league}`));
    await expect(page.locator('#kit-clubs .club')).toHaveCount(ids.length);
    for (const id of ids) {
      await tap($(page).tile(id));
      await expectDrawn(page, `k:club:${id}::1`);
      (await drawn(page, `k:club:${id}::1`)).pictures.forEach((p, i) => pictures[i].add(p));
    }
  }
  expect(
    pictures.map((p) => p.size),
    'different shirts, different pupils',
  ).toEqual([26, 26]);
  await expectNoSale(page);
  expect((await calls(page)).equip).toEqual([]);
  // left without saving: the old shirt is back
  await page.goto('/');
  expect(await avatar(page)).toBe(OLD);
  await page.goto('/profile/');
  await expectDrawn(page, OLD);
  await expect($(page).bar).toBeHidden();
});

test('try on: «cancel» puts the old shirt back', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page);
  await tryOn(page, tap, 'oviedo');
  await tap(page.locator('#kit-undo'));
  await expectDrawn(page, OLD);
  await expect($(page).bar).toBeHidden();
  await expectNoSale(page);
});

// ---------- 2. The free one ----------

test('free: offered, asked once, one shirt for 0 coins; the others show prices; still there after a reload', async ({ page, tap }) => {
  await start(page, { gift: true });
  const at = $(page);
  await tap(page.locator('#shelf-segunda'));
  await expect(page.locator('#free-note')).toBeVisible();
  await expect(page.locator('#kit-clubs .club[data-state="free"]')).toHaveCount(8);
  await ask(page, tap, 'mallorca'); // a rare one can be the gift too
  await expect(at.sum).toHaveCount(0);
  await expect(at.title).toContainText(/Мальорка.*подарунок/);
  await expect(at.text).toContainText('лише один');
  await tap(at.yes);
  await expect(at.title).toContainText('футболка твоя');
  expect((await calls(page)).acquire).toEqual([['mallorca', 'free', 60]]);
  expect((await calls(page)).coins).toEqual([]);
  expect(await wardrobe(page)).toEqual([['mallorca'], 'mallorca']);
  await reads(page);
  await tap(at.no);
  await expect(at.dialog).toBeHidden();

  for (const reload of [false, true]) {
    if (reload) await page.reload();
    await tap(page.locator('#shelf-segunda'));
    await expect(page.locator('#free-note')).toBeHidden();
    await expect(page.locator('#kit-clubs .club[data-state="free"]')).toHaveCount(0);
    await expect(at.tag('mallorca')).toHaveText('Моя');
    await expect(at.tag('oviedo')).toHaveText('30 🪙');
    await tap(page.locator('#shelf-laliga'));
    await expect(at.tag('barcelona')).toHaveText('60 🪙');
  }
  expect(await coins(page)).toBe(100);
});

// ---------- 3. Buying ----------

for (const [id, price, left] of [
  ['oviedo', 30, 70],
  ['barcelona', 60, 40],
]) {
  test(`buy: ${id} for ${price}: the numbers of the dialog and the wallet, put on at once with the current number`, async ({
    page,
    tap,
  }) => {
    await start(page);
    const at = $(page);
    await tryOn(page, tap, id);
    await expect(at.line).toContainText(`${price} 🪙`);
    await tap(page.locator('#num-plus')); // 1 → 2
    await tap(at.go);
    await reads(page);
    await expect(at.sum).toHaveText(['100 🪙', `${price} 🪙`, `${left} 🪙`]);
    expect(await coins(page)).toBe(100);
    await tap(at.yes);
    await expect(at.title).toContainText('футболка твоя');
    await expect(at.text).toContainText(`${left} 🪙`);
    expect(await coins(page)).toBe(left);
    await expect(page.locator('.site-header [data-kf-coins]')).toHaveText(String(left));
    expect(await avatar(page), 'not worn before the answer').toBe(OLD);
    await reads(page);
    await tap(at.yes);
    await expect(at.dialog).toBeHidden();
    expect(await avatar(page)).toBe(`k:club:${id}::2`);
    await expect(page.locator('#kit-msg')).toContainText('вже на тобі');
    await expect(at.tag(id)).toHaveText('✓ На тобі');
    await expectDrawn(page, `k:club:${id}::2`);
    expect((await calls(page)).acquire).toEqual([[id, 'buy', price]]);
    expect((await calls(page)).coins).toEqual([-price]);
    // the list «who plays» shows it
    await page.goto('/');
    await page.evaluate(() => KF.auth.logout());
    await tap(page.locator('#who-btn'));
    await expect(page.locator('#players .player svg').first()).toBeVisible();
    const same = await page.evaluate((a) => {
      const plain = (svg) => svg.innerHTML.replace(/kfk\d+/g, 'kfk');
      return plain(document.querySelector('#players .player svg')) === plain(KFKit.svg(KFKit.parse(a)));
    }, `k:club:${id}::2`);
    expect(same).toBe(true);
  });
}

test('buy: «later» leaves the old shirt on; the new one is «mine» and is put on any time for nothing', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await start(page);
  const at = $(page);
  await ask(page, tap, 'oviedo');
  await tap(at.yes);
  await expect(at.title).toContainText('футболка твоя');
  await reads(page);
  await tap(at.no);
  await expect(at.dialog).toBeHidden();
  expect(await avatar(page)).toBe(OLD);
  await expectOneSale(page);
  await page.reload();
  expect(await avatar(page)).toBe(OLD);
  await tryOn(page, tap, 'oviedo');
  await expect(at.go).toBeHidden();
  await tap(at.save);
  await expect.poll(() => avatar(page)).toBe('k:club:oviedo::1');
  expect(await coins(page)).toBe(70);
});

test('buy: not enough coins: how many are missing and no way to buy; with the last coin it opens', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await start(page, { state: { coins: 29 } });
  const at = $(page);
  await tryOn(page, tap, 'oviedo');
  await expect(at.line).toContainText('Не вистачає 1 🪙');
  await expect(at.go).toBeHidden();
  await expect(at.save).toBeHidden();
  await expect(at.link).toHaveText('Заробити монети');
  await tryOn(page, tap, 'barcelona');
  await expect(at.line).toContainText('Не вистачає 31 🪙');
  await expect(at.go).toBeHidden();
  await tryOn(page, tap, 'oviedo');
  await page.evaluate(() => KF.addCoins(1));
  await expect(at.go).toBeVisible();
  await tap(at.go);
  await expect(at.sum).toHaveText(['30 🪙', '30 🪙', '0 🪙']);
});

test.describe('the school', () => {
  test.use({ home: 'school' });

  test('the pupil and his portrait have the bought shirt and the chosen look', async ({ page, tap }) => {
    await page.clock.setFixedTime(new Date('2026-05-12T12:00:00')); // daylight, no snow
    await start(page);
    const at = $(page);
    await ask(page, tap, 'oviedo');
    await tap(at.yes);
    await reads(page);
    await tap(at.yes);
    await expect(at.dialog).toBeHidden();
    await tap(page.locator('#tab-look'));
    await tap(page.locator('#look-hair [data-id="braids"]'));
    await tap(page.locator('#look-color [data-id="ginger"]'));
    await tap(page.locator('#look-skin [data-id="s5"]'));
    await tap(page.locator('#look-glasses [data-id="true"]'));
    // the sprite of the pupil on the scene: 34 × 46
    await page.addInitScript(() => {
      const { drawImage } = CanvasRenderingContext2D.prototype;
      CanvasRenderingContext2D.prototype.drawImage = function (...a) {
        if (a[0].width === 34 && a[0].height === 46) window.__pupil = a[0];
        return drawImage.apply(this, a);
      };
    });
    await page.goto('/');
    await expect(page.locator('#school [data-hud="profile"] canvas').first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => !!window.__pupil)).toBe(true);
    const seen = await page.evaluate(async () => {
      const { portrait } = await import('/home/ui.js');
      const kit = KFKit.parse('k:club:oviedo::1');
      const look = KFKit.parseLook('l:braids:ginger:s5:1');
      const face = document.querySelector('#school [data-hud="profile"] canvas');
      const { data } = window.__pupil.getContext('2d').getImageData(0, 0, 34, 46);
      const colors = new Set();
      for (let i = 0; i < data.length; i += 4) if (data[i + 3]) colors.add([...data.slice(i, i + 3)].join());
      return { face: face.toDataURL() === portrait(kit, look, 1, face.width).toDataURL(), colors: [...colors] };
    });
    expect(seen.face).toBe(true);
    // home/pupil.js: oviedo #1a4fc0, ginger #d9592b, tone s5 #97603c
    expect(seen.colors).toEqual(expect.arrayContaining(['26,79,192', '217,89,43', '151,96,60']));
  });
});

// ---------- 4. Never twice, never by accident ----------

// A double press: the second click is sent to the button that has just appeared, wherever the dialog has put it.
test('once: a double press on «buy» under the shelves only opens the question', async ({ page, tap }) => {
  await start(page);
  await tryOn(page, tap, 'oviedo');
  await $(page).go.evaluate((go) => {
    go.click();
    go.click();
    document.getElementById('club-yes').click();
    document.getElementById('club-no').click();
  });
  await reads(page);
  await expect($(page).dialog).toBeVisible();
  await expectNoSale(page);
});

test('once: a double press on «buy» in the dialog buys once and does not put the shirt on by itself', async ({ page, tap }) => {
  await start(page);
  const at = $(page);
  await ask(page, tap, 'oviedo');
  await at.yes.evaluate(async (yes) => {
    yes.click();
    yes.click();
    while (yes.disabled) await new Promise((r) => setTimeout(r, 5));
    yes.click(); // «put it on» is here now
    document.getElementById('club-no').click();
  });
  await reads(page);
  await expect(at.dialog).toBeVisible();
  await expect(at.title).toContainText('футболка твоя');
  await expectOneSale(page);
  expect((await calls(page)).equip).toEqual([]);
});

test('once: Esc, «not now» and a press outside never buy', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page);
  const at = $(page);
  await ask(page, tap, 'oviedo');
  await page.mouse.click(4, 4);
  await expect(at.dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(at.dialog).toBeHidden();
  await expect(page).toHaveURL(/\/profile\/$/); // this Esc closed the question, not the profile
  await expect(at.go).toBeVisible(); // still trying it on
  await tap(at.go);
  await reads(page);
  await tap(at.no);
  await expect(at.dialog).toBeHidden();
  await expectNoSale(page);
});

for (const when of ['before', 'after']) {
  test(`once: a slow answer (the server is done ${when} the wait): more presses change nothing`, { tag: '@laptop' }, async ({
    page,
    tap,
  }) => {
    await start(page);
    const at = $(page);
    await ask(page, tap, 'oviedo');
    await page.evaluate((w) => window.__hold('acquire', w), when);
    const box = await at.yes.boundingBox();
    await tap(at.yes);
    await expect(at.yes).toBeDisabled();
    await expect(at.yes).toHaveText('Хвилинку…');
    for (let i = 0; i < 4; i++) {
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.keyboard.press('Enter');
      await page.keyboard.press(' ');
    }
    await page.mouse.click(4, 4);
    await reads(page);
    await expect(at.dialog).toBeVisible();
    await page.evaluate(() => window.__free());
    await expect(at.title).toContainText('футболка твоя');
    await reads(page);
    await expectOneSale(page);
    expect((await calls(page)).equip).toEqual([]);
  });
}

const escDuringTheWait = async (page, tap, times) => {
  await start(page);
  await ask(page, tap, 'oviedo');
  await page.evaluate(() => window.__hold('acquire', 'before'));
  await tap($(page).yes);
  await expect($(page).yes).toBeDisabled();
  for (let i = 0; i < times; i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(60);
  }
};

// Chrome closes a dialog at the second refused «cancel» in a row: the page refuses the key itself.
test('once: Esc again and again during the wait keeps the dialog: one request, then «it is yours»', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await escDuringTheWait(page, tap, 4);
  await expect($(page).dialog).toBeVisible({ timeout: 1500 });
  await page.evaluate(() => window.__free());
  await expect($(page).title).toContainText('футболка твоя');
  await expectOneSale(page);
});

test('once: Esc twice during the wait: the coins are taken once and the shirt is «mine»', { tag: '@laptop' }, async ({ page, tap }) => {
  await escDuringTheWait(page, tap, 2);
  await page.evaluate(() => window.__free());
  await expect.poll(() => coins(page)).toBe(70);
  await expect($(page).tag('oviedo')).toHaveText('Моя');
  await expectOneSale(page);
});

for (const [how, leave] of [
  ['a reload', (page) => page.reload()],
  ['the back button', (page) => page.goBack().then(() => page.goto('/profile/'))],
]) {
  test(`once: ${how} while the answer is on its way: paid once, the shirt is there, only «wear» is left`, { tag: '@laptop' }, async ({
    page,
    tap,
  }) => {
    await start(page);
    const at = $(page);
    await ask(page, tap, 'oviedo');
    await page.evaluate(() => window.__hold('acquire', 'after'));
    await tap(at.yes);
    await expect.poll(() => coins(page)).toBe(70);
    await leave(page);
    await spy(page);
    await expect(at.dialog).toBeHidden();
    expect(await coins(page)).toBe(70);
    expect(await avatar(page)).toBe(OLD);
    await tryOn(page, tap, 'oviedo');
    await expect(at.tag('oviedo')).toHaveText('Моя');
    await expect(at.go).toBeHidden();
    await tap(at.save);
    await expect.poll(() => avatar(page)).toBe('k:club:oviedo::1');
    expect((await calls(page)).acquire).toEqual([]);
    expect(await coins(page)).toBe(70);
  });

  test(`once: ${how} before the request got through: nothing is paid, nothing is sent again`, { tag: '@laptop' }, async ({ page, tap }) => {
    await start(page);
    await ask(page, tap, 'oviedo');
    await page.evaluate(() => window.__hold('acquire', 'before'));
    await tap($(page).yes);
    await expect($(page).yes).toBeDisabled();
    await leave(page);
    await spy(page);
    await reads(page);
    await expectNoSale(page);
  });
}

test('once: putting on fails: the shirt stays bought, the second press only puts it on', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page);
  const at = $(page);
  await ask(page, tap, 'oviedo');
  await tap(at.yes);
  await reads(page);
  await page.evaluate(() => window.__fail('equip', 'network'));
  await tap(at.yes);
  await expect(at.err).toContainText('Футболка твоя, але одягнути її не вийшло');
  expect(await avatar(page)).toBe(OLD);
  await reads(page);
  await expect(at.yes).toHaveText('Спробувати ще');
  await tap(at.yes);
  await expect(at.dialog).toBeHidden();
  expect(await avatar(page)).toBe('k:club:oviedo::1');
  await expectOneSale(page);
  expect((await calls(page)).equip).toEqual(['k:club:oviedo::1', 'k:club:oviedo::1']);
});

test('once: presses while the shirt is being put on send one request', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page);
  const at = $(page);
  await ask(page, tap, 'oviedo');
  await tap(at.yes);
  await reads(page);
  await page.evaluate(() => window.__hold('equip', 'before'));
  await tap(at.yes);
  await expect(at.yes).toBeDisabled();
  await page.keyboard.press('Enter');
  await reads(page);
  await page.evaluate(() => window.__free());
  await expect(at.dialog).toBeHidden();
  await expectOneSale(page);
  expect((await calls(page)).equip).toHaveLength(1);
});

test.describe('laptop keys', () => {
  test.beforeEach(({ hasTouch }) => test.skip(hasTouch, 'keys: the laptop'));

  test('once: Enter held from the shelves on: the question stays open, nothing is bought', { tag: '@laptop' }, async ({ page, tap }) => {
    await start(page);
    await tryOn(page, tap, 'oviedo');
    await $(page).go.focus();
    for (let i = 0; i < 25; i++) {
      await page.keyboard.down('Enter');
      await page.waitForTimeout(40);
    }
    await page.keyboard.up('Enter');
    await expect($(page).dialog).toBeVisible();
    await expectNoSale(page);
  });

  test('once: Enter held on «buy» buys once and does not put on', { tag: '@laptop' }, async ({ page, tap }) => {
    await start(page);
    const at = $(page);
    await ask(page, tap, 'oviedo');
    await at.yes.focus();
    for (let i = 0; i < 25; i++) {
      await page.keyboard.down('Enter');
      await page.waitForTimeout(40);
    }
    await page.keyboard.up('Enter');
    await expect(at.title).toContainText('футболка твоя');
    await expectOneSale(page);
    expect((await calls(page)).equip).toEqual([]);
  });

  test('once: Enter pressed again right after the question opens does not buy, a later Enter closes it («not now» has the focus)', {
    tag: '@laptop',
  }, async ({ page, tap }) => {
    await start(page);
    const at = $(page);
    await tryOn(page, tap, 'oviedo');
    await at.go.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(at.dialog).toBeVisible();
    await expect(at.no).toBeFocused();
    await reads(page);
    await page.keyboard.press('Enter');
    await expect(at.dialog).toBeHidden();
    await expectNoSale(page);
  });

  test('keys only: tabs, shelves, shirts, the dialog; the focus is always seen and comes back', { tag: '@laptop' }, async ({ page }) => {
    await start(page);
    const at = $(page);
    const seenFocus = async (locator) => {
      await expect(locator).toBeFocused();
      const ring = await locator.evaluate((el) => {
        const s = getComputedStyle(el);
        return s.outlineStyle !== 'none' && Number.parseFloat(s.outlineWidth) >= 2;
      });
      expect(ring, `focus ring of ${locator}`).toBe(true);
    };
    const tabTo = async (locator) => {
      for (let i = 0; i < 15 && !(await locator.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
      await seenFocus(locator);
    };
    await tabTo(page.locator('#tab-kit'));
    await page.keyboard.press('ArrowLeft');
    await seenFocus(page.locator('#tab-look'));
    await page.keyboard.press('ArrowRight');
    await seenFocus(page.locator('#tab-kit'));
    await tabTo(page.locator('#shelf-own'));
    await page.keyboard.press('ArrowRight');
    await seenFocus(page.locator('#shelf-laliga'));
    await page.keyboard.press('ArrowRight');
    await seenFocus(page.locator('#shelf-segunda'));
    const first = page.locator('#kit-clubs .club').first();
    await tabTo(first);
    // the owned «cadiz» is in front, then the order of the league
    await page.keyboard.press('ArrowRight');
    await seenFocus(at.tile('oviedo'));
    await expect(at.tile('oviedo')).toHaveAttribute('aria-checked', 'true');
    await tabTo(at.go);
    await page.keyboard.press('Enter');
    await seenFocus(at.no);
    await reads(page);
    await page.keyboard.press('Escape');
    await seenFocus(at.go);
    await page.keyboard.press('Enter');
    await reads(page);
    await page.keyboard.press('Tab');
    await seenFocus(at.yes);
    await page.keyboard.press('Enter');
    await expect(at.title).toContainText('футболка твоя');
    await seenFocus(at.yes);
    await reads(page);
    await page.keyboard.press('Enter');
    await expect(at.dialog).toBeHidden();
    expect(await avatar(page)).toBe('k:club:oviedo::1');
    await expectOneSale(page);
    await seenFocus(at.tile('oviedo'));
    // the look: arrows choose
    await tabTo(page.locator('#kit-marks [aria-checked="true"], #num-val').last());
    await page.locator('#tab-kit').focus();
    await page.keyboard.press('ArrowLeft');
    await tabTo(page.locator('#look-hair [aria-checked="true"]'));
    await page.keyboard.press('ArrowRight');
    await seenFocus(page.locator('#look-hair [data-id="spiky"]'));
    expect(await page.evaluate(() => KF.look)).toBe('l:spiky:brown:s2:0');
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/$/);
  });
});

// ---------- 5. What went wrong ----------

// next: 'retry' = the same button works again; 'login' = the link to sign in; 'reload' = «reload the page»; 'none' = only «OK»
const ERRORS = [
  ['auth', /увійди ще раз/, /entra otra vez/, 'login'],
  ['guest', /увійди ще раз/, /entra otra vez/, 'login'],
  ['offline', /Потрібен інтернет.*монети на місці/, /Hace falta internet.*monedas siguen ahí/, 'retry'],
  ['unsafe', /цьому браузері магазин не працює/, /no funciona en este navegador/, 'none'],
  ['price_changed', /Ціна змінилася\. Онови сторінку/, /El precio ha cambiado\. Recarga la página/, 'reload'],
  ['bad_request', /пішло не так.*монети на місці/, /ha ido mal.*monedas siguen ahí/, 'none'],
  ['throw', /пішло не так.*монети на місці/, /ha ido mal.*monedas siguen ahí/, 'none'],
];
for (const lang of ['uk', 'es']) {
  for (const [error, uk, es, next] of ERRORS) {
    test(`error (${lang}): ${error}`, { tag: '@laptop' }, async ({ page, tap }) => {
      await start(page, { lang });
      const at = $(page);
      await ask(page, tap, 'oviedo');
      await page.evaluate((e) => window.__fail('acquire', e), error);
      await tap(at.yes);
      await expect(at.err).toHaveText(lang === 'uk' ? uk : es);
      if (lang === 'es') await expectNoCyrillic(page, error);
      await reads(page);
      expect((await calls(page)).acquire, 'nothing is sent again by itself').toHaveLength(1);
      expect(await coins(page)).toBe(100);
      await expect(at.login).toBeVisible({ visible: next === 'login' });
      await expect(at.yes).toBeVisible({ visible: next === 'retry' || next === 'reload' });
      if (next === 'login') await expect(at.login).toHaveAttribute('href', '../#login');
      if (next === 'retry') {
        await tap(at.yes);
        await expect(at.title).toContainText(lang === 'uk' ? 'футболка твоя' : 'es tuya');
        expect(await coins(page)).toBe(70);
      } else if (next === 'reload') {
        await Promise.all([page.waitForEvent('load'), tap(at.yes)]);
        await expect(at.dialog).toBeHidden();
        expect(await coins(page)).toBe(100);
      } else {
        await tap(at.no);
        await expect(at.dialog).toBeHidden();
      }
    });
  }

  const words = (uk, es) => (lang === 'uk' ? uk : es);

  test(`error (${lang}): conflict: the new numbers, the same question, nothing is sent by itself`, { tag: '@laptop' }, async ({
    page,
    tap,
  }) => {
    await start(page, { lang });
    const at = $(page);
    await ask(page, tap, 'oviedo');
    await page.evaluate(() => window.__fail('acquire', 'conflict', { spend: 5 }));
    await tap(at.yes);
    await expect(at.err).toContainText(words('щойно оновився', 'se acaba de actualizar'));
    await expect(at.sum).toHaveText(['95 🪙', '30 🪙', '65 🪙']);
    await page.waitForTimeout(1200);
    expect((await calls(page)).acquire).toHaveLength(1);
    expect(await coins(page)).toBe(95);
    await expect(at.no).toBeFocused();
    if (lang === 'es') await expectNoCyrillic(page, 'conflict');
    await tap(at.yes);
    await expect(at.title).toContainText(words('футболка твоя', 'es tuya'));
    expect(await coins(page)).toBe(65);
  });

  test(`error (${lang}): the coins are gone meanwhile: how many are missing, no «buy»`, { tag: '@laptop' }, async ({ page, tap }) => {
    await start(page, { lang });
    const at = $(page);
    await ask(page, tap, 'oviedo');
    await page.evaluate(() => window.__fail('acquire', 'insufficient_coins', { spend: 80 }));
    await tap(at.yes);
    await expect(at.err).toContainText(words('Не вистачає 10 🪙', 'Te faltan 10 🪙'));
    await expect(at.yes).toBeHidden();
    await reads(page);
    await tap(at.no);
    await expect(at.line).toContainText('10 🪙');
    await expect(at.go).toBeHidden();
  });

  test(`error (${lang}): the gift was taken on another device: said so, never turned into a purchase`, { tag: '@laptop' }, async ({
    page,
    tap,
  }) => {
    await start(page, { lang, gift: true });
    const at = $(page);
    await ask(page, tap, 'oviedo');
    await page.evaluate(() => window.__fail('acquire', 'free_used', { gift: 'gijon' }));
    await tap(at.yes);
    await expect(at.err).toContainText(words('Подарунок уже обрано', 'Ya has elegido tu regalo'));
    await expect(at.yes).toBeHidden();
    await reads(page);
    await tap(at.no);
    await expect(at.go).toContainText('30 🪙'); // now for coins, with a question of its own
    expect(await coins(page)).toBe(100);
    expect((await calls(page)).acquire).toEqual([['oviedo', 'free', 30]]);
  });
}

test('bought meanwhile on another device: «already yours», no coins', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page);
  const at = $(page);
  await ask(page, tap, 'oviedo');
  await page.evaluate(() => {
    KF.acquireClub = async (id) => ({ ok: true, id, charged: 0, alreadyOwned: true, coins: 100 });
  });
  await tap(at.yes);
  await expect(at.text).toContainText('вже твоя. Монети не витрачено');
});

for (const [lang, notMine, tooMany] of [
  ['uk', /ще не твоя/, /Багато спроб/],
  ['es', /todavía no es tuya/, /Muchos intentos/],
]) {
  test(`error (${lang}): «locked» of a shirt is not «too many attempts», which a wrong PIN still gets`, { tag: '@laptop' }, async ({
    page,
    tap,
  }) => {
    await start(page, { lang });
    const at = $(page);
    await tryOn(page, tap, 'cadiz');
    await page.evaluate(() => window.__fail('equip', 'locked'));
    await tap(at.save);
    await expect(page.locator('#kit-msg')).toHaveText(notMine);
    await expect(page.locator('#kit-msg')).not.toHaveText(tooMany);
    await tap(page.locator('#tab-name'));
    await page.locator('#name-new').fill('Leo');
    for (let i = 0; i < 5; i++) {
      for (const d of '9999') await tap(page.locator('#name-keypad').getByRole('button', { name: d, exact: true }));
      await tap(page.locator('#name-save'));
    }
    await expect(page.locator('#name-msg')).toHaveText(tooMany);
    await tap(page.locator('#tab-pin'));
    await expect(page.locator('#pin-msg')).toHaveText(tooMany);
  });
}

// ---------- 6. Prizes ----------

for (const [id, stats, tag, line] of [
  ['liverpool-red', { bestStreak: 12, streak: 3 }, '🏆 12 / 15', /15 правильних відповідей поспіль.*12/],
  ['villarreal', { correct: 49 }, '🏆 49 / 50', /ще 1 правильна відповідь/],
  ['manchester-sky', { correct: 150 }, '🏆 150 / 200', /ще 50 правильних відповідей/],
  ['london-red', { games: 7 }, '🏆 7 / 10', /ще 3 матчі/],
  ['madrid-stripes', { dayStreak: 0 }, '🏆 0 / 3', /грай 3 дні поспіль/],
  ['newcastle', {}, '🏆 0 / 50', /ще 50 різних карток/],
]) {
  test(`prize: ${id}: the condition and ${tag}, nothing to buy`, { tag: '@laptop' }, async ({ page, tap }) => {
    await start(page, { state: { stats }, gift: true }); // the free choice does not open it either
    const at = $(page);
    await tryOn(page, tap, id);
    await expect(at.tag(id)).toHaveText(tag);
    await expect(at.line).toHaveText(line);
    for (const button of [at.go, at.save, at.link]) await expect(button).toBeHidden();
    expect((await calls(page)).acquire).toEqual([]);
  });
}

test('prize: with the 50th answer it is «mine»: only «wear», no coins', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page, { state: { stats: { correct: 49 } } });
  const at = $(page);
  await tryOn(page, tap, 'villarreal');
  await expect(at.save).toBeHidden();
  await page.evaluate(() => KF.answer('dictado', true));
  await expect(at.tag('villarreal')).toHaveText('Моя');
  await expect(at.go).toBeHidden();
  await expect(at.save).toHaveText('Одягнути');
  await tap(at.save);
  await expect.poll(() => avatar(page)).toBe('k:club:villarreal::1');
  expect((await calls(page)).acquire).toEqual([]);
  expect((await calls(page)).coins).toEqual([]);
});

test('prize: the shirt stays after the run of days is broken', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page, { state: { achievements: { 'days-3': 1 }, stats: { dayStreak: 1, lastDay: '2026-01-01' } } });
  await tryOn(page, tap, 'madrid-stripes');
  await expect($(page).tag('madrid-stripes')).toHaveText('Моя');
  await tap($(page).save);
  await expect.poll(() => avatar(page)).toBe('k:club:madrid-stripes::1');
});

// ---------- 7. The look ----------

const CHOICES = {
  hair: ['spiky', 'curly', 'buzz', 'bob', 'long', 'tail', 'braids', 'short'],
  color: ['black', 'chestnut', 'blond', 'ginger', 'fair', 'blue', 'pink', 'brown'],
  skin: ['s1', 's3', 's4', 's5', 's6', 's2'],
  glasses: ['true', 'false'],
};
const lookOf = ({ hair, color, skin, glasses }) => `l:${hair}:${color}:${skin}:${glasses === 'true' ? 1 : 0}`;
const nowLook = (page) => page.evaluate(() => KF.look);

test('look: each hairstyle, colour, tone and the glasses change the mirror and are saved at once', async ({ page, tap }) => {
  await start(page);
  await tap(page.locator('#tab-look'));
  const look = { hair: 'short', color: 'brown', skin: 's2', glasses: 'false' };
  await expectDrawn(page, OLD, lookOf(look));
  const seen = new Set();
  for (const [part, ids] of Object.entries(CHOICES)) {
    for (const id of ids) {
      look[part] = id;
      await tap(page.locator(`#look-${part} [data-id="${id}"]`));
      await expect(page.locator(`#look-${part} [aria-checked="true"]`)).toHaveAttribute('data-id', id);
      expect(await nowLook(page)).toBe(lookOf(look));
      await expectDrawn(page, OLD, lookOf(look));
      seen.add(await page.locator('#look-front canvas').evaluate((c) => c.toDataURL()));
    }
  }
  // 24 choices; the last of each group is the first look again: 7 + 7 + 5 + 1 others and the first one
  expect(seen.size).toBe(21);
  expect(await avatar(page)).toBe(OLD);
  expect(await coins(page)).toBe(100);
});

test('look: kept after a reload; «as it was» brings back the look of the start', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page);
  await tap(page.locator('#tab-look'));
  await expect(page.locator('#look-undo')).toBeHidden();
  await tap(page.locator('#look-hair [data-id="tail"]'));
  await tap(page.locator('#look-color [data-id="ginger"]'));
  await page.reload();
  expect(await nowLook(page)).toBe('l:tail:ginger:s2:0');
  await tap(page.locator('#tab-look'));
  await expectDrawn(page, OLD, 'l:tail:ginger:s2:0');
  await tap(page.locator('#look-skin [data-id="s6"]'));
  await tap(page.locator('#look-glasses [data-id="true"]'));
  await tap(page.locator('#look-undo'));
  expect(await nowLook(page)).toBe('l:tail:ginger:s2:0');
  await expectDrawn(page, OLD, 'l:tail:ginger:s2:0');
  await expect(page.locator('#look-undo')).toBeHidden();
});

test('look: works offline', { tag: '@laptop' }, async ({ page, tap, context }) => {
  await start(page);
  await tap(page.locator('#tab-look'));
  await expectDrawn(page, OLD);
  await context.setOffline(true);
  await tap(page.locator('#look-hair [data-id="curly"]'));
  await expectDrawn(page, OLD, 'l:curly:brown:s2:0');
  await expect(page.locator('#look-msg')).toContainText('Збережено');
  await context.setOffline(false);
  await page.reload();
  expect(await nowLook(page)).toBe('l:curly:brown:s2:0');
});

test.describe('home/pupil.js does not load', () => {
  test.use({ expectedErrors: /pupil\.js/ });

  test('the profile works without the pictures of the pupil: look, buying, wearing', { tag: '@laptop' }, async ({ page, tap }) => {
    await page.route('**/home/pupil.js', (r) => r.fulfill({ status: 404, body: 'not found' }));
    await start(page);
    const at = $(page);
    await tap(page.locator('#tab-look'));
    await expect(page.locator('#look-mirror')).toBeHidden();
    await expect(page.locator('#look-hair [data-id="tail"]')).toHaveText('Хвостик');
    await tap(page.locator('#look-hair [data-id="tail"]'));
    await tap(page.locator('#look-color [data-id="ginger"]'));
    expect(await nowLook(page)).toBe('l:tail:ginger:s2:0');
    await tap(page.locator('#tab-kit'));
    await ask(page, tap, 'oviedo');
    await tap(at.yes);
    await reads(page);
    await tap(at.yes);
    await expect(at.dialog).toBeHidden();
    expect(await avatar(page)).toBe('k:club:oviedo::1');
    await expectOneSale(page);
  });
});

// ---------- 8. Guests ----------

test('guest: tries shirts and looks on; the free one, buying and saving lead to «sign in»; nothing is stored', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await open(page, '/profile/');
  await spy(page);
  const at = $(page);
  const stored = () => page.evaluate(() => JSON.stringify([KF.get(), KF.look, { ...localStorage }]));
  const before = await stored();
  for (const id of ['oviedo', 'barcelona', 'villarreal']) {
    await tryOn(page, tap, id);
    await expectDrawn(page, `k:club:${id}::⚽`);
    await expect(at.go).toBeHidden();
    await expect(at.save).toBeHidden();
  }
  await tryOn(page, tap, 'oviedo');
  await expect(at.link).toHaveText('Увійти');
  await expect(at.link).toHaveAttribute('href', '../#login');
  await expect(page.locator('#tab-name')).toBeHidden();
  await expect(page.locator('#tab-pin')).toBeHidden();
  await tap(page.locator('#tab-look'));
  await tap(page.locator('#look-hair [data-id="bob"]'));
  await expectDrawn(page, 'k:club:oviedo::⚽', 'l:bob:brown:s2:0');
  await expect(page.locator('#look-msg')).toContainText('увійди');
  await expect(page.locator('#look-msg a')).toHaveAttribute('href', '../#login');
  expect(await stored()).toBe(before);
  expect(await calls(page)).toEqual({ acquire: [], equip: [], coins: [] });
  await page.reload();
  expect(await nowLook(page)).toBeNull();
  await expect(at.bar).toBeHidden();
  await tryOn(page, tap, 'oviedo');
  await tap(at.link);
  await expect(page.locator('#step-pick')).toBeVisible();
});

// ---------- 9. The own design ----------

test('own design: patterns, numbers 1–99 and pictures as before; the colours come back after a club shirt', async ({ page, tap }) => {
  await start(page);
  const at = $(page);
  for (const pattern of ['plain', 'hoops', 'halves', 'sash', 'stripes']) {
    await tap(page.locator(`#kit-basic [data-pattern="${pattern}"]`));
    await expectDrawn(page, `k:${pattern}:blue:yellow:1`);
  }
  await expect(page.locator('#num-minus')).toBeDisabled();
  const pad = (d) => tap(page.locator('#num-pad').getByRole('button', { name: d, exact: true }));
  await pad('9');
  await pad('9');
  await expect(page.locator('#num-val')).toHaveText('99');
  await expect(page.locator('#num-plus')).toBeDisabled();
  await tap(at.save);
  await expect.poll(() => avatar(page)).toBe('k:stripes:blue:yellow:99');
  // the club shelf has no colours; the number goes over to the club shirt
  await expect(page.locator('#sec-c1')).toBeVisible();
  await tryOn(page, tap, 'cadiz');
  await expect(page.locator('#sec-c1')).toBeHidden();
  await expect(page.locator('#sec-c2')).toBeHidden();
  await expectDrawn(page, 'k:club:cadiz::99');
  await tap(page.locator('#mark-kind [data-kind="picture"]'));
  await tap(page.locator('#kit-marks button', { hasText: '🦁' }));
  await tap(at.save);
  await expect.poll(() => avatar(page)).toBe('k:club:cadiz::🦁');
  await tap(page.locator('#shelf-own'));
  await tap(page.locator('#kit-basic [data-pattern="stripes"]'));
  await tap(at.save);
  await expect.poll(() => avatar(page)).toBe('k:stripes:blue:yellow:🦁');
  expect((await calls(page)).acquire).toEqual([]);
});

test('a saved shirt opens on its own shelf', { tag: '@laptop' }, async ({ page }) => {
  await start(page);
  for (const [shirt, shelf, checked] of [
    ['k:fire:blue:yellow:7', 'own', '#kit-specials [data-pattern="fire"]'],
    ['🧤', 'own', '#kit-basic [data-pattern="plain"]'],
    ['k:club:cadiz::7', 'segunda', '#kit-clubs [data-club="cadiz"]'],
  ]) {
    await page.evaluate((a) => KF.auth.setAvatar(a), shirt);
    await page.reload();
    expect(await avatar(page)).toBe(shirt);
    await expect(page.locator(`#shelf-${shelf}`)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator(checked)).toHaveAttribute('aria-checked', 'true');
    await expect($(page).bar).toBeHidden();
  }
});

// ---------- 10. Sizes, Spanish ----------

test('sizes: every control of the shelves, the look and the dialog is at least 48 px; no sideways scroll', async ({ page, tap }) => {
  await start(page);
  const check = async (what, scope) => {
    const small = await page.evaluate((s) => {
      const out = [];
      for (const el of document.querySelectorAll(`${s} :is(button, a, [role=radio], [role=tab])`)) {
        const { width, height } = el.getBoundingClientRect();
        if (width && Math.min(width, height) < 47.5)
          out.push(`${el.id || el.dataset.id || el.className} ${Math.round(width)}×${Math.round(height)}`);
      }
      return out;
    }, scope);
    expect(small, what).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), what).toBe(0);
  };
  for (const id of ['cadiz', 'barcelona', 'liverpool-red']) {
    await tryOn(page, tap, id);
    await check(id, '#kit-shelves');
    await check(id, '#kit-clubs');
    await check(id, '#kit-bar');
  }
  await ask(page, tap, 'oviedo');
  await check('dialog', '#club-dialog');
  await page.keyboard.press('Escape');
  await tap(page.locator('#tab-look'));
  await tap(page.locator('#look-hair [data-id="bob"]'));
  await check('look', '#panel-look');
  await check('tabs', '.pf-tabs');
});

test('1280 × 650: while trying on, the bar is on the screen; the dialog fits without a scroll', { tag: '@laptop' }, async ({
  page,
  tap,
  hasTouch,
}) => {
  test.skip(hasTouch, 'the laptop');
  await page.setViewportSize({ width: 1280, height: 650 });
  await start(page);
  for (const [id, lang] of [
    ['cadiz', 'own'],
    ['oviedo', 'sale'],
    ['madrid-stripes', 'prize'],
  ]) {
    await tryOn(page, tap, id);
    await expect($(page).bar, lang).toBeInViewport({ ratio: 1 });
    await expect(page.locator('#kit-clubs [aria-checked="true"]'), lang).toBeInViewport();
  }
  await ask(page, tap, 'oviedo');
  const over = await $(page).dialog.evaluate((d) => d.scrollHeight - d.clientHeight);
  expect(over).toBeLessThanOrEqual(0);
  await expect($(page).yes).toBeInViewport({ ratio: 1 });
});

test('Spanish: shelves, the bar of every kind, the dialog and the look have no Cyrillic', { tag: '@laptop' }, async ({ page, tap }) => {
  await start(page, { lang: 'es', gift: true, state: { stats: { bestStreak: 12 } } });
  const at = $(page);
  for (const id of ['oviedo', 'barcelona', 'liverpool-red', 'madrid-stripes', 'newcastle', 'london-red', 'villarreal']) {
    await tryOn(page, tap, id);
    await expectNoCyrillic(page, id);
  }
  await ask(page, tap, 'oviedo'); // the gift
  await expectNoCyrillic(page, 'gift');
  await tap(at.yes);
  await expect(at.title).toContainText('es tuya');
  await expectNoCyrillic(page, 'won');
  await reads(page);
  await tap(at.yes);
  await expectNoCyrillic(page, 'worn');
  await ask(page, tap, 'gijon');
  await expect(at.sum).toHaveText(['100 🪙', '30 🪙', '70 🪙']);
  await expectNoCyrillic(page, 'buy');
  await page.keyboard.press('Escape');
  await tap(page.locator('#tab-look'));
  await tap(page.locator('#look-hair [data-id="tail"]'));
  await expectNoCyrillic(page, 'look');
  await page.goto('/profile/');
  await page.evaluate(() => KF.auth.logout());
  await tryOn(page, tap, 'gijon');
  await expectNoCyrillic(page, 'guest');
});
