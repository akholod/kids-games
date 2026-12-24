// Parents' test mode only: the striped tag at the top edge. It holds the usual «test mode» ribbon and switches that show the school
// in the evening, with snow or with the New Year tree. Kept for this tab.
import { el } from './ui.js';

const KEY = 'kf-home-preview';

/**
 * @param {typeof import('./text.js').TEXT.uk.test} text
 * @param {(preview: { evening?: boolean, season?: 'winter' | 'none', tree?: boolean }) => void} onChange
 */
export const mountPreview = (text, onChange) => {
  /** @type {Record<string, string>} */
  let chosen = {};
  try {
    chosen = JSON.parse(sessionStorage.getItem(KEY)) || {};
  } catch {
    // nothing kept
  }

  const select = (/** @type {string} */ name, /** @type {string} */ label, /** @type {[string, string][]} */ choices) => {
    const field = /** @type {HTMLSelectElement} */ (document.createElement('select'));
    for (const [value, words] of [/** @type {[string, string]} */ (['', text.auto]), ...choices]) field.append(new Option(words, value));
    field.value = chosen[name] || '';
    field.addEventListener('change', () => choose({ ...chosen, [name]: field.value }));
    return { name, field, label: el('label', '', label, field) };
  };
  const fields = [
    select('light', text.light, [
      ['day', text.day],
      ['evening', text.evening],
    ]),
    select('snow', text.snow, [
      ['on', text.on],
      ['off', text.off],
    ]),
    select('tree', text.tree, [
      ['on', text.on],
      ['off', text.off],
    ]),
  ];

  const tell = () =>
    onChange({
      ...(chosen.light ? { evening: chosen.light === 'evening' } : {}),
      ...(chosen.snow ? { season: chosen.snow === 'on' ? 'winter' : 'none' } : {}),
      ...(chosen.tree ? { tree: chosen.tree === 'on' } : {}),
    });
  const choose = (/** @type {Record<string, string>} */ next) => {
    chosen = next;
    for (const { name, field } of fields) field.value = chosen[name] || '';
    sessionStorage.setItem(KEY, JSON.stringify(chosen));
    tell();
  };

  const real = el('button', '', text.real);
  real.setAttribute('type', 'button');
  real.addEventListener('click', () => choose({}));
  const list = /** @type {HTMLAnchorElement} */ (el('a', '', text.list));
  list.href = './?parent&home=list';
  const form = el('form', '', ...fields.map(({ label }) => label), real, list);
  form.setAttribute('aria-label', text.note);
  const tag = el('details', 'home-test', el('summary', '', `🧪 ${text.title}`));
  const ribbon = document.querySelector('.kf-test-ribbon');
  if (ribbon) tag.append(ribbon);
  tag.append(form);
  document.body.prepend(tag);
  tell();
};
