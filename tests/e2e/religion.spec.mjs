// «El arca de Noé» — Religión Católica 3.º, temas 1–3: a content-only exam unit (generic types) with the ark theme.
// Expected values: .pi/plan-religion.md (8 stations, exam of 20 = preguntas 6 + 2 each, practice strikes 3, readFirst false, both sites).
import { test, expect, open, coins, record, expectNoCyrillic } from './helpers.mjs';
import { examPlayer, unitPage } from './drivers.mjs';

const SLUG = 'religion';
const URL = `/games/${SLUG}/`;
const re = examPlayer('__re');
const { startFromIntro, openIntro, allTasks, playOnly } = unitPage('RE_CONTENT', '__re');
const STATIONS = ['noe', 'vocacion', 'compromiso', 'alianza', 'adviento', 'nacimiento', 'celebrar', 'preguntas'];
const tapNever = () => {
  throw new Error('keyboard only: no taps');
};

test('hub: the 8 stations in plan order, the exam card, no record yet', async ({ page }) => {
  await open(page, URL);
  await expect(page.locator('#stations .station')).toHaveCount(8);
  expect(await page.evaluate(() => RE_CONTENT.stations.map((s) => s.id))).toEqual(STATIONS);
  await expect(page.locator('#exam-btn')).toBeVisible();
  await expect(page).toHaveTitle('El arca de Noé — Keeper Fun Games');
  expect(await record(page, SLUG)).toBeNull();
});

for (const id of ['compromiso', 'preguntas']) {
  test(`a full ${id} round from its tile: «Empezar» goes straight to the questions (readFirst: false); 8 / 8, record, coins`, async ({
    page,
    tap,
  }) => {
    await open(page, URL);
    const c0 = await coins(page);
    await startFromIntro(page, tap, id);
    await expect(page.locator('#play')).toBeVisible();
    await expect(page.locator('#read-screen')).toBeHidden();
    const s = await re.session(page);
    expect(s.tasks).toHaveLength(8);
    expect(new Set(s.tasks.map((t) => t.station))).toEqual(new Set([id]));
    await re.playSession(page, tap);
    await expect(page.locator('#finish .score-pill')).toContainText('8 / 8');
    expect(await page.evaluate((x) => KF.gameData('religion').st[x], id)).toMatchObject({ best: 8, max: 8, stars: 3, plays: 1 });
    expect(await coins(page)).toBeGreaterThan(c0);
  });
}

test('three wrong answers in a station round: the round ends (sent off), no coins, the ark storm instead of football', {
  tag: '@laptop',
}, async ({ page, tap }) => {
  await open(page, URL);
  const c0 = await coins(page);
  // three choice tasks of the noe station, played as a station round (strikes apply)
  const three = (await allTasks(page)).filter((t) => t.station === 'noe' && t.type === 'choice').slice(0, 3);
  expect(three).toHaveLength(3);
  await playOnly(page, ...three);
  for (let i = 0; i < 3; i++) {
    await re.answerTask(page, tap, { wrong: true });
    await re.next(page, tap);
  }
  await expect(page.locator('#finish')).toHaveAttribute('data-sendoff', '1');
  const text = await page.locator('#exam-root').innerText();
  expect(text).toMatch(/tormenta/i);
  expect(text).not.toMatch(/⚽|🟥|🟨|expuls|árbitro/i);
  expect(await coins(page)).toBe(c0);
});

test('the final exam: 20 tasks (preguntas 6, every other station 2), two misses, grade and review rows', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  test.setTimeout(150_000);
  await open(page, URL);
  await tap(page.locator('#exam-btn'));
  const s = await re.session(page);
  expect(s.mode).toBe('exam');
  expect(s.tasks).toHaveLength(20);
  const per = Object.fromEntries(STATIONS.map((id) => [id, s.tasks.filter((t) => t.station === id).length]));
  expect(per).toEqual({ noe: 2, vocacion: 2, compromiso: 2, alianza: 2, adviento: 2, nacimiento: 2, celebrar: 2, preguntas: 6 });
  await expect(page.locator('#play-vocab')).toHaveCount(0);
  const misses = s.tasks.flatMap((t, i) => (t.type === 'choice' || t.type === 'tf' ? [i] : [])).slice(0, 2);
  expect(misses).toHaveLength(2);
  await re.playSession(page, tap, { wrongAt: misses });
  // 18 / 20 = 9 → the top grade (engine grades, worst to best; the unit may rename them)
  const grades = await page.evaluate(() => RE_CONTENT.lists?.grades ?? null);
  const top = grades ? grades[4] : 'Sobresaliente';
  await expect(page.locator('#finish .score-pill')).toContainText('18 / 20');
  await expect(page.locator('#finish .grade b')).toHaveText(top);
  await expect(page.locator('#finish .rrow')).toHaveCount(8);
  await expect(page.locator('#finish .rrow .btn')).toHaveCount(new Set(misses.map((i) => s.tasks[i].station)).size);
});

test('Ukrainian site: the glossary in every station dialog', { tag: '@laptop' }, async ({ page, tap }) => {
  await open(page, URL);
  const vocab = await page.evaluate(() => Object.fromEntries(RE_CONTENT.stations.map((s) => [s.id, s.vocab || []])));
  for (const id of STATIONS) {
    expect(vocab[id].length, id).toBeGreaterThanOrEqual(5);
    await openIntro(page, tap, id);
    await expect(page.locator('#intro-dlg .vocab .vocab-row'), id).toHaveCount(vocab[id].length);
    await tap(page.locator('#intro-back'));
  }
});

test('Spanish site (?lang=es): hub, dialog, reading, a full round and its finish — no Cyrillic, no glossary', { tag: '@laptop' }, async ({
  page,
  tap,
}) => {
  test.setTimeout(90_000);
  await open(page, URL, { lang: 'es' });
  await expectNoCyrillic(page, 'on the hub');
  await openIntro(page, tap, 'nacimiento');
  await expectNoCyrillic(page, 'in the station dialog');
  await tap(page.locator('#intro-read'));
  await expect(page.locator('#text-dlg')).toHaveJSProperty('open', true);
  await expectNoCyrillic(page, 'on the reading');
  await tap(page.locator('#text-close'));
  await tap(page.locator('#intro-go'));
  await expect(page.locator('#play')).toBeVisible();
  await expect(page.locator('.vocab, .vocab-list, #vocab-dlg, #play-vocab')).toHaveCount(0);
  await re.playSession(page, tap);
  await expect(page.locator('#finish .score-pill')).toContainText('8 / 8');
  await expectNoCyrillic(page, 'on the finish screen');
  expect(await page.evaluate(() => /[Ѐ-ӿ]/.test(document.getElementById('exam-root').innerHTML))).toBe(false);
});

test(
  'keyboard only: a station by Enter on its tile + Enter in the dialog, the whole round by keys, Esc back to the hub',
  { tag: '@laptop' },
  async ({ page }, info) => {
    test.skip(info.project.name !== 'laptop', 'keyboard flow needs a laptop');
    await open(page, URL);
    const i = STATIONS.indexOf('preguntas');
    await page.locator('#stations .station').nth(i).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#intro-dlg')).toHaveJSProperty('open', true);
    await page.keyboard.press('Enter');
    await expect(page.locator('#play')).toBeVisible();
    await re.playSession(page, tapNever, { keyboard: true });
    await expect(page.locator('#finish .score-pill')).toContainText('8 / 8');
    await page.keyboard.press('Escape');
    await expect(page.locator('#hub')).toBeVisible();
  },
);
