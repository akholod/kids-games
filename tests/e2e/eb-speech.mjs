// «Bedroom» (english-bedroom) test helpers: a fake Web Speech API and drivers of the unit's own task types (guessRoom, sorry).
// Production has no speech hook: the fake replaces window.SpeechRecognition / webkitSpeechRecognition before any page script and
// exposes window.__ebSpeechEmit(text | text[] | { error }) to finish the running recognition (a final result or an error).
import { expect } from './helpers.mjs';

/** Installs the fake recogniser (call before open()). `mode: 'none'` = no recogniser at all (Firefox-like). */
export const fakeSpeech = (page, { mode = 'fake' } = {}) =>
  page.addInitScript((m) => {
    if (m === 'none') {
      delete window.SpeechRecognition;
      delete window.webkitSpeechRecognition;
      Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined, configurable: true, writable: true });
      return;
    }
    let active = null;
    window.__ebStarts = 0;
    class FakeRecognition {
      constructor() {
        this.lang = '';
        this.continuous = true;
        this.interimResults = false;
        this.maxAlternatives = 1;
      }
      start() {
        active = this;
        window.__ebStarts++;
        window.__ebLast = { lang: this.lang, continuous: this.continuous, maxAlternatives: this.maxAlternatives };
        setTimeout(() => this.onstart?.(), 0);
      }
      stop() {
        if (active !== this) return;
        active = null;
        setTimeout(() => this.onend?.(), 0);
      }
      abort() {
        if (active !== this) return;
        active = null;
        this.onerror?.({ error: 'aborted' });
        setTimeout(() => this.onend?.(), 0);
      }
    }
    window.SpeechRecognition = FakeRecognition;
    window.webkitSpeechRecognition = FakeRecognition;
    window.__ebListening = () => !!active;
    window.__ebSpeechEmit = (x) => {
      const r = active;
      if (!r) return false;
      if (x && typeof x === 'object' && !Array.isArray(x)) {
        r.onerror?.({ error: x.error });
        r.stop();
        return true;
      }
      const alts = (Array.isArray(x) ? x : [x]).map((transcript) => ({ transcript, confidence: 0.9 }));
      alts.isFinal = true;
      r.onresult?.({ resultIndex: 0, results: [alts] });
      return true;
    };
  }, mode);

/** No sound: what the game says is recorded in window.__said. */
export const quiet = (page) =>
  page.evaluate(() => {
    window.__said = [];
    KFG.say = (t, lang) => {
      window.__said.push([t, lang]);
      return true;
    };
    KFG.speaking = () => false;
    KFG.hush = () => {};
  });

/** Opens the mic (tap or Space) and «says» `text` (or { error }); waits until the mic is idle again. */
export const speak = async (page, tap, text, { key = false } = {}) => {
  const mic = page.locator('#eb-mic');
  await expect(mic).toBeVisible();
  await expect(mic).toBeEnabled();
  if (key) await page.keyboard.press('Space');
  else await tap(mic);
  await expect(mic).toHaveAttribute('data-state', 'listening');
  await page.waitForFunction(() => window.__ebListening());
  expect(await page.evaluate((x) => window.__ebSpeechEmit(x), text)).toBe(true);
  await expect(mic).toHaveAttribute('data-state', 'idle');
};

/** The alien's last line (chat bubble text). */
export const lastThem = (page) => page.locator('#eb-log .eb-them:not(.eb-typing) .eb-say').last();
export const lastMe = (page) => page.locator('#eb-log .eb-me:not(.is-ghost)').last();
export const game = (page) => page.locator('#work .eb-game');
/** A room card (the drawing inside carries data-room too). */
export const card = (page, id) => page.locator(`#work .eb-rcard[data-room="${id}"]`);
/** The child's settled lines so far (right, or shown after a lost turn): one more = the turn is over. */
const settled = (page) => page.locator('#eb-log .eb-me.is-ok, #eb-log .eb-me.is-shown');

// ---- what the sheet says (books/english/SPEAKING (2).pdf; .pi/plan-english-bedroom.md) ----

/** Room things of the teacher's sheet: has / has not (unit test english-bedroom.test.cjs has the sources). */
export const SHEET = {
  A: { has: ['bed', 'cushions', 'alarm clock', 'photos', 'rug'], not: ['guitar', 'speaker', 'lights', 'hammock', 'futon', 'bunk beds'] },
  B: { has: ['bunk beds', 'guitar', 'speaker', 'lights', 'desk', 'chair'], not: ['bed', 'cushions', 'hammock', 'futon'] },
  C: { has: ['futon', 'hammock', 'photos', 'guitar', 'rug'], not: ['bed', 'bunk beds', 'lights', 'cushions', 'speaker', 'alarm clock'] },
  D: {
    has: ['bed', 'cushions', 'lights', 'speaker', 'alarm clock', 'rug', 'chair'],
    not: ['guitar', 'hammock', 'futon', 'bunk beds', 'photos'],
  },
};
const PLURAL = new Set(['lights', 'photos', 'cushions', 'bunk beds']);
export const hasQuestion = (thing) =>
  PLURAL.has(thing) ? `Are there ${thing}?` : `Is there ${thing === 'alarm clock' ? 'an' : 'a'} ${thing}?`;
export const hasAnswer = (thing, yes) =>
  PLURAL.has(thing) ? (yes ? 'Yes, there are.' : "No, there aren't.") : yes ? 'Yes, there is.' : "No, there isn't.";

/** The sorry script lines (teacher's chuleta, Part 2). */
export const sorryLine = (thing) => `Oh no! I'm sorry for breaking your ${thing}.`;
export const repairLine = (thing) => (thing === 'lights' ? "Let's repair them." : "Let's repair it.");
export const helpLine = (helper) => `Good idea! Maybe my ${helper} can help.`;
export const thingName = (key) => key.replace(/-/g, ' ');

// ---- drivers ----

/** Plays one task of the unit (tagged with its station) as a round. */
export const playTask = (page, task) => page.evaluate((t) => __eb.play([t]), task);

/** Restarts a single guessRoom task until the alien's secret room is `id` (test mode shows it as data-secret). */
export const playWithSecret = async (page, task, id) => {
  for (let i = 0; i < 40; i++) {
    await playTask(page, task);
    const s = await game(page).getAttribute('data-secret');
    if (s === id) return;
  }
  throw new Error(`no secret Room ${id} in 40 draws`);
};

/** The right short answer of this turn: the button test mode marks data-ok="true" (random rooms are not reachable otherwise;
 *  the exam-rooms test checks these against the sheet). */
export const rightShort = async (page) =>
  (await page.locator('#eb-answers button[data-ok="true"]').first().locator('span').textContent()).trim();

/** guessRoom ask: by voice, asks has-questions about the things of the rooms until one room is left, then guesses it. */
export const playAsk = async (page, tap, { wrong = false } = {}) => {
  const root = game(page);
  const secret = await root.getAttribute('data-secret');
  const ids = await root.locator('.eb-rcard[data-room]').evaluateAll((els) => els.map((e) => e.dataset.room));
  if (wrong) {
    for (const id of ids.filter((x) => x !== secret).slice(0, 2)) await speak(page, tap, `It is Room ${id}`);
  } else {
    await speak(page, tap, 'Is there a bed?');
    await expect(lastThem(page)).toHaveText(/^(Yes|No), there (is|isn't)\.$/);
    await speak(page, tap, `It is Room ${secret}`);
  }
  await expect(root).toHaveAttribute('data-phase', wrong ? 'lost' : 'won');
};

/** guessRoom answer: answers each of the alien's questions (voice or the 2×2 buttons), right unless `wrong`. */
export const playAnswer = async (page, tap, { voice = true, wrong = false } = {}) => {
  const root = game(page);
  for (let turn = 0; turn < 8; turn++) {
    await expect(root.locator('#eb-answers button:not([disabled])').first()).toBeVisible({ timeout: 10_000 });
    const q = await lastThem(page).textContent();
    const want = await rightShort(page);
    const final = /It is Room/.test(q);
    const n = await settled(page).count();
    if (wrong) {
      // two wrong buttons = the turn is lost
      for (let k = 0; k < 2; k++) {
        const btns = root.locator('#eb-answers button:not([disabled])');
        const texts = await btns.allTextContents();
        const i = texts.findIndex((t) => !t.endsWith(want));
        // the alien's guess has one wrong button only: after it, the right one ends the task
        await tap(btns.nth(i < 0 ? texts.findIndex((t) => t.endsWith(want)) : i));
        if (i < 0) break;
      }
    } else if (voice) await speak(page, tap, want.replace('! Great job!', ''));
    else await tap(root.locator('#eb-answers button').filter({ hasText: want }).first());
    if (final) break;
    await expect(settled(page)).toHaveCount(n + 1);
  }
  await expect(root).toHaveAttribute('data-phase', wrong ? 'lost' : 'won', { timeout: 10_000 });
};

/** The child's lines of a sorry task, from the drawn thing and the helper on the cue (the chuleta's wording). */
const myLine = async (page) => {
  const root = game(page);
  const thing = thingName(await root.locator('.eb-broken').getAttribute('data-thing'));
  const kind = await page.locator('#eb-cue').getAttribute('data-kind');
  if (kind === 'sorry') return sorryLine(thing);
  if (kind === 'worry') return "Don't worry!";
  if (kind === 'repair') return repairLine(thing);
  const who = (await page.locator('#eb-cue .eb-cue-who').textContent()).trim().split(' ').pop();
  return helpLine(who);
};

/** Waits for the child's turn in a sorry task. */
export const sorryTurn = async (page) => {
  await expect(page.locator('#eb-cue')).toBeVisible({ timeout: 10_000 });
  await expect(page.locator('.eb-talk')).not.toHaveClass(/is-locked/);
  // the cue of a finished turn stays for half a second, with its lines switched off
  await expect(page.locator('#eb-lines .eb-line:not([disabled])')).not.toHaveCount(0);
};

/** sorry: says (or picks) each of the child's two lines. */
export const playSorry = async (page, tap, { voice = true, wrong = false } = {}) => {
  const root = game(page);
  for (let k = 0; k < 2; k++) {
    await sorryTurn(page);
    const line = await myLine(page);
    const n = await settled(page).count();
    if (wrong) {
      if (!(await page.locator('#eb-alt').isVisible())) await tap(page.locator('#eb-alt-btn'));
      for (let m = 0; m < 2; m++) await tap(page.locator('#eb-lines .eb-line[data-ok="false"]:not([disabled])').first());
    } else if (voice) await speak(page, tap, line);
    else {
      if (!(await page.locator('#eb-alt').isVisible())) await tap(page.locator('#eb-alt-btn'));
      await tap(page.locator('#eb-lines .eb-line').filter({ hasText: line }));
    }
    await expect(settled(page)).toHaveCount(n + 1);
  }
  await expect(root).toHaveAttribute('data-phase', wrong ? 'lost' : 'won', { timeout: 10_000 });
};

/** Answers the running own-type task of the engine session; returns false for a generic one. */
export const playOwn = async (page, tap, opts = {}) => {
  const t = await page.evaluate(() => __eb.session.task);
  if (t.type === 'guessRoom') {
    if (t.role === 'ask') await playAsk(page, tap, opts);
    else await playAnswer(page, tap, opts);
    return true;
  }
  if (t.type === 'sorry') {
    await playSorry(page, tap, opts);
    return true;
  }
  return false;
};
