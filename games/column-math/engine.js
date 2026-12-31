// Column math — pure round logic, no DOM: the 12 column tasks of a round (6×, 3+, 3−), answer cells, checking,
// carries/borrows for the shown solution, the mistake-log key and the coin of a task; v2: mental ×10/100/1000 tasks
// (kind 'm10'), word problems (kind 'prob', templates in content.js) and the rounds of the four modes (roundFor).
// Loads via <script src="engine.js"> or require('./engine.js'); either way the API lands on globalThis.ColumnEngine.
// Problem templates: content.js (globalThis.CM_PROBLEMS); read lazily, required relatively in node when absent.
// Plans: .pi/plan-column-math.md, .pi/plan-column-math-2.md. Types: types/column-math.d.ts.
'use strict';

(() => {
  const ROUND_SIZE = 12;
  /** Tasks per operation in a round. */
  const MIX = { '×': 6, '+': 3, '-': 3 };
  const ATTEMPTS = 200;

  /** @param {number} lo @param {number} hi @param {() => number} rnd inclusive */
  const int = (lo, hi, rnd) => lo + Math.min(Math.floor(rnd() * (hi - lo + 1)), hi - lo);
  /** @template T @param {T[]} arr @param {() => number} rnd */
  const shuffle = (arr, rnd) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.min(Math.floor(rnd() * (i + 1)), i);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  /** Digit of n at position i (0 = units). @param {number} n @param {number} i */
  const digit = (n, i) => Math.floor(n / 10 ** i) % 10;
  /** @param {number} n */
  const digits = (n) => String(n).length;
  /** Answer cells shown: the longest operand's digits + 1 (× : a's digits + 1). @param {ColumnTask} t */
  const cells = (t) => (t.op === '×' ? digits(t.a) : Math.max(digits(t.a), digits(t.b))) + 1;

  /**
   * `+`/`×`: index i = the carry INTO column i (index 0 = 0).
   * `-`: index i = 1 when column i borrowed from column i+1.
   * @param {ColumnTask} t
   * @returns {number[]}
   */
  const carries = (t) => {
    const n = cells(t);
    /** @type {number[]} */
    const c = [];
    let prev = 0;
    for (let i = 0; i < n; i++) {
      if (t.op === '-') {
        prev = digit(t.a, i) - prev - digit(t.b, i) < 0 ? 1 : 0;
        c.push(prev);
      } else {
        c.push(prev);
        const sum = t.op === '+' ? digit(t.a, i) + digit(t.b, i) + prev : digit(t.a, i) * t.b + prev;
        prev = Math.floor(sum / 10);
      }
    }
    return c;
  };

  /** Subtraction that borrows across a 0 in a's tens or hundreds place. @param {ColumnTask} t */
  const isZeros = (t) => {
    if (t.op !== '-') return false;
    const bor = carries(t);
    return [1, 2].some((i) => digit(t.a, i) === 0 && bor[i - 1] === 1);
  };

  /** @param {number[]} c */
  const any = (c) => c.some((x) => x > 0);

  /**
   * @param {ColumnTask} t
   * @param {(number | null)[]} given index 0 = units
   * @returns {{ ok: boolean, wrong: number[] }}
   */
  const check = (t, given) => {
    const s = String(t.answer);
    /** @type {number[]} */
    const wrong = [];
    for (let i = 0; i < cells(t); i++) {
      const want = i < s.length ? Number(s[s.length - 1 - i]) : null;
      const got = given[i] ?? null;
      if (got !== want) wrong.push(i);
    }
    return { ok: wrong.length === 0, wrong };
  };

  /** @param {ColumnTask} t */
  const colKey = (t) => (t.op === '+' ? 'add' : t.op === '-' ? (isZeros(t) ? 'sub-zero' : 'sub') : `mul-${t.b}`);
  /**
   * Mistake-log key. col: add, sub, sub-zero, mul-<b>; m10: m10-<form>; prob: prob-<tpl> (a wrong column),
   * prob-<tpl>-op with part 'op' (a wrong operation / numbers).
   * @param {AnyTask} t @param {'op' | 'col'} [part]
   */
  const key = (t, part) => {
    if (t.kind === 'm10') return `m10-${t.form}`;
    if (t.kind === 'prob') return part === 'op' ? `prob-${t.tpl}-op` : `prob-${t.tpl}`;
    return colKey(/** @type {ColumnTask} */ (t));
  };
  /**
   * Coin of a first-try right answer. col: 1 (×0/×1: 0.5); m10: 0.5; prob: 2 = 1 for the operation + 1 for the
   * column(s); with part 'op' / 'col' the half of a problem (1).
   * @param {AnyTask} t @param {'op' | 'col'} [part]
   */
  const coin = (t, part) => {
    if (t.kind === 'm10') return 0.5;
    if (t.kind === 'prob') return part ? 1 : 2;
    return t.op === '×' && t.b <= 1 ? 0.5 : 1;
  };

  // ---- generation (every loop is bounded; a deterministic scan is the fallback) ----

  /** @param {string} op @param {number} a @param {number} b */
  const id = (op, a, b) => `${op}|${a}|${b}`;
  /** 1000–9999 with probability 0.7, else 100–999. @param {() => number} rnd */
  const big = (rnd) => (rnd() < 0.7 ? int(1000, 9999, rnd) : int(100, 999, rnd));

  /** @param {() => number} rnd @param {Set<string>} used @returns {ColumnTask} */
  const genAdd = (rnd, used) => {
    /** @param {number} a @param {number} b */
    const ok = (a, b) => !used.has(id('+', a, b)) && any(carries({ op: '+', a, b, answer: a + b }));
    for (let k = 0; k < ATTEMPTS; k++) {
      let a = big(rnd);
      let b = big(rnd);
      if (a < 1000 && b < 1000) {
        if (rnd() < 0.5) a = int(1000, 9999, rnd);
        else b = int(1000, 9999, rnd);
      }
      if (ok(a, b)) return { op: '+', a, b, answer: a + b };
    }
    for (let a = 5678; a <= 9999; a++) if (ok(a, 4567)) return { op: '+', a, b: 4567, answer: a + 4567 };
    throw new Error('ColumnEngine: no addition left');
  };

  /** @param {() => number} rnd @param {Set<string>} used @param {boolean} zero @returns {ColumnTask} */
  const genSub = (rnd, used, zero) => {
    /** @param {number} a @param {number} b */
    const ok = (a, b) => {
      if (used.has(id('-', a, b)) || b >= a) return false;
      const t = /** @type {ColumnTask} */ ({ op: '-', a, b, answer: a - b });
      return any(carries(t)) && isZeros(t) === zero;
    };
    for (let k = 0; k < ATTEMPTS * 2; k++) {
      let a = int(1000, 9999, rnd);
      if (zero) {
        const where = int(0, 2, rnd); // 0 = tens, 1 = hundreds, 2 = both
        if (where !== 1) a -= digit(a, 1) * 10;
        if (where !== 0) a -= digit(a, 2) * 100;
      }
      const b = rnd() < 0.7 && a > 1000 ? int(1000, a - 1, rnd) : int(100, Math.min(999, a - 1), rnd);
      if (ok(a, b)) return { op: '-', a, b, answer: a - b };
    }
    const b = zero ? 1278 : 1987;
    for (let a = zero ? 4003 : 2000; a <= 9999; a++) if (ok(a, b)) return { op: '-', a, b, answer: a - b };
    throw new Error('ColumnEngine: no subtraction left');
  };

  /** @param {() => number} rnd @param {Set<string>} used @param {number} b @returns {ColumnTask} */
  const genMul = (rnd, used, b) => {
    for (let k = 0; k < ATTEMPTS; k++) {
      const a = big(rnd);
      if (!used.has(id('×', a, b))) return { op: '×', a, b, answer: a * b };
    }
    for (let a = 1000; a <= 9999; a++) if (!used.has(id('×', a, b))) return { op: '×', a, b, answer: a * b };
    throw new Error('ColumnEngine: no multiplication left');
  };

  /** No op three times in a row. @param {string[]} ops */
  const noTriple = (ops) => ops.every((o, i) => i < 2 || !(o === ops[i - 1] && o === ops[i - 2]));

  /** The operations in order: shuffled, no three equal in a row; bounded retries, then a fixed alternation. @param {() => number} rnd */
  const opOrder = (rnd) => {
    /** @type {string[]} */
    const ops = [];
    for (const [op, n] of Object.entries(MIX)) for (let i = 0; i < n; i++) ops.push(op);
    for (let k = 0; k < ATTEMPTS; k++) {
      shuffle(ops, rnd);
      if (noTriple(ops)) return ops;
    }
    return ['×', '+', '×', '-', '×', '+', '×', '-', '×', '+', '×', '-'];
  };

  /**
   * One round: 12 tasks (6 ×, 3 +, 3 −), shuffled, no op three times in a row, no repeated (op, a, b).
   * @param {() => number} [rnd]
   * @returns {ColumnTask[]}
   */
  const round = (rnd = Math.random) => {
    const used = new Set();
    /** @param {ColumnTask} t */
    const take = (t) => {
      used.add(id(t.op, t.a, t.b));
      return { kind: /** @type {'col'} */ ('col'), ...t };
    };
    // × : 6–9 twice as likely as 2–5; one task is ×0/×1 with probability 1/3
    const factors = [2, 3, 4, 5, 6, 6, 7, 7, 8, 8, 9, 9];
    const trivial = rnd() < 1 / 3;
    /** @type {Record<string, ColumnTask[]>} */
    const byOp = { '×': [], '+': [], '-': [] };
    for (let i = 0; i < MIX['×']; i++) {
      const b = trivial && i === 0 ? int(0, 1, rnd) : factors[int(0, factors.length - 1, rnd)];
      byOp['×'].push(take(genMul(rnd, used, b)));
    }
    for (let i = 0; i < MIX['+']; i++) byOp['+'].push(take(genAdd(rnd, used)));
    for (let i = 0; i < MIX['-']; i++) byOp['-'].push(take(genSub(rnd, used, i === 0)));
    for (const list of Object.values(byOp)) shuffle(list, rnd);
    return opOrder(rnd).map((op) => /** @type {ColumnTask} */ (byOp[op].pop()));
  };

  // ---- v2: mental ×10/100/1000 ----

  const ES_WORDS = {
    2: 'dos',
    3: 'tres',
    4: 'cuatro',
    5: 'cinco',
    6: 'seis',
    7: 'siete',
    8: 'ocho',
    9: 'nueve',
    10: 'diez',
    11: 'once',
    12: 'doce',
    13: 'trece',
    14: 'catorce',
    15: 'quince',
    16: 'dieciséis',
    17: 'diecisiete',
    18: 'dieciocho',
    19: 'diecinueve',
    20: 'veinte',
    30: 'treinta',
    40: 'cuarenta',
    50: 'cincuenta',
    60: 'sesenta',
    70: 'setenta',
    80: 'ochenta',
    90: 'noventa',
  };
  const UK_WORDS = {
    2: 'два',
    3: 'три',
    4: 'чотири',
    5: 'п’ять',
    6: 'шість',
    7: 'сім',
    8: 'вісім',
    9: 'дев’ять',
    10: 'десять',
    11: 'одинадцять',
    12: 'дванадцять',
    13: 'тринадцять',
    14: 'чотирнадцять',
    15: 'п’ятнадцять',
    16: 'шістнадцять',
    17: 'сімнадцять',
    18: 'вісімнадцять',
    19: 'дев’ятнадцять',
    20: 'двадцять',
    30: 'тридцять',
    40: 'сорок',
    50: 'п’ятдесят',
    60: 'шістдесят',
    70: 'сімдесят',
    80: 'вісімдесят',
    90: 'дев’яносто',
  };
  /** @type {Record<number, string>} */
  const ES_POW = { 10: 'diez', 100: 'cien', 1000: 'mil' };
  /** «по десять / по сто / по тисячу». @type {Record<number, string>} */
  const UK_POW = { 10: 'десять', 100: 'сто', 1000: 'тисячу' };
  const ES_UNITS = ['decenas', 'centenas', 'unidades de millar'];
  /** [few (2–4), many] */
  const UK_UNITS = [
    ['десятки', 'десятків'],
    ['сотні', 'сотень'],
    ['тисячі', 'тисяч'],
  ];
  const POWS = [10, 100, 1000];

  /** Tiny deterministic generator for the fallback scans. @param {number} seed */
  const lcg = (seed) => {
    let x = seed >>> 0;
    return () => {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
      return x / 4294967296;
    };
  };

  /** @template T @param {T[]} list @param {() => number} rnd */
  const pick = (list, rnd) => list[int(0, list.length - 1, rnd)];

  /** @param {() => number} rnd @returns {M10Task} */
  const genProduct = (rnd) => {
    const b = pick([10, 10, 10, 100, 100, 100, 100, 1000, 1000, 1000], rnd);
    const a =
      b === 10
        ? rnd() < 0.25
          ? int(100, 999, rnd)
          : int(2, 99, rnd)
        : b === 100
          ? int(2, 99, rnd)
          : rnd() < 0.75
            ? int(2, 9, rnd)
            : int(10, 99, rnd);
    return { kind: 'm10', form: 'product', a, b, answer: a * b, zeros: digits(b) - 1, rev: rnd() < 1 / 3 };
  };

  /** @param {() => number} rnd @returns {M10Task} */
  const genFactor = (rnd) => {
    const r = rnd();
    let a;
    let b;
    if (r < 0.45) {
      a = int(2, 9, rnd);
      b = pick(POWS, rnd);
    } else if (r < 0.8) {
      a = 10 * int(2, 9, rnd);
      b = pick([10, 100], rnd);
    } else {
      a = 100 * int(2, 9, rnd);
      b = 10;
    }
    return {
      kind: 'm10',
      form: 'factor',
      a,
      b,
      answer: b,
      p: a * b,
      zeros: digits(b) - 1,
      rev: rnd() < 0.5,
      choices: [10, 100, 1000],
    };
  };

  /** @param {() => number} rnd @returns {M10Task} */
  const genWords = (rnd) => {
    const b = pick(POWS, rnd);
    const tens = [30, 40, 50, 60, 70, 80, 90];
    const a = b === 1000 ? int(2, 9, rnd) : rnd() < 0.65 ? int(2, 20, rnd) : pick(tens, rnd);
    const es = `${ES_WORDS[a]} veces ${ES_POW[b]}`;
    const uk = `${UK_WORDS[a]} ${a <= 4 ? 'рази' : 'разів'} по ${UK_POW[b]}`;
    return { kind: 'm10', form: 'words', a, b, answer: a * b, zeros: digits(b) - 1, text: { es, uk } };
  };

  /** @param {() => number} rnd @returns {M10Task} */
  const genUnits = (rnd) => {
    const k = int(1, 3, rnd);
    const a = k === 1 && rnd() < 0.3 ? int(10, 19, rnd) : int(2, 9, rnd);
    const b = 10 ** k;
    const uk = `${a} ${UK_UNITS[k - 1][a <= 4 ? 0 : 1]}`;
    return { kind: 'm10', form: 'units', a, b, answer: a * b, zeros: k, text: { es: `${a} ${ES_UNITS[k - 1]}`, uk } };
  };

  /** @type {Record<M10Form, (rnd: () => number) => M10Task>} */
  const M10_GEN = { product: genProduct, factor: genFactor, words: genWords, units: genUnits };

  /** @param {M10Task} t */
  const m10Id = (t) => `${t.form}|${t.a}|${t.b}`;

  /** @param {M10Form[]} forms @param {() => number} rnd @returns {M10Task[]} */
  const m10Tasks = (forms, rnd) => {
    const used = new Set();
    return forms.map((form) => {
      for (let k = 0; k < ATTEMPTS; k++) {
        const t = M10_GEN[form](rnd);
        if (!used.has(m10Id(t))) {
          used.add(m10Id(t));
          return t;
        }
      }
      // a stuck rnd (e.g. a constant): scan with small deterministic generators
      for (let seed = 1; seed <= 400; seed++) {
        const t = M10_GEN[form](lcg(seed));
        if (!used.has(m10Id(t))) {
          used.add(m10Id(t));
          return t;
        }
      }
      throw new Error(`ColumnEngine: no ${form} task left`);
    });
  };

  /** @param {M10Task} t @param {number} value */
  const checkM10 = (t, value) => Number(value) === t.answer;

  // ---- v2: word problems ----

  /** @param {'+' | '-' | '×'} op @param {number} a @param {number} b @returns {ProblemStep} */
  const mk = (op, a, b) => ({ op, a, b, result: op === '+' ? a + b : op === '-' ? a - b : a * b });

  /** Uniform over the digit count, then within the band. @param {number} lo @param {number} hi @param {() => number} rnd */
  const band = (lo, hi, rnd) => {
    const d = int(digits(lo), digits(hi), rnd);
    return int(Math.max(lo, 10 ** (d - 1)), Math.min(hi, 10 ** d - 1), rnd);
  };

  /**
   * Two operands in [lo, hi]: sum ≤ 9999 and a carry (`+`), or a > b and a borrow (`-`); a bounded search, the
   * carry/borrow is dropped after 40 tries.
   * @param {() => number} rnd @param {number[]} range @param {'+' | '-'} op @returns {[number, number]}
   */
  const pair = (rnd, [lo, hi], op) => {
    for (let k = 0; k < 80; k++) {
      let a = band(lo, hi, rnd);
      let b = band(lo, hi, rnd);
      if (op === '-') {
        if (a === b) continue;
        if (a < b) [a, b] = [b, a];
      } else if (a + b > 9999) continue;
      if (k < 40 && !any(carries({ op, a, b, answer: op === '+' ? a + b : a - b }))) continue;
      return [a, b];
    }
    return op === '+' ? [lo, Math.min(hi, 9999 - lo)] : [hi, lo];
  };

  /** A × one-digit factor, product ≤ 9999. @param {() => number} rnd @param {number[]} range @returns {[number, number]} */
  const mulPair = (rnd, [lo, hi], factors = [2, 9]) => {
    const b = int(factors[0], factors[1], rnd);
    const top = Math.min(hi, Math.floor(9999 / b));
    return [band(Math.min(lo, top), top, rnd), b];
  };

  /** @typedef {{ vars: Record<string, number>, steps: ProblemStep[] }} Gen */
  /** @type {Record<string, (rnd: () => number, range?: number[]) => Gen>} */
  const GEN = {
    total: (rnd, r = [120, 9000]) => {
      const [a, b] = pair(rnd, r, '+');
      return { vars: { a, b }, steps: [mk('+', a, b)] };
    },
    left: (rnd, r = [120, 9000]) => {
      const [a, b] = pair(rnd, r, '-');
      return { vars: { a, b }, steps: [mk('-', a, b)] };
    },
    change: (rnd, r = [120, 9000]) => {
      const [c, a] = pair(rnd, r, '-'); // had a, now c > a
      return { vars: { a, c }, steps: [mk('-', c, a)] };
    },
    more: (rnd, r = [120, 9000]) => {
      const [a, b] = pair(rnd, r, '+');
      return { vars: { a, b }, steps: [mk('+', a, b)] };
    },
    fewer: (rnd, r = [120, 9000]) => {
      const [a, b] = pair(rnd, r, '-');
      return { vars: { a, b }, steps: [mk('-', a, b)] };
    },
    diff: (rnd, r = [120, 9000]) => {
      const [a, b] = pair(rnd, r, '-');
      return { vars: { a, b }, steps: [mk('-', a, b)] };
    },
    groups: (rnd, r = [12, 999]) => {
      const [each, n] = mulPair(rnd, r);
      return { vars: { a: n, b: each }, steps: [mk('×', each, n)] };
    },
    price: (rnd, r = [5, 60]) => {
      const [each, n] = mulPair(rnd, r);
      return { vars: { a: n, b: each }, steps: [mk('×', each, n)] };
    },
    double: (rnd, r = [12, 2000]) => {
      const [a] = mulPair(rnd, [r[0], Math.min(r[1], 4999)], [2, 2]);
      return { vars: { a }, steps: [mk('×', a, 2)] };
    },
    triple: (rnd, r = [12, 1000]) => {
      const [a] = mulPair(rnd, [r[0], Math.min(r[1], 3333)], [3, 3]);
      return { vars: { a }, steps: [mk('×', a, 3)] };
    },
    times: (rnd, r = [10, 500]) => {
      const [a, b] = mulPair(rnd, r);
      return { vars: { a, b }, steps: [mk('×', a, b)] };
    },
    combos: (rnd) => {
      const a = int(2, 9, rnd);
      let b = int(2, 9, rnd);
      if (b === a) b = a === 9 ? 2 : a + 1;
      return { vars: { a, b }, steps: [mk('×', Math.max(a, b), Math.min(a, b))] };
    },
    laps: (rnd, r = [100, 1100]) => {
      const [a, b] = mulPair(rnd, r);
      return { vars: { a, b }, steps: [mk('×', a, b)] };
    },
    'buy-change': (rnd, r = [4, 55]) => {
      const n = int(2, 9, rnd);
      const hi = Math.min(r[1], Math.floor(499 / n));
      const p = int(Math.min(r[0], hi), hi, rnd);
      const cost = n * p;
      const xs = [50, 100, 200, 500].filter((x) => x > cost).slice(0, 2);
      const x = xs[Math.min(rnd() < 0.6 ? 0 : 1, xs.length - 1)];
      return { vars: { a: n, b: p, c: x }, steps: [mk('×', p, n), mk('-', x, cost)] };
    },
    'boxes-left': (rnd, r = [12, 100]) => {
      const [each, n] = mulPair(rnd, r);
      const total = each * n;
      const c = int(Math.max(10, Math.ceil(total * 0.3)), Math.floor(total * 0.8), rnd);
      return { vars: { a: n, b: each, c }, steps: [mk('×', each, n), mk('-', total, c)] };
    },
    'double-total': (rnd, r = [12, 3000]) => {
      const [a] = mulPair(rnd, [r[0], Math.min(r[1], 3333)], [2, 2]);
      return { vars: { a }, steps: [mk('×', a, 2), mk('+', a, 2 * a)] };
    },
    'groups-plus': (rnd, r = [20, 55]) => {
      const [each, n] = mulPair(rnd, r);
      const c = int(10, 90, rnd);
      const s1 = mk('×', each, n);
      return { vars: { a: n, b: each, c }, steps: [s1, mk('+', s1.result, c)] };
    },
    'more-total': (rnd, r = [120, 3000]) => {
      const [a, b] = pair(rnd, r, '+');
      return { vars: { a, b }, steps: [mk('+', a, b), mk('+', a, a + b)] };
    },
  };

  /**
   * {a} = the number; {a|one|few|many} = the number + the Ukrainian noun form (…1 one, …2–4 few, else many; 11–14 many).
   * @param {string} s @param {Record<string, number>} vars
   */
  const fill = (s, vars) =>
    s.replace(/\{(\w)(?:\|([^|}]+)\|([^|}]+)\|([^|}]+))?\}/g, (m, k, one, few, many) => {
      if (!(k in vars)) return m;
      const v = vars[k];
      if (one === undefined) return String(v);
      const last = v % 10;
      const form = v % 100 >= 11 && v % 100 <= 14 ? many : last === 1 ? one : last >= 2 && last <= 4 ? few : many;
      return `${v} ${form}`;
    });

  /** In node only: load the sibling content.js (plain require in CommonJS; in ESM mode require(esm) has no `require`). */
  const loadContent = () => {
    try {
      const path = './content.js'; // a variable: tsc must not resolve it as a module
      if (typeof require === 'function') return void require(path);
      const url = /(file:\/\/[^\s)]*?)engine\.js/.exec(new Error().stack || '');
      const proc = /** @type {any} */ (globalThis).process;
      if (url && proc?.getBuiltinModule) proc.getBuiltinModule('node:module').createRequire(url[1])(path);
    } catch (_) {
      // content.js absent: roundFor('prob' | 'exam') throws below
    }
  };

  /** @returns {CMTemplate[]} */
  const templates = () => {
    if (!(/** @type {any} */ (globalThis).CM_PROBLEMS)) loadContent();
    const content = /** @type {any} */ (globalThis).CM_PROBLEMS;
    if (!content) throw new Error('ColumnEngine: content.js (CM_PROBLEMS) is not loaded');
    return content.templates;
  };

  /**
   * @param {CMTemplate} tpl @param {() => number} rnd
   * @param {Set<string>} recent variants (`tpl#i`) of the previous round: avoided while another wording is left
   * @returns {ProblemTask}
   */
  const makeProblem = (tpl, rnd, recent) => {
    const fresh = tpl.wordings.map((_, i) => i).filter((i) => !recent.has(`${tpl.id}#${i}`));
    const wi = pick(fresh.length ? fresh : tpl.wordings.map((_, i) => i), rnd);
    const w = tpl.wordings[wi];
    const gen = GEN[tpl.id];
    if (!gen) throw new Error(`ColumnEngine: no generator for ${tpl.id}`);
    const { vars, steps } = gen(rnd, w.range);
    const es = fill(w.es, vars);
    const uk = fill(w.uk, vars);
    const nums = (es.match(/\d+/g) || []).map(Number);
    const answer = steps[steps.length - 1].result;
    return {
      kind: 'prob',
      tpl: tpl.id,
      variant: `${tpl.id}#${wi}`,
      cat: tpl.cat,
      text: { es, uk },
      nums,
      steps,
      answer,
      say: { es: fill(w.say.es, { n: answer }), uk: fill(w.say.uk, { n: answer }) },
    };
  };

  /** @param {ProblemStep} s @returns {ColumnTask} */
  const stepColumn = (s) => {
    const [a, b] = s.op === '+' ? [Math.max(s.a, s.b), Math.min(s.a, s.b)] : [s.a, s.b];
    return { kind: 'col', op: s.op, a, b, answer: s.result };
  };

  /**
   * «The double» may also be a + a: then `step` = the sum, the child goes on with it.
   * @param {ProblemStep} s @param {{ op: string, x: number, y: number }} p
   */
  const checkStep = (s, p) => {
    if (s.op === '×' && s.b === 2 && p.op === '+' && p.x === s.a && p.y === s.a)
      return { ok: true, opOk: true, numsOk: true, step: /** @type {ProblemStep} */ ({ ...s, op: '+', b: s.a }) };
    const opOk = p.op === s.op;
    const same = p.x === s.a && p.y === s.b;
    const numsOk = s.op === '-' ? same : same || (p.x === s.b && p.y === s.a);
    return { ok: opOk && numsOk, opOk, numsOk };
  };

  /**
   * Problems of the given categories, no template twice (also against `usedTpl`), in a category-alternating order
   * (no two neighbours of one category when the list allows).
   * Templates and wordings of the previous round (`recent`) come last.
   * @param {Array<'add' | 'mul' | 'two'>} cats @param {() => number} rnd @param {string[]} recent
   */
  const problems = (cats, rnd, recent) => {
    const rec = new Set(recent);
    const recTpl = new Set(recent.map((v) => v.split('#')[0]));
    const all = templates();
    const order = shuffleUntil(cats.slice(), rnd, (l) => l.every((c, i) => i === 0 || c !== l[i - 1]), cats);
    /** @type {Record<string, CMTemplate[]>} */
    const left = {};
    for (const c of new Set(cats))
      left[c] = shuffle(
        all.filter((t) => t.cat === c),
        rnd,
      ).sort((x, y) => Number(recTpl.has(y.id)) - Number(recTpl.has(x.id))); // stable: the recent ones are popped last
    return order.map((c) => {
      const tpl = left[c].pop();
      if (!tpl) throw new Error(`ColumnEngine: no ${c} template left`);
      return makeProblem(tpl, rnd, rec);
    });
  };

  // ---- v2: rounds of the modes ----

  /**
   * Shuffle until `ok(list)` (bounded), else the fallback order.
   * @template T @param {T[]} list @param {() => number} rnd @param {(l: T[]) => boolean} ok @param {T[]} fallback
   */
  function shuffleUntil(list, rnd, ok, fallback) {
    for (let k = 0; k < ATTEMPTS; k++) {
      shuffle(list, rnd);
      if (ok(list)) return list;
    }
    return fallback.slice();
  }

  /** @type {Record<string, number>} */
  const SIZES = { col: 12, m10: 12, prob: 6, exam: 10 };
  const MODES = ['col', 'm10', 'prob', 'exam'];

  /** @param {() => number} rnd @returns {M10Task[]} */
  const m10Round = (rnd) => {
    /** @type {M10Form[]} */
    const forms = [];
    for (const [f, n] of /** @type {[M10Form, number][]} */ ([
      ['product', 5],
      ['factor', 3],
      ['words', 2],
      ['units', 2],
    ]))
      for (let i = 0; i < n; i++) forms.push(f);
    /** @type {M10Form[]} */
    const fallback = [
      'product',
      'factor',
      'product',
      'words',
      'product',
      'units',
      'factor',
      'product',
      'words',
      'units',
      'factor',
      'product',
    ];
    const order = shuffleUntil(forms, rnd, (l) => noTriple(l), fallback);
    const tasks = m10Tasks(order, rnd);
    return tasks;
  };

  /** @param {() => number} rnd @returns {ProblemTask[]} */
  const probRound = (rnd, recent) => problems(['add', 'add', 'mul', 'mul', 'two', 'two'], rnd, recent);

  /** @param {() => number} rnd @returns {AnyTask[]} */
  const examRound = (rnd, recent) => {
    const used = new Set();
    /** @type {ColumnTask[]} */
    const cols = [];
    for (let i = 0; i < 4; i++) {
      const t = { kind: /** @type {'col'} */ ('col'), ...genMul(rnd, used, int(2, 9, rnd)) };
      used.add(id(t.op, t.a, t.b));
      cols.push(t);
    }
    /** @type {M10Form[]} */
    const forms = ['product', 'factor', pick(['words', 'units'], rnd)];
    const mental = m10Tasks(shuffle(forms, rnd), rnd);
    const probs = problems(['add', 'mul', 'two'], rnd, recent);
    /** @type {Record<string, AnyTask[]>} */
    const pool = { col: cols, m10: mental, prob: probs };
    const kinds = [...cols.map(() => 'col'), ...mental.map(() => 'm10'), ...probs.map(() => 'prob')];
    const fallback = ['col', 'm10', 'prob', 'col', 'm10', 'prob', 'col', 'm10', 'prob', 'col'];
    const order = shuffleUntil(kinds, rnd, noTriple, fallback);
    return order.map((k) => /** @type {AnyTask} */ (pool[k].pop()));
  };

  /**
   * The round of a mode: col (12), m10 (12), prob (6), exam (10).
   * `recent` = the `variant` ids of the previous problem round (prob / exam): its templates and wordings are avoided.
   * @param {'col' | 'm10' | 'prob' | 'exam'} mode @param {() => number} [rnd] @param {string[]} [recent]
   * @returns {AnyTask[]}
   */
  const roundFor = (mode, rnd = Math.random, recent = []) => {
    if (mode === 'col') return round(rnd);
    if (mode === 'm10') return m10Round(rnd);
    if (mode === 'prob') return probRound(rnd, recent);
    if (mode === 'exam') return examRound(rnd, recent);
    throw new Error(`ColumnEngine: unknown mode ${mode}`);
  };

  /** @type {ColumnEngineApi} */
  const api = {
    /** Wordings (story + context) over all templates. */
    get PROBLEM_VARIANTS() {
      return templates().reduce((n, t) => n + t.wordings.length, 0);
    },
    /** Template types. */
    get PROBLEM_TEMPLATES() {
      return templates().length;
    },
    ROUND_SIZE,
    MIX,
    SIZES,
    MODES,
    round,
    roundFor,
    cells,
    check,
    carries,
    key,
    coin,
    checkM10,
    checkStep,
    stepColumn,
  };
  /** @type {any} */ (globalThis).ColumnEngine = api;
})();
