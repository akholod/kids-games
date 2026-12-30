// How the tests are run: which e2e specs `pnpm test:quick` takes for a change, and the queue of heavy e2e runs.
// Expected values: AGENTS.md «Tests» (decision of the owner, 2026-12-29).
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { specsFor } from '../../scripts/test-quick.mjs';
import { askedWorkers } from '../e2e-queue.mjs';

const SPECS = {
  school: '',
  'school-map': '',
  religion: '',
  island: '',
  'island-game': '',
  catalog: '',
  rewards: '',
  'back-button': '',
  keyboard: "test('a', () => {\n  open('/games/religion/');\n});\ntest('b', () => {\n  open('/games/dictado/');\n});",
};
const picked = (...files) => specsFor(files, SPECS).map((name) => name.replace('tests/e2e/', ''));

for (const [what, files, expected] of [
  ['the school', ['home/walk.js'], ['school-map.spec.mjs', 'school.spec.mjs']],
  ['a game: its specs and its own tests in the common ones', ['games/religion/content.js'], ['keyboard.spec.mjs:1', 'religion.spec.mjs']],
  [
    'the page of a game: also its way back',
    ['games/religion/index.html'],
    ['back-button.spec.mjs', 'keyboard.spec.mjs:1', 'religion.spec.mjs'],
  ],
  ['a game with several specs', ['games/island/town.js'], ['island-game.spec.mjs', 'island.spec.mjs']],
  ['the core of all games: one of every kind', ['shared/kf.js'], ['catalog.spec.mjs', 'rewards.spec.mjs']],
  ['a page file that no rule knows: like the core', ['new-page.js'], ['catalog.spec.mjs', 'rewards.spec.mjs']],
  ['a spec: itself', ['tests/e2e/religion.spec.mjs'], ['religion.spec.mjs']],
  ['a deleted spec: nothing', ['tests/e2e/gone.spec.mjs'], []],
  ['texts, unit tests and the server: no e2e', ['AGENTS.md', 'tests/unit/a.test.mjs', 'worker/trade.js'], []],
])
  test(`test:quick: ${what}`, () => assert.deepEqual(picked(...files), expected));

test('the number of workers on the command line', () => {
  assert.equal(askedWorkers(['test', '--workers=2']), 2);
  assert.equal(askedWorkers(['test', '--workers', '1', 'a.spec.mjs']), 1);
  assert.equal(askedWorkers(['test', '-j', '4']), 4);
  assert.equal(askedWorkers(['test', 'a.spec.mjs']), Number.NaN);
});

/** Another process that takes its turn on `port`, says so and stays. */
const start = (t, port, ...args) => {
  const queue = new URL('../e2e-queue.mjs', import.meta.url).href;
  const code = `const { waitForTurn } = await import('${queue}'); await waitForTurn(process.argv, { port: ${port}, pause: 20 }); console.log('on'); setInterval(() => {}, 1000);`;
  const run = spawn(process.execPath, ['--input-type=module', '-e', code, '--', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(() => run.kill('SIGKILL'));
  return run;
};
const freePort = async () => {
  const server = net.createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  server.close();
  await once(server, 'close');
  return port;
};

test('a second heavy run waits until the first one is gone, even killed; a light one does not wait', async (t) => {
  const port = await freePort();
  const first = start(t, port);
  await once(first.stdout, 'data');
  const second = start(t, port, '--workers=6');
  let isOn = false;
  second.stdout.on('data', () => {
    isOn = true;
  });
  await once(second.stderr, 'data'); // it says that it waits
  await once(start(t, port, '--workers=2').stdout, 'data');
  assert.equal(isOn, false);
  first.kill('SIGKILL');
  if (!isOn) await once(second.stdout, 'data');
});
