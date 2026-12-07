// Fixed column-math v2 rounds for the e2e specs (column-math-modes, keyboard, no-scroll): hand-checked tasks in the
// engine's shapes (.pi/plan-column-math-2.md «Engine»), served by swapping ColumnEngine.roundFor via page.route.

export const M10 = [
  { kind: 'm10', form: 'product', a: 185, b: 10, answer: 1850, rev: false }, // 1  right            ½
  { kind: 'm10', form: 'product', a: 7, b: 1000, answer: 7000, rev: true }, //  2  «1000 × 7»: miss, then right
  { kind: 'm10', form: 'factor', a: 80, b: 100, p: 8000, answer: 100, rev: false, choices: [10, 100, 1000] }, // 3 right ½
  { kind: 'm10', form: 'factor', a: 300, b: 10, p: 3000, answer: 10, rev: true, choices: [10, 100, 1000] }, //  4 two misses
  { kind: 'm10', form: 'words', a: 12, b: 100, answer: 1200, text: { es: 'doce veces cien', uk: 'дванадцять разів по сто' } }, // 5 ½
  { kind: 'm10', form: 'units', a: 7, b: 100, answer: 700, text: { es: '7 centenas', uk: '7 сотень' } }, // 6 two misses
];

export const P_LEFT = {
  kind: 'prob',
  tpl: 'left',
  cat: 'add',
  variant: 'left#0',
  text: {
    es: 'Para la final había 5000 entradas. Ya se han vendido 1234. ¿Cuántas entradas quedan?',
    uk: 'На фінал було 5000 квитків. Уже продали 1234. Скільки квитків залишилось?',
  },
  nums: [5000, 1234],
  steps: [{ op: '-', a: 5000, b: 1234, result: 3766 }],
  answer: 3766,
  say: { es: '▶ Quedan 3766 entradas.', uk: '▶ Залишилось 3766 квитків.' },
};
export const P_GROUPS = {
  kind: 'prob',
  tpl: 'groups',
  cat: 'mul',
  variant: 'groups#0',
  text: {
    es: 'En el almacén hay 4 cajas con 356 cromos cada una. ¿Cuántos cromos hay?',
    uk: 'На складі 4 коробки, у кожній 356 наліпок. Скільки всього наліпок?',
  },
  nums: [4, 356],
  steps: [{ op: '×', a: 356, b: 4, result: 1424 }],
  answer: 1424,
  say: { es: '▶ Hay 1424 cromos.', uk: '▶ Усього 1424 наліпки.' },
};
export const P_CHANGE = {
  kind: 'prob',
  tpl: 'buy-change',
  cat: 'two',
  variant: 'buy-change#0',
  text: {
    es: 'Compras 3 balones a 25 € cada uno y pagas con un billete de 100 €. ¿Cuánto te devuelven?',
    uk: 'Ти купуєш 3 м’ячі по 25 € і платиш купюрою 100 €. Скільки тобі повернуть?',
  },
  nums: [3, 25, 100],
  steps: [
    { op: '×', a: 25, b: 3, result: 75 },
    { op: '-', a: 100, b: 75, result: 25 },
  ],
  answer: 25,
  say: { es: '▶ Te devuelven 25 €.', uk: '▶ Тобі повернуть 25 €.' },
};
export const PROB = [P_LEFT, P_GROUPS, P_CHANGE];

/** Serves the real engine with roundFor(mode) returning the fixed round of that mode. */
export const fixRounds = (page, rounds) =>
  page.route('**/games/column-math/engine.js', async (route) => {
    const res = await route.fetch();
    const body = `${await res.text()}\n;{const R = ${JSON.stringify(rounds)}; const rf = globalThis.ColumnEngine.roundFor;
      globalThis.ColumnEngine.roundFor = (m, ...rest) => (R[m] ? JSON.parse(JSON.stringify(R[m])) : rf(m, ...rest));}`;
    await route.fulfill({ response: res, body });
  });

/** Serves the real engine and records every round roundFor returns (window.__rounds). */
export const recordRounds = (page) =>
  page.route('**/games/column-math/engine.js', async (route) => {
    const res = await route.fetch();
    const body = `${await res.text()}\n;{const rf = globalThis.ColumnEngine.roundFor;
      globalThis.ColumnEngine.roundFor = (...a) => { const r = rf(...a); (window.__rounds ||= []).push(JSON.parse(JSON.stringify(r))); return r; };}`;
    await route.fulfill({ response: res, body });
  });
