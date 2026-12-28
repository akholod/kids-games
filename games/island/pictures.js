// Small colour pictures of what a family wants, and the heart (32 × 32). One hand, one palette: they stand in the bubbles over the houses.
// @ts-check

/** @type {Record<IslandNeed | 'heart', string>} */
const PICTURES = {
  road: '<path d="M12.4 4h7.2L28 28H4z" fill="#8a94a3"/><path d="M12.4 4h1.5L7.4 28H4zM19.6 4h-1.5L24.6 28H28z" fill="#6d7788"/><path d="M15.3 6h1.4l.2 4h-1.8zM15 13h2l.3 5h-2.6zM14.5 21h3l.4 6h-3.8z" fill="#fff"/>',
  water:
    '<path d="M16 2.5C16 2.5 6 13.6 6 19.8a10 10 0 0 0 20 0C26 13.6 16 2.5 16 2.5z" fill="#35a7e6"/><path d="M10 19.5a6 6 0 0 0 5 6.2" fill="none" stroke="#c9efff" stroke-width="2.6" stroke-linecap="round"/>',
  light:
    '<path d="M16 2.5a9.5 9.5 0 0 0-5.6 17.2c1 .8 1.6 1.8 1.6 3v.8h8v-.8c0-1.2.6-2.2 1.6-3A9.5 9.5 0 0 0 16 2.5z" fill="#ffc928"/><path d="M12 24.5h8v2.2a3 3 0 0 1-3 3h-2a3 3 0 0 1-3-3z" fill="#7b8794"/><path d="M12.8 14l3.2 2.6 3.2-2.6M16 16.6v6" fill="none" stroke="#c98500" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  food: '<path d="M16 10c-3-2.6-11-1.8-11 7 0 7 4.6 12 8 12 1.4 0 2-.7 3-.7s1.6.7 3 .7c3.4 0 8-5 8-12 0-8.8-8-9.6-11-7z" fill="#e8483f"/><path d="M9 15.5c.3-1.7 1.3-2.6 2.7-2.8" fill="none" stroke="#ffc4bd" stroke-width="2.4" stroke-linecap="round"/><path d="M16 10c0-3 .8-5 2.6-6.6" fill="none" stroke="#7a4a24" stroke-width="2.4" stroke-linecap="round"/><path d="M18.5 7.5c1.2-3.3 4.2-4 6.8-3.3-.7 3-3.4 4.7-6.8 3.3z" fill="#4faf4b"/>',
  fun: '<circle cx="16" cy="16" r="13" fill="#fff"/><path d="M16 3a13 13 0 0 1 11.3 6.5L16 16z" fill="#e8483f"/><path d="M27.3 22.5A13 13 0 0 1 16 29V16z" fill="#ffc928"/><path d="M4.7 22.5a13 13 0 0 1 0-13L16 16z" fill="#35a7e6"/><circle cx="16" cy="16" r="13" fill="none" stroke="#b7c6cc" stroke-width="1"/><circle cx="16" cy="16" r="3" fill="#fff"/>',
  books:
    '<path d="M2.5 7.5c5-1.6 10-1 13.5 1.5v18c-3.5-2.5-8.5-3-13.5-1.5z" fill="#5b8def"/><path d="M29.5 7.5c-5-1.6-10-1-13.5 1.5v18c3.5-2.5 8.5-3 13.5-1.5z" fill="#3f6fd3"/><path d="M5 7.2c4-1 8-.4 11 1.8v15.6c-3-2-7-2.6-11-1.8zM27 7.2c-4-1-8-.4-11 1.8v15.6c3-2 7-2.6 11-1.8z" fill="#fff"/><path d="M8 11.5c1.9-.2 3.7.1 5.3.8M8 15.5c1.9-.2 3.7.1 5.3.8M24 11.5c-1.9-.2-3.7.1-5.3.8M24 15.5c-1.9-.2-3.7.1-5.3.8" fill="none" stroke="#9db4d8" stroke-width="1.6" stroke-linecap="round"/>',
  school:
    '<path d="M11.5 8V6.5a4.5 4.5 0 0 1 9 0V8" fill="none" stroke="#8f2f2a" stroke-width="2.4"/><path d="M5.5 16a10.5 9.5 0 0 1 21 0v10.5a2.5 2.5 0 0 1-2.5 2.5H8a2.5 2.5 0 0 1-2.5-2.5z" fill="#e8483f"/><path d="M9 19h14v7.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 9 26.5z" fill="#ffc928"/><path d="M9 22h14M16 22v2.5" stroke="#c98500" stroke-width="1.8" stroke-linecap="round"/><path d="M12.5 13h7" stroke="#ffc4bd" stroke-width="2.2" stroke-linecap="round"/>',
  health:
    '<path d="M11.5 9V7a3 3 0 0 1 3-3h3a3 3 0 0 1 3 3v2" fill="none" stroke="#7b8794" stroke-width="2.4"/><rect x="3" y="8.5" width="26" height="20" rx="4.5" fill="#fff" stroke="#b7c6cc" stroke-width="1.2"/><path d="M3 23.5h26v.5a4.5 4.5 0 0 1-4.5 4.5h-17A4.5 4.5 0 0 1 3 24z" fill="#d7e4e8"/><path d="M13.6 11.8h4.8v4.3h4.3v4.8h-4.3v4.3h-4.8v-4.3H9.3v-4.8h4.3z" fill="#2fae6b"/>',
  mail: '<rect x="2.5" y="7" width="27" height="19.5" rx="3" fill="#fff" stroke="#b7c6cc" stroke-width="1.2"/><path d="M3.5 25L13 16.5M28.5 25L19 16.5" fill="none" stroke="#c3d2d8" stroke-width="1.8" stroke-linecap="round"/><path d="M3.2 8.5L16 19 28.8 8.5A3 3 0 0 0 26.5 7h-21a3 3 0 0 0-2.3 1.5z" fill="#e9f1f4" stroke="#b7c6cc" stroke-width="1.2" stroke-linejoin="round"/><path d="M16 23c-3-2.2-4.3-3.7-4.3-5.3a2.25 2.25 0 0 1 4.3-1 2.25 2.25 0 0 1 4.3 1c0 1.6-1.3 3.1-4.3 5.3z" fill="#e8483f"/>',
  safety:
    '<path d="M6 21C6 11.5 10 6 16 6s10 5.5 10 15z" fill="#e8483f"/><path d="M13.5 6.5C13.8 4.8 14.7 4 16 4s2.2.8 2.5 2.5L19 21h-6z" fill="#c23028"/><path d="M2.5 23.5c0-1.7 1.3-3 3-3h21c1.7 0 3 1.3 3 3 0 1.6-1.2 2.5-3 2.9-3.3.7-7 1.1-10.5 1.1s-7.2-.4-10.5-1.1c-1.8-.4-3-1.3-3-2.9z" fill="#d63a31"/><path d="M16 10l4.3 1.5v3.6c0 2.6-1.7 4.3-4.3 5.4-2.6-1.1-4.3-2.8-4.3-5.4v-3.6z" fill="#ffc928" stroke="#c98500" stroke-width="1"/><path d="M8.7 17c.3-2.8 1-4.9 2-6.3" fill="none" stroke="#ffb3ac" stroke-width="2" stroke-linecap="round"/>',
  pets: '<path d="M16 15.5c4 0 8.5 5 8.5 9 0 2.6-1.8 3.9-4 3.9-1.8 0-2.9-.9-4.5-.9s-2.7.9-4.5.9c-2.2 0-4-1.3-4-3.9 0-4 4.5-9 8.5-9z" fill="#a4683a"/><ellipse cx="5.8" cy="15.2" rx="2.9" ry="3.8" transform="rotate(-24 5.8 15.2)" fill="#a4683a"/><ellipse cx="12" cy="8" rx="3" ry="4.3" transform="rotate(-7 12 8)" fill="#a4683a"/><ellipse cx="20" cy="8" rx="3" ry="4.3" transform="rotate(7 20 8)" fill="#a4683a"/><ellipse cx="26.2" cy="15.2" rx="2.9" ry="3.8" transform="rotate(24 26.2 15.2)" fill="#a4683a"/><path d="M12.2 21.5c.9-1.5 2-2.5 3.3-2.9" fill="none" stroke="#d9a274" stroke-width="2.2" stroke-linecap="round"/>',
  travel:
    '<path d="M11.5 9V6.5a2.5 2.5 0 0 1 2.5-2.5h4a2.5 2.5 0 0 1 2.5 2.5V9" fill="none" stroke="#7b8794" stroke-width="2.4"/><rect x="3" y="8.5" width="26" height="19" rx="4.5" fill="#2f8fd0"/><path d="M8.5 8.5h3v19h-3zM20.5 8.5h3v19h-3z" fill="#1f6ea6"/><circle cx="16" cy="18" r="3.6" fill="#ffc928"/><path d="M14.3 18.1l1.3 1.3 2.3-2.6" fill="none" stroke="#a86f00" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 28.5h2.5M21.5 28.5H24" stroke="#22333c" stroke-width="2.4" stroke-linecap="round"/>',
  heart:
    '<path d="M16 28.5C7 21.8 3 17 3 11.8A6.8 6.8 0 0 1 16 8.6a6.8 6.8 0 0 1 13 3.2c0 5.2-4 10-13 16.7z" fill="#f0405a"/><path d="M7.5 12.3c0-2 1.1-3.3 2.9-3.5" fill="none" stroke="#ffc0c9" stroke-width="2.6" stroke-linecap="round"/>',
};

export const picture = (/** @type {IslandNeed | 'heart'} */ name) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = PICTURES[name];
  return svg;
};
