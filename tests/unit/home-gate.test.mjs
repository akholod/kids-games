// The school is switched on in two places: HOME_STATUS (shared/kf.js) and the gate script of index.html, which runs before it.
// With 'ready' in one of them only, the kids would see the old list flash before the school (or a wait for nothing).
import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const read = (file) => fs.readFileSync(fileURLToPath(new URL(`../../${file}`, import.meta.url)), 'utf8');

test('the gate of index.html lets the kids in exactly when HOME_STATUS is ready', () => {
  const status = read('shared/kf.js').match(/const HOME_STATUS = [^;\n]*\('(beta|ready)'\);/)?.[1];
  assert.ok(status, 'HOME_STATUS found');
  const gate = read('index.html').match(/if \(([^\n]*)\) \{\n\s*page\.dataset\.home = 'wait';/)?.[1];
  assert.ok(gate, 'the condition of the gate found');
  assert.equal(gate, status === 'ready' ? '!list' : 'test && !list');
});
