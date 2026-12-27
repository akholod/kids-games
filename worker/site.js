// What differs between the two sites (SITE_LANG): the settings script /shared/site.js and the app manifest.
// The static files of the same names are the Ukrainian defaults for local work (tests/unit/site.test.mjs keeps them equal).

const NAMES = { uk: 'Моя школа', es: 'Mi cole' };

/** @param {'uk' | 'es'} lang @param {string} [version] id of the deployed version: an open page sees that a newer one is out (catalog.js) */
export const siteScript = (lang, version = '') =>
  `window.KF_SITE = { lang: '${lang}'${/^[\w-]+$/.test(version) ? `, version: '${version}'` : ''} };\n` +
  `document.documentElement.dataset.site = '${lang}';\n`;

/** The app on the home screen: a name, icons and no address bar. No service worker on purpose: updates come as on any page. */
export const manifest = (/** @type {'uk' | 'es'} */ lang) => ({
  id: '/',
  name: NAMES[lang],
  short_name: NAMES[lang],
  lang,
  start_url: '/',
  scope: '/',
  display: 'standalone',
  background_color: '#6cc8ee',
  theme_color: '#6cc8ee',
  icons: [
    { src: '/images/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/images/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/images/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
});
