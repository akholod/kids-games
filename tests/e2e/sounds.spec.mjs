// Sounds (shared/sfx.js) and the one mute button: what is played and when, that coins never depend on it, what mute silences and what
// it must not. Backlog KG-3. Nothing is listened to: window.KFSfx.play is wrapped (name, opts, accepted, time), and the Web Audio nodes
// that really start are counted: oscillators = effects and tones, a buffer that is not a loop = a speech clip.
import { test, expect, open, coins, purse, openRound, expectNoCyrillic } from './helpers.mjs';
import {
  chooseTables,
  playChTasks,
  answerChTask,
  playDcTasks,
  playSimonCommands,
  playSimonMemory,
  playWordTasks,
  startSimon,
  unitPage,
} from './drivers.mjs';
import { fakeSpeech } from './eb-speech.mjs';

const GAMES = [
  'goalkeeper',
  'chytanka',
  'math-exam',
  'penalty-multiply',
  'column-math',
  'word-match',
  'football-quiz',
  'sociales-planeta',
  'naturales-entorno',
  'lengua-mundo',
  'lengua-poemas',
  'english-animals',
  'english-bedroom',
  'cultura-asturiana',
  'religion',
  'sociales-clima',
  'naturales-animales',
  'coach-simon',
  'dictado',
  'island',
];

// ---------- the spy ----------

const spy = (page) =>
  page.addInitScript(() => {
    window.__snd = [];
    window.__audio = { contexts: 0, tones: 0, clips: 0, spoken: 0, last: null };
    let api;
    Object.defineProperty(window, 'KFSfx', {
      configurable: true,
      get: () => api,
      set: (v) => {
        const play = v.play;
        v.play = (name, opts) => {
          const ok = play(name, opts);
          window.__snd.push({ name, opts: opts || {}, ok, t: performance.now() });
          return ok;
        };
        api = v;
      },
    });
    window.AudioContext = class extends window.AudioContext {
      constructor(...a) {
        super(...a);
        window.__audio.contexts++;
      }
    };
    const tone = AudioScheduledSourceNode.prototype.start;
    AudioScheduledSourceNode.prototype.start = function (...a) {
      window.__audio.tones++;
      return tone.apply(this, a);
    };
    const clip = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) {
      if (!this.loop) {
        window.__audio.clips++;
        window.__audio.last = this;
      }
      return clip.apply(this, a);
    };
    if (window.speechSynthesis) {
      const speak = speechSynthesis.speak.bind(speechSynthesis);
      speechSynthesis.speak = (u) => {
        window.__audio.spoken++;
        speak(u);
      };
    }
  });
const log = (page) => page.evaluate(() => window.__snd);
const heard = async (page) => (await log(page)).filter((s) => s.ok).map((s) => s.name);
const forget = (page) =>
  page.evaluate(() => {
    window.__snd.length = 0;
  });
const audio = (page) => page.evaluate(() => (({ last, ...n }) => n)(window.__audio));
const gesture = (page) => page.keyboard.press('Shift'); // opens the sound, means nothing to the games
const startMuted = (page) => page.addInitScript(() => localStorage.setItem('kf-sfx-muted', '1'));
const isMuted = (page) => page.evaluate(() => KFSfx.muted);
/** The mute button of the page header (a card stage has its own). */
const sound = (page) => page.locator('.site-header .kf-sound');

test.beforeEach(({ page }) => spy(page));

// ---------- a content-only school unit, as in exam-practice.spec ----------

const tasksOf = (p) =>
  Array.from({ length: 6 }, (_, i) => ({ type: 'choice', q: `${p}${i + 1}`, options: ['uno', 'dos', 'tres'], answer: i % 3 }));
const UNIT = {
  slug: 'exam-demo',
  lang: 'es',
  title: 'Unidad de prueba',
  subject: 'Pruebas',
  intro: 'Prueba.',
  round: 6,
  practice: { strikes: 3 },
  stations: ['p', 't', 'v'].map((id) => ({ id, title: `Estación ${id}`, icon: '🔹', intro: 'Prueba.', tasks: tasksOf(id) })),
  exam: { perStation: { p: 4, t: 4 }, sendOff: true },
};
const openUnit = async (page, start = "__exam.startStation('p')") => {
  await page.route('**/games/sociales-planeta/content.js', (r) =>
    r.fulfill({ contentType: 'text/javascript', body: `window.SP_CONTENT = ${JSON.stringify(UNIT)};` }),
  );
  await open(page, '/games/sociales-planeta/');
  await gesture(page);
  await page.evaluate(start);
};
const unit = (page) => page.evaluate(() => __exam.session);
const nextBtn = (page) => page.locator('#feedback .fb-actions .btn').first();
const answerUnit = async (page, tap, right = true) => {
  const t = (await unit(page)).task;
  await tap(page.locator('#work .choice').filter({ hasText: t.options[right ? t.answer : (t.answer + 1) % 3] }));
  await expect(nextBtn(page)).toBeFocused();
};
const playUnit = async (page, tap, results) => {
  for (const right of results) {
    await answerUnit(page, tap, right);
    await tap(nextBtn(page));
  }
  await expect(page.locator('#finish')).toBeVisible();
};

// ---------- 2. answers ----------

test('answers (school unit): one sound per answer, at once', async ({ page, tap }) => {
  await openUnit(page);
  await forget(page);
  const want = [];
  for (const right of [true, false, true, false, true]) {
    await answerUnit(page, tap, right);
    want.push(right ? 'ok' : 'wrong');
    expect(await heard(page)).toEqual(want);
    await tap(nextBtn(page));
  }
  expect(await heard(page)).toEqual(want);
});

const factors = async (page) => (await page.textContent('#question')).match(/\d+/g).map(Number);

test('answers (own code, penalty-multiply): the sound comes with the kick, before the feedback', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await open(page, '/games/penalty-multiply/');
  await tap(page.locator('#start'));
  for (const right of [false, true]) {
    await forget(page);
    const [a, b] = await factors(page);
    // in the same task as the click: the log is read right after it
    const now = await page.evaluate(
      ([v, ok]) => {
        [...document.querySelectorAll('#goal button')].find((x) => (Number(x.dataset.value) === v) === ok).click();
        return window.__snd.map((s) => s.name);
      },
      [a * b, right],
    );
    expect(now).toEqual([right ? 'ok' : 'wrong']);
    await tap(page.locator('#feedback button'));
    expect(await heard(page)).toEqual([right ? 'ok' : 'wrong']);
  }
});

// ---------- 3. (!) coins do not depend on sounds ----------

const MODES = {
  on: { setup: async () => {}, accepted: true },
  muted: { setup: startMuted, accepted: false },
  'no sfx.js': {
    setup: (page) => page.route('**/shared/sfx.js', (r) => r.fulfill({ status: 404, body: 'not found' })),
    errors: /sfx\.js/,
  },
  'no Web Audio in the browser': {
    setup: (page) =>
      page.addInitScript(() => {
        window.AudioContext = window.webkitAudioContext = undefined;
      }),
    accepted: false,
  },
  // types/sfx.d.ts promises: play() never throws. So the test breaks Web Audio under it, not play itself.
  'AudioContext throws': {
    setup: (page) =>
      page.addInitScript(() => {
        window.AudioContext = class {
          constructor() {
            throw new Error('no sound card');
          }
        };
      }),
    accepted: false,
  },
  'Web Audio throws while a sound is made': {
    setup: (page) =>
      page.addInitScript(() => {
        BaseAudioContext.prototype.createOscillator = () => {
          throw new Error('broken');
        };
      }),
  },
};

for (const [name, mode] of Object.entries(MODES)) {
  test.describe(`money (${name})`, () => {
    test.use({ expectedErrors: mode.errors || null });

    test('KF.answer and finishGame hold and pay the same', { tag: '@laptop' }, async ({ page }) => {
      await mode.setup(page);
      await open(page, '/games/penalty-multiply/');
      await gesture(page);
      const got = await page.evaluate(() => {
        const S = 'penalty-multiply';
        const out = [];
        const snap = (what) => {
          const s = KF.get();
          out.push([what, s.coins, KF.round()?.coins ?? null, s.stats.correct, s.stats.wrong, s.stats.streak]);
        };
        const finish = (o) => {
          const r = KF.finishGame(S, o);
          snap(`credited ${r.credited}, bonus ${r.bonus}`);
        };
        KF.roundStart(S);
        KF.answer(S, true);
        snap('right');
        KF.answer(S, false);
        snap('wrong');
        KF.answer(S, true, { coin: 0.5 });
        KF.answer(S, true, { coin: 0.5 });
        snap('two halves');
        KF.answer(S, true, { coin: false });
        snap('unpaid');
        finish({ score: 4, max: 5 });
        KF.roundStart(S, { budgetAtFinish: true });
        for (let i = 0; i < 3; i++) KF.answer(S, true);
        snap('held');
        finish({ score: 3, max: 6, credit: false });
        KF.roundStart(S);
        KF.answer(S, true);
        KF.answer(S, true);
        finish({ score: 2, max: 2 });
        KF.roundStart(S);
        for (let i = 0; i < 43; i++) KF.answer(S, true);
        snap('over the daily 40');
        finish({ score: 43, max: 50 });
        return out;
      });
      // [what, wallet, purse, right, wrong, in a row]; 100 coins at the start. Rules (AGENTS.md): 1 coin a right answer, in the purse until
      // the paying finish; credit: false pays nothing; perfect +5; 40 a day per game in full (9 used before the last round), then a third.
      expect(got).toEqual([
        ['right', 100, 1, 1, 0, 1],
        ['wrong', 100, 1, 1, 1, 0],
        ['two halves', 100, 2, 3, 1, 2],
        ['unpaid', 100, 2, 4, 1, 3],
        ['credited 2, bonus 0', 102, null, 4, 1, 3],
        ['held', 102, 3, 7, 1, 6],
        ['credited 0, bonus 0', 102, null, 7, 1, 6],
        ['credited 7, bonus 5', 109, null, 9, 1, 8],
        ['over the daily 40', 109, 35, 52, 1, 51],
        ['credited 35, bonus 0', 144, null, 52, 1, 51],
      ]);
      // the mode is really on
      const sounds = await log(page);
      if (mode.errors) expect(await page.evaluate(() => typeof KFSfx)).toBe('undefined');
      else expect(sounds.filter((s) => s.name === 'wrong')).toHaveLength(1);
      if (mode.accepted !== undefined) expect(sounds.some((s) => s.ok)).toBe(mode.accepted);
    });

    test('a school round: feedback, mistake log, purse and pay are the same', { tag: '@laptop' }, async ({ page, tap }) => {
      await mode.setup(page);
      await openUnit(page);
      // [right, wrong] of every task in the mistake log
      const logged = () =>
        page.evaluate(() =>
          Object.values(KF.mistakes('exam-demo').days)
            .flatMap((d) => Object.values(d))
            .filter((c) => c.r || c.w)
            .map((c) => [c.r || 0, c.w || 0])
            .sort(),
        );
      await answerUnit(page, tap, false);
      expect(await logged()).toEqual([[0, 1]]);
      expect(await purse(page)).toBe(0);
      await tap(nextBtn(page));
      await answerUnit(page, tap, true);
      expect(await logged()).toEqual([
        [0, 1],
        [1, 0],
      ]);
      expect(await purse(page)).toBe(1);
      expect(await coins(page)).toBe(100);
      await tap(nextBtn(page));
      await playUnit(page, tap, [true, true, true, true]);
      expect(await coins(page)).toBe(105); // 5 right of 6, no bonus
      expect(await openRound(page)).toBeNull();
      await expect(page.locator('#finish .kf-settle')).toContainText('+5 🪙');
      if (mode.errors) await expect(page.locator('.kf-sound')).toHaveCount(0); // nothing to switch
    });
  });
}

// ---------- 4. the end of a round ----------

const FINALE = ['win', 'coins', 'unlock'];
const finale = async (page) => (await log(page)).filter((s) => FINALE.includes(s.name) && s.ok);
// win lasts about a second, coins up to 0.8 s: what follows starts after most of it
const expectInTurn = (list) => {
  for (let i = 1; i < list.length; i++)
    expect(list[i].t - list[i - 1].t, `${list[i - 1].name} → ${list[i].name}, ms`).toBeGreaterThanOrEqual(600);
};

for (const reducedMotion of ['reduce', 'no-preference']) {
  test.describe(`finish (${reducedMotion})`, () => {
    test.use({ reducedMotion });
    test('a perfect round: win, the coins as they land, then the achievement, one after another', { tag: '@laptop' }, async ({
      page,
      tap,
    }) => {
      await openUnit(page);
      await forget(page);
      for (let i = 0; i < 5; i++) {
        await answerUnit(page, tap);
        await tap(nextBtn(page));
      }
      await answerUnit(page, tap);
      await expect.poll(() => heard(page)).toContain('unlock'); // «5 in a row», with the fifth answer
      await forget(page);
      await tap(nextBtn(page));
      await expect.poll(async () => (await finale(page)).map((s) => s.name)).toEqual(FINALE);
      const list = await finale(page);
      expectInTurn(list);
      expect(list[1].opts.count).toBe(11); // 6 answers + 5 for the perfect round
      await page.waitForTimeout(700);
      expect(await heard(page)).toEqual(FINALE); // nothing else, nothing twice
    });
  });
}

test('finish: exactly half right is a win, less is not; a strong round before does not count', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await page.clock.install(); // the wait for what must not come takes no real time
  test.setTimeout(90_000);
  await open(page, '/games/penalty-multiply/');
  await chooseTables(page, [7, 8]);
  for (const [n, [right, wins]] of [
    [12, 1],
    [5, 0],
    [6, 1],
    [0, 0],
  ].entries()) {
    await tap(page.locator(n ? '#again' : '#start'));
    await forget(page);
    for (let i = 0; i < 12; i++) {
      const [a, b] = await factors(page);
      const good = i >= 12 - right; // the misses come first
      await tap(page.locator(good ? `#goal button[data-value="${a * b}"]` : `#goal button:not([data-value="${a * b}"])`).first());
      await tap(page.locator('#feedback button'));
    }
    await expect(page.locator('#finish')).toBeVisible();
    await page.clock.runFor(2500); // all the finish sounds come within two seconds
    const names = await heard(page);
    expect(
      names.filter((x) => x === 'win'),
      `win for ${right} of 12`,
    ).toHaveLength(wins);
    expect(
      names.filter((x) => x === 'coins'),
      `coins for ${right} of 12`,
    ).toHaveLength(right ? 1 : 0);
  }
});

test('finish: a station ended by the third mistake has no win and no coins, even with half right', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await page.clock.install(); // the wait for what must not come takes no real time
  await openUnit(page);
  await forget(page);
  await playUnit(page, tap, [true, true, true, false, false, false]);
  await expect(page.locator('#finish')).toHaveAttribute('data-sendoff', '1');
  await page.clock.runFor(2500);
  const names = await heard(page);
  expect(names.slice(0, 6)).toEqual(['ok', 'ok', 'ok', 'wrong', 'wrong', 'wrong']);
  expect(names).not.toContain('win');
  expect(names).not.toContain('coins');
});

test('finish: a red card in the exam has no win', { tag: '@laptop' }, async ({ page, tap }) => {
  await page.clock.install(); // the wait for what must not come takes no real time
  await openUnit(page, '__exam.startExam()');
  await forget(page);
  for (let i = 0; i < 8 && !(await page.locator('#finish').isVisible()); i++) {
    await answerUnit(page, tap, i < 5);
    await tap(nextBtn(page));
  }
  await expect(page.locator('#finish')).toHaveAttribute('data-sendoff', '1');
  await page.clock.runFor(2500);
  const names = await heard(page);
  expect(names.filter((n) => n === 'ok')).toHaveLength(5); // more than half
  expect(names).not.toContain('win');
  expect(names).not.toContain('coins');
});

// The reward of an answer waits 350 ms; a finish in that time moves it behind its own win and coins.
test('finish: «next» pressed at once after an answer with an achievement: still win, coins, unlock in turn', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await page.clock.install(); // the wait for what must not come takes no real time
  await openUnit(page);
  // the achievements of a first finish are already there: only «5 in a row» comes, with the last answer
  await page.evaluate(() => KF.finishGame('dictado', { score: 1, max: 1, credit: false }));
  for (const right of [false, true, true, true, true]) {
    await answerUnit(page, tap, right);
    await tap(nextBtn(page));
  }
  await forget(page);
  const i = await page
    .locator('#work .choice')
    .evaluateAll(
      (els, text) => els.findIndex((e) => e.textContent.includes(text)),
      await unit(page).then(({ task }) => task.options[task.answer]),
    );
  // the answer and «next» 100 ms later
  await page.evaluate(async (at) => {
    document.querySelectorAll('#work .choice')[at].click();
    await new Promise((r) => setTimeout(r, 100));
    document.querySelector('#feedback .fb-actions .btn').click();
  }, i);
  await expect(page.locator('#finish')).toBeVisible();
  await page.clock.runFor(2500);
  const list = await finale(page);
  expect(list.map((s) => s.name)).toEqual(FINALE);
  expectInTurn(list);
});

// ---------- 5. goalkeeper ----------

// A match: the first `saves` shots saved, the others let in; passes and calls answered `passes` (right / wrong).
// Checks the sound of every shot and answer on the way.
const match = async (page, tap, { saves, passes }) => {
  await tap(page.locator('#start-btn'));
  if ((await page.evaluate(() => __goalkeeper.screen)) === 'lesson') await tap(page.locator('#lesson-close'));
  let shots = 0;
  for (let step = 0; step < 80; step++) {
    await page.waitForFunction(
      () => {
        const s = __goalkeeper;
        return (
          s.screen === 'end' ||
          (s.phase === 'shot' && s.target) ||
          ['pass', 'call'].includes(s.phase) ||
          !document.getElementById('feedback').hidden
        );
      },
      null,
      { timeout: 15_000 },
    );
    const s = await page.evaluate(() => __goalkeeper);
    if (s.screen === 'end') return;
    await forget(page);
    if (!(await page.locator('#feedback').isHidden())) {
      await tap(page.locator('#feedback button'));
      continue;
    }
    let good = passes;
    if (s.phase === 'shot') {
      good = shots++ < saves;
      if (good) await tap(page.locator(`#goal [data-zone="${s.target}"]`));
      await page.waitForFunction(() => __goalkeeper.phase !== 'shot', null, { timeout: 15_000 });
    } else {
      const i = s.choices.findIndex((c) => (c === s.answer) === passes);
      await tap(page.locator(`${s.phase === 'call' ? '#shout-choices' : '#pass-choices'} [data-index="${i}"]`));
    }
    const answers = (await heard(page)).filter((n) => n === 'ok' || n === 'wrong');
    expect(answers, `${s.phase} ${good ? 'right' : 'wrong'}`).toEqual([good ? 'ok' : 'wrong']);
  }
  throw new Error('the match did not finish');
};

for (const { saves, passes, win } of [
  { saves: 3, passes: false, win: 1 },
  { saves: 2, passes: true, win: 0 },
]) {
  test(`goalkeeper: a save is ok, a goal is wrong; ${saves} of 6 saves with ${passes ? 'good' : 'poor'} passes: ${win ? 'a win' : 'no win'}`, {
    tag: '@laptop',
  }, async ({ page, tap }) => {
    await page.clock.install(); // the wait for what must not come takes no real time
    test.setTimeout(90_000);
    await open(page, '/games/goalkeeper/');
    await match(page, tap, { saves, passes });
    await expect(page.locator('#end-score')).toHaveText(`${saves} / 6 сейвів`);
    await page.clock.runFor(2500);
    const names = await heard(page);
    expect(names.filter((n) => n === 'win')).toHaveLength(win);
    expect(names.filter((n) => n === 'coins')).toHaveLength(passes ? 1 : 0);
  });
}

// ---------- 6. the mute button ----------

// Mute buttons a finger can really hit: in the window and not under a card stage.
const reachable = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.kf-sound')]
      .map((b) => ({ b, r: b.getBoundingClientRect() }))
      .filter(({ b, r }) => r.width && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b)
      .map(({ r }) => ({ w: r.width, h: r.height, inside: r.left >= 0 && r.right <= innerWidth })),
  );
const expectOneButton = async (page, where) => {
  await expect.poll(async () => (await reachable(page)).length, { message: where }).toBe(1);
  const [b] = await reachable(page);
  expect(b.inside, `${where}: inside the window`).toBe(true);
  // a button that was just pressed is a little smaller for a moment
  const size = async () => Math.min(...(await reachable(page)).flatMap(({ w, h }) => [w, h]));
  await expect.poll(size, { message: `${where}: size` }).toBeGreaterThanOrEqual(44);
  const width = page.viewportSize().width; // 360 on the phone
  expect(await page.evaluate(() => document.documentElement.scrollWidth), `${where}: no sideways scroll`).toBeLessThanOrEqual(width);
};

test('mute button: one on every game page, big enough, the header fits (also with coins in the purse)', async ({ page }) => {
  test.setTimeout(120_000);
  for (const slug of GAMES) {
    await open(page, `/games/${slug}/`);
    await expectOneButton(page, slug);
    await page.evaluate((s) => {
      KF.roundStart(s);
      KF.earn(s, 12);
    }, slug);
    await expect(page.locator('.site-header .kf-purse')).toBeVisible();
    await expectOneButton(page, `${slug} with a purse`);
  }
});

const NAMES = { uk: ['Вимкнути звук', 'Увімкнути звук'], es: ['Quitar el sonido', 'Activar el sonido'] };
for (const [lang, [off, on]] of Object.entries(NAMES)) {
  const named = async (locator, name) => {
    await expect(locator).toHaveAttribute('aria-label', name);
    await expect(locator).toHaveAttribute('title', name);
  };

  test(`mute button (${lang}): the list, the album, the pack and card windows, the profile; its name`, async ({ page, tap }) => {
    await open(page, '/', { lang });
    await expectOneButton(page, 'list');
    await named(sound(page), off);
    await tap(sound(page));
    await named(sound(page), on);
    if (lang === 'es') await expectNoCyrillic(page, 'muted');
    await tap(sound(page));
    await named(sound(page), off);

    await tap(page.locator('#tab-album'));
    await expectOneButton(page, 'album');
    await page.evaluate(() => __album.buyPack('creatures'));
    await expectOneButton(page, 'pack window');
    await named(page.locator('#pack-dialog .kf-sound'), off);
    if (lang === 'es') await expectNoCyrillic(page, 'pack window');
    await tap(page.locator('#pack-skip'));
    await expectOneButton(page, 'pack summary');
    await tap(page.locator('#sum-cards .sum-card').first());
    await expectOneButton(page, 'card window');

    await open(page, '/profile/', { lang });
    await expectOneButton(page, 'profile');
    await named(sound(page), off);
    if (lang === 'es') await expectNoCyrillic(page, 'profile');
  });

  test(`mute button (${lang}): the list and the album with a player logged in`, { tag: '@laptop' }, async ({ page, tap }) => {
    await open(page, '/', { lang });
    await tap(page.locator('#who-btn'));
    await tap(page.locator('#players .player:not(.player-add)').first());
    for (const d of '1234') await tap(page.locator(`#keypad [data-digit="${d}"]`));
    await expect(page.locator('#login-dialog')).toBeHidden();
    await expectOneButton(page, 'list, logged in');
    await tap(page.locator('#tab-album'));
    await expectOneButton(page, 'album, logged in');
  });

  test(`mute button (${lang}): its name in a game`, { tag: '@laptop' }, async ({ page, tap }) => {
    await open(page, '/games/penalty-multiply/', { lang });
    await named(sound(page), off);
    await expect(sound(page)).toHaveText('🔊');
    await tap(sound(page));
    await named(sound(page), on);
    await expect(sound(page)).toHaveText('🔇');
    if (lang === 'es') await expectNoCyrillic(page, 'the button');
  });
}

test('mute button: click, Enter and Space switch it and leave the game alone', async ({ page, tap }) => {
  await openUnit(page);
  const pressAll = async (answered) => {
    let muted = false;
    for (const press of [
      () => tap(sound(page)),
      () => sound(page).press('Enter'),
      () => sound(page).press('Space'),
      () => sound(page).press('Enter'),
    ]) {
      await press();
      muted = !muted;
      expect(await isMuted(page)).toBe(muted);
      const s = await unit(page);
      expect({ index: s.index, answered: s.answered }).toEqual({ index: 0, answered });
    }
  };
  await pressAll(false);
  await answerUnit(page, tap);
  await pressAll(true); // here Enter would mean «next» to the game
});

test('mute button: a click leaves the focus in the game, the next Enter is the game’s', { tag: '@laptop' }, async ({ page, tap }) => {
  await openUnit(page);
  await answerUnit(page, tap);
  await tap(sound(page));
  expect(await isMuted(page)).toBe(true);
  await expect(nextBtn(page)).toBeFocused();
  await page.keyboard.press('Enter');
  expect((await unit(page)).index).toBe(1);
  expect(await isMuted(page)).toBe(true);
});

test('mute button on the pack stage: it neither tears the pack nor turns the card', { tag: '@laptop' }, async ({ page, tap }) => {
  await open(page, '/');
  await page.evaluate(() => __album.buyPack('creatures'));
  const button = page.locator('#pack-dialog .kf-sound');
  const state = () => page.evaluate(() => (({ phase, i, side, busy }) => ({ phase, i, side, busy }))(__album.pack));
  const pressAll = async () => {
    const before = await state();
    let muted = false;
    for (const press of [() => tap(button), () => button.press('Enter'), () => button.press('Space'), () => button.press('Enter')]) {
      await press();
      muted = !muted;
      expect(await isMuted(page)).toBe(muted);
      expect(await state()).toEqual(before);
    }
  };
  expect((await state()).phase).toBe('pack');
  await pressAll();
  for (let n = 0; n < 6 && (await state()).phase !== 'front'; n++) {
    await tap(page.locator('#pack-hit'));
    await expect.poll(async () => (await state()).busy).toBe(false);
  }
  expect(await state()).toMatchObject({ phase: 'front', i: 0, side: 'front' });
  await pressAll();
});

test('mute is remembered on the device: reload, another page, another tab', { tag: '@laptop' }, async ({ page, tap, context }) => {
  await open(page, '/games/penalty-multiply/');
  await tap(sound(page));
  expect(await page.evaluate(() => localStorage.getItem('kf-sfx-muted'))).toBe('1');
  await page.reload();
  expect(await isMuted(page)).toBe(true);
  await expect(sound(page)).toHaveText('🔇');

  const second = await context.newPage();
  await second.goto('/games/dictado/?parent');
  await expect(sound(second)).toHaveText('🔇');
  await tap(sound(second)); // the sound comes back in the second tab…
  await expect(sound(second)).toHaveText('🔊');
  await expect(sound(page)).toHaveText('🔊'); // …and in the first
  expect(await isMuted(page)).toBe(false);
  await tap(sound(page));
  await expect(sound(second)).toHaveText('🔇');
  await second.close();
});

// ---------- 7. (!) what mute silences and what it must not ----------

const SILENCE = { tones: 0, clips: 0, spoken: 0 };

test('coach-simon with sound: tones in memory, the voice and the whistle in commands (what mute must stop)', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await open(page, '/games/coach-simon/');
  await startSimon(page, tap, { mode: 'memory', level: 'academy' });
  await expect.poll(async () => (await audio(page)).tones).toBeGreaterThan(1);
  await open(page, '/games/coach-simon/');
  await startSimon(page, tap, { mode: 'commands', level: 'academy', lang: 'es' });
  await expect.poll(async () => (await audio(page)).clips).toBeGreaterThan(0);
  expect((await audio(page)).tones).toBeGreaterThan(0);
});

for (const mode of ['memory', 'commands']) {
  test(`coach-simon muted (${mode}): no voice, no tone, no effect; playable to the end and paid`, { tag: '@laptop' }, async ({
    page,
    tap,
  }) => {
    await page.clock.install(); // the wait for what must not come takes no real time
    await open(page, '/games/coach-simon/');
    await tap(sound(page));
    await startSimon(page, tap, { mode, level: 'academy', ...(mode === 'commands' && { lang: 'es' }) });
    if (mode === 'memory') await playSimonMemory(page, tap);
    else await playSimonCommands(page, tap);
    await expect(page.locator('#final-score')).toHaveText('10 / 10');
    await expect(page.locator('#finish .kf-settle')).toBeVisible();
    expect(await coins(page)).toBeGreaterThan(100);
    await page.clock.runFor(2500); // the finish sounds would come within two seconds
    expect(await audio(page)).toMatchObject(SILENCE);
    expect(await heard(page)).toEqual([]);
  });
}

test('coach-simon: muted in the middle of a command: the voice stops; the sound comes back when asked', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  await open(page, '/games/coach-simon/');
  await startSimon(page, tap, { mode: 'commands', level: 'academy', lang: 'es' });
  // one shot: catches it (or lets a trick pass) and goes on to the next command
  const shot = async () => {
    await page.waitForFunction(() => __simon.phase === 'input');
    const cmd = await page.evaluate(() => __simon.cmd);
    if (!cmd.trick) await tap(page.locator(`button.zone[data-zone="${cmd.zone}"]`));
    await page.waitForFunction(() => __simon.phase === 'feedback');
    await tap(page.locator('#feedback button'));
    await page.waitForFunction(() => __simon.phase === 'input');
  };
  await page.waitForFunction(() => __audio.clips === 1 && KFG.speaking());
  await page.evaluate(() => {
    window.__stopped = 0;
    const { last } = window.__audio;
    const stop = last.stop.bind(last);
    last.stop = (...a) => {
      window.__stopped++;
      stop(...a);
    };
    // muted while the clip still plays: in the same task, so the machine's speed does not matter
    document.querySelector('.site-header .kf-sound').click();
  });
  expect(await page.evaluate(() => [KFG.speaking(), window.__stopped])).toEqual([false, 1]);
  const before = await audio(page);
  await shot();
  await shot();
  expect(await audio(page)).toEqual(before);
  await tap(sound(page));
  await shot();
  await expect.poll(async () => (await audio(page)).clips).toBeGreaterThan(before.clips);
  expect((await audio(page)).tones).toBeGreaterThan(before.tones);
});

test('coach-simon: the old mute of this game alone does not switch off the sound of the whole site', { tag: '@laptop' }, async ({
  page,
}) => {
  await open(page, '/');
  await page.evaluate(() => KF.gameData('coach-simon', { mode: 'commands', sound: false }));
  await open(page, '/games/coach-simon/');
  expect(await isMuted(page)).toBe(false);
  await expect(sound(page)).toHaveText('🔊');
});

test('speech first: under a voice only the answer sounds play, softly; a voice that starts later softens what sounds', {
  tag: '@laptop',
}, async ({ page }) => {
  await page.addInitScript(() => {
    // the site's own volume is the only gain that is cancelled before it is set
    window.__volume = [];
    const own = new Set();
    const { cancelScheduledValues, setValueAtTime, setTargetAtTime } = AudioParam.prototype;
    AudioParam.prototype.cancelScheduledValues = function (...a) {
      own.add(this);
      return cancelScheduledValues.apply(this, a);
    };
    AudioParam.prototype.setValueAtTime = function (...a) {
      if (own.has(this)) window.__volume.push(a[0]);
      return setValueAtTime.apply(this, a);
    };
    AudioParam.prototype.setTargetAtTime = function (...a) {
      if (own.has(this)) window.__volume.push(a[0]);
      return setTargetAtTime.apply(this, a);
    };
  });
  await open(page, '/games/dictado/');
  await gesture(page);
  await page.evaluate(() => {
    window.__voice = true;
    KFG.speaking = () => window.__voice;
  });
  const play = (name) => page.evaluate((n) => KFSfx.play(n), name);
  await expect.poll(() => play('ok')).toBe(true);
  expect(await page.evaluate(() => window.__volume.at(-1))).toBe(0.2);
  for (const name of ['flip', 'step']) expect(await play(name), name).toBe(false);
  await page.waitForTimeout(1500); // the sound is over
  await page.evaluate(() => {
    window.__voice = false;
    window.__volume = [];
    KFSfx.play('win');
  });
  expect(await page.evaluate(() => window.__volume.at(-1))).toBe(1);
  await page.evaluate(() => {
    window.__voice = true;
  });
  await expect.poll(() => page.evaluate(() => window.__volume.at(-1)), { intervals: [50] }).toBe(0.2);
});

test.describe('muted, but speech is the task', () => {
  test.beforeEach(({ page }) => startMuted(page));
  // The button is pressed: a recording really starts, in a running context (or the device voice speaks); no effect with it.
  const expectSpeech = async (page, tap, button) => {
    expect(await isMuted(page)).toBe(true);
    const said = async () => (await audio(page)).clips + (await audio(page)).spoken;
    const before = await said();
    await tap(page.locator(button));
    await expect.poll(said).toBeGreaterThan(before);
    await expect.poll(() => page.evaluate(() => __audio.last?.context.state ?? 'device voice')).toMatch(/^(running|device voice)$/);
    expect((await audio(page)).tones).toBe(0);
    expect(await heard(page)).toEqual([]);
  };

  test('dictado: the word', { tag: '@laptop' }, async ({ page, tap }) => {
    await open(page, '/games/dictado/');
    await playDcTasks(page, 'tilde', ['pick']);
    await expectSpeech(page, tap, '#dc-play');
  });
  test('english-animals: listen', { tag: '@laptop' }, async ({ page, tap }) => {
    await open(page, '/games/english-animals/');
    const { taskWhere, playOnly } = unitPage('EA_CONTENT', '__ea');
    await playOnly(page, await taskWhere(page, 'choice', (t) => t.listen));
    await expectSpeech(page, tap, '#listen-btn');
  });
  test('word-match: hear the word', { tag: '@laptop' }, async ({ page, tap }) => {
    await open(page, '/games/word-match/');
    await playWordTasks(page, 'animals', ['listen']);
    await expectSpeech(page, tap, '#wm-play');
  });
  test('chytanka: hear the word, the story', { tag: '@laptop' }, async ({ page, tap }) => {
    await open(page, '/games/chytanka/');
    await playChTasks(page, 'odesa', ['hear', 'story']);
    await expectSpeech(page, tap, '#ch-play');
    await answerChTask(page, tap);
    await tap(nextBtn(page));
    await answerChTask(page, tap);
    await expectSpeech(page, tap, '#ch-listen');
  });
  test('cultura-asturiana: the reading aloud', { tag: '@laptop' }, async ({ page, tap }) => {
    await open(page, '/games/cultura-asturiana/');
    const id = await page.evaluate(() => CA_CONTENT.stations.find((s) => s.text).id);
    await unitPage('CA_CONTENT', '__ca').openIntro(page, tap, id);
    await tap(page.locator('#intro-read'));
    await expectSpeech(page, tap, '#text-listen');
  });
});

// ---------- 8. cards ----------

// The next packs have these rarities: the dice of KF.openPack are loaded, the rest is real (as in card-fx.spec).
const rig = (page, cats) =>
  page.evaluate((list) => {
    const real = KF.openPack;
    KF.openPack = (api = 'cards') => {
      const all = Object.entries({ cards: KF.CARD_CATS, creatures: KF.CREATURE_CATS, starwars: KF.STARWARS_CATS }[api]);
      const total = all.reduce((sum, [, c]) => sum + c.weight, 0);
      const dice = list.flatMap((cat, i) => {
        const at = all.findIndex(([k]) => k === cat);
        const before = all.slice(0, at).reduce((sum, [, c]) => sum + c.weight, 0);
        return [(before + all[at][1].weight / 2) / total, 0.1 + i * 0.3];
      });
      const random = Math.random;
      Math.random = () => (dice.length ? dice.shift() : random());
      try {
        return real(api);
      } finally {
        Math.random = random;
      }
    };
  }, cats);
const pack = (page) => page.evaluate(() => __album.pack);
const CARD_SOUNDS = ['tearStart', 'tear', 'hint', 'reveal', 'legendBurst', 'flip'];
const cardSounds = async (page) =>
  (await log(page)).filter((s) => s.ok && CARD_SOUNDS.includes(s.name)).map((s) => (s.opts.rarity ? `${s.name} ${s.opts.rarity}` : s.name));
const settle = async (page) => {
  for (let i = 0; i < 24; i++) {
    if (!(await pack(page)).busy) return;
    await page.clock.runFor(250);
  }
  throw new Error('the stage is still busy');
};
// A sealed pack on the stage, the clock stopped.
const openStage = async (page, col, cats) => {
  await page.clock.install({ time: new Date('2026-03-10T10:00:00Z') });
  await open(page, '/');
  await rig(page, cats);
  await page.clock.pauseAt(new Date('2026-03-10T11:00:00Z'));
  await gesture(page);
  await page.evaluate((c) => __album.buyPack(c), col);
  await forget(page);
};
// Plays the pack card by card until the last one is open.
const playPack = async (page, tap, two) => {
  for (let n = 0; n < 10; n++) {
    await settle(page);
    const { phase, i } = await pack(page);
    if (phase === 'front' && i === 2) return;
    await tap(page.locator(two && phase === 'front' ? '#pack-next' : '#pack-hit'));
  }
  throw new Error('the last card did not open');
};

test.describe('cards, motion on', () => {
  test.use({ reducedMotion: 'no-preference' });

  for (const [col, two] of [
    ['football', false],
    ['creatures', true],
    ['starwars', true],
  ]) {
    test(`pack (${col}): the tear, the hint, a reveal by rarity; a legend only the burst`, { tag: '@laptop' }, async ({ page, tap }) => {
      await openStage(page, col, ['common', 'rare', 'legend']);
      await tap(page.locator('#pack-hit'));
      expect((await cardSounds(page)).sort()).toEqual(['tear', 'tearStart']); // at once
      await playPack(page, tap, two);
      const all = await cardSounds(page);
      expect(all.slice(2).filter((n) => n !== 'flip')).toEqual(['hint legend', 'reveal common', 'reveal rare', 'legendBurst']);
      expect(all.filter((n) => n === 'flip')).toHaveLength(3); // each card turns over once
    });
  }

  test('pack: a skipped legend has one sound, its reveal', { tag: '@laptop' }, async ({ page, tap }) => {
    await openStage(page, 'football', ['legend', 'common', 'common']);
    await tap(page.locator('#pack-hit'));
    await settle(page);
    await forget(page);
    await tap(page.locator('#pack-hit'));
    await page.clock.runFor(500); // the pause before the legend
    await tap(page.locator('#pack-hit')); // skip
    await expect.poll(async () => (await pack(page)).phase).toBe('front');
    expect(await cardSounds(page)).toEqual(['reveal legend']);
  });
});

test('pack, reduced motion: every card has its reveal, a legend one sound', { tag: '@laptop' }, async ({ page, tap }) => {
  await openStage(page, 'creatures', ['common', 'rare', 'legend']);
  await playPack(page, tap, true);
  const reveals = (await cardSounds(page)).filter((n) => /^(reveal|legendBurst)/.test(n));
  expect(reveals).toHaveLength(3);
  expect(reveals.slice(0, 2)).toEqual(['reveal common', 'reveal rare']);
  expect(reveals[2]).toMatch(/^(legendBurst|reveal legend)$/);
});

test('turning a two-sided card: one flip per turn, by tap, button and keys', { tag: '@laptop' }, async ({ page, tap }) => {
  await open(page, '/');
  await gesture(page);
  await page.evaluate(() => __album.openDetail(KF.CREATURES[0].id, 'creatures'));
  const card = page.locator('#detail-card .cr-flip');
  await forget(page);
  for (const [i, turn] of [
    () => tap(card),
    () => tap(page.locator('#detail-flip')),
    () => page.keyboard.press('f'),
    () => card.press('Space'),
    () => card.press('Enter'),
  ].entries()) {
    await page.waitForTimeout(60); // the same sound within 40 ms is dropped by design
    await turn();
    await expect(page.locator('#detail-card')).toHaveAttribute('data-side', i % 2 ? 'front' : 'back');
    expect((await log(page)).map((s) => [s.name, s.ok])).toEqual(Array(i + 1).fill(['flip', true]));
  }
});

// ---------- 9. loading ----------

test('loading any page makes no AudioContext, no error and no warning', { tag: '@laptop' }, async ({ page }) => {
  test.setTimeout(120_000);
  const noise = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && noise.push(`${m.type()}: ${m.text()}`));
  for (const path of ['/', '/profile/', ...GAMES.map((g) => `/games/${g}/`)]) {
    await open(page, path);
    await page.waitForLoadState('load');
    expect((await audio(page)).contexts, path).toBe(0);
    expect(noise, path).toEqual([]);
  }
  await gesture(page);
  expect((await audio(page)).contexts, 'the first gesture opens it').toBeGreaterThan(0);
});

test('before the first gesture a sound is dropped, not kept for later', { tag: '@laptop' }, async ({ page }) => {
  await open(page, '/games/penalty-multiply/');
  expect(await page.evaluate(() => KFSfx.play('ok'))).toBe(false);
  await gesture(page);
  await page.waitForTimeout(300);
  expect((await audio(page)).tones).toBe(0);
  expect(await page.evaluate(() => KFSfx.play('ok'))).toBe(true);
  await expect.poll(async () => (await audio(page)).tones).toBeGreaterThan(0);
});

// ---------- 10. the microphone ----------

for (const [end, emit] of [
  ['an answer', 'Is there a bed?'],
  ['silence', { error: 'no-speech' }],
]) {
  test(`english-bedroom: no effects while the microphone listens; back after ${end}`, { tag: '@laptop' }, async ({ page, tap }) => {
    await fakeSpeech(page);
    await open(page, '/games/english-bedroom/');
    await page.evaluate(() => {
      KFG.say = () => true; // the alien keeps quiet: only the microphone can hold the effects back
      KFG.speaking = () => false;
    });
    const { taskWhere, playOnly } = unitPage('EB_CONTENT', '__eb');
    await playOnly(page, await taskWhere(page, 'guessRoom', (t) => t.role === 'ask' && t.set === 'exam'));
    await gesture(page);
    const play = () => page.evaluate(() => KFSfx.play('ok'));
    expect(await play()).toBe(true);
    const mic = page.locator('#eb-mic');
    await expect(mic).toBeEnabled();
    await tap(mic);
    await expect(mic).toHaveAttribute('data-state', 'listening');
    await page.waitForTimeout(60); // past the 40 ms between two equal sounds
    expect(await play()).toBe(false);
    await page.evaluate((x) => window.__ebSpeechEmit(x), emit);
    await expect(mic).toHaveAttribute('data-state', 'idle');
    await page.waitForTimeout(60);
    expect(await play()).toBe(true); // the hold is released
  });
}

// ---------- 8. the island (.pi/plan-island-3.md «Sound and page») ----------

const ISLAND = {
  v: 1,
  // the family has its road and wants books; a church is wanted by nobody
  things: { h7: 'house:0:0:0', w1: 'road:0:1:0', c: 'church', t: 'tree', l: 'library' },
  offers: {},
  thanked: { 'h7:road': 1 },
  levels: {},
  days: {},
};
const openIsland = async (page) => {
  await page.addInitScript(
    (text) => {
      if (!sessionStorage.getItem('kf-progress-test')) sessionStorage.setItem('kf-progress-test', text);
    },
    JSON.stringify({ v: 1, coins: 100, gameData: { island: ISLAND } }),
  );
  await page.goto('/games/island/?parent&view=2d');
  await expect(page.locator('#isl')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  await gesture(page);
};
const islandTile = (page, thing) => page.locator(`#isl-shelf .isl-tile[data-thing="${thing}"]`);
const reachVillage = (page) =>
  page.evaluate(() => {
    const save = KF.gameData('island');
    const more = Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`more${n}`, 'church']));
    KF.gameData('island', { ...save, things: { ...save.things, ...more } });
  });

test('island: every action has its own sound', async ({ page, tap }) => {
  await openIsland(page);
  const put = page.locator('#isl-main');
  /** Does it and gives the sounds of it. */
  const during = async (run) => {
    await forget(page);
    await run();
    return heard(page);
  };
  const take = (thing) => () => tap(islandTile(page, thing));

  expect(await during(take('church')), 'taken').toEqual(['turn']);
  expect(await during(() => tap(page.locator('#isl-turn'))), 'turned').toEqual(['turn']);
  expect(await during(() => tap(put)), 'a building lands').toEqual(['build']);

  expect(await during(take('road'))).toEqual(['turn']);
  for (const count of [1, 2, 3]) {
    expect(await during(() => tap(put)), `road ${count}`).toEqual(['road']);
    expect((await log(page))[0].opts.count, 'a street climbs').toBe(count);
  }
  await tap(page.locator('#isl-drop'));

  await take('tree')();
  expect(await during(() => tap(put)), 'a decoration').toEqual(['tap']);

  await take('library')();
  await forget(page);
  await tap(put);
  await expect.poll(() => heard(page), 'and the family is glad').toEqual(['build', 'thanks']);
  await expect(page.locator('button.isl-bubble')).toBeVisible(); // the hearts are over

  await tap(page.locator('#isl-buy'));
  expect(await during(() => tap(page.locator('.isl-good[data-thing=flowers]'))), 'bought').toEqual(['coin']);
  await page.keyboard.press('Escape');

  await forget(page);
  await reachVillage(page);
  await expect(page.locator('#isl-hooray')).toBeVisible();
  expect(await heard(page), 'a new level').toEqual(['fireworks']);
});

test('island muted: not one of them, and everything works', { tag: '@laptop' }, async ({ page, tap }) => {
  await startMuted(page);
  await openIsland(page);
  await tap(islandTile(page, 'library'));
  await tap(page.locator('#isl-turn'));
  await tap(page.locator('#isl-main'));
  await expect(page.locator('#isl-hint')).toHaveText('Родина дякує!');
  await expect(page.locator('button.isl-bubble')).toBeVisible();
  await tap(islandTile(page, 'road'));
  await tap(page.locator('#isl-main'));
  await tap(page.locator('#isl-drop'));
  await reachVillage(page);
  await expect(page.locator('#isl-hooray')).toBeVisible();
  const names = (await log(page)).map(({ name }) => name);
  expect([...new Set(names)].sort(), 'they were asked for').toEqual(['build', 'fireworks', 'road', 'thanks', 'turn']);
  expect(await heard(page)).toEqual([]);
  expect((await audio(page)).tones).toBe(0);
});

test('island: its five sounds are heard and stay softer than «win»', { tag: '@laptop' }, async ({ page }) => {
  await open(page, '/games/island/');
  const peaks = await page.evaluate(async () => {
    const peak = async (name, opts) => {
      const data = (await KFSfx.render(name, opts, 4)).getChannelData(0);
      return data.reduce((top, v) => Math.max(top, Math.abs(v)), 0);
    };
    const out = { win: await peak('win'), 'road 6': await peak('road', { count: 6 }) };
    for (const name of ['build', 'road', 'thanks', 'fireworks', 'turn']) out[name] = await peak(name);
    return out;
  });
  const { win, ...own } = peaks;
  for (const [name, peak] of Object.entries(own)) {
    expect(peak, name).toBeGreaterThan(0.01);
    expect(peak, `${name}, win is ${win}`).toBeLessThan(win);
  }
});
