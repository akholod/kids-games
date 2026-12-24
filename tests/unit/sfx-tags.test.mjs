// Every page loads the sounds (shared/sfx.js) before kf-ui.js: the mute button and the answer sounds are set up when kf-ui.js runs.
// A new game folder is picked up by itself. KF_ROOT = another copy of the site (to see this test fail).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(process.env.KF_ROOT || fileURLToPath(new URL('../../', import.meta.url)));
const games = fs
  .readdirSync(path.join(root, 'games'), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => `games/${d.name}/index.html`);

/** Files of the page's classic <script src> tags, in order, as paths from the root. */
const scripts = (page) => {
  const html = fs.readFileSync(path.join(root, page), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  return [...html.matchAll(/<script\b([^>]*)>/g)]
    .filter(([, attrs]) => !/\b(async|defer|type="module")/.test(attrs))
    .map(([, attrs]) => attrs.match(/\bsrc="([^"?]+)/)?.[1])
    .filter(Boolean)
    .map((src) => path.posix.join(path.posix.dirname(page), src));
};

test('the site has games to check', () => assert.ok(games.length >= 19, `${games.length} games`));

for (const page of ['index.html', 'profile/index.html', ...games]) {
  test(`${page}: sfx.js before kf-ui.js`, () => {
    const list = scripts(page);
    const sfx = list.indexOf('shared/sfx.js'),
      ui = list.indexOf('shared/kf-ui.js');
    assert.notEqual(ui, -1, 'no shared/kf-ui.js');
    assert.notEqual(sfx, -1, 'no shared/sfx.js');
    assert.ok(sfx < ui, 'sfx.js must come before kf-ui.js');
    assert.equal(list.filter((s) => s === 'shared/sfx.js').length, 1, 'one tag only');
  });
}
