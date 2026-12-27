// The two sites: /shared/site.js and the app manifest from the Worker; the static files are the Ukrainian defaults of local work.
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import worker from '../../worker/index.js';

const file = (name) => fileURLToPath(new URL(`../../${name}`, import.meta.url));
const ask = (path, env) => worker.fetch(new Request(`https://x.dev${path}`), env);
const settings = (script) => {
  const sandbox = { window: {}, document: { documentElement: { dataset: {} } } };
  vm.runInNewContext(script, sandbox);
  return { site: { ...sandbox.window.KF_SITE }, page: sandbox.document.documentElement.dataset.site };
};

test('site.js: the language of the site and the version that is out', async () => {
  const id = '1a2b3c4d-0000-4000-8000-1234567890ab';
  const es = await ask('/shared/site.js', { SITE_LANG: 'es', CF_VERSION_METADATA: { id } });
  assert.match(es.headers.get('content-type'), /javascript/);
  assert.equal(es.headers.get('cache-control'), 'no-cache');
  assert.deepEqual(settings(await es.text()), { site: { lang: 'es', version: id }, page: 'es' });
  const uk = await ask('/shared/site.js', { SITE_LANG: 'uk' });
  assert.deepEqual(settings(await uk.text()), { site: { lang: 'uk' }, page: 'uk' });
  assert.deepEqual(settings(fs.readFileSync(file('shared/site.js'), 'utf8')), { site: { lang: 'uk' }, page: 'uk' });
});

test('manifest: each site has its own name, both open without the address bar, the icons exist', async () => {
  const names = {};
  for (const lang of ['uk', 'es']) {
    const res = await ask('/manifest.webmanifest', { SITE_LANG: lang });
    assert.match(res.headers.get('content-type'), /manifest\+json/);
    const m = await res.json();
    names[lang] = [m.name, m.short_name, m.lang];
    assert.deepEqual([m.display, m.start_url, m.scope, m.id], ['standalone', '/', '/', '/']);
    for (const icon of m.icons) {
      const png = fs.readFileSync(file(icon.src.slice(1)));
      assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes, icon.src);
    }
    if (lang === 'uk') assert.deepEqual(JSON.parse(fs.readFileSync(file('manifest.webmanifest'), 'utf8')), m);
  }
  assert.deepEqual(names, { uk: ['Моя школа', 'Моя школа', 'uk'], es: ['Mi cole', 'Mi cole', 'es'] });
});

test('both Workers answer these paths themselves and know their version', () => {
  const config = fs.readFileSync(file('wrangler.jsonc'), 'utf8');
  assert.equal(config.split('"run_worker_first": ["/api/*", "/shared/site.js", "/manifest.webmanifest"]').length, 3);
  assert.equal(config.split('"version_metadata": { "binding": "CF_VERSION_METADATA" }').length, 3);
});
