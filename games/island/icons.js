// The line icons of the island's buttons (24 × 24, drawn with the colour of the text).
// @ts-check

const ICONS = {
  back: 'M15 5l-7 7 7 7',
  left: 'M4 5v5h5M4.6 10A8 8 0 1 1 4 13.5',
  right: 'M20 5v5h-5M19.4 10A8 8 0 1 0 20 13.5',
  closer: 'M12 5v14M5 12h14',
  farther: 'M5 12h14',
  home: 'M4 11.5L12 5l8 6.5M6.5 10v9h11v-9M12 19v-5',
  turn: 'M8 11h8v8H8zM5 8.5C7 4.6 15 3.6 18.6 7M19 3v4.5h-4.5',
  bin: 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.4 11v5M13.6 11v5',
  bag: 'M5.5 9h13l1 11h-15zM8.5 9V7.5a3.5 3.5 0 0 1 7 0V9M12 12v5M9.8 15l2.2 2.2 2.2-2.2',
  drop: 'M7 7l10 10M17 7L7 17',
  check: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 13l3-3.5M9.5 2.5h5',
};
/** @typedef {keyof typeof ICONS} IconName */

export const icon = (/** @type {IconName} */ name) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
};
