// KG-24: the pages of the games lead «to the school», nowhere «to the catalogue» any more, and none draws the old header.
// Expected values: .pi/plan-restyle.md («Contract»). KF_ROOT = a scratch copy of the site (to prove a test red).
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = process.env.KF_ROOT || fileURLToPath(new URL('../../', import.meta.url));
const games = fs.readdirSync(path.join(root, 'games'), { withFileTypes: true }).filter((dir) => dir.isDirectory());
/** The files of a folder, with the folders in it. */
const filesIn = (dir) =>
  fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const file = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return entry.name === 'vendor' ? [] : filesIn(file);
    return /\.(js|html)$/.test(file) ? [file] : [];
  });
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
/** What a player may read: comments are for us. */
const shown = (source) => source.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(^|\s)\/\/.*$/gm, '$1');

test('no page of a game and no shared code says «До каталогу» / «Al catálogo»', () => {
  assert.ok(games.length >= 21, `${games.length} folders`);
  const files = [...games.flatMap(({ name }) => filesIn(`games/${name}`)), ...filesIn('shared')];
  assert.ok(files.length > 100, `${files.length} files`);
  const bad = files.filter((file) => /до\s+каталогу|al\s+cat[aá]logo/i.test(shown(read(file))));
  assert.deepEqual(bad, []);
});

test('no lookbehind in a regular expression: Safari before 16.4 cannot read a file that has one', () => {
  const files = [...games.flatMap(({ name }) => filesIn(`games/${name}`)), ...filesIn('shared'), ...filesIn('home'), ...filesIn('profile')];
  const bad = [...files, 'catalog.js', 'index.html'].filter((file) => /\(\?<[=!]/.test(shown(read(file))));
  assert.deepEqual(bad, []);
});

test('every page of a game but the island has the header of the school, and nothing of the old one', () => {
  for (const { name } of games) {
    const page = `games/${name}/index.html`;
    if (name === 'island' || !fs.existsSync(path.join(root, page))) continue;
    const html = read(page);
    assert.equal(html.match(/<a class="kf-back" href="\.\.\/\.\.\/">/g)?.length, 1, `${page}: one way back`);
    assert.match(html, /<html[^>]* data-place="[a-z]+"/, page);
    assert.doesNotMatch(html, /class="(?:[^"]* )?(brand|back-link|game-top|game-shell|match-head)[ "]/, page);
  }
});
